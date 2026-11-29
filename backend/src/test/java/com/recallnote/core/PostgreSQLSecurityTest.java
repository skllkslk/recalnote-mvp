package com.recallnote.core;

import com.recallnote.core.identity.application.SocialIdentityService;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;
import org.springframework.security.core.context.SecurityContextImpl;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;

@EnabledIfEnvironmentVariable(named="TEST_DB_URL", matches=".+")
@SpringBootTest(properties={"spring.datasource.url=${TEST_DB_URL}", "spring.datasource.username=${TEST_DB_USER}",
    "spring.datasource.password=${TEST_DB_PASSWORD}", "spring.security.oauth2.client.registration.google.client-id=test-client", "spring.security.oauth2.client.registration.google.client-secret=test-secret", "app.public-base-url=https://example.com", "app.dev-user-enabled=false"})
@AutoConfigureMockMvc
class PostgreSQLSecurityTest {
    @Autowired MockMvc mvc;
    @Autowired SocialIdentityService identities;
    @Autowired JdbcTemplate db;
    @Autowired @SuppressWarnings("rawtypes") org.springframework.session.SessionRepository sessions;
    @Autowired com.fasterxml.jackson.databind.ObjectMapper json;

    @Test void identitiesAndRecordOwnership() throws Exception {
        String subject=UUID.randomUUID().toString();
        String a=identities.resolve(subject), b=identities.resolve(UUID.randomUUID().toString());
        assertEquals(a,identities.resolve(subject)); assertNotEquals(a,b);
        try {
            String response=mvc.perform(post("/api/v1/records").with(oidcLogin().oidcUser(SecurityTest.user(a))).with(csrf())
                .contentType("application/json").content("{\"title\":\"private\",\"contentMarkdown\":\"private source\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
            String id=json.readTree(response).get("id").asText();
            mvc.perform(get("/api/v1/records/"+id).with(oidcLogin().oidcUser(SecurityTest.user(b)))).andExpect(status().isNotFound());
            mvc.perform(put("/api/v1/records/"+id).with(oidcLogin().oidcUser(SecurityTest.user(b))).with(csrf())
                .contentType("application/json").content("{\"title\":\"attack\",\"contentMarkdown\":\"attack\"}"))
                .andExpect(status().isNotFound());
            mvc.perform(delete("/api/v1/records/"+id).with(oidcLogin().oidcUser(SecurityTest.user(b))).with(csrf())).andExpect(status().isNotFound());
            mvc.perform(get("/api/v1/records").with(oidcLogin().oidcUser(SecurityTest.user(b)))).andExpect(content().json("[]"));
        } finally {
            db.update("DELETE FROM record WHERE user_id IN (?,?)",a,b);
            db.update("DELETE FROM social_identity WHERE user_id IN (?,?)",a,b);
            db.update("DELETE FROM app_user WHERE id IN (?,?)",a,b);
        }
    }
    @Test void recordEditsAdvanceVersionAndDeletionHidesTheRow() throws Exception {
        String owner = UUID.randomUUID().toString();
        var loggedIn = oidcLogin().oidcUser(SecurityTest.user(owner));
        try {
            String response = mvc.perform(post("/api/v1/records").with(loggedIn).with(csrf())
                    .contentType("application/json").content(json.writeValueAsString(Map.of(
                            "title", "Spring notes", "contentMarkdown", "Initial", "tags", List.of("project:Demo")))))
                    .andExpect(status().isCreated()).andExpect(jsonPath("$.version").value(1))
                    .andExpect(jsonPath("$.tags[0]").value("project:Demo"))
                    .andReturn().getResponse().getContentAsString();
            String id = json.readTree(response).get("id").asText();
            String path = "/api/v1/records/" + id;

            mvc.perform(put(path).with(loggedIn).with(csrf()).contentType("application/json")
                    .content(json.writeValueAsString(Map.of("title", "Updated", "contentMarkdown", "Edited", "tags", List.of("reviewed")))))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.version").value(2));
            mvc.perform(get(path).with(loggedIn))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.contentMarkdown").value("Edited"))
                    .andExpect(jsonPath("$.tags[0]").value("reviewed")).andExpect(jsonPath("$.version").value(2));
            mvc.perform(delete(path).with(loggedIn).with(csrf())).andExpect(status().isNoContent());
            mvc.perform(get(path).with(loggedIn)).andExpect(status().isNotFound());
            mvc.perform(get("/api/v1/records").with(loggedIn)).andExpect(content().json("[]"));
            assertEquals(1, db.queryForObject(
                    "SELECT count(*) FROM record WHERE id=? AND user_id=? AND deleted_at IS NOT NULL",
                    Integer.class, UUID.fromString(id), owner));
        } finally {
            db.update("DELETE FROM record WHERE user_id=?", owner);
            db.update("DELETE FROM app_user WHERE id=?", owner);
        }
    }

    @Test void concurrentFirstSignInsResolveToTheSameAccount() throws Exception {
        String subject = UUID.randomUUID().toString();
        var ready = new CountDownLatch(2);
        var start = new CountDownLatch(1);
        var workers = Executors.newFixedThreadPool(2);
        java.util.concurrent.Callable<String> signIn = () -> {
            ready.countDown();
            if (!start.await(10, TimeUnit.SECONDS)) throw new AssertionError("Sign-in did not start");
            return identities.resolve(subject);
        };
        try {
            var first = workers.submit(signIn);
            var second = workers.submit(signIn);
            assertTrue(ready.await(10, TimeUnit.SECONDS));
            start.countDown();

            String userId = first.get(10, TimeUnit.SECONDS);
            assertEquals(userId, second.get(10, TimeUnit.SECONDS));
            assertEquals(userId, db.queryForObject(
                    "SELECT user_id FROM social_identity WHERE provider='google' AND subject=?", String.class, subject));
        } finally {
            workers.shutdownNow();
            assertTrue(workers.awaitTermination(15, TimeUnit.SECONDS));
            var owners = db.queryForList(
                    "SELECT user_id FROM social_identity WHERE provider='google' AND subject=?", String.class, subject);
            db.update("DELETE FROM social_identity WHERE provider='google' AND subject=?", subject);
            for (String owner : owners) db.update("DELETE FROM app_user WHERE id=?", owner);
        }
    }

    @Test void profileSaveCreatesAndReusesActiveEpic() throws Exception {
        String owner = UUID.randomUUID().toString();
        var loggedIn = oidcLogin().oidcUser(SecurityTest.user(owner));
        try {
            for (String name : java.util.List.of("Initial", "Updated")) {
                mvc.perform(put("/api/v1/users/me/profile").with(loggedIn).with(csrf())
                        .contentType("application/json").content(json.writeValueAsString(java.util.Map.of(
                                "displayName", name, "useCase", "LEARNING", "interests", java.util.List.of("Spring")))))
                        .andExpect(status().isOk()).andExpect(jsonPath("$.displayName").value(name))
                        .andExpect(jsonPath("$.interests[0]").value("Spring"))
                        .andExpect(jsonPath("$.onboardingCompleted").value(true));
            }
            UUID id = db.queryForObject("SELECT id FROM epic WHERE user_id=?", UUID.class, owner);
            mvc.perform(get("/api/v1/epics/active").with(loggedIn))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(id.toString()))
                    .andExpect(jsonPath("$.useCase").value("LEARNING"));
        } finally {
            db.update("DELETE FROM epic WHERE user_id=?", owner);
            db.update("DELETE FROM user_profile WHERE user_id=?", owner);
            db.update("DELETE FROM app_user WHERE id=?", owner);
        }
    }

    @Test void sessionSecurityContextSurvivesDatabaseRoundTrip() {
        var session=sessions.createSession();
        var principal=SecurityTest.user("session-user");
        session.setAttribute("SPRING_SECURITY_CONTEXT",new SecurityContextImpl(
            new OAuth2AuthenticationToken(principal,principal.getAuthorities(),"google")));
        sessions.save(session);
        try {
            var restored=sessions.findById(session.getId());
            assertNotNull(restored);
            SecurityContextImpl context=restored.getAttribute("SPRING_SECURITY_CONTEXT");
            assertEquals("session-user",context.getAuthentication().getName());
        } finally { sessions.deleteById(session.getId()); }
        assertNull(sessions.findById(session.getId()));
    }
}

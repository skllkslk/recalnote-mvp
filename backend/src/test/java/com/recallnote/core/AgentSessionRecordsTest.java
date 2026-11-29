package com.recallnote.core;

import com.recallnote.core.epic.application.EpicService;
import com.recallnote.core.identity.application.UserProfileService;

import com.recallnote.core.record.application.RecordService;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

class AgentSessionRecordsTest {
    private final EpicService epics = org.mockito.Mockito.mock(EpicService.class);
    private final UserProfileService profiles = org.mockito.Mockito.mock(UserProfileService.class);
    private final RecordService records = mock(RecordService.class);
    private final JdbcTemplate db=mock(JdbcTemplate.class);
    @BeforeEach void user() { ApiController.CURRENT_USER.set("owner");
        when(profiles.get("owner")).thenReturn(Map.of("displayName","","occupation","","currentGoal","","experienceSummary","","interests","[]","useCase","CAREER")); }
    @AfterEach void clear() { ApiController.CURRENT_USER.remove(); }

    @Test void selectedOriginalRecordsReachAgentWithoutCreatingDuplicateRecord() throws Exception {
        UUID id=UUID.randomUUID();
        var received=new AtomicReference<String>();
        var server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/internal/v1/agent-sessions/interpret",exchange -> {
            received.set(new String(exchange.getRequestBody().readAllBytes(),StandardCharsets.UTF_8));
            byte[] response="{\"state\":\"NEEDS_INPUT\",\"cards\":[]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200,response.length);
            exchange.getResponseBody().write(response);
            exchange.close();
        });
        server.start();
        try {
            when(records.get(eq(id),eq("owner")))
                .thenReturn(Map.of("id",id,"title","Imported page","contentMarkdown","Original text","version",3,"tags",List.of("project:Twin")));
            when(epics.active("owner", "CAREER")).thenReturn(Map.of("id",UUID.randomUUID(),"title","Career"));
            when(db.queryForMap(contains("FROM agent_session"),any(UUID.class),eq("owner")))
                .thenReturn(new HashMap<>(Map.of("id",UUID.randomUUID(),"useCase","CAREER","state","NEEDS_INPUT","cards","[]")));
            var api=new ApiController(db,"http://127.0.0.1:"+server.getAddress().getPort(),"key",records,epics,profiles);
            api.createAgentSession(Map.of("useCase","CAREER","recordIds",List.of(id.toString(),id.toString())));
            var payload=new ObjectMapper().readTree(received.get());
            assertEquals(1,payload.get("records").size());
            assertEquals(id.toString(),payload.get("records").get(0).get("id").asText());
            assertEquals("Original text",payload.get("records").get(0).get("contentMarkdown").asText());
            assertTrue(payload.get("records").get(0).get("tags").isArray());
            assertEquals("project:Twin",payload.get("records").get(0).get("tags").get(0).asText());
            verify(records,never()).create(any(), anyString(), anyString(), anyString(), anyString());
        } finally { server.stop(0); }
    }

    @Test void missingOrUnownedRecordIsRejectedBeforeAnyWrite() {
        UUID id=UUID.randomUUID();
        when(records.get(eq(id),eq("owner")))
            .thenThrow(new EmptyResultDataAccessException(1));
        var api=new ApiController(db,"http://localhost:1","key",records,epics,profiles);
        assertThrows(ApiController.NotFoundException.class,()->api.createAgentSession(Map.of("recordIds",List.of(id.toString()))));
        verify(db,never()).update(anyString(),any(Object[].class));
    }

    @Test void emptyInputAndOversizedSelectionAreRejected() {
        var api=new ApiController(db,"http://localhost:1","key",records,epics,profiles);
        assertEquals(400,assertThrows(ResponseStatusException.class,()->api.createAgentSession(Map.of())).getStatusCode().value());
        assertEquals(400,assertThrows(ResponseStatusException.class,()->api.createAgentSession(Map.of("recordIds",Collections.nCopies(21,UUID.randomUUID().toString())))).getStatusCode().value());
        verifyNoInteractions(db);
    }

    @Test void legacyGenerationCannotBypassNpcConfirmation() {
        var api=new ApiController(db,"http://localhost:1","key",records,epics,profiles);
        assertEquals(410,assertThrows(ResponseStatusException.class,()->api.generate(Map.of("epicId",UUID.randomUUID().toString()))).getStatusCode().value());
        verifyNoInteractions(db);
    }

    private static class TestAgent implements AutoCloseable {
        final HttpServer server;
        final AtomicReference<String> received=new AtomicReference<>();
        final AtomicReference<String> generation=new AtomicReference<>();
        TestAgent() throws Exception {
            server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
            server.createContext("/internal/v1/agent-sessions/interpret",exchange -> {
                received.set(new String(exchange.getRequestBody().readAllBytes(),StandardCharsets.UTF_8));
                byte[] response="{\"state\":\"NEEDS_INPUT\",\"cards\":[]}".getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(200,response.length); exchange.getResponseBody().write(response); exchange.close();
            });
            server.createContext("/internal/v1/quest-proposals/generate",exchange -> {
                generation.set(new String(exchange.getRequestBody().readAllBytes(),StandardCharsets.UTF_8));
                byte[] response="{\"proposals\":[],\"recordSummary\":\"Key facts\"}".getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(200,response.length); exchange.getResponseBody().write(response); exchange.close();
            });
            server.start();
        }
        String url() { return "http://127.0.0.1:"+server.getAddress().getPort(); }
        public void close() { server.stop(0); }
    }

    @Test void initialFreeTextIsAttachedAsSupplementInsteadOfCompetingProject() throws Exception {
        UUID original=UUID.randomUUID();
        when(records.get(any(UUID.class),eq("owner")))
            .thenAnswer(call -> Map.of("id",call.getArgument(0),"title","Record","contentMarkdown","Content","version",1));
        when(epics.active("owner", "CAREER")).thenReturn(Map.of("id",UUID.randomUUID(),"title","Career"));
        when(db.queryForMap(contains("FROM agent_session"),any(UUID.class),eq("owner")))
            .thenReturn(new HashMap<>(Map.of("id",UUID.randomUUID(),"useCase","CAREER","state","NEEDS_INPUT","cards","[]")));
        try(var agent=new TestAgent()) {
            new ApiController(db,agent.url(),"key",records,epics,profiles).createAgentSession(Map.of("useCase","CAREER","recordIds",List.of(original.toString()),"contentMarkdown","Extra context"));
            var payload=new ObjectMapper().readTree(agent.received.get());
            assertEquals(1,payload.get("records").size());
            assertEquals(original.toString(),payload.get("records").get(0).get("id").asText());
            assertEquals(1,payload.get("supplementRecords").size());
            assertNotEquals(original.toString(),payload.get("supplementRecords").get(0).get("id").asText());
        }
    }

    @Test void roleAndSupplementationGenerateImmediatelyWhileReplacementResetsSources() throws Exception {
        for(String cardId:List.of("role","additional-context","replacement-context")) {
            UUID sessionId=UUID.randomUUID(), original=UUID.randomUUID(), epicId=UUID.randomUUID(), proposalId=UUID.randomUUID();
            var mapper=new ObjectMapper();
            String context=mapper.writeValueAsString(Map.of("recordIds",List.of(original.toString()),"candidateRecordIds",List.of(original.toString()),"answers",
                    cardId.equals("role")?Map.of():Map.of("role","debug","facts-check","edit")));
            String cards=mapper.writeValueAsString(List.of(Map.of("id",cardId,"options",List.of())));
            when(db.queryForList(contains("FOR UPDATE"),eq(sessionId),eq("owner"))).thenReturn(List.of(Map.of("id",sessionId)));
            when(db.queryForMap(contains("FROM agent_session"),eq(sessionId),eq("owner")))
                .thenReturn(new HashMap<>(Map.of("id",sessionId,"state","NEEDS_INPUT","useCase","CAREER","context",context,"cards",cards)));
            when(epics.active("owner", "CAREER")).thenReturn(Map.of("id",epicId,"title","Career"));
            when(epics.activeById(epicId, "owner"))
                .thenReturn(Map.of("title","Career","completionCriteria","Draft","useCase","CAREER"));
            when(db.queryForList(contains("FROM quest_proposal WHERE run_id"),any(UUID.class)))
                .thenReturn(List.of(new HashMap<>(Map.of("id",proposalId,"title","Draft","steps","[]"))));
            when(records.get(any(UUID.class),eq("owner")))
                .thenAnswer(call -> Map.of("id",call.getArgument(0),"title","Record","contentMarkdown","Content","version",1));
            try(var agent=new TestAgent()) {
                new ApiController(db,agent.url(),"key",records,epics,profiles).agentTurn(sessionId,Map.of("cardId",cardId,"value","Corrected facts"));
                var saved=org.mockito.ArgumentCaptor.forClass(String.class);
                if(!cardId.equals("replacement-context")) {
                    var review=org.mockito.ArgumentCaptor.forClass(String.class);
                    verify(db).update(startsWith("UPDATE agent_session SET state='PROPOSAL_PENDING'"),saved.capture(),eq(proposalId),review.capture(),eq(sessionId),eq("owner"));
                    assertEquals("Key facts",mapper.readTree(review.getValue()).get(0).get("recordSummary").asText());
                } else {
                    verify(db).update(startsWith("UPDATE agent_session SET state=?,context_json="),eq("NEEDS_INPUT"),saved.capture(),anyString(),eq(sessionId),eq("owner"));
                }
                var stored=mapper.readTree(saved.getValue());
                assertFalse(stored.get("answers").has("facts-check"));
                assertFalse(stored.get("answers").has("source-check"));
                if(!cardId.equals("replacement-context")) {
                    int recordCount=cardId.equals("additional-context")?2:1;
                    assertEquals(recordCount,stored.get("recordIds").size());
                    assertEquals(original.toString(),stored.get("recordIds").get(0).asText());
                    assertEquals(original.toString(),stored.get("candidateRecordIds").get(0).asText());
                    assertTrue(stored.get("answers").has("role"));
                    assertEquals(recordCount,mapper.readTree(agent.generation.get()).get("records").size());
                } else {
                    assertEquals(1,stored.get("recordIds").size());
                    assertNotEquals(original.toString(),stored.get("recordIds").get(0).asText());
                    assertEquals(0,stored.get("answers").size());
                }
            }
        }
    }

    @Test void projectSelectionNarrowsGenerationScopeAndClearsOldConfirmations() throws Exception {
        UUID sessionId=UUID.randomUUID(), first=UUID.randomUUID(), second=UUID.randomUUID();
        var mapper=new ObjectMapper();
        var candidates=List.of(first.toString(),second.toString());
        String context=mapper.writeValueAsString(Map.of("recordIds",candidates,"answers",Map.of("role","debug","facts-check","confirm","source-check","confirm")));
        String cards=mapper.writeValueAsString(List.of(Map.of("id","project-selection","options",List.of(Map.of("id",first.toString())))));
        when(db.queryForList(contains("FOR UPDATE"),eq(sessionId),eq("owner"))).thenReturn(List.of(Map.of("id",sessionId)));
        when(db.queryForMap(contains("FROM agent_session"),eq(sessionId),eq("owner")))
            .thenReturn(new HashMap<>(Map.of("id",sessionId,"state","NEEDS_INPUT","useCase","CAREER","context",context,"cards",cards)));
        when(epics.active("owner", "CAREER")).thenReturn(Map.of("id",UUID.randomUUID(),"title","Career"));
        for(UUID id:List.of(first,second)) when(records.get(eq(id),eq("owner")))
            .thenReturn(Map.of("id",id,"title","Record","contentMarkdown","Body","version",1));
        var received=new AtomicReference<String>();
        var server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/internal/v1/agent-sessions/interpret",exchange -> {
            received.set(new String(exchange.getRequestBody().readAllBytes(),StandardCharsets.UTF_8));
            byte[] response="{\"state\":\"NEEDS_INPUT\",\"cards\":[]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200,response.length);
            exchange.getResponseBody().write(response);
            exchange.close();
        });
        server.start();
        try {
            var api=new ApiController(db,"http://127.0.0.1:"+server.getAddress().getPort(),"key",records,epics,profiles);
            var rejected=assertThrows(ResponseStatusException.class,()->api.agentTurn(sessionId,Map.of("cardId","project-selection","value",second.toString())));
            assertEquals(400,rejected.getStatusCode().value());
            api.agentTurn(sessionId,Map.of("cardId","project-selection","value",first.toString()));
            var saved=org.mockito.ArgumentCaptor.forClass(String.class);
            verify(db).update(startsWith("UPDATE agent_session SET state=?,context_json="),eq("NEEDS_INPUT"),saved.capture(),anyString(),eq(sessionId),eq("owner"));
            var stored=mapper.readTree(saved.getValue());
            assertEquals(1,stored.get("recordIds").size());
            assertEquals(first.toString(),stored.get("recordIds").get(0).asText());
            assertEquals(2,stored.get("candidateRecordIds").size());
            assertEquals(1,stored.get("answers").size());
            assertEquals(first.toString(),stored.get("answers").get("project-selection").asText());
            assertEquals(2,mapper.readTree(received.get()).get("records").size());
            verify(db,never()).update(startsWith("INSERT INTO agent_run"),any(Object[].class));
        } finally { server.stop(0); }
    }

    @Test void selectingAllProjectsPreservesEveryCandidateAndExposesCoverageOnResume() throws Exception {
        UUID session=UUID.randomUUID(), first=UUID.randomUUID(), second=UUID.randomUUID();
        var mapper=new ObjectMapper();
        var ids=List.of(first.toString(),second.toString());
        String all=String.join(",",ids);
        String context=mapper.writeValueAsString(Map.of("recordIds",ids,"candidateRecordIds",ids,"answers",Map.of()));
        String cards=mapper.writeValueAsString(List.of(Map.of("id","project-selection","options",List.of(Map.of("id",all)))));
        when(db.queryForList(contains("FOR UPDATE"),eq(session),eq("owner"))).thenReturn(List.of(Map.of("id",session)));
        when(db.queryForMap(contains("FROM agent_session"),eq(session),eq("owner")))
            .thenAnswer(call -> new HashMap<>(Map.of("id",session,"state","NEEDS_INPUT","useCase","CAREER","context",context,"cards",cards)));
        when(epics.active("owner", "CAREER")).thenReturn(Map.of("id",UUID.randomUUID(),"title","Career"));
        when(records.get(any(UUID.class),eq("owner")))
            .thenAnswer(call -> Map.of("id",call.getArgument(0),"title","Record","contentMarkdown","Content","version",1));
        try(var agent=new TestAgent()) {
            var api=new ApiController(db,agent.url(),"key",records,epics,profiles);
            var response=api.agentTurn(session,Map.of("cardId","project-selection","value",all));
            var saved=org.mockito.ArgumentCaptor.forClass(String.class);
            verify(db).update(startsWith("UPDATE agent_session SET state=?,context_json="),eq("NEEDS_INPUT"),saved.capture(),anyString(),eq(session),eq("owner"));
            assertEquals(ids, mapper.convertValue(mapper.readTree(saved.getValue()).get("recordIds"), List.class));
            assertEquals(ids,response.get("selectedRecordIds"));
            assertEquals(ids,api.getAgentSession(session).get("selectedRecordIds"));
        }
    }

    @Test void switchingTargetsExcludesOtherTargetsSupplementsAndRestoresOwn() throws Exception {
        UUID session=UUID.randomUUID(), first=UUID.randomUUID(), second=UUID.randomUUID(), extra=UUID.randomUUID();
        var mapper=new ObjectMapper();
        String context=mapper.writeValueAsString(Map.of("recordIds",List.of(first.toString(),extra.toString()),"candidateRecordIds",List.of(first.toString(),second.toString()),
                "supplementsByTarget",Map.of(first.toString(),List.of(extra.toString())),"answers",Map.of("project-selection",first.toString(),"role","debug")));
        String cards=mapper.writeValueAsString(List.of(Map.of("id","project-selection","options",List.of(Map.of("id",first.toString()),Map.of("id",second.toString())))));
        when(db.queryForList(contains("FOR UPDATE"),eq(session),eq("owner"))).thenReturn(List.of(Map.of("id",session)));
        when(db.queryForMap(contains("FROM agent_session"),eq(session),eq("owner")))
            .thenReturn(new HashMap<>(Map.of("id",session,"state","NEEDS_INPUT","useCase","CAREER","context",context,"cards",cards)));
        when(epics.active("owner", "CAREER")).thenReturn(Map.of("id",UUID.randomUUID(),"title","Career"));
        when(records.get(any(UUID.class),eq("owner")))
            .thenAnswer(call -> Map.of("id",call.getArgument(0),"title","Record","contentMarkdown","Content","version",1));
        try(var agent=new TestAgent()) {
            var api=new ApiController(db,agent.url(),"key",records,epics,profiles);
            api.agentTurn(session,Map.of("cardId","project-selection","value",second.toString()));
            assertEquals(0,mapper.readTree(agent.received.get()).get("supplementRecords").size());
            api.agentTurn(session,Map.of("cardId","project-selection","value",first.toString()));
            assertEquals(extra.toString(),mapper.readTree(agent.received.get()).get("supplementRecords").get(0).get("id").asText());
            var saved=org.mockito.ArgumentCaptor.forClass(String.class);
            verify(db,times(2)).update(startsWith("UPDATE agent_session SET state=?,context_json="),eq("NEEDS_INPUT"),saved.capture(),anyString(),eq(session),eq("owner"));
            assertEquals(List.of(second.toString()),mapper.readValue(saved.getAllValues().get(0),Map.class).get("recordIds"));
            assertEquals(List.of(first.toString(),extra.toString()),mapper.readValue(saved.getAllValues().get(1),Map.class).get("recordIds"));
        }
    }
}

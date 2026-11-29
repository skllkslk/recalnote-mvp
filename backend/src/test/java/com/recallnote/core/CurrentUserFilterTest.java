package com.recallnote.core;

import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.assertEquals;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.Test;
import com.recallnote.core.identity.persistence.IdentityStore;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class CurrentUserFilterTest {
    private final IdentityStore identities = mock(IdentityStore.class);
    private final FilterChain chain = mock(FilterChain.class);

    @Test
    void readinessDoesNotRequireAuthenticationWhenDevUserDisabled() throws Exception {
        CurrentUserFilter filter = new CurrentUserFilter(false, "dev-user-001", identities);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/actuator/health/readiness");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, chain);

        assertEquals(200, response.getStatus());
        verify(chain).doFilter(request, response);
        verifyNoInteractions(identities);
    }

    @Test
    void apiRequestStillRequiresAuthenticationWhenDevUserDisabled() throws Exception {
        CurrentUserFilter filter = new CurrentUserFilter(false, "dev-user-001", identities);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/records");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, chain);

        assertEquals(401, response.getStatus());
        verifyNoInteractions(chain, identities);
    }

    @Test
    void apiRequestUsesDevUserWhenEnabled() throws Exception {
        CurrentUserFilter filter = new CurrentUserFilter(true, "dev-user-001", identities);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/records");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, chain);

        assertEquals(200, response.getStatus());
        verify(identities).ensureUser("dev-user-001");
        verify(chain).doFilter(request, response);
    }

    @Test
    void apiRequestRejectsForgedHeaderWhenDevUserDisabled() throws Exception {
        CurrentUserFilter filter = new CurrentUserFilter(false, "dev-user-001", identities);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/records");
        request.addHeader("X-Authenticated-User", "user-123");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, chain);

        assertEquals(401, response.getStatus());
        verifyNoInteractions(identities, chain);
    }
}

package com.recallnote.core;

import java.io.IOException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.core.annotation.Order;
import org.springframework.core.Ordered;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import com.recallnote.core.identity.persistence.IdentityStore;
import org.springframework.web.filter.OncePerRequestFilter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
@Order(Ordered.LOWEST_PRECEDENCE - 10)
public class CurrentUserFilter extends OncePerRequestFilter {
    public static String authenticatedUserId() { return ApiController.CURRENT_USER.get(); }

    private final boolean devEnabled;
    private final String devUserId;
    private final IdentityStore identities;
    public CurrentUserFilter(@Value("${app.dev-user-enabled:false}") boolean devEnabled,
                             @Value("${app.dev-user-id:dev-user-001}") String devUserId, IdentityStore identities) {
        this.devEnabled=devEnabled; this.devUserId=devUserId; this.identities=identities;
    }
    @Override protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        return !path.startsWith("/api/v1/");
    }
    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        String user = devEnabled ? devUserId : authentication != null && authentication.getPrincipal() instanceof OidcUser oidc
                ? oidc.getName() : null;
        if (user==null || user.isBlank()) { response.sendError(HttpStatus.UNAUTHORIZED.value(), "Authentication required"); return; }
        try { identities.ensureUser(user); ApiController.CURRENT_USER.set(user); chain.doFilter(request,response); }
        finally { ApiController.CURRENT_USER.remove(); }
    }
}

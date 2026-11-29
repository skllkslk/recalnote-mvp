package com.recallnote.core.identity.application;

import com.recallnote.core.identity.domain.SocialIdentity;
import com.recallnote.core.identity.persistence.IdentityStore;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SocialIdentityService {
    private final IdentityStore identities;

    public SocialIdentityService(IdentityStore identities) {
        this.identities = identities;
    }

    @Transactional
    public String resolve(String subject) {
        // Serialize first sign-ins for the same identity across application instances.
        identities.lockSignIn("google", subject);
        var key = new SocialIdentity.Key("google", subject);
        return identities.find(key).map(SocialIdentity::getUserId).orElseGet(() -> {
            String id = UUID.randomUUID().toString();
            identities.add(key, id);
            return id;
        });
    }
}

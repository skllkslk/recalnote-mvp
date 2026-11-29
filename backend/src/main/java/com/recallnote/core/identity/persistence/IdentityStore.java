package com.recallnote.core.identity.persistence;

import com.recallnote.core.identity.domain.AppUser;
import com.recallnote.core.identity.domain.SocialIdentity;
import jakarta.persistence.EntityManager;
import java.util.Optional;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class IdentityStore {
    private final EntityManager entities;

    public IdentityStore(EntityManager entities) {
        this.entities = entities;
    }

    @Transactional
    public void ensureUser(String userId) {
        entities.createNativeQuery("insert into app_user(id) values (:id) on conflict do nothing")
                .setParameter("id", userId)
                .executeUpdate();
    }

    public void lockSignIn(String provider, String subject) {
        entities.createNativeQuery("select cast(pg_advisory_xact_lock(hashtextextended(:identity, 0)) as text)")
                .setParameter("identity", provider + ":" + subject)
                .getSingleResult();
    }

    public Optional<SocialIdentity> find(SocialIdentity.Key key) {
        return Optional.ofNullable(entities.find(SocialIdentity.class, key));
    }

    public void add(SocialIdentity.Key key, String userId) {
        entities.persist(new AppUser(userId));
        entities.persist(new SocialIdentity(key, userId));
    }
}

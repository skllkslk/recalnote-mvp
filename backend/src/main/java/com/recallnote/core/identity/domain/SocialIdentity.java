package com.recallnote.core.identity.domain;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.Objects;

@Entity
@Table(name = "social_identity")
public class SocialIdentity {
    @EmbeddedId private Key key;
    private String userId;

    protected SocialIdentity() {}

    public SocialIdentity(Key key, String userId) {
        this.key = key;
        this.userId = userId;
    }

    public String getUserId() {
        return userId;
    }

    @Embeddable
    public static class Key implements Serializable {
        private String provider;
        private String subject;

        protected Key() {}

        public Key(String provider, String subject) {
            this.provider = provider;
            this.subject = subject;
        }

        @Override
        public boolean equals(Object other) {
            return other instanceof Key key && provider.equals(key.provider) && subject.equals(key.subject);
        }

        @Override
        public int hashCode() {
            return Objects.hash(provider, subject);
        }
    }
}

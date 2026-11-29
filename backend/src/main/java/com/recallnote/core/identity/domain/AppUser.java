package com.recallnote.core.identity.domain;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "app_user")
public class AppUser {
    @Id private String id;

    protected AppUser() {}

    public AppUser(String id) {
        this.id = id;
    }
}

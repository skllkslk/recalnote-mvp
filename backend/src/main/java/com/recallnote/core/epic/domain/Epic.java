package com.recallnote.core.epic.domain;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Entity
public class Epic {
    @Id private UUID id;
    private String userId;
    private String title;
    private String completionCriteria;
    private String status;
    private String useCase;
    private Instant createdAt;

    protected Epic() {}

    public Epic(String userId, String useCase, String title, String completionCriteria) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.useCase = useCase;
        this.title = title;
        this.completionCriteria = completionCriteria;
        this.status = "ACTIVE";
        this.createdAt = Instant.now();
    }

    public Map<String, Object> response() {
        return Map.of("id", id, "title", title, "completionCriteria", completionCriteria, "useCase", useCase);
    }
}

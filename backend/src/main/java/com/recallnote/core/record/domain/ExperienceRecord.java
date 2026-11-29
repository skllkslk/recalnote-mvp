package com.recallnote.core.record.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "record")
public class ExperienceRecord {
    @Id private UUID id;
    @Column(name = "user_id") private String userId;
    private String title;
    private String contentMarkdown;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "tags_json", columnDefinition = "jsonb")
    private String tags;
    private String sourceType;
    private String sourcePath;
    private String sourcePageId;
    private int version;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant deletedAt;

    protected ExperienceRecord() {}

    public ExperienceRecord(UUID id, String userId, String title, String content, String tags) {
        this.id = id;
        this.userId = userId;
        this.createdAt = Instant.now();
        this.updatedAt = createdAt;
        this.title = title;
        this.contentMarkdown = content;
        this.tags = tags;
        this.version = 1;
    }

    public void edit(String title, String content, String tags) {
        this.title = title;
        this.contentMarkdown = content;
        this.tags = tags;
        this.version++;
        this.updatedAt = Instant.now();
    }

    public void delete() { this.deletedAt = Instant.now(); }

    public UUID getId() { return id; }
    public String getTitle() { return title; }
    public String getContentMarkdown() { return contentMarkdown; }
    public String getTags() { return tags; }
    public String getSourceType() { return sourceType; }
    public String getSourcePath() { return sourcePath; }
    public String getSourcePageId() { return sourcePageId; }
    public int getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
}

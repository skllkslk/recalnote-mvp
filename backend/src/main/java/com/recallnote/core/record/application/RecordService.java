package com.recallnote.core.record.application;

import com.recallnote.core.record.domain.ExperienceRecord;
import com.recallnote.core.RecordTracks;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Collection;
import java.util.Objects;
import com.recallnote.core.record.persistence.ExperienceRecordRepository;
import jakarta.persistence.EntityManager;
import java.sql.Timestamp;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RecordService {
    private final ExperienceRecordRepository records;
    private final EntityManager entities;

    public RecordService(ExperienceRecordRepository records, EntityManager entities) {
        this.records = records;
        this.entities = entities;
    }

    @Transactional
    public Map<String, Object> create(UUID id, String userId, String title, String content, String tags) {
        var record = new ExperienceRecord(id, userId, title, content, tags);
        entities.persist(record);
        // Proposal evidence still uses SQL on the same transaction and must see this record.
        entities.flush();
        return view(record);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> list(String userId) {
        return records.findByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(userId).stream().map(RecordService::view).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> get(UUID id, String userId) {
        return records.findByIdAndUserIdAndDeletedAtIsNull(id, userId).map(RecordService::view)
                .orElseThrow(() -> new EmptyResultDataAccessException(1));
    }

    @Transactional
    public Map<String, Object> edit(UUID id, String userId, String title, String content, String tags) {
        var record = lock(id, userId);
        record.edit(title, content, tags);
        return view(record);
    }

    @Transactional
    public void delete(UUID id, String userId) {
        lock(id, userId).delete();
    }

    private ExperienceRecord lock(UUID id, String userId) {
        return records.lockActive(id, userId).orElseThrow(() -> new EmptyResultDataAccessException(1));
    }

    public static List<String> stringList(Object value) {
        if (value instanceof Collection<?> values) {
            return values.stream().map(Objects::toString).map(String::trim).filter(s -> !s.isEmpty()).toList();
        }
        if (value == null || value.toString().isBlank()) return List.of();
        try { return new ObjectMapper().readValue(value.toString(), new TypeReference<List<String>>() {}); }
        catch (Exception ex) { throw new IllegalArgumentException("Invalid tags JSON", ex); }
    }

    private static Map<String, Object> view(ExperienceRecord record) {
        var result = new LinkedHashMap<String, Object>();
        result.put("id", record.getId());
        result.put("title", record.getTitle());
        result.put("contentMarkdown", record.getContentMarkdown());
        result.put("tags", stringList(record.getTags()));
        result.put("tracks", RecordTracks.classify(record.getTitle(), record.getContentMarkdown(), Objects.toString(record.getSourcePath(), "")));
        result.put("sourceType", record.getSourceType());
        result.put("sourcePath", record.getSourcePath());
        result.put("sourcePageId", record.getSourcePageId());
        result.put("version", record.getVersion());
        result.put("createdAt", Timestamp.from(record.getCreatedAt()));
        return result;
    }
}

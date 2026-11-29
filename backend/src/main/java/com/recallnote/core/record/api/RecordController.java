package com.recallnote.core.record.api;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.recallnote.core.CurrentUserFilter;
import com.recallnote.core.RecordTracks;
import com.recallnote.core.record.application.RecordService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class RecordController {
    private final RecordService recordService;
    private final ObjectMapper mapper;

    public RecordController(RecordService recordService, ObjectMapper mapper) {
        this.recordService = recordService;
        this.mapper = mapper;
    }

    @PostMapping("/records") public ResponseEntity<Map<String,Object>> create(@RequestBody Map<String,Object> body) {
        UUID id=UUID.randomUUID();
        String title = required(body, "title");
        String content = required(body, "contentMarkdown");
        String tags = json(RecordTracks.withTags(RecordService.stringList(body.get("tags")), title, content, ""));
        return ResponseEntity.status(201).body(recordService.create(id, userId(), title, content, tags));
    }

    @GetMapping("/records") public List<Map<String,Object>> records() {
        return recordService.list(userId());
    }

    @GetMapping("/records/{id}") public Map<String,Object> get(@PathVariable UUID id) { try { return recordService.get(id, userId()); } catch (EmptyResultDataAccessException ex) { throw notFound(); } }

    @PutMapping("/records/{id}") public Map<String,Object> update(@PathVariable UUID id,@RequestBody Map<String,Object> body) {
        String title = required(body, "title");
        String content = required(body, "contentMarkdown");
        String tags = json(RecordTracks.withTags(RecordService.stringList(body.get("tags")), title, content, ""));
        try { return recordService.edit(id, userId(), title, content, tags); }
        catch (EmptyResultDataAccessException ex) { throw notFound(); }
    }

    @DeleteMapping("/records/{id}") public ResponseEntity<Void> delete(@PathVariable UUID id) {
        try { recordService.delete(id, userId()); }
        catch (EmptyResultDataAccessException ex) { throw notFound(); }
        return ResponseEntity.noContent().build();
    }
    private String userId() {
        return CurrentUserFilter.authenticatedUserId();
    }

    private static String required(Map<String, Object> body, String field) {
        Object value = body.get(field);
        if (value == null || value.toString().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required");
        }
        return value.toString();
    }

    private String json(Object value) {
        try { return mapper.writeValueAsString(value); }
        catch (JsonProcessingException ex) { throw new IllegalArgumentException(ex); }
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}

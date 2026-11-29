package com.recallnote.core.record.persistence;

import jakarta.persistence.EntityManager;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
public class NotionRecordWriter {
    private final EntityManager entities;

    public NotionRecordWriter(EntityManager entities) {
        this.entities = entities;
    }

    public record Entry(String title, String content, String tags, String path, String pageId, String importKey) {}

    public int insert(String userId, List<Entry> entries) {
        // The partial unique index permits re-import after soft deletion and arbitrates concurrent imports.
        String values = String.join(",", Collections.nCopies(entries.size(), "(?,?,?,?,cast(? as jsonb),'notion',?,?,?)"));
        var query = entities.createNativeQuery("""
                INSERT INTO record(id,user_id,title,content_markdown,tags_json,source_type,source_path,source_page_id,import_key)
                VALUES
                """ + values + " ON CONFLICT (user_id,import_key) WHERE deleted_at IS NULL DO NOTHING");
        int parameter = 1;
        for (Entry entry : entries) {
            query.setParameter(parameter++, UUID.randomUUID());
            query.setParameter(parameter++, userId);
            query.setParameter(parameter++, entry.title());
            query.setParameter(parameter++, entry.content());
            query.setParameter(parameter++, entry.tags());
            query.setParameter(parameter++, entry.path());
            query.setParameter(parameter++, entry.pageId());
            query.setParameter(parameter++, entry.importKey());
        }
        return query.executeUpdate();
    }
}

package com.recallnote.core;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.List;
import com.recallnote.core.record.persistence.NotionRecordWriter;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotionImportService {
    private final NotionRecordWriter writer;
    private final ObjectMapper json;
    public NotionImportService(NotionRecordWriter writer, ObjectMapper json) { this.writer = writer; this.json = json; }

    public record Result(int totalPages, int imported, int duplicates, int csvFiles, int attachmentFiles, int emptyPages) {}

    @Transactional
    public Result importArchive(String userId, byte[] bytes, String project) {
        if (userId == null || userId.isBlank()) throw new IllegalArgumentException("로그인이 필요합니다.");
        if (project.length() > 100) throw new IllegalArgumentException("프로젝트 이름은 100자 이하로 입력해 주세요.");
        var archive = NotionZipReader.read(bytes);
        List<String> baseTags = project.isBlank() ? List.of("source:notion") : List.of("source:notion", "project:" + project.strip());
        int imported = 0;
        for (int offset = 0; offset < archive.pages().size(); offset += 100) {
            var batch = archive.pages().subList(offset, Math.min(offset + 100, archive.pages().size()));
            var entries = new ArrayList<NotionRecordWriter.Entry>();
            for (var page : batch) {
                String tags;
                try { tags = json.writeValueAsString(RecordTracks.withTags(baseTags, page.title(), page.content(), page.path())); }
                catch (JsonProcessingException error) { throw new IllegalStateException(error); }
                entries.add(new NotionRecordWriter.Entry(page.title(), page.content(), tags, page.path(), page.pageId(), page.importKey()));
            }
            imported += writer.insert(userId, entries);
        }
        return new Result(archive.pages().size(), imported, archive.pages().size() - imported,
                archive.csvFiles(), archive.attachmentFiles(), archive.emptyPages());
    }
}

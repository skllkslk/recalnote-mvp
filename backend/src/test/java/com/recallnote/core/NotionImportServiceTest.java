package com.recallnote.core;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.Captor;
import org.mockito.ArgumentCaptor;
import org.mockito.junit.jupiter.MockitoExtension;
import org.junit.jupiter.api.extension.ExtendWith;
import java.util.List;
import com.recallnote.core.record.persistence.NotionRecordWriter;

@ExtendWith(MockitoExtension.class)
class NotionImportServiceTest {
    @Captor ArgumentCaptor<List<NotionRecordWriter.Entry>> arguments;
    private final NotionRecordWriter writer = mock(NotionRecordWriter.class);
    private final NotionImportService service = new NotionImportService(writer, new ObjectMapper());

    @Test void batchesPagesAndReportsActualInsertCountWithAuthenticatedOwnerAndProvenance() throws Exception {
        var entries = new LinkedHashMap<String,byte[]>();
        for (int i = 0; i < 102; i++) entries.put("page-" + i + ".md", NotionZipReaderTest.text("# 회고 " + i));
        when(writer.insert(anyString(), anyList())).thenReturn(99, 1);
        var result = service.importArchive("owner-a", NotionZipReaderTest.zip(entries), "  프로젝트  ");
        assertEquals(102, result.totalPages());
        assertEquals(100, result.imported());
        assertEquals(2, result.duplicates());
        verify(writer, times(2)).insert(eq("owner-a"), arguments.capture());
        assertEquals(100, arguments.getAllValues().get(0).size());
        assertEquals(2, arguments.getAllValues().get(1).size());
        for (var entry : arguments.getAllValues().get(0)) {
            var tags = new ObjectMapper().readTree(entry.tags());
            assertEquals("source:notion", tags.get(0).asText());
            assertEquals("project:프로젝트", tags.get(1).asText());
            assertTrue(entry.tags().contains("track:기획·협업"));
            assertTrue(entry.path().endsWith(".md"));
            assertEquals(64, entry.importKey().length());
        }
    }

    @Test void differentPagesPersistTheirOwnTracksWithoutInventingProjects() throws Exception {
        var entries = new LinkedHashMap<String,byte[]>();
        entries.put("rag.md", NotionZipReaderTest.text("# RAG\nEmbedding retrieval"));
        entries.put("ui.md", NotionZipReaderTest.text("# React\nCSS 화면"));
        when(writer.insert(anyString(), anyList())).thenReturn(2);
        service.importArchive("owner", NotionZipReaderTest.zip(entries), "");
        verify(writer).insert(eq("owner"), arguments.capture());
        String allTags = arguments.getValue().get(0).tags() + " " + arguments.getValue().get(1).tags();
        assertTrue(allTags.contains("track:AI·RAG"));
        assertTrue(allTags.contains("track:프론트엔드·UI"));
        assertFalse(allTags.contains("project:"));
    }

    @Test void validatesWholeArchiveBeforeWritingAnyPage() throws Exception {
        var entries = new LinkedHashMap<String,byte[]>();
        entries.put("valid.md", NotionZipReaderTest.text("# Good"));
        entries.put("../unsafe.md", NotionZipReaderTest.text("# Bad"));
        assertThrows(IllegalArgumentException.class, () -> service.importArchive("owner-a", NotionZipReaderTest.zip(entries), ""));
        assertThrows(IllegalArgumentException.class, () -> service.importArchive(null, new byte[0], ""));
        assertThrows(IllegalArgumentException.class, () -> service.importArchive("owner-a", new byte[0], "x".repeat(101)));
        verifyNoInteractions(writer);
    }

    @Test void persistenceFailuresAreNotReportedAsSuccessfulImports() throws Exception {
        when(writer.insert(anyString(), anyList())).thenThrow(new org.springframework.dao.DataAccessResourceFailureException("unavailable"));
        assertThrows(org.springframework.dao.DataAccessException.class, () -> service.importArchive("owner-a",
                NotionZipReaderTest.zip(Map.of("page.md", NotionZipReaderTest.text("# Page"))), ""));
    }
}

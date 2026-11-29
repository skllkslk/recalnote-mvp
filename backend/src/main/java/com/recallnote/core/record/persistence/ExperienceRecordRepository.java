package com.recallnote.core.record.persistence;

import com.recallnote.core.record.domain.ExperienceRecord;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface ExperienceRecordRepository extends JpaRepository<ExperienceRecord, UUID> {
    List<ExperienceRecord> findByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(String userId);

    Optional<ExperienceRecord> findByIdAndUserIdAndDeletedAtIsNull(UUID id, String userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ExperienceRecord r where r.id = :id and r.userId = :userId and r.deletedAt is null")
    Optional<ExperienceRecord> lockActive(UUID id, String userId);
}

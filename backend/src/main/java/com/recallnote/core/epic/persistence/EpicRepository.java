package com.recallnote.core.epic.persistence;

import com.recallnote.core.epic.domain.Epic;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EpicRepository extends JpaRepository<Epic, UUID> {
    Optional<Epic> findFirstByUserIdAndStatusAndUseCaseOrderByCreatedAtAsc(String userId, String status, String useCase);
    Optional<Epic> findByIdAndUserIdAndStatus(UUID id, String userId, String status);
}

package com.recallnote.core.epic.application;

import com.recallnote.core.epic.domain.Epic;
import com.recallnote.core.epic.persistence.EpicRepository;
import jakarta.persistence.EntityManager;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EpicService {
    private final EpicRepository epics;
    private final EntityManager entities;

    public EpicService(EpicRepository epics, EntityManager entities) {
        this.epics = epics;
        this.entities = entities;
    }

    @Transactional
    public Map<String, Object> active(String userId, String useCase) {
        return epics.findFirstByUserIdAndStatusAndUseCaseOrderByCreatedAtAsc(userId, "ACTIVE", useCase)
                .orElseGet(() -> create(userId, useCase)).response();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> activeById(UUID id, String userId) {
        return epics.findByIdAndUserIdAndStatus(id, userId, "ACTIVE").map(Epic::response)
                .orElseThrow(() -> new EmptyResultDataAccessException(1));
    }

    private Epic create(String userId, String useCase) {
        boolean learning = "LEARNING".equals(useCase);
        String title = learning ? "개인 학습 로드맵 생성" : "경력기술서 초안 완성";
        String criteria = learning
                ? "학습 목표와 현재 수준에 맞는 실행 가능한 학습 단계를 정리한다."
                : "프로젝트별 역할, 문제 해결 과정, 실행한 행동과 검증 가능한 성과를 원본 경험 기록에 근거해 경력기술서 초안으로 정리한다.";

        Epic epic = new Epic(userId, useCase, title, criteria);
        entities.persist(epic);
        // Legacy agent session and run inserts reference the epic inside the same transaction.
        entities.flush();
        return epic;
    }
}

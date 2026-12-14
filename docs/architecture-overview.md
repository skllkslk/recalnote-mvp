# RecallNote 구조 한눈에 보기

> 코드를 처음 읽는 사람을 위한 정리 문서입니다. 기준: 브랜치 `feature/null-city-alley`, Flyway V1~V9.

## 1. 전체 아키텍처

```mermaid
flowchart LR
  B[브라우저<br/>Next.js 클라이언트] -->|/api/v1/*, /auth/*| F[frontend<br/>Next.js 프록시 :3000]
  F -->|API_BASE_URL| C[core-api<br/>Spring Boot :8080]
  C -->|JDBC + Flyway| D[(PostgreSQL 16)]
  C -->|X-Internal-Api-Key| A[agent-api<br/>FastAPI :8000]
  A -->|AGENT_MODE| L[mock / OpenAI / Gemini]
  G[Google OAuth] --> C
```

| 구성 요소 | 위치 | 역할 |
|---|---|---|
| frontend | `frontend/` | Next.js(App Router) + Tailwind v4. 화면 전체가 `src/app/page.tsx` 한 컴포넌트. `/api/v1/*`, `/auth/*`를 Spring 으로 프록시 |
| core-api | `backend/` | Spring Boot. 인증(Google OAuth 세션), 기록/목표/결과물 CRUD, Notion ZIP 가져오기, agent 호출 |
| agent-api | `agent/` | FastAPI. 내부 전용(`X-Internal-Api-Key`). NPC 대화 해석과 결과물 초안 생성. `AGENT_MODE=mock`이면 LLM 없이 동작 |
| postgres | `compose.yaml` | 단일 DB. 마이그레이션은 `backend/src/main/resources/db/migration/V*.sql` |
| Null City | `frontend/src/game/nullcity/` | Phaser 게임. 기록 목록과 프로필을 props 로 받고, 기록 저장은 `onSaveRecall` 콜백으로 앱에 위임 |

핵심 원칙: **브라우저는 agent 를 직접 호출하지 않습니다.** 항상 core-api 가 중간에서 사용자 인증, 기록 소유권, 근거(evidence) 검증을 한 뒤 agent 를 부릅니다.

## 2. 용어 정리 (코드 ↔ 화면)

| 코드/DB 용어 | 화면 용어 | 설명 |
|---|---|---|
| `epic` | **목표** | 사용자가 만들고 싶은 결과의 종류. `use_case`가 `CAREER`(경력기술서) / `LEARNING`(학습 로드맵). 화면에서는 "Epic" 문구를 "목표"로 바꿨고 API/DB 이름은 그대로 |
| `user_profile.current_goal` | 나의 목표(자유 입력) | 온보딩 3단계에서 입력하는 "다음 타깃" |
| `record` | 기록 / 경험 | 사용자의 원본 Markdown. 수정하면 `version`이 올라가고 삭제는 `deleted_at` 소프트 삭제 |
| `agent_session` | NPC 대화 | 카드 기반 대화 상태 |
| `quest_proposal` | 결과물 제안 | AI 가 만든 초안(검토 대기) |
| `quest` | 저장한 결과물 | 사용자가 검토 후 수락한 결과 |
| evidence | 원본 근거 | 제안/결과물이 인용한 기록 구절. 기록 id, 버전, 발췌문으로 저장 |
| track | 추천 트랙 | 기록 제목·본문·Notion 경로 키워드로 **자동 계산**(`RecordTracks.java`). DB 컬럼 없음 |

## 3. 데이터 테이블 (ER)

```mermaid
erDiagram
  app_user ||--o| user_profile : has
  app_user ||--o{ social_identity : "로그인 연결"
  app_user ||--o{ epic : owns
  app_user ||--o{ record : owns
  epic ||--o{ agent_session : "목표별 대화"
  epic ||--o{ agent_run : ""
  agent_run ||--o{ quest_proposal : produces
  agent_session }o--o| quest_proposal : "proposal_id"
  quest_proposal ||--o{ proposal_evidence : cites
  quest_proposal ||--o| quest : "수락 시 1:1"
  quest ||--o{ quest_evidence : cites
  quest ||--o{ quest_event : "상태 이력"
  record ||--o{ proposal_evidence : ""
  record ||--o{ quest_evidence : ""
```

### 3.1 테이블 목록

| 테이블 | 주요 컬럼 | 비고 |
|---|---|---|
| `app_user` | `id`(varchar), `created_at` | 모든 데이터의 소유자. 개발용 `dev-user-001` 시드 |
| `social_identity` | `provider`, `subject`, `user_id` | Google 로그인 계정 ↔ `app_user` 연결. PK `(provider, subject)` (V7) |
| `user_profile` | `user_id`, `display_name`, `occupation`, `current_goal`, `experience_summary`, `interests_json`, `use_case`, `onboarding_completed` | 프로필 `PUT` 시 `onboarding_completed=true`로 올라감. 온보딩 판정 기준 |
| `epic` | `id`, `user_id`, `title`, `completion_criteria`, `status`, `use_case` | 사용자당 `CAREER`, `LEARNING` 목표 시드 |
| `record` | `id`, `user_id`, `title`, `content_markdown`, `tags_json`, `version`, `deleted_at`, `source_type`, `source_path`, `source_page_id`, `import_key` | 원본 기록. `(user_id, import_key)` 유니크로 Notion 중복 방지(V8) |
| `agent_session` | `id`, `user_id`, `epic_id`, `use_case`, `state`, `context_json`, `pending_cards_json`, `approved_context_json`, `proposal_id` | NPC 대화 상태(V5). `state`에는 `PROPOSAL_PENDING` 등이 있음 |
| `agent_run` | `id`, `user_id`, `epic_id`, `status`, `error_code` | 초안 생성 1회의 실행 기록 |
| `quest_proposal` | `id`, `run_id`, `epic_id`, `title`, `description`, `steps_json`, `completion_criteria`, `result_markdown`, `rationale`, `status`, `decision_reason` | `status`: `PENDING` → 수락/거절 |
| `proposal_evidence` | `id`, `proposal_id`, `record_id`, `record_version`, `excerpt` | 같은 기록의 서로 다른 구절을 모두 보존(V9) |
| `quest` | `id`, `epic_id`, `source_proposal_id`(UNIQUE), `title`, `description`, `steps_json`, `completion_criteria`, `result_markdown`, `status` | 수락된 결과물. 기본 상태 `TODO` |
| `quest_evidence` | `id`, `quest_id`, `record_id`, `record_version`, `excerpt` | 수락 시 제안 근거를 복사 |
| `quest_event` | `quest_id`, `event_type`, `old_status`, `new_status` | 결과물 상태 변경 이력 |
| `SPRING_SESSION`, `SPRING_SESSION_ATTRIBUTES` | Spring Session 표준 | 로그인 세션 저장(V7) |

### 3.2 마이그레이션 이력

| 버전 | 내용 |
|---|---|
| V1 | 초기 스키마: 사용자, 프로필, epic, record, agent_run, 제안/결과물/근거/이벤트 |
| V2 | 제안·결과물에 `steps_json`, `completion_criteria` 추가 |
| V3 | 경력기술서 목표 문구 시드 갱신 |
| V4 | 프로필 확장: `display_name`, `current_goal`, `experience_summary` |
| V5 | `use_case`(프로필·epic), 학습 로드맵 목표, `agent_session` 테이블 |
| V6 | `onboarding_completed`, `result_markdown`(제안·결과물) |
| V7 | `social_identity`, Spring Session 테이블 |
| V8 | Notion 가져오기용 `record.source_*`, `import_key` |
| V9 | 근거 테이블 PK 를 `id`로 변경, 구절 단위 보존, `quest_evidence.excerpt` |

## 4. API 목록 (core-api, 모두 `/api/v1` 아래)

| 영역 | 엔드포인트 |
|---|---|
| 인증 | `GET /auth/csrf`, `GET /users/me`, Google OAuth(`/oauth2/authorization/google`) |
| 프로필/목표 | `GET /users/me/profile`, `PUT /users/me/profile`, `GET /epics/active` |
| 기록 | `GET·POST /records`, `GET·PUT·DELETE /records/{id}` |
| 가져오기 | `POST /imports/notion` (multipart ZIP, 10 MiB 이하) |
| NPC 대화 | `POST /agent-sessions`, `GET /agent-sessions/{id}`, `GET /agent-sessions/latest`, `POST …/turns`, `POST …/approve`, `POST …/reject` |
| 제안/결과물 | `GET /quest-proposals`, `GET /quest-proposals/{id}`, `POST …/decisions`, `GET /quests`, `POST /agent/quest-proposals` |

agent 내부 API(외부 비공개): `POST /internal/v1/agent-sessions/interpret`, `POST /internal/v1/quest-proposals/generate`, `GET /health/live|ready`.

## 5. 핵심 흐름

### 5.1 첫 로그인 → 온보딩
```mermaid
sequenceDiagram
  participant U as 사용자
  participant FE as page.tsx
  participant API as core-api
  U->>FE: 접속
  FE->>API: GET /users/me
  alt 401
    FE-->>U: 로그인 화면(Google)
  else 로그인됨
    FE->>API: GET /records, /epics/active, /quests, /users/me/profile ...
    alt onboardingCompleted=false
      FE-->>U: 온보딩(기록 올리기 → 코드네임 → 다음 타깃)
      U->>API: POST /imports/notion 또는 POST /records
      U->>API: PUT /users/me/profile (onboarding_completed=true)
    end
    FE-->>U: 홈 / 처음 진입 화면
  end
```

### 5.2 기록 → 결과물
```mermaid
sequenceDiagram
  participant FE as 프론트
  participant API as core-api
  participant AG as agent-api
  participant DB as PostgreSQL
  FE->>API: POST /agent-sessions (recordIds, 자유 입력)
  API->>DB: 기록 소유권 확인, agent_session 생성
  API->>AG: interpret (질문 카드 생성)
  AG-->>API: 카드
  FE->>API: POST …/turns (카드 응답 반복)
  API->>AG: generate (확정된 사실과 기록)
  AG-->>API: 제안(근거 포함)
  API->>DB: 근거가 원문과 일치하는지 검증 후 quest_proposal 저장
  FE->>API: POST …/approve (편집한 Markdown)
  API->>DB: quest, quest_evidence 저장
```
근거가 원문과 맞지 않으면 `422`를 돌려주고, 화면은 "다시 시도하거나 보완" 안내를 보여줍니다.

## 6. 프론트엔드 구조

`frontend/src/app/`
| 파일 | 역할 |
|---|---|
| `page.tsx` | 앱 전체. `page` 상태값으로 화면 전환(라우터 미사용). 데이터 로딩(`refresh`), 모든 핸들러 포함 |
| `onboarding.tsx` | 첫 로그인 3단계 마법사 (기록 올리기, 코드네임, 다음 타깃) |
| `knowledge-map.tsx`, `memory-world-model.ts` | 기억 지도(프로젝트 묶음 계산) |
| `globals.css` | 전역 스타일. `:root`의 `--sg-*`가 검색 모드에서 가져온 디자인 토큰 |
| `api/v1/[...path]/route.ts`, `auth/[...path]/route.ts` | Spring 프록시 |

`page` 상태값: `launch`, `onboarding`, `home`, `search`, `archive`, `import`, `profile`, `agent`, `quests`, `studio`, `learning`, `world`, `nullcity`.

주의할 점
- `page.tsx`가 약 700줄로 모든 화면을 담고 있어서 커졌습니다. 다음 리팩터링 후보는 화면별 컴포넌트 분리입니다(`search`, `archive`, `agent`가 우선).
- 기록 저장/수정 후에는 `refresh()`로 목록 전체를 다시 불러옵니다.
- 백엔드 컨트롤러는 DTO 없이 `Map<String,Object>`를 주고받는 곳이 많아, 필드 이름은 코드를 직접 보고 확인해야 합니다.

## 7. 로컬 실행 / 환경 변수

`compose.yaml`이 postgres, agent-api, core-api 를 띄웁니다. 프론트는 `pnpm dev`(:3000).
필수: `POSTGRES_PASSWORD`, `DB_PASSWORD`, `INTERNAL_API_KEY`.
선택: `AGENT_MODE`(`mock` 기본), `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID/SECRET`.
`DEV_USER_ENABLED=true`는 `local` 프로파일에서만 허용되며 로그인 없이 `dev-user-001`로 동작합니다. 자세한 절차는 `docs/local-development.md`.

## 8. 관련 문서
`docs/notion-import.md`, `docs/agent-quest-contract.md`, `docs/interactive-agent-ux-design-v0.1.md`, `docs/multi-source-tracks.md`, `docs/social-login.md`, `docs/result-quality-evaluation.md`

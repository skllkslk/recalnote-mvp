import type { GameRecord } from "./bridge"
import type { RecallEntry } from "./dive"
import type { InterviewProfile } from "./interview"

export const CLINIC_TAG = "null-city-clinic"
export const CLINIC_FROM = "clinic-from:"
/** An answer shorter than this is a vague one: the doctor asks for a concrete scene. */
export const MIN_CLINIC_ANSWER = 15

export type Area = "skill" | "communication" | "problem" | "time" | "other"
export const AREAS: { id: Area; label: string }[] = [
  { id: "skill", label: "기술 역량" },
  { id: "communication", label: "소통·협업" },
  { id: "problem", label: "문제 해결" },
  { id: "time", label: "시간·집중" },
  { id: "other", label: "기타" },
]
export type Due = "today" | "week" | "month"
export const DUES: { id: Due; label: string }[] = [
  { id: "today", label: "오늘 안에" },
  { id: "week", label: "이번 주 안에" },
  { id: "month", label: "이번 달 안에" },
]

export type QuestionId = "gap" | "cause" | "idea" | "action"
export type ClinicQuestion = { id: QuestionId; label: string; text: string }

export type ClinicStep = "intake" | "question" | "reaction" | "chart" | "saving" | "error"
export type ClinicState = {
  step: ClinicStep
  startedAt: number
  query: string
  areas: Area[]
  recordId?: string
  questions: ClinicQuestion[]
  index: number
  answers: string[]
  /** Whether the one retry for question i has been spent. */
  nudged: boolean[]
  due: Due
  savedTitle?: string
  error?: string
}

export function newClinic(now: number): ClinicState {
  return { step: "intake", startedAt: now, query: "", areas: [], questions: [], index: 0, answers: [], nudged: [], due: "week" }
}

export function isClinicRecord(record: { tags?: string[] }): boolean {
  return !!record.tags?.includes(CLINIC_TAG)
}

const areaLabel = (id: Area) => AREAS.find(area => area.id === id)?.label ?? id

function areaText(areas: Area[]): string {
  return areas.length ? areas.map(areaLabel).join("·") : "요즘 일하면서"
}

/** The four questions of a consultation, in the doctor's calm, kind voice. */
export function buildClinicQuestions(areas: Area[], record: GameRecord | undefined, profile: InterviewProfile): ClinicQuestion[] {
  const call = profile.displayName.trim() ? `${profile.displayName.trim()}님` : "환자분"
  const aboutRecord = record ? ` 「${record.title}」를 하면서 느낀 것도 좋아요.` : ""
  return [
    { id: "gap", label: "증상 · 보충하고 싶은 점", text: `${call}, ${areaText(areas)}에서 제일 아쉬운 점이 뭐예요?${aboutRecord} 증상부터 편하게 말해봐요.` },
    { id: "cause", label: "원인", text: "그게 왜 부족하다고 느껴요? 언제부터, 어떤 때 특히 그런지 알려줘요." },
    { id: "idea", label: "제언 · 나아질 방법", text: "그럼 어떻게 하면 나아질 것 같아요? 스스로 해볼 만한 것도 좋고, 팀이나 회사에 제안하고 싶은 것도 좋아요." },
    { id: "action", label: "처방 · 이번에 할 행동", text: "좋아요, 처방을 내려볼게요. 실제로 할 수 있는 가장 작은 행동 하나가 뭐예요? 언제까지 할지도 정해봐요." },
  ]
}

// --- the doctor's reactions ---------------------------------------------------------------------------------

const ACTION_WORDS = ["해보", "할게", "하겠", "시도", "정리", "공부", "연습", "읽", "만들", "요청", "제안", "물어", "배우", "적어", "써보", "리뷰"]
const TIME_WORDS = ["오늘", "내일", "이번", "주말", "월요일", "화요일", "수요일", "목요일", "금요일", "매일", "분", "시간", "일 안", "주 안"]
const CAUSE_WORDS = ["시간", "경험", "기초", "자신", "피드백", "몰라", "처음", "익숙", "부담", "바빠", "사람", "습관", "집중"]

export type Reaction = { text: string; vague: boolean }

export function reactToAnswer(answer: string, id: QuestionId): Reaction {
  const text = answer.trim()
  const has = (words: string[]) => words.some(word => text.includes(word))
  if (text.length < MIN_CLINIC_ANSWER) {
    const scene = id === "action" ? "언제 무엇을 할지" : "어떤 장면에서 그랬는지"
    return { text: `음, 증상이 조금 흐릿해요. ${scene} 한 장면만 더 말해줄래요?`, vague: true }
  }
  if (id === "gap") return { text: "좋아요, 증상을 정확히 말해줘서 진단이 쉬워요.", vague: false }
  if (id === "cause") return { text: has(CAUSE_WORDS) ? "원인이 보이네요. 그걸 알고 있으면 절반은 나은 거예요." : "원인은 한 번에 안 나올 수도 있어요. 일단 여기까지 적어둘게요.", vague: false }
  if (id === "idea") return { text: has(ACTION_WORDS) ? "해볼 만한 아이디어네요. 처방에 반영할게요." : "방향은 좋은데 '무엇을 한다'로 한 번만 바꿔보면 좋겠어요.", vague: false }
  return { text: has(TIME_WORDS) ? "기한까지 있으니 바로 실행할 수 있겠어요. 좋은 처방이에요." : "행동은 좋은데 언제까지 할지도 정해두면 훨씬 잘 지켜져요.", vague: false }
}

// --- diagnosis ----------------------------------------------------------------------------------------------

const KEYWORDS: Record<Exclude<Area, "other">, string[]> = {
  skill: ["기술", "코드", "개발", "학습", "공부", "언어", "프레임워크", "알고리즘", "설계", "지식"],
  communication: ["소통", "말", "발표", "설명", "협업", "커뮤니케이션", "팀", "공유", "질문"],
  problem: ["문제", "디버깅", "원인", "막혔", "해결", "장애", "버그"],
  time: ["시간", "일정", "마감", "우선순위", "집중", "미루", "바빠"],
}

const DIAGNOSES: Record<Area, { name: string; summary: string }> = {
  skill: { name: "역량 갭 증후군", summary: "기술이 부족하다기보다 '배운 걸 쓸 기회'가 모자란 상태예요. 작은 실전 과제로 풀어봐요." },
  communication: { name: "설명 피로 증후군", summary: "생각은 충분한데 꺼내는 길이 막혀 있어요. 짧게 먼저 말해보는 연습이 특효약이에요." },
  problem: { name: "막힘 반복 증후군", summary: "막히는 순간에 쓸 나만의 순서가 없는 상태예요. 원인 → 가설 → 확인, 이 세 단계를 적어두세요." },
  time: { name: "시간 과부하 증후군", summary: "할 일이 많아서가 아니라 '무엇부터'가 안 정해져 있어요. 오늘 하나만 고르는 것부터 해봐요." },
  other: { name: "성장통 (경미)", summary: "아픈 만큼 자라는 중이에요. 크게 걱정할 건 아니고, 오늘 처방만 잘 지키면 돼요." },
}

/** The doctor's name for the complaint: the chosen areas first, otherwise whichever keywords the answers use most. */
export function diagnose(areas: Area[], answers: string[]): { name: string; summary: string } {
  const picked = areas.find(area => area !== "other")
  if (picked) return DIAGNOSES[picked]
  const text = answers.join(" ")
  let best: Area = "other"
  let bestCount = 0
  for (const area of Object.keys(KEYWORDS) as Exclude<Area, "other">[]) {
    const count = KEYWORDS[area].filter(word => text.includes(word)).length
    if (count > bestCount) { best = area; bestCount = count }
  }
  return DIAGNOSES[best]
}

// --- the chart ----------------------------------------------------------------------------------------------

const day = (time: number) => new Date(time).toISOString().slice(0, 10)

/** The record written when a consultation ends: the player's own words, organised as a clinic chart. */
export function buildChart(state: ClinicState, record: GameRecord | undefined, profile: InterviewProfile, finishedAt: number): RecallEntry {
  const diagnosis = diagnose(state.areas, state.answers)
  const minutes = Math.max(1, Math.round((finishedAt - state.startedAt) / 60000))
  const due = DUES.find(item => item.id === state.due)?.label ?? ""
  const section = (index: number, heading: string) => [`## ${heading}`, state.answers[index]?.trim() || "(적지 않음)", ""]
  const lines = [
    "# 사이버 진료 차트 — 닥터 미라",
    "",
    `- 일자: ${day(finishedAt)}`,
    `- 진단: ${diagnosis.name}`,
    `- 상담 영역: ${state.areas.length ? state.areas.map(areaLabel).join(" · ") : "(선택 안 함)"}`,
    `- 진료한 기록: ${record?.title ?? "(없음)"}`,
    `- 소요 시간: 약 ${minutes}분`,
    `- 목표: ${profile.currentGoal.trim() || "(미설정)"}`,
    "",
    ...section(0, "증상 (보충하고 싶은 점)"),
    ...section(1, "원인"),
    ...section(2, "제언 (나아질 방법)"),
    ...section(3, "처방 (이번에 할 행동)"),
    `- 복용 기한: ${due}`,
    "",
    "## 닥터의 한마디",
    diagnosis.summary,
  ]
  return {
    title: `[사이버 진료] ${day(finishedAt)} · ${diagnosis.name}`,
    contentMarkdown: lines.join("\n").trimEnd(),
    tags: [CLINIC_TAG, ...(record ? [`${CLINIC_FROM}${record.id}`] : [])],
  }
}

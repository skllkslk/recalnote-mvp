import type { GameRecord } from "./bridge"
import type { RecallEntry } from "./dive"
import { truncateTitle } from "./logic"

export const INTERVIEW_TAG = "null-city-interview"
export const INTERVIEWED_FROM = "interview-from:"
export const MAX_PICKS = 3
/** Answers shorter than this get a friendly nudge to say more. */
export const MIN_ANSWER = 20
export const SKIPPED = "(답하지 못함)"

export type InterviewProfile = { displayName: string; occupation: string; currentGoal: string; interests: string[] }
export type Stage = "role" | "challenge" | "result" | "goal"
export type Question = { id: string; recordId: string; stage: Stage; text: string }
export type Flags = { short: boolean; number: boolean; role: boolean; action: boolean; result: boolean; grounded: boolean; hedging: boolean; skipped: boolean }
export type Evaluation = { score: number; flags: Flags; reaction: string; tips: string[] }

export type InterviewStep = "idle" | "setup" | "question" | "reaction" | "summary" | "saving" | "error"
export type InterviewState = {
  step: InterviewStep
  startedAt: number
  query: string
  selected: string[]
  questions: Question[]
  index: number
  answers: string[]
  evaluations: Evaluation[]
  /** Whether the nudge to say more has already been used on question i. */
  nudged: boolean[]
  savedTitle?: string
  error?: string
}

export function newInterview(now: number): InterviewState {
  return { step: "setup", startedAt: now, query: "", selected: [], questions: [], index: 0, answers: [], evaluations: [], nudged: [] }
}

export function isInterviewRecord(record: { tags?: string[] }): boolean {
  return !!record.tags?.includes(INTERVIEW_TAG)
}

// --- text helpers -----------------------------------------------------------------------------------------

const STOP = new Set(["그리고", "하지만", "그래서", "있는", "있었", "했다", "했습니다", "합니다", "입니다", "에서", "으로", "에게", "대한", "통해", "위해", "이후", "때문", "정도", "그냥", "이런", "저는", "제가", "우리", "this", "that", "the", "and", "with", "for"])

/** Lower-cased words of two or more characters, without filler. Works for Korean and Latin text. */
export function tokens(text: string): string[] {
  return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(token => token.length >= 2 && !STOP.has(token))
}

/** Korean attaches particles to words ("인증을"), so words match when one starts with the other. */
function matches(a: string, b: string): boolean {
  return a === b || (a.length >= 2 && b.startsWith(a)) || (b.length >= 2 && a.startsWith(b))
}

function recordTokens(record: GameRecord): Set<string> {
  const cached = tokenCache.get(record)
  if (cached) return cached
  const set = new Set(tokens(`${record.title} ${record.tracks?.join(" ") ?? ""} ${record.contentMarkdown.slice(0, 4000)}`))
  tokenCache.set(record, set)
  return set
}
const tokenCache = new WeakMap<GameRecord, Set<string>>()

function anyMatch(token: string, set: Set<string>): boolean {
  if (set.has(token)) return true
  for (const other of set) if (matches(token, other)) return true
  return false
}

export function profileTokens(profile: InterviewProfile): string[] {
  return [...new Set(tokens(`${profile.currentGoal} ${profile.occupation} ${profile.interests.join(" ")}`))]
}

// --- picking the records to be interviewed on ---------------------------------------------------------------

function relevance(record: GameRecord, wanted: string[]): number {
  if (!wanted.length) return 0
  const title = tokens(record.title)
  const tracks = tokens(record.tracks?.join(" ") ?? "")
  const body = recordTokens(record)
  let score = 0
  for (const word of wanted) {
    if (title.some(token => matches(word, token))) score += 3
    if (tracks.some(token => matches(word, token))) score += 2
    if (anyMatch(word, body)) score += 1
  }
  return score
}

export type Ranked = { record: GameRecord; score: number }

/** Records ordered by how well they fit the profile's role and goal, newest first among equals. */
export function rankRecords(records: GameRecord[], profile: InterviewProfile): Ranked[] {
  const wanted = profileTokens(profile)
  return records
    .map(record => ({ record, score: relevance(record, wanted) }))
    .sort((a, b) => b.score - a.score || (Date.parse(b.record.createdAt) || 0) - (Date.parse(a.record.createdAt) || 0))
}

/** A search box over title, content, tracks, ranked by profile fit. A blank query lists the best fits. */
export function searchRecords(records: GameRecord[], query: string, profile: InterviewProfile, limit = 30): Ranked[] {
  const term = query.trim().toLowerCase()
  const pool = term
    ? records.filter(record => `${record.title} ${record.tracks?.join(" ") ?? ""} ${record.contentMarkdown}`.toLowerCase().includes(term))
    : records
  return rankRecords(pool, profile).slice(0, limit)
}

function seededRandom(seed: number) {
  let state = (seed * 2654435761 + 1) >>> 0
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x100000000 }
}

/** A random record that is not already picked, preferring ones long enough to talk about. */
export function randomRecord(records: GameRecord[], exclude: ReadonlySet<string>, seed: number): GameRecord | null {
  const free = records.filter(record => !exclude.has(record.id))
  const substantial = free.filter(record => record.contentMarkdown.trim().length >= 80)
  const pool = substantial.length ? substantial : free
  if (!pool.length) return null
  return pool[Math.floor(seededRandom(seed)() * pool.length)]
}

// --- the bartender's questions -------------------------------------------------------------------------------

function snippet(record: GameRecord): string {
  const lines = record.contentMarkdown.split(/\r?\n/)
    .map(line => line.replace(/^[#>*\-\s\d.]+/, "").replace(/[*_`]/g, "").trim())
    .filter(line => line.length >= 15)
  const line = lines.find(item => /\d/.test(item)) ?? lines[0] ?? ""
  return truncateTitle(line, 50)
}

const pick = <T,>(options: T[], seed: number): T => options[Math.abs(seed) % options.length]

function callName(profile: InterviewProfile): string {
  return profile.displayName.trim() ? `${profile.displayName.trim()}님` : "손님"
}

/** Four questions (role, challenge, result, goal) drawn from the chosen records, in the bartender's easy voice. */
export function buildQuestions(records: GameRecord[], profile: InterviewProfile, seed: number): Question[] {
  if (!records.length) return []
  const call = callName(profile)
  const goal = profile.currentGoal.trim()
  const at = (index: number) => records[index % records.length]
  const role = at(0)
  const challenge = at(1)
  const result = at(2)
  const hook = snippet(challenge)
  return [
    {
      id: "q1", recordId: role.id, stage: "role",
      text: pick([
        `자, 한 잔 받고 시작해볼까요? 「${role.title}」 이 일에서 ${call} 역할이 정확히 뭐였어요?`,
        `「${role.title}」 얘기부터 들어볼게요. 팀에서 ${call}이 맡은 부분이 어디였어요?`,
      ], seed),
    },
    {
      id: "q2", recordId: challenge.id, stage: "challenge",
      text: hook
        ? pick([
          `기록에 "${hook}" 이런 얘기가 있던데요. 그때 제일 골치 아팠던 게 뭐였어요? 어떻게 풀었는지도 듣고 싶고요.`,
          `"${hook}" — 이거 재밌어 보이는데요. 막혔던 순간이랑 그걸 어떻게 넘겼는지 말해줄래요?`,
        ], seed + 1)
        : `「${challenge.title}」 하면서 제일 골치 아팠던 게 뭐였어요? 어떻게 풀었는지도 듣고 싶어요.`,
    },
    {
      id: "q3", recordId: result.id, stage: "result",
      text: pick([
        `「${result.title}」, 결과는 어땠어요? 숫자로 말해줄 수 있으면 더 좋고요. 안 되면 체감한 변화라도요.`,
        `그래서 마지막엔 뭐가 달라졌어요? 수치든 사람들 반응이든 좋아요.`,
      ], seed + 2),
    },
    {
      id: "q4", recordId: role.id, stage: "goal",
      text: `마지막 질문이에요. ${goal ? `"${goal}" 쪽으로 가고 싶다고 했죠?` : "앞으로 어떤 일을 하고 싶은지는 아직 정하는 중일 수도 있겠네요."} 이 경험이 그 길에 어떻게 도움이 될까요?`,
    },
  ]
}

// --- judging an answer ---------------------------------------------------------------------------------------

const ROLE_WORDS = ["제가", "직접", "담당", "맡", "주도", "리드", "설계", "구현", "개발", "작성"]
const ACTION_WORDS = ["해결", "원인", "분석", "시도", "바꿨", "변경", "도입", "적용", "개선", "테스트", "디버깅", "리팩터", "최적화", "재설계", "찾아"]
const RESULT_WORDS = ["개선", "감소", "증가", "단축", "향상", "절감", "성공", "달성", "줄였", "늘렸", "완료", "출시", "배포", "%", "배"]
const NUMBER_WORDS = ["두 배", "세 배", "절반", "반으로", "수십", "수백", "수천"]
const HEDGE_WORDS = ["아마", "그냥", "잘 모르", "기억이 안", "기억 안", "대충", "모르겠"]

const NEEDS: Record<Stage, (keyof Flags)[]> = {
  role: ["role", "grounded"],
  challenge: ["action", "grounded"],
  result: ["number", "result"],
  goal: ["grounded"],
}

const NUDGE = "음~ 조금만 더 풀어서 말해줄래요? 한 문장으론 아쉬워요."
const TIPS: Partial<Record<keyof Flags, string>> = {
  role: "'제가 이걸 했다'를 분명히 말하세요. 팀이 한 일과 내가 한 일을 나눠서요.",
  action: "문제를 어떻게 풀었는지(행동)를 한 문장 더하세요. 원인, 시도, 결과 순으로요.",
  number: "결과를 숫자로 말하세요. 시간, 비율, 건수 중 하나만 있어도 설득력이 달라져요.",
  result: "결과 문장을 꼭 넣으세요. '그래서 무엇이 달라졌는지'가 면접관이 듣고 싶은 부분이에요.",
  grounded: "기록에 있는 사실에 맞춰 말하세요. 기억이 흐릿하면 먼저 기록을 다시 읽고 와도 좋아요.",
}

export function evaluateAnswer(answer: string, record: GameRecord | undefined, stage: Stage, profile: InterviewProfile): Evaluation {
  const text = answer.trim()
  const skipped = text === SKIPPED || text === ""
  const has = (words: string[]) => words.some(word => text.includes(word))
  const wanted = new Set(tokens(`${record?.title ?? ""} ${record?.contentMarkdown.slice(0, 4000) ?? ""}`))
  const spoken = [...new Set(tokens(text))]
  const overlap = spoken.filter(token => anyMatch(token, wanted)).length
  const goalOverlap = profileTokens(profile).filter(word => spoken.some(token => matches(word, token))).length
  const flags: Flags = {
    skipped,
    short: skipped || text.length < MIN_ANSWER,
    number: /\d/.test(text) || has(NUMBER_WORDS),
    role: has(ROLE_WORDS),
    action: has(ACTION_WORDS),
    result: has(RESULT_WORDS),
    grounded: stage === "goal" ? overlap >= 2 || goalOverlap >= 1 : overlap >= 2,
    hedging: has(HEDGE_WORDS),
  }
  const needs = NEEDS[stage]
  const weight = 40 / needs.length
  let score = Math.min(30, Math.round(text.length / 4))
  for (const key of needs) if (flags[key]) score += weight
  const extras = (["number", "role", "action", "result", "grounded"] as (keyof Flags)[]).filter(key => !needs.includes(key) && flags[key]).length
  score += Math.min(30, extras * 5)
  if (flags.hedging) score -= 10
  if (flags.short) score = Math.min(score, 25)
  score = skipped ? 0 : Math.max(0, Math.min(100, Math.round(score)))

  const missing = needs.filter(key => !flags[key])
  const tips = missing.map(key => TIPS[key]).filter((tip): tip is string => !!tip)
  let reaction: string
  if (skipped) reaction = "괜찮아요, 모르는 건 모른다고 하는 것도 능력이에요. 다음으로 갈까요?"
  else if (flags.short) reaction = NUDGE
  else if (flags.hedging && score < 60) reaction = "조금 자신 없게 들려요. 확실한 부분만 먼저 또렷하게 말해봐도 좋아요."
  else if (!flags.grounded && stage !== "goal") reaction = "어, 기록에 있던 얘기랑은 좀 다르게 들리는데요? 그때 기억이 흐릿한 걸까요?"
  else if (missing.includes("number")) reaction = "결과를 숫자로 딱 한 번만 짚어주면 완벽할 텐데요."
  else if (missing.includes("role")) reaction = "좋아요, 근데 '제가 한 것'이 분명하면 더 좋겠어요."
  else if (missing.includes("action")) reaction = "어떻게 풀었는지(행동)를 한 문장만 더 부탁해요."
  else if (missing.length) reaction = "거의 다 왔어요. 한 가지만 더 채우면 훌륭해요."
  else reaction = "오, 좋아요. 듣는 입장에서 그림이 그려져요."
  return { score, flags, reaction, tips }
}

/** The nudge is only worth giving once per question, and only for a short answer. */
export function shouldNudge(evaluation: Evaluation, alreadyNudged: boolean): boolean {
  return evaluation.flags.short && !evaluation.flags.skipped && !alreadyNudged
}

export type Summary = { average: number; title: string; line: string; tips: string[] }

export function summarize(evaluations: Evaluation[]): Summary {
  const average = evaluations.length ? Math.round(evaluations.reduce((sum, item) => sum + item.score, 0) / evaluations.length) : 0
  const counts = new Map<string, number>()
  for (const evaluation of evaluations) for (const tip of evaluation.tips) counts.set(tip, (counts.get(tip) ?? 0) + 1)
  const tips = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([tip]) => tip)
  const [title, line] = average >= 80
    ? ["단골 합격!", "이 정도면 면접관도 고개를 끄덕이겠어요. 오늘 술은 제가 쏠게요."]
    : average >= 60
      ? ["꽤 좋아요", "뼈대가 단단해요. 아래 한두 가지만 채우면 훨씬 설득력 있어질 거예요."]
      : average >= 40
        ? ["뼈대는 있어요", "경험 자체는 좋은데 말로 옮기는 연습이 조금 더 필요해요. 천천히 해봐요."]
        : ["한 잔 더 하고 다시!", "처음엔 다 그래요. 기록을 한 번 더 읽고 오면 훨씬 잘 풀릴 거예요."]
  return { average, title, line, tips }
}

// --- saving ---------------------------------------------------------------------------------------------------

const day = (time: number) => new Date(time).toISOString().slice(0, 10)
const STAGE_LABEL: Record<Stage, string> = { role: "역할", challenge: "문제 해결", result: "결과", goal: "목표 연결" }

/** The record written when an interview finishes: every question, the player's answer, and the bartender's take. */
export function buildInterviewEntry(state: InterviewState, records: GameRecord[], profile: InterviewProfile, finishedAt: number): RecallEntry {
  const byId = new Map(records.map(record => [record.id, record]))
  const summary = summarize(state.evaluations)
  const minutes = Math.max(1, Math.round((finishedAt - state.startedAt) / 60000))
  const sections = state.questions.map((question, index) => {
    const evaluation = state.evaluations[index]
    return [
      `## Q${index + 1}. ${STAGE_LABEL[question.stage]}`,
      `- 기록: ${byId.get(question.recordId)?.title ?? "(삭제된 기록)"}`,
      `- 질문: ${question.text}`,
      "",
      "### 내 답변",
      state.answers[index]?.trim() || SKIPPED,
      "",
      "### 마스터의 한마디",
      evaluation ? `${evaluation.reaction} (점수 ${evaluation.score})` : "-",
    ].join("\n")
  })
  const header = [
    "# 면접 연습 — VOID BAR 마스터",
    "",
    `- 일자: ${day(finishedAt)}`,
    `- 소요 시간: 약 ${minutes}분`,
    `- 목표: ${profile.currentGoal.trim() || "(미설정)"}`,
    `- 총점: ${summary.average}/100 · ${summary.title}`,
    "",
  ]
  const closing = ["## 총평", summary.line, ...summary.tips.map(tip => `- ${tip}`)]
  return {
    title: `[면접 연습] ${day(finishedAt)} · ${summary.title}`,
    contentMarkdown: [...header, ...sections.flatMap(section => [section, ""]), ...closing].join("\n").trimEnd(),
    tags: [INTERVIEW_TAG, ...state.selected.map(id => `${INTERVIEWED_FROM}${id}`)],
  }
}

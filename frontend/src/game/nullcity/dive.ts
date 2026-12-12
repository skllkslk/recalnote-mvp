import type { GameRecord } from "./bridge"

export const RECALL_TAG = "null-city-recall"
export const RECALLED_FROM = "recalled-from:"
export const DIVE_TOPIC = "dive-topic:"
export const MIN_UNDERSTANDING = 10

export type DiveStep = "briefing" | "idle" | "recall" | "reveal" | "rebuild" | "saving" | "summary" | "error"

export type DiveSession = {
  topic: string
  shardIds: string[]
  startedAt: number
  current: number
  step: DiveStep
  recalls: string[]
  understandings: string[]
  restored: boolean[]
  savedTitle?: string
  error?: string
}

export function newSession(topic: string, shardIds: string[], now: number): DiveSession {
  return {
    topic, shardIds, startedAt: now, current: 0, step: "briefing",
    recalls: shardIds.map(() => ""), understandings: shardIds.map(() => ""), restored: shardIds.map(() => false),
  }
}

export type RecallEntry = { title: string; contentMarkdown: string; tags: string[] }

const day = (time: number) => new Date(time).toISOString().slice(0, 10)

/** The record written when a dive is finished: the player's own words, before and after seeing the original. */
export function buildRecallEntry(session: DiveSession, records: GameRecord[], finishedAt: number): RecallEntry {
  const minutes = Math.max(1, Math.round((finishedAt - session.startedAt) / 60000))
  const byId = new Map(records.map(record => [record.id, record]))
  const sections = session.shardIds.map((id, index) => {
    const record = byId.get(id)
    return [
      `## 조각 ${index + 1}. ${record?.title ?? "(삭제된 기록)"}`,
      record ? `- 원본 기록: ${record.title} (v${record.version})` : "- 원본 기록을 찾을 수 없습니다.",
      "",
      "### 원본을 보기 전에 떠올린 내용",
      session.recalls[index].trim() || "(기억나지 않음)",
      "",
      "### 새로 이해한 내용",
      session.understandings[index].trim(),
    ].join("\n")
  })
  const header = [`# 기억 복구 — ${session.topic}`, "", `- 다이브 일자: ${day(finishedAt)}`, `- 소요 시간: 약 ${minutes}분`, `- 복구한 조각: ${session.shardIds.length}개`, ""]
  return {
    title: `[기억 복구] ${session.topic} · ${day(finishedAt)}`,
    contentMarkdown: [...header, ...sections.flatMap(section => [section, ""])].join("\n").trimEnd(),
    tags: [RECALL_TAG, `${DIVE_TOPIC}${session.topic}`, ...session.shardIds.map(id => `${RECALLED_FROM}${id}`)],
  }
}

/** Ids of the records the player has already restored, read back from saved recall records. */
export function restoredRecordIds(records: { tags?: string[] }[]): string[] {
  const ids = new Set<string>()
  for (const record of records) {
    if (!record.tags?.includes(RECALL_TAG)) continue
    for (const tag of record.tags) if (tag.startsWith(RECALLED_FROM)) ids.add(tag.slice(RECALLED_FROM.length))
  }
  return [...ids]
}

export function isRecallRecord(record: { tags?: string[] }): boolean {
  return !!record.tags?.includes(RECALL_TAG)
}

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
}

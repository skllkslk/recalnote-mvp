import type { GameRecord } from "./bridge"

export type Interactable = { x: number; range: number }
export type TerminalGroup = { label: string; records: GameRecord[] }

export const UNCLASSIFIED = "미분류"

/** The closest target whose range covers `x`, or null. Ties go to the earlier target. */
export function nearestInteractable<T extends Interactable>(x: number, targets: T[]): T | null {
  let best: T | null = null
  let bestDistance = Infinity
  for (const target of targets) {
    const distance = Math.abs(target.x - x)
    if (distance <= target.range && distance < bestDistance) { best = target; bestDistance = distance }
  }
  return best
}

/**
 * Groups records by their first track, biggest groups first. At most `max` groups are returned;
 * the overflow is merged into one trailing "기타" group. Always returns at least one (empty) group
 * so the city has an archive terminal even before any record exists.
 */
export function groupRecordsForTerminals(records: GameRecord[], max: number): TerminalGroup[] {
  if (!records.length) return [{ label: "ARCHIVE", records: [] }]
  const byTrack = new Map<string, GameRecord[]>()
  for (const record of records) {
    const track = record.tracks?.[0] || UNCLASSIFIED
    byTrack.set(track, [...(byTrack.get(track) ?? []), record])
  }
  const groups = [...byTrack].map(([label, items]) => ({ label, records: items }))
    .sort((a, b) => b.records.length - a.records.length)
  if (groups.length <= max) return groups
  const head = groups.slice(0, max - 1)
  return [...head, { label: "기타", records: groups.slice(max - 1).flatMap(group => group.records) }]
}

/** Evenly spaces `count` terminals between `start` and `end` (a single one sits at `start`). */
export function terminalX(index: number, count: number, start: number, end: number): number {
  return count <= 1 ? start : Math.round(start + (index * (end - start)) / (count - 1))
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize))
}

export function truncateTitle(title: string, max: number): string {
  const chars = [...title.trim()]
  return chars.length <= max ? chars.join("") : `${chars.slice(0, max - 1).join("")}…`
}

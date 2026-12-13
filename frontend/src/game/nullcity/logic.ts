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

export type Interactable2D = { x: number; y: number; range: number }

/** The closest target within its own range of the point (x, y), or null. Ties go to the earlier target. */
export function nearestInteractable2D<T extends Interactable2D>(x: number, y: number, targets: T[]): T | null {
  let best: T | null = null
  let bestDistance = Infinity
  for (const target of targets) {
    const distance = Math.hypot(target.x - x, target.y - y)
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

/** Small deterministic generator so the same seed always draws the same shards. */
function seededRandom(seed: number) {
  let state = (seed * 2654435761 + 1) >>> 0
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x100000000 }
}

/**
 * Picks the records to revisit in a dive: long enough to be worth recalling, not yet restored, oldest first
 * (the memories most likely to have faded), and spread across projects so a dive connects different work.
 * `seed` re-rolls the choice among the oldest candidates.
 */
export function pickShards(records: GameRecord[], count: number, seed: number, restored: ReadonlySet<string>): GameRecord[] {
  const substantial = records.filter(record => record.contentMarkdown.trim().length >= 80)
  const oldestFirst = (substantial.length >= count ? substantial : records)
    .map(record => ({ record, time: Date.parse(record.createdAt) || 0 }))
    .sort((a, b) => a.time - b.time)
    .map(entry => entry.record)
  // Only unrestored records are shuffled; restored ones fill in when there are too few.
  const fresh = oldestFirst.filter(record => !restored.has(record.id))
  const stale = oldestFirst.filter(record => restored.has(record.id))
  const pool = fresh.slice(0, Math.max(count * 4, 12))
  for (const record of stale) if (pool.length < count) pool.push(record)
  const random = seededRandom(seed)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = pool[i]
    pool[i] = pool[j]
    pool[j] = swap
  }
  const chosen: GameRecord[] = []
  const projects = new Set<string>()
  for (const record of pool) {
    if (chosen.length === count) break
    const project = record.projectId
    if (project && projects.has(project)) continue
    if (project) projects.add(project)
    chosen.push(record)
  }
  for (const record of pool) {
    if (chosen.length === count) break
    if (!chosen.includes(record)) chosen.push(record)
  }
  return chosen
}

/** 0 (dormant) to 1 (fully lit): how much of a terminal's first few records the player has restored. */
export function litLevel(records: GameRecord[], restored: ReadonlySet<string>, goal = 3): number {
  if (!records.length) return 0
  const done = records.filter(record => restored.has(record.id)).length
  return Math.min(1, done / Math.min(goal, records.length))
}

export type Floor = { x: number; level: number }
export type Hop = { x: number; level: number }
export type PathStep = { x: number; level: number; floor: boolean }

export const HOP_WIDTH = 96
export const FLOOR_HALF = 96
/** Largest horizontal gap between platform edges and largest single rise a normal jump (~112px high) clears with margin. */
export const MAX_GAP = 80
export const MAX_RISE = 60

/**
 * The route from the street to every floor in order, as platforms to stand on: stepping hops plus the floors
 * themselves. `level` is the height above the street; a floor is 2 * FLOOR_HALF wide, hops are HOP_WIDTH wide.
 * A climb rises at most 50 per hop; drops are free (the player simply falls). When a floor is too high for the
 * room before it, the hops zigzag just in front of it instead of running past it.
 */
export function climbPath(floors: Floor[], startX: number): PathStep[] {
  const path: PathStep[] = []
  let edge = startX
  let level = 0
  for (const floor of floors) {
    const targetLeft = floor.x - FLOOR_HALF
    let placed = 0
    for (let guard = 0; guard < 200; guard++) {
      const gap = targetLeft - edge
      const rise = floor.level - level
      if (gap <= MAX_GAP && rise <= MAX_RISE) break
      const step = Math.min(60, Math.max(gap, 0))
      level += clamp(rise, -110, 50)
      let x = edge + step + HOP_WIDTH / 2
      if (x > targetLeft - 20) x = targetLeft - 20 - (placed % 2) * 60 // no room left: zigzag in front of the floor
      path.push({ x, level, floor: false })
      edge = x + HOP_WIDTH / 2
      placed++
    }
    path.push({ x: floor.x, level: floor.level, floor: true })
    edge = floor.x + FLOOR_HALF
    level = floor.level
  }
  return path
}

export function climbHops(floors: Floor[], startX: number): Hop[] {
  return climbPath(floors, startX).filter(step => !step.floor).map(({ x, level }) => ({ x, level }))
}

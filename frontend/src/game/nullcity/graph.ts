import type { GameRecord } from "./bridge"
import type { RecallEntry } from "./dive"

export const GRAPH_TAG = "null-city-graph"
export const GRAPH_STORAGE_KEY = "nullcity-graph-links-v1"
/** Nodes beyond this many (newest first) are left out, so the picture stays readable and fast. */
export const MAX_NODES = 40
const AUTO_PER_NODE = 3
export const UNTRACKED = "미분류"

export type GraphNode = { id: string; title: string; tracks: string[]; group: string; x: number; y: number }
export type GraphLink = { a: string; b: string; note: string }
export type Suggestion = { record: GameRecord; reason: string }

/** The same pair always has the same key, whichever end is named first. */
export const linkKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

export function isGraphRecord(record: { tags?: string[] }): boolean {
  return !!record.tags?.includes(GRAPH_TAG)
}

const hash = (value: string) => {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) result = Math.imul(result ^ value.charCodeAt(index), 16777619)
  return result >>> 0
}

const tracksOf = (record: GameRecord) => (record.tracks ?? []).filter(Boolean)
export const groupOf = (record: GameRecord) => tracksOf(record)[0] ?? UNTRACKED

/** The newest records, capped, in a stable order. These are the graph's nodes. */
export function graphRecords(records: GameRecord[]): GameRecord[] {
  return [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)).slice(0, MAX_NODES)
}

/**
 * Places each topic as a cluster on a ring around the centre and each record on a small ring around its
 * topic's centre. Deterministic, so the picture never reshuffles between visits.
 */
export function layoutNodes(records: GameRecord[], width: number, height: number): GraphNode[] {
  const groups = [...new Set(records.map(groupOf))].sort()
  const cx = width / 2, cy = height / 2
  const ring = groups.length > 1 ? Math.min(width, height) * 0.3 : 0
  return groups.flatMap((group, index) => {
    const angle = groups.length === 1 ? 0 : (index / groups.length) * Math.PI * 2 - Math.PI / 2
    const gx = cx + Math.cos(angle) * ring * 1.35, gy = cy + Math.sin(angle) * ring
    const members = records.filter(record => groupOf(record) === group)
    const radius = members.length === 1 ? 0 : Math.min(30 + members.length * 9, Math.min(width, height) * 0.24)
    return members.map((record, i) => {
      const spin = (i / members.length) * Math.PI * 2 + (hash(group) % 628) / 100
      const jitter = 0.85 + (hash(record.id) % 30) / 100
      return { id: record.id, title: record.title, tracks: tracksOf(record), group, x: Math.round(gx + Math.cos(spin) * radius * jitter), y: Math.round(gy + Math.sin(spin) * radius * jitter) }
    })
  })
}

export function sharedTracks(a: GameRecord, b: GameRecord): string[] {
  const other = new Set(tracksOf(b))
  return tracksOf(a).filter(track => other.has(track))
}

/** Faint links between records that share a track: at most a few per record so a big topic is not a hairball. */
export function autoLinks(records: GameRecord[]): GraphLink[] {
  const links = new Map<string, GraphLink>()
  const degree = new Map<string, number>()
  for (const a of records) {
    for (const b of records) {
      if (a.id >= b.id) continue
      const shared = sharedTracks(a, b)
      if (!shared.length) continue
      if ((degree.get(a.id) ?? 0) >= AUTO_PER_NODE || (degree.get(b.id) ?? 0) >= AUTO_PER_NODE) continue
      links.set(linkKey(a.id, b.id), { a: a.id, b: b.id, note: `같은 트랙: ${shared.join(" · ")}` })
      degree.set(a.id, (degree.get(a.id) ?? 0) + 1)
      degree.set(b.id, (degree.get(b.id) ?? 0) + 1)
    }
  }
  return [...links.values()]
}

const words = (text: string) => new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word.length >= 2))

/** Records worth connecting to `selected`: shared tracks first, then shared words in the title. Never an existing link. */
export function suggestLinks(records: GameRecord[], selectedId: string, linked: ReadonlySet<string>, limit = 3): Suggestion[] {
  const selected = records.find(record => record.id === selectedId)
  if (!selected) return []
  const mine = words(selected.title)
  const ranked = records
    .filter(record => record.id !== selectedId && !linked.has(linkKey(selectedId, record.id)))
    .map(record => {
      const shared = sharedTracks(selected, record)
      const common = [...words(record.title)].filter(word => mine.has(word))
      const score = shared.length * 3 + common.length * 2
      const reason = shared.length ? `같은 트랙 ‘${shared[0]}’` : common.length ? `제목에 ‘${common[0]}’가 겹쳐요` : ""
      return { record, score, reason }
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.record.id.localeCompare(b.record.id))
  return ranked.slice(0, limit).map(({ record, reason }) => ({ record, reason }))
}

export function addLink(links: GraphLink[], a: string, b: string, note: string): GraphLink[] {
  if (a === b || links.some(link => linkKey(link.a, link.b) === linkKey(a, b))) return links
  return [...links, { a, b, note: note.trim() }]
}

export function removeLink(links: GraphLink[], a: string, b: string): GraphLink[] {
  return links.filter(link => linkKey(link.a, link.b) !== linkKey(a, b))
}

/** Only links whose two records still exist survive; a deleted record must not leave a dangling line. */
export function pruneLinks(links: GraphLink[], records: GameRecord[]): GraphLink[] {
  const ids = new Set(records.map(record => record.id))
  return links.filter(link => ids.has(link.a) && ids.has(link.b))
}

export function parseLinks(raw: string | null): GraphLink[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.filter((item): item is GraphLink => !!item && typeof item.a === "string" && typeof item.b === "string" && typeof item.note === "string")
  } catch { return [] }
}

export const neighborsOf = (id: string, links: GraphLink[]) => links.flatMap(link => link.a === id ? [link.b] : link.b === id ? [link.a] : [])

const quote = (title: string) => `「${title.length > 22 ? `${title.slice(0, 21)}…` : title}」`

/** MC Cheonra's lines. He is a DJ monk: everything is a beat, a mix, a track. Rule-based; no AI is involved. */
export const CHEONRA = {
  intro: (count: number) => count
    ? "옴… 비트가 곧 연결이지. 별 하나를 골라보게. 노드와 노드를 이은 선이 곧 자네 지식의 멜로디라네."
    : "옴… 아직 믹싱할 음원이 없구먼. '내 경험'에 기록을 담아오면 노드가 되어 여기서 반짝일 걸세.",
  pick: (title: string, tracks: string[], neighbors: number, suggestions: Suggestion[]) => {
    const head = `${quote(title)}… ${tracks.length ? `‘${tracks.join(" · ")}’ 트랙이로군.` : "아직 트랙이 없는 곡이야."} ${neighbors ? `이미 ${neighbors}개의 노드와 이어져 있네.` : "아직 외로운 노드야."}`
    return suggestions.length
      ? `${head} ${quote(suggestions[0].record.title)}와 이어보면 어떤가? ${suggestions[0].reason}.`
      : `${head} 닿을 만한 노드가 안 보이네. 다른 노드를 눌러 직접 선을 이어보게.`
  },
  connected: (a: string, b: string, note: string) => `좋아, ${quote(a)}와 ${quote(b)}가 한 곡이 되었네.${note ? ` 이유는 “${note}”라… 기억해두지.` : " 이유를 적어두면 나중에 더 잘 들릴 걸세."}`,
  removed: (a: string, b: string) => `${quote(a)}와 ${quote(b)}의 선을 걷어냈네. 다음 믹스를 위한 여백이지.`,
  already: "이미 이어진 선이야. 같은 곡을 두 번 틀 필요는 없지.",
  saved: "연결 노트를 기록으로 남겼네. 나중에 다시 들어보게.",
  connectMode: (title: string) => `${quote(title)}에서 선을 뻗어보세. 이어줄 다른 노드를 눌러보게.`,
}

const day = (time: number) => new Date(time).toISOString().slice(0, 10)

/** The connection note saved as a record: one line per link the player drew. */
export function buildGraphEntry(links: GraphLink[], records: GameRecord[], now: number): RecallEntry {
  const byId = new Map(records.map(record => [record.id, record]))
  const lines = links.flatMap(link => {
    const a = byId.get(link.a), b = byId.get(link.b)
    return a && b ? [`- ${quote(a.title)} ↔ ${quote(b.title)}${link.note ? ` — ${link.note}` : ""}`] : []
  })
  return {
    title: `[지식 그래프] ${day(now)} · 연결 ${lines.length}개`,
    contentMarkdown: ["# 지식 그래프 연결 노트 — MC 천라", "", `- 일자: ${day(now)}`, `- 내가 이은 연결: ${lines.length}개`, "", "## 연결", ...lines].join("\n"),
    tags: [GRAPH_TAG],
  }
}

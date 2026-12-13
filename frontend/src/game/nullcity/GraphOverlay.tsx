"use client"

import { NpcSay } from "./NpcSay"
import { useEffect, useMemo, useState } from "react"
import type { GameRecord } from "./bridge"
import type { RecallEntry } from "./dive"
import {
  CHEONRA, GRAPH_STORAGE_KEY, GraphLink, addLink, autoLinks, buildGraphEntry, graphRecords, layoutNodes, linkKey, neighborsOf,
  parseLinks, pruneLinks, removeLink, suggestLinks,
} from "./graph"

type Props = {
  portrait?: string
  records: GameRecord[]
  /** Saves the connection note as a record. Rejects when saving fails. */
  onSaveEntry: (entry: RecallEntry) => Promise<void>
  /** Leaves the cinema for the full-page knowledge map. */
  onOpenMap: () => void
  onClose: () => void
}

const W = 720, H = 420
const PALETTE = ["#22e8ff", "#ff2a8a", "#d9ff57", "#ffb02e", "#b48aff", "#6aff9a", "#ff7a4a"]
const clip = (text: string, max: number) => text.length > max ? `${text.slice(0, max - 1)}…` : text

function loadLinks(records: GameRecord[]): GraphLink[] {
  try { return pruneLinks(parseLinks(window.localStorage.getItem(GRAPH_STORAGE_KEY)), records) } catch { return [] }
}

/**
 * The knowledge graph, shown by MC Cheonra at the cinema. Records are nodes, topics are clusters, faint lines join
 * records that share a track, and the player draws bright lines of their own, each with the reason it connects.
 * Pick a node to hear about it and get suggestions; press "선 잇기" and pick a second node to connect them.
 * Everything is rule-based; no AI is involved. The player's own lines persist in this browser.
 */
export function GraphOverlay({ portrait, records, onSaveEntry, onOpenMap, onClose }: Props) {
  const nodesRecords = useMemo(() => graphRecords(records), [records])
  const nodes = useMemo(() => layoutNodes(nodesRecords, W, H), [nodesRecords])
  const byId = useMemo(() => new Map(nodes.map(node => [node.id, node])), [nodes])
  const groups = useMemo(() => [...new Set(nodes.map(node => node.group))], [nodes])
  const auto = useMemo(() => autoLinks(nodesRecords), [nodesRecords])
  const [links, setLinks] = useState<GraphLink[]>(() => loadLinks(records))
  const [selected, setSelected] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [target, setTarget] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const [say, setSay] = useState(() => CHEONRA.intro(records.length))
  const [saved, setSaved] = useState<"idle" | "saving" | "saved" | "error">("idle")

  useEffect(() => { try { window.localStorage.setItem(GRAPH_STORAGE_KEY, JSON.stringify(links)) } catch { /* private mode: the lines last for this visit only */ } }, [links])

  const all = useMemo(() => [...auto, ...links], [auto, links])
  const userKeys = useMemo(() => new Set(links.map(link => linkKey(link.a, link.b))), [links])
  const linkedKeys = useMemo(() => new Set(all.map(link => linkKey(link.a, link.b))), [all])
  const title = (id: string) => byId.get(id)?.title ?? "(삭제된 기록)"
  const neighbors = useMemo(() => new Set(selected ? neighborsOf(selected, all) : []), [selected, all])
  const suggestions = useMemo(() => selected ? suggestLinks(nodesRecords, selected, linkedKeys) : [], [nodesRecords, selected, linkedKeys])
  const close = () => { if (target) { setTarget(null); setNote("") } else if (connecting) setConnecting(false); else onClose() }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); close() } }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  })

  function pick(id: string) {
    if (connecting && selected && id !== selected) {
      if (linkedKeys.has(linkKey(selected, id))) { setSay(CHEONRA.already); return }
      setTarget(id); setNote(""); return
    }
    setConnecting(false); setTarget(null); setSelected(id)
    const node = byId.get(id)
    if (node) setSay(CHEONRA.pick(node.title, node.tracks, neighborsOf(id, all).length, suggestLinks(nodesRecords, id, linkedKeys)))
  }

  function suggest(id: string, reason: string) {
    setConnecting(true); setTarget(id); setNote(reason)
  }

  function connect() {
    if (!selected || !target) return
    setLinks(prev => addLink(prev, selected, target, note))
    setSay(CHEONRA.connected(title(selected), title(target), note.trim()))
    setTarget(null); setNote(""); setConnecting(false); setSaved("idle")
  }

  function drop(link: GraphLink) {
    setLinks(prev => removeLink(prev, link.a, link.b))
    setSay(CHEONRA.removed(title(link.a), title(link.b))); setSaved("idle")
  }

  async function save() {
    setSaved("saving")
    try { await onSaveEntry(buildGraphEntry(links, nodesRecords, Date.now())); setSaved("saved"); setSay(CHEONRA.saved) } catch { setSaved("error") }
  }

  const chosen = selected ? byId.get(selected) : undefined
  const targetNode = target ? byId.get(target) : undefined

  return <div className="dive-overlay interview-overlay" role="dialog" aria-modal="true" aria-label="MC 천라와 지식 그래프">
    <div className="dive-card graph-card">
      <div className="graph-main">
        <p className="dive-eyebrow">CYBER CINEMA // 지식 노드 상영관</p>
        {!nodes.length
          ? <div className="graph-empty"><p>아직 노드가 없어요. '내 경험'에서 기록을 추가하거나 가져오면 이곳에 별로 떠올라요.</p></div>
          : <svg className="graph-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="기록 노드와 연결선">
            <defs><filter id="graph-glow"><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
            {all.map(link => {
              const a = byId.get(link.a), b = byId.get(link.b)
              if (!a || !b) return null
              const mine = userKeys.has(linkKey(link.a, link.b))
              const hot = selected === link.a || selected === link.b
              return <line key={linkKey(link.a, link.b)} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`g-edge ${mine ? "mine" : "auto"} ${hot ? "hot" : ""}`} />
            })}
            {selected && targetNode && chosen && <line x1={chosen.x} y1={chosen.y} x2={targetNode.x} y2={targetNode.y} className="g-edge pending" />}
            {nodes.map(node => {
              const color = PALETTE[groups.indexOf(node.group) % PALETTE.length]
              const isSelected = node.id === selected, isNear = neighbors.has(node.id), isTarget = node.id === target
              return <g key={node.id} className={`g-node ${isSelected ? "sel" : ""} ${isTarget ? "target" : ""}`} role="button" tabIndex={0} aria-pressed={isSelected}
                aria-label={`${node.title}, ${node.group}`} onClick={() => pick(node.id)}
                onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pick(node.id) } }}>
                <circle cx={node.x} cy={node.y} r={isSelected ? 14 : 9} fill={color} filter={isSelected || isNear || isTarget ? "url(#graph-glow)" : undefined} opacity={selected && !isSelected && !isNear && !isTarget ? 0.45 : 1} />
                <circle cx={node.x} cy={node.y} r={20} fill="transparent" />
                {(isSelected || isNear || isTarget) && <text x={node.x} y={node.y - 18} textAnchor="middle" className="g-label">{clip(node.title, 16)}</text>}
              </g>
            })}
            {groups.map(group => {
              const members = nodes.filter(node => node.group === group)
              const x = members.reduce((sum, node) => sum + node.x, 0) / members.length
              const y = Math.max(...members.map(node => node.y)) + 30
              return <text key={group} x={x} y={Math.min(H - 6, y)} textAnchor="middle" className="g-group" fill={PALETTE[groups.indexOf(group) % PALETTE.length]}>{clip(group, 12)}</text>
            })}
          </svg>}
        <div className="graph-legend" aria-hidden="true"><span><i className="auto" />같은 트랙</span><span><i className="mine" />내가 이은 선</span><span>{nodes.length}개 노드 · 선 {all.length}개</span></div>
      </div>

      <aside className="graph-side" aria-label="MC 천라">
        <h2>MC 천라</h2>
        <NpcSay portrait={portrait} name="MC 천라" role="status">{say}</NpcSay>

        {chosen && !targetNode && <section aria-label="선택한 노드">
          <h3>선택한 노드</h3>
          <p className="graph-pick"><b>{chosen.title}</b><small>{chosen.tracks.join(" · ") || "미분류"}</small></p>
          <div className="dive-actions">
            <button type="button" className={`button ${connecting ? "primary" : "secondary"}`} aria-pressed={connecting} onClick={() => { setConnecting(prev => !prev); setSay(connecting ? CHEONRA.pick(chosen.title, chosen.tracks, neighbors.size, suggestions) : CHEONRA.connectMode(chosen.title)) }}>{connecting ? "선 잇기 취소" : "선 잇기"}</button>
          </div>
          {suggestions.length > 0 && <>
            <h3>천라의 제안</h3>
            <ul className="interview-list graph-suggest">
              {suggestions.map(item => <li key={item.record.id}><button type="button" className="interview-pick" onClick={() => suggest(item.record.id, item.reason)}><span>{clip(item.record.title, 28)}</span><small>{item.reason}</small></button></li>)}
            </ul>
          </>}
        </section>}

        {chosen && targetNode && <section aria-label="연결선 만들기">
          <h3>연결선 만들기</h3>
          <p className="graph-pick"><b>{clip(chosen.title, 26)}</b><small>↕</small><b>{clip(targetNode.title, 26)}</b></p>
          <label className="graph-note">왜 이어지나요? (선택)
            <input className="interview-search" value={note} onChange={event => setNote(event.target.value)} maxLength={80} placeholder="예: 같은 인증 흐름의 앞뒤 단계" />
          </label>
          <div className="dive-actions">
            <button type="button" className="button secondary" onClick={() => { setTarget(null); setNote("") }}>취소</button>
            <button type="button" className="button primary" onClick={connect}>이 선으로 잇기</button>
          </div>
        </section>}

        {!chosen && nodes.length > 0 && <p className="dive-meta">노드를 눌러 시작해 보세요.</p>}

        <section aria-label="내가 이은 선">
          <h3>내가 이은 선 {links.length}</h3>
          {links.length
            ? <ul className="interview-list graph-links">{links.map(link => <li key={linkKey(link.a, link.b)}>
              <button type="button" className="interview-pick" onClick={() => pick(link.a)}><span>{clip(title(link.a), 14)} ↔ {clip(title(link.b), 14)}</span><small>{link.note || "(이유 없음)"}</small></button>
              <button type="button" className="graph-drop" aria-label={`${title(link.a)}와 ${title(link.b)} 연결 해제`} onClick={() => drop(link)}>✕</button>
            </li>)}</ul>
            : <p className="dive-meta">아직 이은 선이 없어요.</p>}
        </section>

        {saved === "error" && <p role="alert" className="dive-meta">저장하지 못했어요. 선은 그대로 남아 있어요.</p>}
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={onOpenMap}>기억의 세계 ↗</button>
          <button type="button" className="button secondary" disabled={!links.length || saved === "saving" || saved === "saved"} onClick={() => void save()}>{saved === "saved" ? "노트 저장됨 ✓" : saved === "saving" ? "저장 중…" : "연결 노트 저장"}</button>
          <button type="button" className="button primary" onClick={onClose}>나가기</button>
        </div>
      </aside>
    </div>
  </div>
}

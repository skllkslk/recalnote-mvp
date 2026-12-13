"use client"

import { useEffect, useRef } from "react"
import type { GameRecord } from "./bridge"
import { DiveSession, MIN_UNDERSTANDING } from "./dive"

type Props = {
  session: DiveSession
  records: GameRecord[]
  onUpdate: (change: (session: DiveSession) => DiveSession) => void
  onSubmitShard: () => void
  onRetrySave: () => void
  onLeave: () => void
}

/**
 * The thinking part of a dive, as DOM over the canvas (Korean IME input does not work inside Phaser):
 * briefing -> recall before seeing the original -> reveal side by side -> rebuild in the player's own words.
 */
export function DiveOverlay({ session, records, onUpdate, onSubmitShard, onRetrySave, onLeave }: Props) {
  const area = useRef<HTMLTextAreaElement>(null)
  const { step, current } = session
  const record = records.find(item => item.id === session.shardIds[current])
  const shardCount = session.shardIds.length
  const restoredCount = session.restored.filter(Boolean).length
  const set = (patch: Partial<DiveSession>) => onUpdate(prev => ({ ...prev, ...patch }))
  const setText = (key: "recalls" | "understandings", value: string) =>
    onUpdate(prev => ({ ...prev, [key]: prev[key].map((text, index) => index === prev.current ? value : text) }))

  useEffect(() => { if (step === "recall" || step === "rebuild") area.current?.focus() }, [step, current])

  if (step === "idle") return null

  const stage = (label: string) => <p className="dive-eyebrow">MEMORY DIVE // {session.topic} · 조각 {current + 1}/{shardCount} · {label}</p>

  return <div className="dive-overlay" role="dialog" aria-modal="true" aria-label="기억 복구">
    <div className="dive-card">
      {step === "briefing" && <>
        <p className="dive-eyebrow">MISSION 001 · 기억 오락실</p>
        <h2>클로 머신 속 “{session.topic}”의 기억</h2>
        <p>오랫동안 열어보지 않은 기억 조각이 클로 머신 안에서 손상된 채 발견되었습니다. 원본을 보기 전에 먼저 스스로 떠올려 보고, 원본과 비교한 뒤 내 말로 다시 정리해 기억을 안정화하세요.</p>
        <ul className="dive-shards">{session.shardIds.map(id => <li key={id}>◇ {records.find(item => item.id === id)?.title ?? "(삭제된 기록)"}</li>)}</ul>
        <dl className="dive-goal"><div><dt>완료 조건</dt><dd>기억 조각 {shardCount}개 안정화</dd></div><div><dt>권장 시간</dt><dd>15분 (강제 아님)</dd></div></dl>
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={onLeave}>취소</button>
          <button type="button" className="button primary" onClick={() => set({ step: "idle" })}>게임 시작</button>
        </div>
      </>}

      {step === "recall" && <>
        {stage("1 · 상기")}
        <h2>{record?.title ?? "(삭제된 기록)"}</h2>
        <p className="dive-meta">{record?.tracks?.join(" · ")}{record?.createdAt ? ` · ${record.createdAt.slice(0, 10)}` : ""}</p>
        <p>원본을 열기 전에, 이 작업에서 기억나는 것을 자기 말로 적어 보세요. 역할, 문제, 해결 방법, 결과 — 기억나는 만큼만 괜찮습니다.</p>
        <textarea ref={area} value={session.recalls[current]} onChange={event => setText("recalls", event.target.value)} placeholder="내가 기억하는 것…" aria-label="기억나는 내용" />
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={() => set({ step: "idle" })}>나중에</button>
          <button type="button" className="button primary" onClick={() => set({ step: "reveal" })}>{session.recalls[current].trim() ? "원본 열어보기" : "기억나지 않아요 · 원본 열기"}</button>
        </div>
      </>}

      {step === "reveal" && <>
        {stage("2 · 확인")}
        <h2>{record?.title ?? "(삭제된 기록)"}</h2>
        <div className="dive-compare">
          <section><h3>내가 기억한 것</h3><pre>{session.recalls[current].trim() || "(기억나지 않음)"}</pre></section>
          <section><h3>원본 기록</h3><pre>{record?.contentMarkdown ?? "원본을 찾을 수 없습니다."}</pre></section>
        </div>
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={() => set({ step: "recall" })}>돌아가기</button>
          <button type="button" className="button primary" onClick={() => set({ step: "rebuild" })}>다음 · 내 말로 정리</button>
        </div>
      </>}

      {step === "rebuild" && <>
        {stage("3 · 재구성")}
        <h2>{record?.title ?? "(삭제된 기록)"}</h2>
        <p>기억과 원본은 무엇이 달랐나요? 놓쳤던 점, 새로 이해한 점을 한 문단으로 정리하면 이 조각이 안정화됩니다.</p>
        <textarea ref={area} value={session.understandings[current]} onChange={event => setText("understandings", event.target.value)} placeholder="새로 이해한 점…" aria-label="새로 이해한 내용" />
        <div className="dive-actions">
          <small>{session.understandings[current].trim().length}/{MIN_UNDERSTANDING}자 이상</small>
          <button type="button" className="button secondary" onClick={() => set({ step: "reveal" })}>원본 다시 보기</button>
          <button type="button" className="button primary" disabled={session.understandings[current].trim().length < MIN_UNDERSTANDING} onClick={onSubmitShard}>이 조각 안정화</button>
        </div>
      </>}

      {step === "saving" && <><p className="dive-eyebrow">MEMORY DIVE // {session.topic}</p><h2>기억을 정리하는 중…</h2><p role="status">복구한 내용을 기록으로 저장하고 있습니다.</p></>}

      {step === "error" && <>
        <p className="dive-eyebrow">저장 실패</p>
        <h2>복구한 내용을 저장하지 못했어요</h2>
        <p role="alert">{session.error ?? "알 수 없는 오류가 발생했습니다."} 입력한 내용은 그대로 남아 있습니다.</p>
        <div className="dive-actions"><button type="button" className="button secondary" onClick={() => set({ step: "idle" })}>닫기</button><button type="button" className="button primary" onClick={onRetrySave}>다시 저장</button></div>
      </>}

      {step === "summary" && <>
        <p className="dive-eyebrow">MEMORY STABILIZED · {restoredCount}/{shardCount}</p>
        <h2>“{session.topic}” 구역에 불이 켜졌습니다</h2>
        <p>안정화한 기억이 새 기록으로 저장되었습니다.</p>
        <p className="dive-meta">{session.savedTitle}</p>
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={() => set({ step: "idle" })}>오락실에 더 머물기</button>
          <button type="button" className="button primary" onClick={onLeave}>도시로 돌아가기</button>
        </div>
      </>}
    </div>
  </div>
}

"use client"

import { NpcSay } from "./NpcSay"
import { useEffect, useMemo, useRef } from "react"
import type { GameRecord } from "./bridge"
import { AREAS, ClinicState, DUES, MIN_CLINIC_ANSWER, buildClinicQuestions, diagnose, reactToAnswer } from "./clinic"
import { InterviewProfile, searchRecords } from "./interview"

type Props = {
  portrait?: string
  state: ClinicState
  records: GameRecord[]
  profile: InterviewProfile
  onUpdate: (change: (state: ClinicState) => ClinicState) => void
  onSave: () => void
  onClose: () => void
}

const MAX_AREAS = 3

/**
 * The consultation at the doctor's desk, as DOM over the canvas (Korean input does not work inside Phaser):
 * pick what to talk about, answer four questions (symptom, cause, suggestion, prescription), and read the chart.
 * Everything here is rule-based; no AI is involved.
 */
export function ClinicOverlay({ portrait, state, records, profile, onUpdate, onSave, onClose }: Props) {
  const area = useRef<HTMLTextAreaElement>(null)
  const call = profile.displayName.trim() ? `${profile.displayName.trim()}님` : "환자분"
  const byId = useMemo(() => new Map(records.map(record => [record.id, record])), [records])
  const chosen = state.recordId ? byId.get(state.recordId) : undefined
  const results = useMemo(() => state.step === "intake" ? searchRecords(records, state.query, profile, 6) : [], [state.step, state.query, records, profile])
  const question = state.questions[state.index]
  const answer = state.answers[state.index] ?? ""
  const reaction = question ? reactToAnswer(answer, question.id) : null
  const canRetry = state.step === "reaction" && !!reaction?.vague && !state.nudged[state.index]
  const last = state.index + 1 >= state.questions.length
  const set = (patch: Partial<ClinicState>) => onUpdate(prev => ({ ...prev, ...patch }))
  const setAt = <T,>(list: T[], index: number, value: T) => { const copy = [...list]; copy[index] = value; return copy }

  useEffect(() => { if (state.step === "question") area.current?.focus() }, [state.step, state.index])

  function toggleArea(id: (typeof AREAS)[number]["id"]) {
    onUpdate(prev => prev.areas.includes(id)
      ? { ...prev, areas: prev.areas.filter(item => item !== id) }
      : { ...prev, areas: [...prev.areas, id].slice(-MAX_AREAS) })
  }

  function begin() {
    onUpdate(prev => ({ ...prev, step: "question", index: 0, answers: [], nudged: [], questions: buildClinicQuestions(prev.areas, prev.recordId ? byId.get(prev.recordId) : undefined, profile) }))
  }

  function next() {
    onUpdate(prev => prev.index + 1 < prev.questions.length ? { ...prev, index: prev.index + 1, step: "question" } : { ...prev, step: "chart" })
  }

  const diagnosis = state.step === "chart" || state.step === "saving" || state.step === "error" ? diagnose(state.areas, state.answers) : null
  const dueLabel = DUES.find(item => item.id === state.due)?.label

  return <div className="dive-overlay interview-overlay" role="dialog" aria-modal="true" aria-label="닥터 미라와 상담">
    <div className="dive-card interview-card clinic-card">
      {state.step === "intake" && <>
        <p className="dive-eyebrow">CYBER·DOC // 사이버 진료실</p>
        <h2>닥터 미라의 상담</h2>
        <p className="boss-line">“어서 와요, {call}. 오늘은 어디가 불편한지, 어떻게 나아지고 싶은지 같이 얘기해봐요.”</p>
        <h3>어느 쪽 얘기를 할까요? (최대 {MAX_AREAS}개)</h3>
        <div className="interview-chips" aria-label="상담 영역">
          {AREAS.map(item => {
            const on = state.areas.includes(item.id)
            return <button key={item.id} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => toggleArea(item.id)}>{on ? "✓ " : ""}{item.label}</button>
          })}
        </div>
        <h3>진료할 기록이 있다면 골라주세요 (선택)</h3>
        <input className="interview-search" value={state.query} onChange={event => set({ query: event.target.value })} placeholder="검색: 제목, 내용, 트랙" aria-label="기록 검색" />
        <ul className="interview-list" aria-label={state.query.trim() ? "검색 결과" : "추천 기록"}>
          {results.map(({ record: item, score }) => {
            const on = state.recordId === item.id
            return <li key={item.id}>
              <button type="button" className={`interview-pick ${on ? "on" : ""}`} aria-pressed={on} onClick={() => set({ recordId: on ? undefined : item.id })}>
                <span>{score > 0 && <b className="fit">★</b>} {item.title}</span>
                <small>{item.tracks?.join(" · ") || "미분류"}</small>
              </button>
            </li>
          })}
          {!results.length && <li className="dive-meta">검색 결과가 없어요. 기록 없이도 상담할 수 있어요.</li>}
        </ul>
        <p className="dive-meta">{chosen ? `선택한 기록: ${chosen.title}` : "기록 없이 상담합니다."}</p>
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={onClose}>나가기</button>
          <button type="button" className="button primary" onClick={begin}>진료 시작</button>
        </div>
      </>}

      {state.step === "question" && question && <>
        <p className="dive-eyebrow">문진 {state.index + 1} / {state.questions.length} · {question.label}</p>
        <NpcSay portrait={portrait} name="닥터 미라">{question.text}</NpcSay>
        <textarea ref={area} value={answer} onChange={event => onUpdate(prev => ({ ...prev, answers: setAt(prev.answers, prev.index, event.target.value) }))} placeholder="편하게 적어보세요…" aria-label="내 답변" />
        {question.id === "action" && <div className="interview-chips" aria-label="복용 기한">
          <span className="dive-meta">복용 기한:</span>
          {DUES.map(item => <button key={item.id} type="button" className={`chip ${state.due === item.id ? "on" : ""}`} aria-pressed={state.due === item.id} onClick={() => set({ due: item.id })}>{item.label}</button>)}
        </div>}
        <div className="dive-actions">
          <small>{answer.trim().length}자 · {MIN_CLINIC_ANSWER}자 이상이면 더 정확해요</small>
          <button type="button" className="button primary" disabled={!answer.trim()} onClick={() => set({ step: "reaction" })}>말하기</button>
        </div>
      </>}

      {state.step === "reaction" && question && reaction && <>
        <p className="dive-eyebrow">문진 {state.index + 1} / {state.questions.length} · 닥터의 반응</p>
        <NpcSay portrait={portrait} name="닥터 미라">{canRetry || !reaction.vague || !state.nudged[state.index] ? reaction.text : "알겠어요, 일단 여기까지 적어둘게요. 다음에 더 말해줘도 좋아요."}</NpcSay>
        <div className="dive-actions">
          {canRetry && <button type="button" className="button secondary" onClick={() => onUpdate(prev => ({ ...prev, nudged: setAt(prev.nudged, prev.index, true), step: "question" }))}>다시 말하기</button>}
          <button type="button" className="button primary" onClick={next}>{last ? "처방전 받기" : canRetry ? "그냥 넘어가기" : "다음"}</button>
        </div>
      </>}

      {diagnosis && state.step === "chart" && <>
        <p className="dive-eyebrow">CYBER·DOC // 처방전</p>
        <h2>진단: {diagnosis.name}</h2>
        <NpcSay portrait={portrait} name="닥터 미라">{diagnosis.summary}</NpcSay>
        <ul className="interview-recap">
          {state.questions.map((item, index) => <li key={item.id}><b>{item.label}</b><br /><small>{state.answers[index]?.trim() || "(적지 않음)"}</small></li>)}
        </ul>
        <p className="dive-meta">복용 기한: {dueLabel}{chosen ? ` · 진료한 기록: ${chosen.title}` : ""}</p>
        {state.savedTitle && <p className="dive-meta" role="status">차트에 적어뒀어요: {state.savedTitle}</p>}
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={onClose}>진료실에 남기</button>
          <button type="button" className="button primary" disabled={!!state.savedTitle} onClick={onSave}>{state.savedTitle ? "저장됨 ✓" : "진료 차트 저장"}</button>
        </div>
      </>}

      {state.step === "saving" && <><p className="dive-eyebrow">CYBER·DOC</p><h2>차트를 적는 중…</h2><p role="status">닥터 미라가 오늘 진료 내용을 정리하고 있어요.</p></>}

      {state.step === "error" && <>
        <p className="dive-eyebrow">저장 실패</p>
        <h2>차트를 저장하지 못했어요</h2>
        <p role="alert">{state.error ?? "알 수 없는 오류가 발생했습니다."} 답변은 그대로 남아 있어요.</p>
        <div className="dive-actions"><button type="button" className="button secondary" onClick={() => set({ step: "chart" })}>닫기</button><button type="button" className="button primary" onClick={onSave}>다시 저장</button></div>
      </>}
    </div>
  </div>
}

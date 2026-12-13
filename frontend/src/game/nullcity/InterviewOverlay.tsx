"use client"

import { NpcSay } from "./NpcSay"
import { useEffect, useMemo, useRef } from "react"
import type { GameRecord } from "./bridge"
import {
  Flags, InterviewProfile, InterviewState, MAX_PICKS, SKIPPED, buildQuestions, evaluateAnswer, randomRecord, searchRecords, shouldNudge, summarize,
} from "./interview"

type Props = {
  portrait?: string
  state: InterviewState
  records: GameRecord[]
  profile: InterviewProfile
  onUpdate: (change: (state: InterviewState) => InterviewState) => void
  onSave: () => void
  onClose: () => void
}

const STAGE_LABEL = { role: "역할", challenge: "문제 해결", result: "결과", goal: "목표 연결" } as const
const FLAG_LABEL: [keyof Flags, string][] = [["number", "수치"], ["role", "내 역할"], ["action", "행동"], ["result", "결과"], ["grounded", "기록과 일치"]]

/**
 * The talk at the counter, as DOM over the canvas (Korean input does not work inside Phaser): pick the records
 * to be asked about by searching or at random, answer four questions from the bartender, and read his verdict.
 * Everything here is rule-based; no AI is involved.
 */
export function InterviewOverlay({ portrait, state, records, profile, onUpdate, onSave, onClose }: Props) {
  const area = useRef<HTMLTextAreaElement>(null)
  const call = profile.displayName.trim() ? `${profile.displayName.trim()}님` : "손님"
  const byId = useMemo(() => new Map(records.map(record => [record.id, record])), [records])
  const results = useMemo(() => state.step === "setup" ? searchRecords(records, state.query, profile) : [], [state.step, state.query, records, profile])
  const question = state.questions[state.index]
  const record = question ? byId.get(question.recordId) : undefined
  const set = (patch: Partial<InterviewState>) => onUpdate(prev => ({ ...prev, ...patch }))
  const setAt = <T,>(list: T[], index: number, value: T) => { const copy = [...list]; copy[index] = value; return copy }

  useEffect(() => { if (state.step === "question") area.current?.focus() }, [state.step, state.index])

  function toggle(id: string) {
    onUpdate(prev => prev.selected.includes(id)
      ? { ...prev, selected: prev.selected.filter(item => item !== id) }
      : { ...prev, selected: [...prev.selected, id].slice(-MAX_PICKS) })
  }

  function pickRandom() {
    const picked = randomRecord(records, new Set(state.selected), Date.now())
    if (picked) onUpdate(prev => ({ ...prev, selected: [...prev.selected.filter(id => id !== picked.id), picked.id].slice(-MAX_PICKS) }))
  }

  function begin() {
    const chosen = state.selected.map(id => byId.get(id)).filter((item): item is GameRecord => !!item)
    onUpdate(prev => ({
      ...prev, step: "question", index: 0, answers: [], evaluations: [], nudged: [],
      questions: buildQuestions(chosen, profile, Date.now() % 1000),
    }))
  }

  function submit(skipped: boolean) {
    if (!question) return
    const typed = state.answers[state.index] ?? ""
    const answer = skipped ? SKIPPED : typed
    const evaluation = evaluateAnswer(answer, record, question.stage, profile)
    onUpdate(prev => ({
      ...prev,
      answers: setAt(prev.answers, prev.index, answer),
      evaluations: setAt(prev.evaluations, prev.index, evaluation),
      step: "reaction",
    }))
  }

  /** A short answer may be retried once; using the retry spends it. */
  function retry() {
    onUpdate(prev => ({ ...prev, nudged: setAt(prev.nudged, prev.index, true), step: "question" }))
  }

  function next() {
    onUpdate(prev => prev.index + 1 < prev.questions.length ? { ...prev, index: prev.index + 1, step: "question" } : { ...prev, step: "summary" })
  }

  const evaluation = state.evaluations[state.index]
  const canRetry = state.step === "reaction" && !!evaluation && shouldNudge(evaluation, !!state.nudged[state.index])
  const reactionText = evaluation && evaluation.flags.short && !evaluation.flags.skipped && state.nudged[state.index]
    ? "알겠어요, 일단 넘어가볼게요. 다음엔 조금만 더 길게 말해봐요."
    : evaluation?.reaction
  const summary = state.step === "summary" || state.step === "saving" || state.step === "error" ? summarize(state.evaluations) : null

  return <div className="dive-overlay interview-overlay" role="dialog" aria-modal="true" aria-label="마스터와 면접 연습">
    <div className="dive-card interview-card">
      {state.step === "setup" && <>
        <p className="dive-eyebrow">VOID BAR // 마스터의 가게</p>
        <h2>마스터와 면접 연습</h2>
        <p className="boss-line">“어서 와요, {call}! 한 잔 놓고 편하게 얘기해봐요. 오늘은 어떤 경험으로 연습해볼까요?”</p>
        <p className="dive-meta">직무: {profile.occupation.trim() || "미설정"} · 목표: {profile.currentGoal.trim() || "미설정 (프로필에 목표를 적으면 추천이 더 정확해져요)"}</p>
        <input className="interview-search" value={state.query} onChange={event => set({ query: event.target.value })} placeholder="검색: 제목, 내용, 트랙" aria-label="기록 검색" />
        <ul className="interview-list" aria-label={state.query.trim() ? "검색 결과" : "추천 기록"}>
          {results.map(({ record: item, score }) => {
            const on = state.selected.includes(item.id)
            return <li key={item.id}>
              <button type="button" className={`interview-pick ${on ? "on" : ""}`} aria-pressed={on} onClick={() => toggle(item.id)}>
                <span>{score > 0 && <b className="fit">★</b>} {item.title}</span>
                <small>{item.tracks?.join(" · ") || "미분류"}{item.createdAt ? ` · ${item.createdAt.slice(0, 10)}` : ""}</small>
              </button>
            </li>
          })}
          {!results.length && <li className="dive-meta">검색 결과가 없어요. 다른 단어로 찾아보거나 랜덤을 눌러보세요.</li>}
        </ul>
        <div className="interview-chips" aria-label="선택한 기록">
          {state.selected.map(id => <button key={id} type="button" className="chip" onClick={() => toggle(id)} aria-label={`선택 해제: ${byId.get(id)?.title ?? ""}`}>{byId.get(id)?.title ?? "(삭제된 기록)"} ✕</button>)}
          {!state.selected.length && <span className="dive-meta">기록을 1~{MAX_PICKS}개 골라주세요.</span>}
        </div>
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={onClose}>나가기</button>
          <button type="button" className="button secondary" onClick={pickRandom} disabled={!records.length}>랜덤 뽑기</button>
          <button type="button" className="button primary" disabled={!state.selected.length} onClick={begin}>면접 시작 ({state.selected.length}/{MAX_PICKS})</button>
        </div>
      </>}

      {state.step === "question" && question && <>
        <p className="dive-eyebrow">Q{state.index + 1} / {state.questions.length} · {STAGE_LABEL[question.stage]} · 「{record?.title ?? "삭제된 기록"}」</p>
        <NpcSay portrait={portrait} name="마스터">{question.text}</NpcSay>
        <textarea ref={area} value={state.answers[state.index] ?? ""} onChange={event => onUpdate(prev => ({ ...prev, answers: setAt(prev.answers, prev.index, event.target.value) }))} placeholder="편하게 말하듯이 적어보세요…" aria-label="내 답변" />
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={() => submit(true)}>모르겠어요 (넘어가기)</button>
          <button type="button" className="button primary" disabled={!(state.answers[state.index] ?? "").trim()} onClick={() => submit(false)}>답하기</button>
        </div>
      </>}

      {state.step === "reaction" && question && evaluation && <>
        <p className="dive-eyebrow">Q{state.index + 1} / {state.questions.length} · 마스터의 반응</p>
        <NpcSay portrait={portrait} name="마스터">{reactionText}</NpcSay>
        {!evaluation.flags.short && <ul className="flag-list" aria-label="답변 점검">
          {FLAG_LABEL.map(([key, label]) => <li key={key} className={evaluation.flags[key] ? "ok" : "miss"}>{evaluation.flags[key] ? "✓" : "△"} {label}</li>)}
        </ul>}
        <div className="dive-actions">
          {canRetry && <button type="button" className="button secondary" onClick={retry}>다시 답하기</button>}
          <button type="button" className="button primary" onClick={next}>{state.index + 1 < state.questions.length ? (canRetry ? "그냥 넘어가기" : "다음 질문") : "총평 듣기"}</button>
        </div>
      </>}

      {summary && state.step === "summary" && <>
        <p className="dive-eyebrow">VOID BAR // 총평 · {summary.average}/100</p>
        <h2>{summary.title}</h2>
        <NpcSay portrait={portrait} name="마스터">{summary.line}</NpcSay>
        {summary.tips.length > 0 && <><h3>다음엔 이렇게 해봐요</h3><ul className="dive-shards">{summary.tips.map(tip => <li key={tip}>· {tip}</li>)}</ul></>}
        <ul className="interview-recap">
          {state.questions.map((item, index) => <li key={item.id}><b>Q{index + 1} {STAGE_LABEL[item.stage]}</b> · {state.evaluations[index]?.score ?? 0}점<br /><small>{state.evaluations[index]?.reaction}</small></li>)}
        </ul>
        {state.savedTitle && <p className="dive-meta" role="status">저장했어요: {state.savedTitle}</p>}
        <div className="dive-actions">
          <button type="button" className="button secondary" onClick={onClose}>바에 남기</button>
          <button type="button" className="button primary" disabled={!!state.savedTitle} onClick={onSave}>{state.savedTitle ? "저장됨 ✓" : "면접 기록 저장"}</button>
        </div>
      </>}

      {state.step === "saving" && <><p className="dive-eyebrow">VOID BAR</p><h2>기록을 적어두는 중…</h2><p role="status">마스터가 오늘 얘기를 장부에 적고 있어요.</p></>}

      {state.step === "error" && <>
        <p className="dive-eyebrow">저장 실패</p>
        <h2>기록을 저장하지 못했어요</h2>
        <p role="alert">{state.error ?? "알 수 없는 오류가 발생했습니다."} 답변은 그대로 남아 있어요.</p>
        <div className="dive-actions"><button type="button" className="button secondary" onClick={() => set({ step: "summary" })}>닫기</button><button type="button" className="button primary" onClick={onSave}>다시 저장</button></div>
      </>}
    </div>
  </div>
}

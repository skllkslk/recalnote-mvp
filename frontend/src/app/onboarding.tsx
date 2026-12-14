"use client"

import { FormEvent, ReactNode, useState } from "react"

export type OnboardingProfile = {
  displayName: string; occupation: string; currentGoal: string; experienceSummary: string
  interests: string[]; useCase: "CAREER" | "LEARNING"
}

type Props = {
  initial: OnboardingProfile
  recordCount: number
  avatar: ReactNode
  onUploadZip: (file: File) => Promise<string>
  onSaveNote: (title: string, content: string) => Promise<void>
  onFinish: (profile: OnboardingProfile) => Promise<void>
}

const STEPS = ["기록 올리기", "코드네임", "다음 타깃"] as const
const MAX_ZIP = 10 * 1024 * 1024

/** First-login briefing, told as a heist: stash memories, pick a codename, name the next target (goal). */
export function Onboarding({ initial, recordCount, avatar, onUploadZip, onSaveNote, onFinish }: Props) {
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [mode, setMode] = useState<"zip" | "note">("zip")
  const [zip, setZip] = useState<File | null>(null)
  const [noteTitle, setNoteTitle] = useState("")
  const [noteContent, setNoteContent] = useState("")
  const [draft, setDraft] = useState<OnboardingProfile>(initial)
  const [interests, setInterests] = useState(initial.interests.join(", "))

  async function run(task: () => Promise<void>) {
    setBusy(true); setError("")
    try { await task() } catch (cause) { setError(cause instanceof Error ? cause.message : "처리하지 못했습니다.") }
    finally { setBusy(false) }
  }

  function uploadZip(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      if (!zip || !zip.name.toLowerCase().endsWith(".zip")) throw new Error("Notion에서 내보낸 ZIP 파일을 선택해 주세요.")
      if (zip.size > MAX_ZIP) throw new Error("ZIP 파일이 10 MiB를 초과했습니다. 페이지나 프로젝트를 나누어 내보내 주세요.")
      setMessage(await onUploadZip(zip)); setZip(null)
    })
  }

  function saveNote(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      if (!noteTitle.trim() || !noteContent.trim()) throw new Error("제목과 내용을 입력해 주세요.")
      await onSaveNote(noteTitle.trim(), noteContent.trim())
      setNoteTitle(""); setNoteContent(""); setMessage("기록을 저장했어요. 더 남기거나 다음 단계로 넘어가세요.")
    })
  }

  function finish(event: FormEvent) {
    event.preventDefault()
    void run(() => onFinish({ ...draft, interests: interests.split(",").map(item => item.trim()).filter(Boolean) }))
  }

  const set = (patch: Partial<OnboardingProfile>) => setDraft(current => ({ ...current, ...patch }))

  return <section className="ns-panel ob" aria-label="처음 시작하기">
    <ol className="ob-steps" aria-label="진행 단계">
      {STEPS.map((label, index) => <li key={label} className={index === step ? "current" : index < step ? "done" : ""} aria-current={index === step ? "step" : undefined}><i>{index < step ? "✓" : index + 1}</i><span>{label}</span></li>)}
    </ol>
    <div className="ob-npc"><span className="ob-avatar">{avatar}</span><p>{[
      "Null City에서는 네 기록이 곧 도시야. 훔쳐 갈 기억부터 챙겨두자.",
      "좋아, 이제 코드네임이랑 간단한 신상만 알려줘. 가이드가 맥락을 알아야 일을 도울 수 있거든.",
      "마지막이야. 요즘 제일 기록으로 남기고 싶은 걸 말해줘. 그게 다음 타깃이야.",
    ][step]}</p></div>
    {error && <p role="alert" className="ob-error">{error}</p>}

    {step === 0 && <div className="ob-body">
      <div><h2>챙겨 갈 기억이 있나요?</h2><p className="ob-lead">Notion ZIP을 통째로 올리면 한 번에 쌓이고, 몇 조각만 직접 적어도 충분해요. 가져온 기록은 Null City의 도시가 됩니다. 급하면 빈손으로 들어가도 돼요.</p></div>
      <div className="ob-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === "zip"} disabled={busy} className={mode === "zip" ? "selected" : ""} onClick={() => setMode("zip")}>↥ ZIP 통째로</button>
        <button type="button" role="tab" aria-selected={mode === "note"} disabled={busy} className={mode === "note" ? "selected" : ""} onClick={() => setMode("note")}>✎ 몇 조각만 직접</button>
      </div>
      {mode === "zip" ? <form onSubmit={uploadZip} className="ob-form">
        <label className="ob-drop"><input type="file" accept=".zip,application/zip" disabled={busy} onChange={event => setZip(event.target.files?.[0] ?? null)} />
          <strong>{zip ? zip.name : "Notion ZIP 선택"}</strong>
          <small>Notion → 내보내기 → Markdown &amp; CSV, 하위 페이지 포함 · 압축 해제 없이 그대로 · 10 MiB 이하</small></label>
        <button type="submit" className="ob-btn primary" disabled={busy || !zip}>{busy ? "털어오는 중…" : "ZIP 가져오기"}</button>
      </form> : <form onSubmit={saveNote} className="ob-form">
        <label>제목<input value={noteTitle} disabled={busy} onChange={event => setNoteTitle(event.target.value)} placeholder="예: 검색 전환 개선 프로젝트 회고" /></label>
        <label>내용<textarea rows={6} value={noteContent} disabled={busy} onChange={event => setNoteContent(event.target.value)} placeholder="상황, 내가 한 일, 결과를 편하게 적어주세요." /></label>
        <button type="submit" className="ob-btn primary" disabled={busy || !noteTitle.trim() || !noteContent.trim()}>{busy ? "저장 중…" : "기록 저장"}</button>
      </form>}
      {message && <p role="status" className="ob-ok">{message}</p>}
      <div className="ob-nav"><span className="ob-count">챙긴 기억 {recordCount}개</span>
        <button type="button" className="ob-btn primary" disabled={busy} onClick={() => { setError(""); setStep(1) }}>{recordCount ? "다음 →" : "빈손으로 진입 →"}</button></div>
    </div>}

    {step === 1 && <form className="ob-body" onSubmit={event => { event.preventDefault(); setStep(2) }}>
      <div><h2>코드네임을 정하세요</h2><p className="ob-lead">이 정보는 가이드가 맥락을 이해하는 데만 쓰여요. 아는 만큼만 적어도 괜찮아요.</p></div>
      <div className="ob-form">
        <label>코드네임<input value={draft.displayName} onChange={event => set({ displayName: event.target.value })} placeholder="예: 김리콜" required /></label>
        <label>현재 역할 <small>선택</small><input value={draft.occupation} onChange={event => set({ occupation: event.target.value })} placeholder="예: 백엔드 개발자" /></label>
        <label>경력·경험 요약 <small>선택</small><textarea rows={4} value={draft.experienceSummary} onChange={event => set({ experienceSummary: event.target.value })} placeholder="연차, 주요 분야, 해온 일을 간단히 적어보세요." /></label>
        <label>관심 분야 <small>쉼표로 구분 · 선택</small><input value={interests} onChange={event => setInterests(event.target.value)} placeholder="예: Spring Boot, 접근성, 데이터" /></label>
      </div>
      <div className="ob-nav"><button type="button" className="ob-btn" onClick={() => setStep(0)}>← 이전</button><button type="submit" className="ob-btn primary" disabled={!draft.displayName.trim()}>다음 →</button></div>
    </form>}

    {step === 2 && <form className="ob-body" onSubmit={finish}>
      <div><h2>다음 타깃은 뭐예요?</h2><p className="ob-lead">요즘 가장 기록으로 남기고 싶은 것이 곧 목표예요. 가이드가 그에 맞춰 질문하고 결과물을 제안합니다. 언제든 프로필에서 바꿀 수 있어요.</p></div>
      <div className="ob-goals" role="radiogroup" aria-label="목표 유형">
        <button type="button" role="radio" aria-checked={draft.useCase === "CAREER"} className={draft.useCase === "CAREER" ? "selected" : ""} onClick={() => set({ useCase: "CAREER" })}><strong>내 경력 정리하기</strong><small>경험을 성과 중심의 경력기술서로</small></button>
        <button type="button" role="radio" aria-checked={draft.useCase === "LEARNING"} className={draft.useCase === "LEARNING" ? "selected" : ""} onClick={() => set({ useCase: "LEARNING" })}><strong>배움 이어가기</strong><small>경험과 목표를 다음 학습 단계로</small></button>
      </div>
      <div className="ob-form"><label>나의 목표<textarea rows={4} value={draft.currentGoal} onChange={event => set({ currentGoal: event.target.value })} placeholder={draft.useCase === "LEARNING" ? "예: 실제 프로젝트에 적용할 수 있게 Spring Security 익히기" : "예: 3개월 안에 이직용 경력기술서 완성하기"} required /></label></div>
      <div className="ob-nav"><button type="button" className="ob-btn" disabled={busy} onClick={() => setStep(1)}>← 이전</button><button type="submit" className="ob-btn primary" disabled={busy || !draft.currentGoal.trim()}>{busy ? "저장 중…" : "시작"}</button></div>
    </form>}
  </section>
}

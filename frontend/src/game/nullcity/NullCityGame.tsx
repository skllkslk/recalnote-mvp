"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type Phaser from "phaser"
import { createNullCityGame, destroyNullCityGame } from "./createGame"
import { DiveOverlay } from "./DiveOverlay"
import { DiveSession, RecallEntry, buildRecallEntry, newSession } from "./dive"
import { ClinicOverlay } from "./ClinicOverlay"
import { ClinicState, buildChart, newClinic } from "./clinic"
import { npcPortrait } from "./NpcSay"
import { GraphOverlay } from "./GraphOverlay"
import { InterviewOverlay } from "./InterviewOverlay"
import { InterviewProfile, InterviewState, buildInterviewEntry, newInterview } from "./interview"
import { REGISTRY, type DiveView, type GameRecord } from "./bridge"

type Props = {
  /** Records the city is built from (the player's own recall and interview notes are excluded by the page). */
  records: GameRecord[]
  /** Who the bartender is talking to: name, job and goal decide which records he suggests. */
  profile: InterviewProfile
  /** Ids of records already restored in earlier dives. */
  restoredIds: string[]
  /** Freeze the game while an overlay such as the record drawer is open. */
  paused: boolean
  onOpenRecord: (id: string) => void
  onSaveRecall: (entry: RecallEntry) => Promise<void>
  /** True while a dive is running, so the page can hide its own chrome. */
  onFocusChange: (focus: boolean) => void
  onExit: () => void
  onOpenArchive: () => void
  onOpenKnowledgeMap: () => void
}

export default function NullCityGame({ records, profile, restoredIds, paused, onOpenRecord, onSaveRecall, onFocusChange, onExit, onOpenArchive, onOpenKnowledgeMap }: Props) {
  const stageRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<Phaser.Game | null>(null)
  const [session, setSession] = useState<DiveSession | null>(null)
  const [interview, setInterview] = useState<InterviewState | null>(null)
  const [inBar, setInBar] = useState(false)
  const [clinic, setClinic] = useState<ClinicState | null>(null)
  const [inClinic, setInClinic] = useState(false)
  const [graphOpen, setGraphOpen] = useState(false)
  const [inCinema, setInCinema] = useState(false)
  const latest = useRef({ records, profile, restoredIds, paused, onOpenRecord, onSaveRecall, onOpenKnowledgeMap })
  useEffect(() => { latest.current = { records, profile, restoredIds, paused, onOpenRecord, onSaveRecall, onOpenKnowledgeMap } })

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    // A fresh child per mount keeps React Strict Mode's mount → unmount → mount from reusing a dying canvas.
    const canvasHost = document.createElement("div")
    canvasHost.className = "nullcity-canvas"
    stage.appendChild(canvasHost)
    const game = createNullCityGame(canvasHost, {
      records: latest.current.records,
      restored: latest.current.restoredIds,
      paused: latest.current.paused,
      host: {
        openRecord: id => latest.current.onOpenRecord(id),
        beginDive: (topic, shardIds) => setSession(newSession(topic, shardIds, Date.now())),
        interactShard: index => setSession(prev => prev && prev.step === "idle" ? { ...prev, current: index, step: "recall" } : prev),
        leaveDive: () => setSession(null),
        enterBar: () => setInBar(true),
        openInterview: () => setInterview(prev => prev ?? newInterview(Date.now())),
        leaveBar: () => { setInBar(false); setInterview(null) },
        enterClinic: () => setInClinic(true),
        openClinic: () => setClinic(prev => prev ?? newClinic(Date.now())),
        leaveClinic: () => { setInClinic(false); setClinic(null) },
        enterCinema: () => setInCinema(true),
        openGraph: () => setGraphOpen(true),
        leaveCinema: () => { setInCinema(false); setGraphOpen(false) },
        openKnowledgeMap: () => latest.current.onOpenKnowledgeMap(),
      },
    })
    gameRef.current = game
    return () => {
      gameRef.current = null
      destroyNullCityGame(game)
      canvasHost.remove()
    }
  }, [])

  useEffect(() => { gameRef.current?.registry.set(REGISTRY.records, records) }, [records])
  useEffect(() => { gameRef.current?.registry.set(REGISTRY.restored, restoredIds) }, [restoredIds])

  // Mirror the session into the memory scene: which shards exist and which are restored.
  const restoredKey = session?.restored.join(",") ?? ""
  const shardKey = session?.shardIds.join("|") ?? ""
  const topic = session?.topic
  const startedAt = session?.startedAt
  useEffect(() => {
    const registry = gameRef.current?.registry
    if (!registry) return
    if (!topic || startedAt === undefined) { registry.set(REGISTRY.dive, null); return }
    const flags = restoredKey.split(",").map(flag => flag === "true")
    const view: DiveView = {
      topic, startedAt,
      shards: shardKey.split("|").map((id, index) => ({
        id, title: latest.current.records.find(record => record.id === id)?.title ?? "(삭제된 기록)", restored: !!flags[index],
      })),
    }
    registry.set(REGISTRY.dive, view)
  }, [topic, startedAt, shardKey, restoredKey])

  useEffect(() => { onFocusChange(session !== null || inBar || inClinic || inCinema) }, [session, inBar, inClinic, inCinema, onFocusChange])
  useEffect(() => () => onFocusChange(false), [onFocusChange])

  const overlayOpen = (!!session && session.step !== "idle") || interview !== null || clinic !== null || graphOpen
  useEffect(() => { gameRef.current?.registry.set(REGISTRY.paused, paused || overlayOpen) }, [paused, overlayOpen])

  const save = useCallback(async (finished: DiveSession) => {
    setSession(prev => prev && { ...prev, step: "saving", error: undefined })
    const entry = buildRecallEntry(finished, latest.current.records, Date.now())
    try {
      await latest.current.onSaveRecall(entry)
      setSession(prev => prev && { ...prev, step: "summary", savedTitle: entry.title })
    } catch (cause) {
      setSession(prev => prev && { ...prev, step: "error", error: cause instanceof Error ? cause.message : "저장하지 못했습니다." })
    }
  }, [])

  const saveInterview = useCallback(async (finished: InterviewState) => {
    setInterview(prev => prev && { ...prev, step: "saving", error: undefined })
    const entry = buildInterviewEntry(finished, latest.current.records, latest.current.profile, Date.now())
    try {
      await latest.current.onSaveRecall(entry)
      setInterview(prev => prev && { ...prev, step: "summary", savedTitle: entry.title })
    } catch (cause) {
      setInterview(prev => prev && { ...prev, step: "error", error: cause instanceof Error ? cause.message : "저장하지 못했습니다." })
    }
  }, [])

  const saveClinic = useCallback(async (finished: ClinicState) => {
    setClinic(prev => prev && { ...prev, step: "saving", error: undefined })
    const record = finished.recordId ? latest.current.records.find(item => item.id === finished.recordId) : undefined
    const entry = buildChart(finished, record, latest.current.profile, Date.now())
    try {
      await latest.current.onSaveRecall(entry)
      setClinic(prev => prev && { ...prev, step: "chart", savedTitle: entry.title })
    } catch (cause) {
      setClinic(prev => prev && { ...prev, step: "error", error: cause instanceof Error ? cause.message : "저장하지 못했습니다." })
    }
  }, [])

  function submitShard() {
    if (!session) return
    const restored = session.restored.map((done, index) => done || index === session.current)
    const next = { ...session, restored }
    if (restored.every(Boolean)) { setSession(next); void save(next) }
    else setSession({ ...next, step: "idle" })
  }

  function toggleFullscreen() {
    const stage = stageRef.current
    if (!stage) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void stage.requestFullscreen?.().catch(() => { /* Some browsers refuse; the windowed view still works. */ })
  }

  return <section className="nullcity-shell" aria-label="Null City">
    <div className="nullcity-bar">
      <button type="button" className="button secondary" onClick={toggleFullscreen}>전체화면</button>
      {!session && <button type="button" className="button secondary" onClick={onOpenArchive}>게임 없이 기록 보기</button>}
      <button type="button" className="button secondary" onClick={session ? () => setSession(null) : onExit}>{session ? "플레이 중단" : "나가기"}</button>
    </div>
    <div ref={stageRef} className="nullcity-stage" role="application" aria-label="Null City 게임 화면. 방향키로 이동하고 Space로 점프하며 E로 상호작용합니다." />
    {session && <DiveOverlay
      session={session}
      records={records}
      onUpdate={change => setSession(prev => prev && change(prev))}
      onSubmitShard={submitShard}
      onRetrySave={() => void save(session)}
      onLeave={() => setSession(null)}
    />}
    {interview && <InterviewOverlay
      portrait={npcPortrait(gameRef.current, "nc-boss-0")}
      state={interview}
      records={records}
      profile={profile}
      onUpdate={change => setInterview(prev => prev && change(prev))}
      onSave={() => void saveInterview(interview)}
      onClose={() => setInterview(null)}
    />}
    {graphOpen && <GraphOverlay
      portrait={npcPortrait(gameRef.current, "nc-monk-0")}
      records={records}
      onSaveEntry={entry => latest.current.onSaveRecall(entry)}
      onOpenMap={() => latest.current.onOpenKnowledgeMap()}
      onClose={() => setGraphOpen(false)}
    />}
    {clinic && <ClinicOverlay
      portrait={npcPortrait(gameRef.current, "nc-doctor-0")}
      state={clinic}
      records={records}
      profile={profile}
      onUpdate={change => setClinic(prev => prev && change(prev))}
      onSave={() => void saveClinic(clinic)}
      onClose={() => setClinic(null)}
    />}
  </section>
}

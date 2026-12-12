"use client"

import { useEffect, useRef } from "react"
import type Phaser from "phaser"
import { createNullCityGame } from "./createGame"
import { REGISTRY, type GameRecord } from "./bridge"

type Props = {
  records: GameRecord[]
  /** Freeze the game while an overlay such as the record drawer is open. */
  paused: boolean
  onOpenRecord: (id: string) => void
  onExit: () => void
  onOpenArchive: () => void
}

export default function NullCityGame({ records, paused, onOpenRecord, onExit, onOpenArchive }: Props) {
  const stageRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<Phaser.Game | null>(null)
  const latest = useRef({ records, paused, onOpenRecord })
  useEffect(() => { latest.current = { records, paused, onOpenRecord } })

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    // A fresh child per mount keeps React Strict Mode's mount → unmount → mount from reusing a dying canvas.
    const canvasHost = document.createElement("div")
    canvasHost.className = "nullcity-canvas"
    stage.appendChild(canvasHost)
    const game = createNullCityGame(canvasHost, {
      records: latest.current.records,
      paused: latest.current.paused,
      host: { openRecord: id => latest.current.onOpenRecord(id) },
    })
    gameRef.current = game
    return () => {
      gameRef.current = null
      game.destroy(true)
      canvasHost.remove()
    }
  }, [])

  useEffect(() => { gameRef.current?.registry.set(REGISTRY.records, records) }, [records])
  useEffect(() => { gameRef.current?.registry.set(REGISTRY.paused, paused) }, [paused])

  return <section className="nullcity-shell" aria-label="Null City">
    <div className="nullcity-bar">
      <div><p className="eyebrow">NULL CITY</p><strong>저장된 기록을 탐험하는 사이버 도시</strong></div>
      <div className="title-actions">
        <button type="button" className="button secondary" onClick={onOpenArchive}>게임 없이 기록 보기</button>
        <button type="button" className="button secondary" onClick={onExit}>나가기</button>
      </div>
    </div>
    <div ref={stageRef} className="nullcity-stage" role="application" aria-label="Null City 게임 화면. 방향키로 이동하고 Space로 점프하며 E로 상호작용합니다." />
  </section>
}

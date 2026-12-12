import Phaser from "phaser"
import { CAFE_X, COLOR, GROUND_TOP } from "./config"
import { glowAt, neonText, pulse } from "./fx"

/** Buildings sit in front of the parallax skyline and behind lamps, terminals, platforms and the hero. */
const DEPTH = -7
/** The street ends this far before the PC cafe district so the two never overlap. */
const STREET_END = CAFE_X - 20
const VENDING_ROOM = 74
const DIM = 0xb0b8d0

const TOWERS = [
  { key: "nc-tower-0", w: 240, h: 400, neon: COLOR.cyan, billboard: ["記憶 BANK", "#ffb02e"] },
  { key: "nc-tower-1", w: 200, h: 340, neon: COLOR.magenta, billboard: null },
  { key: "nc-tower-2", w: 280, h: 430, neon: 0xffb02e, billboard: ["RECALL // NOTE", "#22e8ff"] },
  { key: "nc-tower-3", w: 220, h: 300, neon: 0x6aff9a, billboard: ["VOID BAR", "#ff2a8a"] },
] as const

const SHOPS = [
  { key: "nc-shop-0", w: 220, h: 170, text: "라멘 24  ヌードル", color: "#ff2a8a", glass: 0xffc880 },
  { key: "nc-shop-1", w: 260, h: 190, text: "CYBER·DOC  사이버 진료소", color: "#22e8ff", glass: 0x7ae8ff },
  { key: "nc-shop-2", w: 200, h: 160, text: "ARCADE  アーケード", color: "#d9a0ff", glass: 0xff7ad9 },
  { key: "nc-shop-3", w: 240, h: 180, text: "NEO MART  편의점 24H", color: "#6aff9a", glass: 0x9aff9a },
] as const

const CONTAINER_TINTS = [0xc0543a, 0x3a8a9a, 0xb03a7a, 0x6a7a3a]
const VENDING_TINTS = [0x22e8ff, 0xff7ad9, 0xffc880, 0x9aff9a]
const TOWER_BEACON_H = 44

/** One thing on the street, in order from the west end. A tagged shape, so no piece can be mistaken for another. */
type Piece = { kind: "tower" | "shop"; index: number } | { kind: "container" } | { kind: "subway" }
/** Horizontal room a piece needs, including the vending machine that follows each shopfront. */
function pieceWidth(piece: Piece): number {
  if (piece.kind === "tower") return TOWERS[piece.index].w
  if (piece.kind === "shop") return SHOPS[piece.index].w + VENDING_ROOM
  return piece.kind === "container" ? 120 : 140
}
const towerAt = (index: number): Piece => ({ kind: "tower", index })
const shopAt = (index: number): Piece => ({ kind: "shop", index })

/** Same deterministic order every load, so the street never reshuffles between visits. */
function seeded(seed: number) {
  let state = seed
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x100000000 }
}

/**
 * A cyberpunk street along the whole city: residential towers with lit windows and rooftop billboards,
 * noodle bars, a back-alley clinic and an arcade with neon signs, shipping containers, vending machines, a
 * subway entrance, and steam venting from manholes. Pure scenery: nothing here collides or interacts.
 */
export function addStreetBuildings(scene: Phaser.Scene, calm: boolean): { barDoorX: number | null; clinicDoorX: number | null } {
  let barDoorX: number | null = null
  let clinicDoorX: number | null = null
  const rand = seeded(5)
  const pattern: Piece[] = [
    towerAt(0), shopAt(0), towerAt(1), shopAt(1), { kind: "container" }, towerAt(2), shopAt(2), { kind: "subway" },
    towerAt(3), shopAt(3), { kind: "container" }, towerAt(0), shopAt(1), towerAt(2), shopAt(3), towerAt(1),
  ]
  let x = 40

  for (const piece of pattern) {
    if (x + pieceWidth(piece) > STREET_END) continue
    const gap = 24 + Math.floor(rand() * 40)
    if (piece.kind === "tower") {
      const tower = TOWERS[piece.index]
      const cx = x + tower.w / 2
      const height = tower.h + TOWER_BEACON_H
      scene.add.image(cx, GROUND_TOP, tower.key).setOrigin(0.5, 1).setTint(DIM).setDepth(DEPTH)
      glowAt(scene, cx + tower.w / 2 - 21, GROUND_TOP - tower.h + 93, tower.neon, 0.9, 2.6, 0.3, DEPTH + 0.5)
      const beacon = glowAt(scene, cx, GROUND_TOP - height + 3, 0xff3a3a, 0.45, 0.45, 0.9, DEPTH + 0.5)
      pulse(scene, beacon, 0.15, 900 + Math.floor(rand() * 600), calm)
      if (tower.billboard) {
        const roofY = GROUND_TOP - tower.h
        scene.add.image(cx, roofY, "nc-billboard").setOrigin(0.5, 1).setScale(0.8).setDepth(DEPTH + 0.2)
        const text = neonText(scene, cx, roofY - 58, tower.billboard[0], 20, tower.billboard[1]).setDepth(DEPTH + 0.3)
        glowAt(scene, cx, roofY - 58, Phaser.Display.Color.HexStringToColor(tower.billboard[1]).color, 3.2, 1.1, 0.4, DEPTH + 0.1)
        if (!calm) scene.tweens.add({ targets: text, alpha: 0.5, duration: 90, yoyo: true, repeat: -1, repeatDelay: 1800 + Math.floor(rand() * 2400), hold: 60 })
      }
      if (tower.key === "nc-tower-3" && barDoorX === null) {
        // the VOID BAR door, set into the lobby of the tower that carries the bar's rooftop sign
        barDoorX = cx
        scene.add.image(cx, GROUND_TOP, "nc-bar-door").setOrigin(0.5, 1).setDepth(DEPTH + 0.7)
        glowAt(scene, cx, GROUND_TOP - 46, 0xffb060, 1.8, 2.4, 0.4, DEPTH + 0.6)
        neonText(scene, cx, GROUND_TOP - 96, "BAR", 16, "#ffb060").setDepth(DEPTH + 0.8)
      }
      x += tower.w + gap
    } else if (piece.kind === "shop") {
      const shop = SHOPS[piece.index]
      const cx = x + shop.w / 2
      scene.add.image(cx, GROUND_TOP, shop.key).setOrigin(0.5, 1).setTint(DIM).setDepth(DEPTH)
      glowAt(scene, cx - 14, GROUND_TOP - 26, shop.glass, shop.w / 70, 0.9, 0.32, DEPTH + 0.5)
      const sign = neonText(scene, cx, GROUND_TOP - 98, shop.text, 14, shop.color).setDepth(DEPTH + 0.4)
      glowAt(scene, cx, GROUND_TOP - 98, Phaser.Display.Color.HexStringToColor(shop.color).color, shop.w / 55, 0.7, 0.3, DEPTH + 0.3)
      if (!calm && piece.index === 2) scene.tweens.add({ targets: sign, alpha: 0.4, duration: 110, yoyo: true, repeat: -1, repeatDelay: 1400, hold: 70 })
      if (shop.key === "nc-shop-1" && clinicDoorX === null) {
        // the clinic door is the shopfront's own door, at the right end; mark it with a lit cross
        clinicDoorX = cx + shop.w / 2 - 29
        neonText(scene, clinicDoorX, GROUND_TOP - 66, "✚", 20, "#22e8ff").setDepth(DEPTH + 0.8)
        glowAt(scene, clinicDoorX, GROUND_TOP - 40, COLOR.cyan, 1.2, 1.8, 0.4, DEPTH + 0.6)
      }
      x += shop.w
      // a vending machine in the gap after a shopfront, lit in its own colour
      const vendGap = 44 + Math.floor(rand() * 30)
      const tint = VENDING_TINTS[Math.floor(rand() * VENDING_TINTS.length)]
      scene.add.image(x + vendGap / 2, GROUND_TOP, "nc-vending").setOrigin(0.5, 1).setTint(tint).setDepth(DEPTH + 0.6)
      glowAt(scene, x + vendGap / 2, GROUND_TOP - 30, tint, 1, 1.3, 0.35, DEPTH + 0.5)
      x += vendGap
    } else if (piece.kind === "container") {
      const cx = x + 60
      const tint = CONTAINER_TINTS[Math.floor(rand() * CONTAINER_TINTS.length)]
      scene.add.image(cx, GROUND_TOP, "nc-container").setOrigin(0.5, 1).setTint(tint).setDepth(DEPTH + 0.1)
      if (rand() < 0.7) scene.add.image(cx + 6, GROUND_TOP - 48, "nc-container").setOrigin(0.5, 1).setTint(CONTAINER_TINTS[Math.floor(rand() * CONTAINER_TINTS.length)]).setDepth(DEPTH + 0.1)
      glowAt(scene, cx, GROUND_TOP + 2, tint, 2, 0.3, 0.3, DEPTH + 0.2)
      x += 120 + gap
    } else {
      const cx = x + 70
      scene.add.image(cx, GROUND_TOP, "nc-subway").setOrigin(0.5, 1).setDepth(DEPTH + 0.1)
      neonText(scene, cx, GROUND_TOP - 99, "地下鉄 SUBWAY", 13, "#22e8ff").setDepth(DEPTH + 0.4)
      glowAt(scene, cx, GROUND_TOP - 99, COLOR.cyan, 3, 0.6, 0.35, DEPTH + 0.3)
      glowAt(scene, cx, GROUND_TOP - 30, COLOR.cyan, 2.2, 1.4, 0.2, DEPTH + 0.3)
      x += 140 + gap
    }
  }

  // steam venting from manholes
  for (const manholeX of [700, 2200, 3600]) {
    scene.add.ellipse(manholeX, GROUND_TOP + 3, 36, 6, 0x05101a).setDepth(2)
    scene.add.particles(manholeX, GROUND_TOP - 4, "nc-glow", {
      speedY: { min: -52, max: -28 }, speedX: { min: -10, max: 10 }, lifespan: 2600,
      alpha: { start: 0.2, end: 0 }, scale: { start: 0.25, end: 0.95 }, tint: 0x9fb0c8,
      frequency: calm ? 520 : 170,
    }).setDepth(-2)
  }
  return { barDoorX, clinicDoorX }
}

import Phaser from "phaser"
import { GAME_H } from "./config"
import { drawBartender } from "./bartender"
import { ROGUE_H, ROGUE_W } from "./rogue"

type Draw = (g: Phaser.GameObjects.Graphics) => void

function seeded(seed: number) {
  let state = seed
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x100000000 }
}

function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: Draw) {
  const g = scene.make.graphics()
  draw(g)
  g.generateTexture(key, width, height)
  g.destroy()
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST)
}

/**
 * Textures for the jazz bar: dark wood, a back bar of bottles, a counter, stools, tables, a piano, a record,
 * a door, and the bartender with a two-frame idle. Everything is drawn in code, like the rest of the game.
 */
export function bakeBarTextures(scene: Phaser.Scene) {
  const rand = seeded(61)

  bake(scene, "nc-bar-wall", 480, GAME_H, g => {
    g.fillStyle(0x1a110d, 1); g.fillRect(0, 0, 480, GAME_H)
    for (let x = 0; x < 480; x += 40) {
      g.fillStyle(x % 80 ? 0x1e140f : 0x170e0a, 1); g.fillRect(x, 0, 40, 326)
      g.fillStyle(0x0e0805, 1); g.fillRect(x, 0, 2, 326)
    }
    g.fillStyle(0x2a1a10, 1); g.fillRect(0, 0, 480, 14)
    g.fillStyle(0x3a2416, 1); g.fillRect(0, 326, 480, 8)
    g.fillStyle(0x6a4428, 1); g.fillRect(0, 326, 480, 2)
    g.fillStyle(0x120b08, 1); g.fillRect(0, 334, 480, GAME_H - 334)
    for (let x = 10; x < 480; x += 80) {
      g.fillStyle(0x24160e, 1); g.fillRect(x, 350, 60, 150)
      g.fillStyle(0x0e0805, 1); g.fillRect(x + 4, 354, 52, 142)
    }
  })

  bake(scene, "nc-bar-shelves", 640, GAME_H, g => {
    const colors = [0xd8902a, 0x3a9a5a, 0x3a6ac8, 0xcfe0e8, 0xc0453a, 0xe8c040]
    const bottle = (x: number, y: number, h: number, color: number) => {
      g.fillStyle(color, 1); g.fillRect(x, y + 10, 9, h); g.fillRect(x + 3, y, 3, 12)
      g.fillStyle(0xffffff, 0.45); g.fillRect(x + 1, y + 14, 2, h - 8)
    }
    for (const x0 of [24, 336]) {
      g.fillStyle(0x1c110c, 1); g.fillRect(x0, 110, 280, 196)
      g.fillStyle(0x2a1810, 1)
      g.fillRect(x0, 110, 280, 5); g.fillRect(x0, 301, 280, 5); g.fillRect(x0, 110, 5, 196); g.fillRect(x0 + 275, 110, 5, 196)
      for (const shelfY of [172, 238, 300]) {
        g.fillStyle(0x3a2212, 1); g.fillRect(x0 + 5, shelfY, 270, 5)
        g.fillStyle(0x6a4428, 1); g.fillRect(x0 + 5, shelfY, 270, 1)
        for (let x = x0 + 14; x < x0 + 262; x += 20 + Math.floor(rand() * 6)) {
          const h = 18 + Math.floor(rand() * 12)
          bottle(x, shelfY - h - 10, h, colors[Math.floor(rand() * colors.length)])
        }
      }
    }
    const frames: [number, number, number][] = [[24, 40, 0xc0453a], [100, 36, 0x3a6ac8], [336, 40, 0xe8c040], [420, 36, 0x3a9a5a]]
    for (const [x, y, color] of frames) {
      g.fillStyle(0x2a1810, 1); g.fillRect(x, y, 64, 52)
      g.fillStyle(0x120b08, 1); g.fillRect(x + 4, y + 4, 56, 44)
      g.fillStyle(color, 0.85); g.fillCircle(x + 32, y + 26, 13)
      g.fillStyle(0x120b08, 1); g.fillCircle(x + 32, y + 26, 5)
    }
  })

  bake(scene, "nc-bar-floor", 32, 48, g => {
    g.fillStyle(0xc08850, 1); g.fillRect(0, 0, 32, 3)
    g.fillStyle(0x4a2c18, 1); g.fillRect(0, 3, 32, 45)
    g.fillStyle(0x2a160a, 1); g.fillRect(0, 3, 2, 45); g.fillRect(16, 3, 2, 45)
    g.fillStyle(0x5a3820, 1); g.fillRect(4, 10, 10, 2); g.fillRect(20, 26, 10, 2)
  })

  bake(scene, "nc-bar-counter", 460, 64, g => {
    g.fillStyle(0x8a5530, 1); g.fillRect(0, 0, 460, 10)
    g.fillStyle(0xd09a60, 1); g.fillRect(0, 0, 460, 3)
    g.fillStyle(0xe0b858, 1); g.fillRect(0, 10, 460, 4)
    g.fillStyle(0x3a2012, 1); g.fillRect(0, 14, 460, 46)
    for (let x = 6; x < 460; x += 92) {
      g.fillStyle(0x24100a, 1); g.fillRect(x, 20, 80, 34)
      g.fillStyle(0x4a2a18, 1); g.fillRect(x + 3, 23, 74, 28)
    }
    g.fillStyle(0xe0b858, 1); g.fillRect(0, 60, 460, 4)
  })

  bake(scene, "nc-stool", 26, 46, g => {
    g.fillStyle(0xa02a2a, 1); g.fillRect(1, 0, 24, 9)
    g.fillStyle(0xd04a4a, 1); g.fillRect(1, 0, 24, 2)
    g.fillStyle(0xb8c0c8, 1); g.fillRect(11, 9, 4, 31); g.fillRect(6, 26, 14, 2)
    g.fillStyle(0x2a2a34, 1); g.fillRect(3, 40, 20, 6)
  })

  bake(scene, "nc-table", 66, 58, g => {
    g.fillStyle(0x6a4426, 1); g.fillRect(2, 0, 62, 7)
    g.fillStyle(0xa87040, 1); g.fillRect(2, 0, 62, 2)
    g.fillStyle(0x2a2a34, 1); g.fillRect(31, 7, 4, 43); g.fillRect(14, 50, 38, 8)
  })

  bake(scene, "nc-bar-door", 48, 80, g => {
    g.fillStyle(0x2a1a10, 1); g.fillRect(0, 0, 48, 80)
    g.fillStyle(0x5a3420, 1); g.fillRect(4, 4, 40, 76)
    g.fillStyle(0xffd890, 0.9); g.fillRect(10, 10, 28, 30)
    g.fillStyle(0x2a1a10, 1); g.fillRect(23, 10, 2, 30); g.fillRect(10, 24, 28, 2)
    g.fillStyle(0xe0b858, 1); g.fillRect(36, 46, 4, 10)
    g.fillStyle(0x3a2012, 1); g.fillRect(8, 56, 32, 20)
  })

  bake(scene, "nc-piano", 120, 66, g => {
    g.fillStyle(0x1e1814, 1); g.fillRect(0, 0, 120, 10)
    g.fillStyle(0x14100e, 1); g.fillRect(0, 10, 120, 40)
    g.fillStyle(0xf4f0e8, 1); g.fillRect(6, 36, 108, 12)
    g.fillStyle(0x14100e, 1)
    for (let i = 0; i < 12; i++) g.fillRect(10 + i * 8, 36, 4, 7)
    g.fillRect(8, 50, 6, 16); g.fillRect(106, 50, 6, 16)
    g.fillStyle(0x3a3028, 1); g.fillRect(0, 0, 120, 2)
  })

  bake(scene, "nc-vinyl", 28, 28, g => {
    g.fillStyle(0x111111, 1); g.fillCircle(14, 14, 14)
    g.lineStyle(1, 0x2a2a2a, 1); g.strokeCircle(14, 14, 11); g.strokeCircle(14, 14, 8)
    g.fillStyle(0xe85a3a, 1); g.fillCircle(14, 14, 5)
    g.fillStyle(0xffffff, 1); g.fillCircle(14, 14, 1)
  })

  bake(scene, "nc-boss-0", ROGUE_W, ROGUE_H, g => drawBartender(g, 0))
  bake(scene, "nc-boss-1", ROGUE_W, ROGUE_H, g => drawBartender(g, 1))
  scene.anims.create({ key: "nc-boss-idle", frames: [{ key: "nc-boss-0" }, { key: "nc-boss-1" }], frameRate: 1.2, repeat: -1 })
}

import Phaser from "phaser"
import { GAME_H } from "./config"
import { bakeGameMachineTextures } from "./gameMachines"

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
 * Textures for the memory incubator's gaming-hall dressing, in a toned-down palette: pastel turquoise and lavender walls
 * with neon tube lines, a casino carpet, roulette tables, a wall roulette wheel, and claw machines with plush
 * toys; the arcade cabinets themselves come from gameMachines.ts. Everything is drawn in code.
 */
export function bakeArcadeTextures(scene: Phaser.Scene) {
  const rand = seeded(91)
  bakeGameMachineTextures(scene)

  // pastel walls: soft turquoise with a lavender stripe, under a ceiling of pink and mint marquee bulbs
  bake(scene, "nc-lab-far", 480, GAME_H, g => {
    g.fillStyle(0x7fd0cc, 1); g.fillRect(0, 0, 480, GAME_H)
    g.fillStyle(0x9adcd6, 1); g.fillRect(0, 176, 480, GAME_H - 176)
    g.fillStyle(0xffffff, 0.14); for (let x = 0; x < 480; x += 120) g.fillRect(x, 70, 3, GAME_H)
    g.fillStyle(0x9a98d8, 1); g.fillRect(0, 150, 480, 26)
    g.fillStyle(0xffffff, 0.7); for (let x = 6; x < 480; x += 12) g.fillRect(x, 162, 3, 3)
    g.fillStyle(0x8a90d0, 1); g.fillRect(0, 0, 480, 70)
    g.fillStyle(0xf8a8cc, 1); g.fillRect(0, 12, 480, 3)
    g.fillStyle(0xa8f0e0, 1); g.fillRect(0, 52, 480, 3)
    for (let i = 0; i < 12; i++) {
      const cx = 20 + i * 40
      g.fillStyle(i % 2 ? 0xa8f0e0 : 0xf8a8cc, 1); g.fillCircle(cx, 33, 9)
      g.fillStyle(0xfffbe8, 1); g.fillCircle(cx, 33, 4)
    }
    g.fillStyle(0x7078b8, 1); g.fillRect(0, 66, 480, 6)
  })

  // soft wall panels in the middle layer, with gaps so the far wall shows through
  bake(scene, "nc-lab-mid", 640, GAME_H, g => {
    const panels: [number, number, number, number, number][] = [
      [40, 230, 120, 80, 0xf08cc0], [210, 246, 70, 90, 0x7ad8e8], [330, 226, 110, 70, 0xf0c070], [490, 240, 90, 84, 0xb8a0f0],
    ]
    for (const [x, y, w, h, color] of panels) {
      g.fillStyle(0xeef6fc, 0.92); g.fillRect(x, y, w, h)
      g.lineStyle(3, color, 1); g.strokeRect(x, y, w, h)
      g.fillStyle(color, 0.7)
      for (let i = 0; i < 4; i++) g.fillRect(x + 8, y + 10 + i * Math.floor((h - 20) / 4), Math.floor(w * (0.35 + rand() * 0.45)), 4)
    }
  })

  // a lavender carpet and pale slabs for the upper floors
  bake(scene, "nc-parlor-floor", 32, 48, g => {
    g.fillStyle(0xe8e0f8, 1); g.fillRect(0, 0, 32, 6)
    g.fillStyle(0xa8f0e0, 1); g.fillRect(0, 0, 32, 2)
    g.fillStyle(0xb8a8e0, 1); g.fillRect(0, 6, 32, 42)
    g.fillStyle(0xd4c8f4, 1); g.fillTriangle(16, 14, 24, 26, 8, 26); g.fillTriangle(16, 38, 24, 26, 8, 26)
    g.fillStyle(0x9888c8, 1); g.fillRect(0, 6, 2, 42)
  })
  bake(scene, "nc-slab", 96, 14, g => {
    g.fillStyle(0xd0d4ec, 1); g.fillRect(0, 0, 96, 14)
    g.fillStyle(0xffffff, 1); g.fillRect(0, 0, 96, 2)
    g.fillStyle(0xa8aed0, 1); g.fillRect(0, 10, 96, 4)
    g.fillStyle(0xf8a8cc, 1); g.fillRect(4, 12, 88, 2)
  })

  for (let frame = 0; frame < 3; frame++) {
    bake(scene, `nc-pachi-lights-${frame}`, 64, 104, g => {
      for (let x = 6; x <= 58; x += 6) if (((x / 6) | 0) % 3 === frame) { g.fillStyle(0xcfeaff, 1); g.fillRect(x - 1, 1, 3, 3) }
    })
  }

  // a dark vending machine with a neon moon
  bake(scene, "nc-vending2", 44, 72, g => {
    g.fillStyle(0x1a2a4a, 1); g.fillRect(0, 0, 44, 72)
    g.fillStyle(0x22e8ff, 0.9); g.fillRect(0, 0, 44, 2); g.fillRect(0, 0, 2, 72)
    g.fillStyle(0x0b1a2a, 1); g.fillRect(4, 4, 36, 28)
    const cans = [0xff2a8a, 0x22e8ff, 0xffb02e, 0x4aff9a]
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { g.fillStyle(cans[(r + c) % 4], 0.9); g.fillRect(7 + c * 8, 8 + r * 11, 6, 8) }
    g.fillStyle(0x070b16, 1); g.fillRect(8, 36, 28, 6)
    g.fillStyle(0x2a2a5a, 1); g.fillRect(4, 46, 36, 22)
    g.fillStyle(0xb060ff, 0.9); g.fillCircle(14, 54, 5); g.fillStyle(0x2a2a5a, 1); g.fillCircle(16, 53, 4)
  })

  // a roulette table: felt with a number grid and chips, and a wheel bowl at the end
  bake(scene, "nc-roulette-table", 160, 72, g => {
    g.fillStyle(0x1a1020, 1); g.fillRect(0, 38, 160, 34)
    g.fillStyle(0xff2a8a, 0.9); g.fillRect(0, 68, 160, 2)
    g.fillStyle(0xc8a040, 1); g.fillRect(0, 22, 160, 3)
    g.fillStyle(0x14503a, 1); g.fillRect(0, 25, 160, 13)
    const cell = [0xb02a3a, 0x14141c, 0xb02a3a, 0x14141c, 0x1a7a4a]
    for (let i = 0; i < 12; i++) { g.fillStyle(cell[i % 5], 1); g.fillRect(6 + i * 7, 28, 6, 7) }
    g.fillStyle(0xffd23a, 1); g.fillCircle(100, 30, 3); g.fillStyle(0xff2a8a, 1); g.fillCircle(106, 32, 3); g.fillStyle(0x22e8ff, 1); g.fillCircle(112, 30, 3)
    g.fillStyle(0x0b0f1e, 1); g.fillRect(120, 14, 36, 11)
    g.fillStyle(0xc8a040, 1); g.fillRect(120, 14, 36, 2)
    g.fillStyle(0xb02a3a, 1); g.fillRect(124, 17, 6, 5); g.fillStyle(0x14141c, 1); g.fillRect(132, 17, 6, 5); g.fillStyle(0xb02a3a, 1); g.fillRect(140, 17, 6, 5)
    g.fillStyle(0xffffff, 1); g.fillCircle(134, 16, 1)
    g.fillStyle(0x3a2a18, 1); g.fillRect(8, 38, 4, 34); g.fillRect(148, 38, 4, 34)
  })

  // a roulette wheel to hang on the wall and spin: red and black pockets, a green zero, a neon ring
  bake(scene, "nc-wheel", 120, 120, g => {
    g.fillStyle(0xc8a040, 1); g.fillCircle(60, 60, 58)
    for (let i = 0; i < 12; i++) {
      g.fillStyle(i === 0 ? 0x1a7a4a : i % 2 ? 0x14141c : 0xb02a3a, 1)
      g.slice(60, 60, 50, Phaser.Math.DegToRad(i * 30), Phaser.Math.DegToRad((i + 1) * 30), false)
      g.fillPath()
    }
    g.fillStyle(0xc8a040, 1); g.fillCircle(60, 60, 18)
    g.fillStyle(0x0b0f1e, 1); g.fillCircle(60, 60, 10)
    g.fillStyle(0xffffff, 1); for (let i = 0; i < 12; i++) { const a = Phaser.Math.DegToRad(i * 30); g.fillCircle(60 + Math.cos(a) * 54, 60 + Math.sin(a) * 54, 2) }
    g.lineStyle(3, 0x22e8ff, 1); g.strokeCircle(60, 60, 58)
  })

  // claw machines in three neon colours: glass case of plush toys, a control panel, a prize chute
  const plush = [0xe88ab8, 0x8ad0e8, 0xf0d070, 0xa8e098, 0xc0a0e8]
  ;[0xff2a8a, 0x22e8ff, 0xffb02e].forEach((neon, n) => {
    bake(scene, `nc-claw-machine-${n}`, 76, 124, g => {
      g.fillStyle(0x161a2e, 1); g.fillRect(0, 0, 76, 124)
      g.fillStyle(neon, 0.9); g.fillRect(0, 0, 3, 124); g.fillRect(73, 0, 3, 124); g.fillRect(0, 0, 76, 2)
      g.fillStyle(0x0b0f1e, 1); g.fillRect(4, 4, 68, 12)
      g.fillStyle(neon, 0.8); g.fillRect(8, 8, 40, 4); g.fillRect(54, 7, 14, 6)
      g.fillStyle(0x0a1020, 1); g.fillRect(6, 18, 64, 70)
      for (let i = 0; i < 9; i++) {
        const px = 12 + (i % 4) * 15 + (rand() > 0.5 ? 3 : 0), py = 70 - Math.floor(i / 4) * 11
        const color = plush[Math.floor(rand() * plush.length)]
        g.fillStyle(color, 1); g.fillCircle(px, py, 7)
        g.fillTriangle(px - 6, py - 4, px - 3, py - 11, px, py - 6); g.fillTriangle(px + 6, py - 4, px + 3, py - 11, px, py - 6)
        g.fillStyle(0x1a1a2a, 1); g.fillRect(px - 3, py - 2, 2, 2); g.fillRect(px + 1, py - 2, 2, 2)
      }
      g.fillStyle(0xffffff, 0.1); g.fillTriangle(8, 18, 34, 18, 8, 60)
      g.fillStyle(0x24294a, 1); g.fillRect(2, 90, 72, 22)
      g.fillStyle(0xe0405a, 1); g.fillCircle(18, 100, 5)
      g.fillStyle(0x9aa4b8, 1); g.fillRect(17, 92, 2, 8)
      g.fillStyle(0xffd23a, 1); g.fillRect(34, 97, 7, 7)
      g.fillStyle(0x4aff9a, 1); g.fillRect(44, 97, 7, 7)
      g.fillStyle(0x070b16, 1); g.fillRect(58, 94, 10, 14)
      g.fillStyle(0x0e1224, 1); g.fillRect(0, 112, 76, 12)
      g.fillStyle(neon, 0.9); g.fillRect(0, 120, 76, 2)
    })
  })
  bake(scene, "nc-claw-head", 20, 18, g => {
    g.fillStyle(0x7a8498, 1); g.fillRect(4, 0, 12, 7)
    g.fillStyle(0xaab4c8, 1); g.fillRect(4, 0, 12, 2)
    g.fillStyle(0x9aa4b8, 1); g.fillTriangle(4, 6, 8, 6, 1, 18); g.fillTriangle(12, 6, 16, 6, 19, 18)
  })
}

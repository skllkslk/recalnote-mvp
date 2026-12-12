import Phaser from "phaser"
import { COLOR, GAME_H } from "../config"
import { bakeBarTextures } from "../barTextures"
import { bakeWomanTextures } from "../woman"
import { drawRogue, NPC_PALETTE, PLAYER_PALETTE, ROGUE_H, ROGUE_POSES, ROGUE_W } from "../rogue"

type Draw = (g: Phaser.GameObjects.Graphics) => void

/** Deterministic pseudo-random so the skyline looks the same on every load. */
function seeded(seed: number) {
  let state = seed
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x100000000 }
}

function lerpColor(from: number, to: number, t: number): number {
  const channel = (shift: number) => Math.round(((from >> shift) & 255) * (1 - t) + ((to >> shift) & 255) * t)
  return (channel(16) << 16) | (channel(8) << 8) | channel(0)
}

/** Draws once into a canvas texture. Nearest filtering keeps the pixels crisp when scaled. */
function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: Draw, smooth = false) {
  const g = scene.make.graphics()
  draw(g)
  g.generateTexture(key, width, height)
  g.destroy()
  if (!smooth) scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST)
}

const S = 2 // one art pixel is 2x2 texture pixels
export class BootScene extends Phaser.Scene {
  constructor() { super("Boot") }

  create() {
    this.bakeSky()
    this.bakeSkyline("nc-far2", 512, 0x3a1a63, 0x4a2478, { min: 130, max: 300, widths: [50, 110], seed: 3, glow: false })
    this.bakeSkyline("nc-far", 480, 0x1a0d38, 0x24124a, { min: 180, max: 380, widths: [40, 90], seed: 7, glow: false })
    this.bakeSkyline("nc-mid", 640, 0x0a0d1f, 0x101530, { min: 250, max: 460, widths: [70, 130], seed: 21, glow: true })
    this.bakeGround()
    this.bakePlatform()
    this.bakeActors()
    this.bakeTerminal()
    this.bakeAtmosphere()
    this.bakeIncubator()
    this.bakePcCafe()
    this.bakeStreet()
    bakeBarTextures(this)
    bakeWomanTextures(this)
    this.scene.start("City")
  }

  private bakeSky() {
    const height = 180
    bake(this, "nc-sky", 4, height, g => {
      for (let y = 0; y < height; y++) {
        const t = y / (height - 1)
        const color = t < 0.6 ? lerpColor(0x07031a, 0x2a0a4a, t / 0.6) : lerpColor(0x2a0a4a, 0x8a1c5c, (t - 0.6) / 0.4)
        g.fillStyle(color, 1)
        g.fillRect(0, y, 4, 1)
      }
    })
  }

  private bakeSkyline(key: string, width: number, body: number, edge: number, o: { min: number; max: number; widths: [number, number]; seed: number; glow: boolean }) {
    const rand = seeded(o.seed)
    bake(this, key, width, GAME_H, g => {
      let x = 0
      while (x < width) {
        const w = Math.min(Math.round(o.widths[0] + rand() * (o.widths[1] - o.widths[0])), width - x)
        const h = Math.round(o.min + rand() * (o.max - o.min))
        const top = GAME_H - h
        g.fillStyle(body, 1); g.fillRect(x, top, w, h)
        g.fillStyle(edge, 1); g.fillRect(x, top, 3, h)
        if (o.glow) {
          g.fillStyle(rand() > 0.5 ? COLOR.cyan : COLOR.magenta, 0.85)
          g.fillRect(x, top, w, 2)
          if (rand() > 0.55) { g.fillStyle(COLOR.magenta, 0.9); g.fillRect(x + w - 10, top + 24, 4, 44) }
        }
        for (let wy = top + 14; wy < GAME_H - 60; wy += 14) {
          for (let wx = x + 8; wx < x + w - 8; wx += 12) {
            if (rand() < (o.glow ? 0.28 : 0.16)) {
              g.fillStyle(rand() > 0.5 ? COLOR.cyan : 0xff7ac8, o.glow ? 0.75 : 0.35)
              g.fillRect(wx, wy, 5, 6)
            }
          }
        }
        x += w
      }
    })
  }

  private bakeGround() {
    bake(this, "nc-ground", 32, 48, g => {
      g.fillStyle(0x0d1124, 1); g.fillRect(0, 0, 32, 48)
      g.fillStyle(COLOR.cyan, 1); g.fillRect(0, 0, 32, 3)
      g.fillStyle(0x0a2a3a, 1); g.fillRect(0, 3, 32, 2)
      g.fillStyle(0x161d3a, 1); g.fillRect(0, 24, 32, 2); g.fillRect(0, 5, 2, 19); g.fillRect(16, 26, 2, 22)
      g.fillStyle(0x1f2a52, 1); g.fillRect(8, 12, 3, 2); g.fillRect(24, 36, 3, 2)
    })
  }

  private bakePlatform() {
    bake(this, "nc-platform", 96, 14, g => {
      g.fillStyle(0x1a1030, 1); g.fillRect(0, 0, 96, 14)
      g.fillStyle(COLOR.magenta, 1); g.fillRect(0, 0, 96, 3)
      g.fillStyle(0x2f1b57, 1); for (let x = 6; x < 96; x += 16) g.fillRect(x, 6, 8, 3)
      g.fillStyle(COLOR.cyan, 1); g.fillRect(0, 10, 4, 4); g.fillRect(92, 10, 4, 4)
    })
  }

  private bakeActors() {
    for (const [name, pose] of Object.entries(ROGUE_POSES)) {
      bake(this, `nc-player-${name}`, ROGUE_W, ROGUE_H, g => drawRogue(g, PLAYER_PALETTE, pose))
    }
    bake(this, "nc-npc", ROGUE_W, ROGUE_H, g => drawRogue(g, NPC_PALETTE, ROGUE_POSES.idle0))
    const frame = (name: string) => ({ key: `nc-player-${name}` })
    this.anims.create({ key: "nc-idle", frames: [frame("idle0"), frame("idle1")], frameRate: 2, repeat: -1 })
    this.anims.create({ key: "nc-run", frames: ["run0", "run1", "run2", "run3"].map(frame), frameRate: 12, repeat: -1 })
    this.anims.create({ key: "nc-jump", frames: [frame("jump")], frameRate: 1 })
  }

  private bakeAtmosphere() {
    // Soft round light: stacked translucent discs, tinted and added on top of the scene at runtime.
    bake(this, "nc-glow", 128, 128, g => {
      g.fillStyle(0xffffff, 0.045)
      for (let r = 64; r >= 2; r -= 1) g.fillCircle(64, 64, r)
    }, true)
    // Fog: transparent at the top, dense at the bottom.
    bake(this, "nc-fog", 4, 180, g => {
      for (let y = 0; y < 180; y++) { g.fillStyle(0xffffff, Math.pow(y / 179, 1.8) * 0.5); g.fillRect(0, y, 4, 1) }
    }, true)
    bake(this, "nc-drop", 2, 14, g => { g.fillStyle(0xbfeaff, 1); g.fillRect(0, 0, 2, 14) }, true)
    bake(this, "nc-dot", 3, 3, g => { g.fillStyle(0xbfeaff, 1); g.fillRect(0, 0, 3, 3) })
    // Wet street: alternating neon puddle light, tiled along the ground.
    bake(this, "nc-wet", 64, 10, g => {
      for (let i = 0; i < 64; i += 2) {
        const t = Math.abs(Math.sin((i / 64) * Math.PI * 2))
        g.fillStyle(i < 32 ? COLOR.cyan : COLOR.magenta, 0.08 + t * 0.32)
        g.fillRect(i, 0, 2, 10)
      }
    }, true)
    bake(this, "nc-car", 28, 8, g => {
      g.fillStyle(0x0b0f22, 1); g.fillRect(2, 2, 24, 5)
      g.fillStyle(0x161d3a, 1); g.fillRect(6, 0, 14, 3)
      g.fillStyle(COLOR.cyan, 1); g.fillRect(0, 3, 3, 2)
      g.fillStyle(COLOR.magenta, 1); g.fillRect(25, 3, 3, 2)
    })
    // Memory dive: a crystal shard, a ghost window floating in the memory, and a door frame.
    bake(this, "nc-shard", 24, 40, g => {
      g.fillStyle(0xffffff, 1)
      g.fillTriangle(12, 0, 22, 14, 12, 40); g.fillTriangle(12, 0, 2, 14, 12, 40)
      g.fillStyle(0xbfeaff, 1); g.fillTriangle(12, 4, 12, 36, 18, 14)
      g.fillStyle(0x6b7aa8, 1); g.fillTriangle(12, 4, 12, 36, 6, 14)
    })
    bake(this, "nc-pane", 96, 64, g => {
      g.lineStyle(2, 0xffffff, 1); g.strokeRect(1, 1, 94, 62)
      g.fillStyle(0xffffff, 0.35); g.fillRect(1, 1, 94, 8)
      for (let y = 16; y < 58; y += 8) g.fillRect(8, y, 20 + ((y * 7) % 56), 3)
    })
    bake(this, "nc-gate", 48, 80, g => {
      g.fillStyle(0xffffff, 1); g.fillRect(0, 0, 48, 80)
      g.fillStyle(0x000000, 1); g.fillRect(6, 6, 36, 74)
      g.fillStyle(0xffffff, 0.35); g.fillRect(10, 10, 28, 70)
    })
  }

  /** Street furniture for the city: towers, shopfronts, a subway entrance, containers, vending machines, billboards. */
  private bakeStreet() {
    const palette = [COLOR.cyan, COLOR.magenta, 0xffb02e, 0xffe9b0, 0x6aff9a]
    const tower = (key: string, w: number, h: number, seed: number, neon: number) => {
      const rand = seeded(seed)
      const top = 44
      bake(this, key, w, h + top, g => {
        g.fillStyle(0x0b1020, 1); g.fillRect(0, top, w, h)
        g.fillStyle(0x1a2a44, 1); g.fillRect(0, top, 3, h)
        g.fillStyle(0x060a14, 1); g.fillRect(w - 4, top, 4, h)
        g.fillStyle(neon, 0.9); g.fillRect(0, top, w, 3)
        g.fillStyle(0x16203a, 1); g.fillRect(18, top - 10, 40, 10); g.fillRect(w - 72, top - 14, 52, 14)
        g.fillStyle(0x2a3a5a, 1); g.fillRect(w / 2 - 2, 6, 4, top - 6)
        g.fillStyle(0xff3a3a, 1); g.fillRect(w / 2 - 3, 0, 6, 6)
        const cols = Math.floor((w - 48) / 18)
        const rows = Math.floor((h - 100) / 24)
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const lit = rand() < 0.38
            g.fillStyle(lit ? palette[Math.floor(rand() * palette.length)] : 0x101a30, lit ? 0.85 : 1)
            g.fillRect(12 + c * 18, top + 16 + r * 24, 12, 14)
          }
          if (r % 4 === 3) { g.fillStyle(0x070b16, 1); g.fillRect(0, top + 12 + r * 24 + 20, w, 3) }
        }
        g.fillStyle(0x070b16, 1); g.fillRect(w - 28, top + 28, 14, 130)
        g.fillStyle(neon, 1); g.fillRect(w - 25, top + 32, 8, 122)
        g.fillStyle(0x070b16, 1); for (let i = 0; i < 9; i++) g.fillRect(w - 25, top + 40 + i * 13, 8, 3)
        g.fillStyle(0x0e2a3a, 1); g.fillRect(w / 2 - 34, top + h - 60, 68, 60)
        g.fillStyle(neon, 0.8); g.fillRect(w / 2 - 34, top + h - 62, 68, 3)
        g.fillStyle(0x07131c, 1); g.fillRect(w / 2 - 1, top + h - 56, 2, 56)
        g.lineStyle(2, 0x3a5a7a, 0.8)
        g.beginPath(); g.moveTo(w - 34, top + 60); g.lineTo(w - 4, top + 84); g.lineTo(w - 34, top + 108); g.lineTo(w - 4, top + 132); g.strokePath()
      })
    }
    tower("nc-tower-0", 240, 400, 31, COLOR.cyan)
    tower("nc-tower-1", 200, 340, 47, COLOR.magenta)
    tower("nc-tower-2", 280, 430, 59, 0xffb02e)
    tower("nc-tower-3", 220, 300, 73, 0x6aff9a)

    const shop = (key: string, w: number, h: number, seed: number, glass: number, awnA: number, awnB: number) => {
      const rand = seeded(seed)
      bake(this, key, w, h, g => {
        g.fillStyle(0x10162a, 1); g.fillRect(0, 0, w, h)
        g.fillStyle(0x1f2c4c, 1); g.fillRect(0, 0, 3, h)
        g.fillStyle(0x060a14, 1); g.fillRect(w - 4, 0, 4, h)
        g.fillStyle(awnA, 0.9); g.fillRect(0, 0, w, 3)
        for (let r = 0; r < 2; r++) for (let c = 0; c < Math.floor((w - 70) / 26); c++) {
          const lit = rand() < 0.5
          g.fillStyle(lit ? palette[Math.floor(rand() * palette.length)] : 0x0e1630, lit ? 0.8 : 1); g.fillRect(14 + c * 26, 14 + r * 28, 16, 16)
        }
        g.fillStyle(0x1a2440, 1); g.fillRect(w - 56, 20, 34, 22)
        g.fillStyle(0x070b16, 1); for (let i = 0; i < 4; i++) g.fillRect(w - 52, 24 + i * 5, 26, 2)
        g.fillStyle(0x070b16, 1); g.fillRect(14, h - 112, w - 28, 28)
        g.lineStyle(2, awnA, 0.9); g.strokeRect(14, h - 112, w - 28, 28)
        for (let x = 0; x < w; x += 20) {
          g.fillStyle(((x / 20) | 0) % 2 ? awnB : awnA, 1); g.fillRect(x, h - 78, 20, 16)
          g.fillTriangle(x, h - 62, x + 20, h - 62, x + 10, h - 54)
        }
        g.fillStyle(glass, 0.78); g.fillRect(14, h - 52, w - 70, 46)
        g.fillStyle(0x000000, 0.28); g.fillRect(14, h - 20, w - 70, 14); g.fillRect(24, h - 38, 16, 18); g.fillRect(70, h - 40, 20, 20)
        g.fillStyle(0x070b16, 1); g.fillRect(w - 46, h - 52, 34, 52)
        g.fillStyle(glass, 0.5); g.fillRect(w - 42, h - 48, 26, 30)
      })
    }
    shop("nc-shop-0", 220, 170, 11, 0xffc880, 0xff2a8a, 0x1a0f2e)
    shop("nc-shop-1", 260, 190, 17, 0x7ae8ff, 0x22e8ff, 0x0b1c2e)
    shop("nc-shop-2", 200, 160, 23, 0xff7ad9, 0xb060ff, 0x1a0f2e)
    shop("nc-shop-3", 240, 180, 29, 0x9aff9a, 0x6aff9a, 0x0b2216)

    bake(this, "nc-vending", 40, 60, g => {
      g.fillStyle(0x1a2440, 1); g.fillRect(0, 0, 40, 60)
      g.fillStyle(0xffffff, 0.92); g.fillRect(4, 6, 32, 38)
      g.fillStyle(0x000000, 0.35); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.fillRect(7 + j * 10, 9 + i * 9, 7, 6)
      g.fillStyle(0x070b16, 1); g.fillRect(8, 48, 24, 8); g.fillRect(34, 46, 3, 5)
    })
    bake(this, "nc-container", 120, 48, g => {
      g.fillStyle(0xffffff, 1); g.fillRect(0, 0, 120, 48)
      g.fillStyle(0x000000, 0.22); for (let x = 4; x < 116; x += 6) g.fillRect(x, 4, 2, 40)
      g.fillStyle(0x000000, 0.45); g.fillRect(0, 0, 120, 4); g.fillRect(0, 44, 120, 4); g.fillRect(0, 0, 4, 48); g.fillRect(116, 0, 4, 48)
      g.fillStyle(0x000000, 0.35); g.fillRect(102, 8, 3, 32); g.fillRect(108, 8, 3, 32)
    })
    bake(this, "nc-subway", 140, 110, g => {
      g.fillStyle(0x0b1020, 1); g.fillRect(0, 20, 140, 90)
      g.fillStyle(0x1a2a44, 1); g.fillRect(0, 20, 140, 4)
      g.fillStyle(0x03060c, 1); g.fillRect(30, 40, 80, 70)
      for (let i = 0; i < 5; i++) { g.fillStyle(0x24344a, 1); g.fillRect(36 + i * 4, 66 + i * 9, 68 - i * 8, 3) }
      g.fillStyle(0x3a6a7e, 1); g.fillRect(24, 40, 4, 70); g.fillRect(112, 40, 4, 70)
      g.fillStyle(0x070b16, 1); g.fillRect(20, 0, 100, 22)
      g.lineStyle(2, 0x22e8ff, 0.9); g.strokeRect(20, 0, 100, 22)
    })
    bake(this, "nc-billboard", 200, 130, g => {
      g.fillStyle(0x0b1020, 1); g.fillRect(0, 0, 200, 90)
      g.fillStyle(0x1a2a44, 1); g.fillRect(0, 0, 200, 4)
      g.fillStyle(0x07091a, 1); g.fillRect(6, 8, 188, 76)
      g.fillStyle(0x16203a, 1); g.fillRect(40, 90, 8, 40); g.fillRect(152, 90, 8, 40)
    })
  }

  /** PC cafe props: a gamer desk (a jumpable platform), a CRT-style monitor, and a gaming chair. */
  private bakePcCafe() {
    bake(this, "nc-desk", 96, 14, g => {
      g.fillStyle(0x151a33, 1); g.fillRect(0, 0, 96, 14)
      g.fillStyle(0x24305a, 1); g.fillRect(0, 0, 96, 3)
      const keys = [COLOR.cyan, COLOR.magenta, 0x6aff9a, COLOR.amber]
      for (let x = 6; x < 90; x += 6) { g.fillStyle(keys[(x / 6) % 4], 1); g.fillRect(x, 1, 3, 1) }
      g.fillStyle(COLOR.magenta, 1); g.fillRect(0, 12, 96, 2)
      g.fillStyle(0x0b0f1e, 1); g.fillRect(6, 5, 4, 7); g.fillRect(86, 5, 4, 7)
    })
    bake(this, "nc-pc-monitor", 28, 22, g => {
      g.fillStyle(0x0b0f1e, 1); g.fillRect(0, 0, 28, 18)
      g.fillStyle(0xffffff, 0.92); g.fillRect(2, 2, 24, 14)
      g.fillStyle(0x000000, 0.35); for (let y = 3; y < 16; y += 3) g.fillRect(2, y, 24, 1)
      g.fillStyle(0x000000, 0.45); g.fillRect(5, 5, 9, 2); g.fillRect(5, 9, 15, 2)
      g.fillStyle(0x0b0f1e, 1); g.fillRect(11, 18, 6, 3); g.fillRect(7, 21, 14, 1)
    })
    bake(this, "nc-chair", 20, 30, g => {
      g.fillStyle(0x1a1030, 1); g.fillRect(4, 0, 12, 17)
      g.fillStyle(COLOR.magenta, 1); g.fillRect(8, 2, 2, 13)
      g.fillStyle(0x24305a, 1); g.fillRect(3, 17, 14, 4)
      g.fillStyle(0x0b0b1a, 1); g.fillRect(9, 21, 2, 6); g.fillRect(3, 27, 14, 2)
    })
  }

  /** The memory incubator: glass capsules, lab backdrop layers, a vitals monitor and bubbles. */
  private bakeIncubator() {
    bake(this, "nc-pod-glass", 84, 132, g => {
      g.fillStyle(0xffffff, 0.16); g.fillRoundedRect(2, 2, 80, 128, 26)
      g.lineStyle(3, 0xffffff, 0.85); g.strokeRoundedRect(2, 2, 80, 128, 26)
      g.fillStyle(0xffffff, 0.35); g.fillRoundedRect(12, 14, 6, 98, 3)
      g.fillStyle(0xffffff, 0.18); g.fillRoundedRect(66, 22, 4, 60, 2)
    }, true)
    bake(this, "nc-pod-base", 108, 30, g => {
      g.fillStyle(0x0b141b, 1); g.fillRect(0, 12, 108, 18)
      g.fillStyle(0x16303f, 1); g.fillRect(4, 0, 100, 14)
      g.fillStyle(0x3a6a7e, 1); g.fillRect(4, 0, 100, 3)
      g.fillStyle(0x0b141b, 1); for (let i = 0; i < 6; i++) g.fillRect(12 + i * 17, 4, 3, 10)
      for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? COLOR.cyan : 0xd9ff57, 1); g.fillRect(14 + i * 20, 18, 8, 5) }
    })
    bake(this, "nc-pod-cap", 108, 26, g => {
      g.fillStyle(0x16303f, 1); g.fillRect(4, 10, 100, 16)
      g.fillStyle(0x3a6a7e, 1); g.fillRect(4, 10, 100, 3)
      g.fillStyle(0x0b141b, 1); g.fillRect(14, 0, 8, 14); g.fillRect(86, 0, 8, 14); g.fillRect(44, 0, 20, 12)
      g.fillStyle(0x3a6a7e, 1); g.fillRect(48, 0, 12, 3)
      g.fillStyle(0xff7ad9, 1); g.fillRect(30, 17, 48, 4)
    })
    bake(this, "nc-bubble", 8, 8, g => {
      g.lineStyle(1, 0xffffff, 0.9); g.strokeCircle(4, 4, 3)
      g.fillStyle(0xffffff, 0.35); g.fillCircle(4, 4, 3)
    }, true)
    bake(this, "nc-monitor", 64, 44, g => {
      g.fillStyle(0x0b1a20, 1); g.fillRect(0, 0, 64, 44)
      g.fillStyle(0x16323a, 1); g.fillRect(3, 3, 58, 38)
      g.lineStyle(2, 0xffffff, 1)
      g.beginPath(); g.moveTo(6, 24); g.lineTo(18, 24); g.lineTo(22, 12); g.lineTo(27, 36); g.lineTo(32, 24); g.lineTo(58, 24); g.strokePath()
    })
    // Bright parlour walls: turquoise paint, a navy stripe, and a ceiling of round pink-and-white ornaments.
    bake(this, "nc-lab-far", 480, GAME_H, g => {
      g.fillStyle(0x2aa9a9, 1); g.fillRect(0, 0, 480, GAME_H)
      g.fillStyle(0x3cc2bf, 1); g.fillRect(0, 176, 480, GAME_H - 176)
      g.fillStyle(0x000000, 0.08); for (let x = 0; x < 480; x += 120) g.fillRect(x, 70, 3, GAME_H)
      g.fillStyle(0x1b3b66, 1); g.fillRect(0, 150, 480, 26)
      g.fillStyle(0xffffff, 0.7); for (let x = 6; x < 480; x += 12) g.fillRect(x, 162, 3, 3)
      g.fillStyle(0x15305c, 1); g.fillRect(0, 0, 480, 70)
      g.fillStyle(0x0f2444, 1); g.fillRect(0, 66, 480, 6)
      for (let i = 0; i < 6; i++) {
        const cx = 40 + i * 80
        g.fillStyle(0xff5ea8, 1); g.fillCircle(cx, 30, 32)
        g.fillStyle(0xffffff, 1); g.fillCircle(cx, 30, 23)
        g.fillStyle(0xff5ea8, 1); g.fillCircle(cx, 30, 15)
        g.fillStyle(0xffffff, 1); g.fillCircle(cx, 30, 7)
      }
    })
    bake(this, "nc-lab-mid", 640, GAME_H, g => {
      // blue lockers, posters and a notice board hung on the wall
      g.fillStyle(0x3a6ad8, 1); g.fillRect(30, 230, 150, 96)
      g.fillStyle(0xffffff, 0.85); for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) g.fillRect(36 + c * 29, 236 + r * 30, 24, 25)
      g.fillStyle(0x2a4ab0, 1); for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) g.fillRect(44 + c * 29, 244 + r * 30, 8, 8)
      g.fillStyle(0x8a2a2a, 1); g.fillRect(260, 220, 56, 80); g.fillStyle(0x2a1010, 1); g.fillRect(268, 232, 40, 52)
      g.fillStyle(0xff7ab8, 1); g.fillRect(332, 220, 56, 80); g.fillStyle(0xffe0f0, 1); g.fillRect(340, 232, 40, 40); g.fillStyle(0xffffff, 1); g.fillRect(340, 278, 40, 10)
      g.fillStyle(0xf0a030, 1); g.fillRect(430, 236, 44, 56); g.fillStyle(0x7a3a10, 1); for (let i = 0; i < 4; i++) g.fillRect(436, 244 + i * 11, 32, 4)
      g.fillStyle(0xf0a030, 1); g.fillRect(490, 236, 44, 56); g.fillStyle(0x7a3a10, 1); for (let i = 0; i < 4; i++) g.fillRect(496, 244 + i * 11, 32, 4)
      g.fillStyle(0xffffff, 1); g.fillRect(560, 224, 60, 70); g.fillStyle(0xc03030, 1); g.fillRect(566, 230, 48, 22); g.fillStyle(0x24305a, 1); g.fillRect(566, 258, 48, 4); g.fillRect(566, 268, 36, 4)
    })
    // Light-grey concrete: the parlour floor and the slabs that stand in for upper storeys.
    bake(this, "nc-parlor-floor", 32, 48, g => {
      g.fillStyle(0xd8dce4, 1); g.fillRect(0, 0, 32, 8)
      g.fillStyle(0xffffff, 0.8); g.fillRect(0, 0, 32, 2)
      g.fillStyle(0x9aa2b4, 1); g.fillRect(0, 8, 32, 6)
      g.fillStyle(0x3a4258, 1); g.fillRect(0, 14, 32, 34)
      g.fillStyle(0x2a3248, 1); g.fillRect(0, 14, 3, 34); g.fillRect(16, 14, 3, 34)
    })
    bake(this, "nc-slab", 96, 14, g => {
      g.fillStyle(0xe8ebf2, 1); g.fillRect(0, 0, 96, 4)
      g.fillStyle(0xbcc2d0, 1); g.fillRect(0, 4, 96, 6)
      g.fillStyle(0x8a92a6, 1); g.fillRect(0, 10, 96, 4)
    })
    // A tileable DNA double helix (white, tinted at runtime): two strands with rungs, drawn over one period.
    bake(this, "nc-helix", 28, 40, g => {
      for (let y = 0; y < 40; y++) {
        const t = (y / 40) * Math.PI * 2
        const a = 14 + 9 * Math.sin(t)
        const b = 14 - 9 * Math.sin(t)
        g.fillStyle(0xffffff, 0.55 + 0.45 * Math.max(0, Math.cos(t))); g.fillRect(Math.round(a) - 1, y, 3, 1)
        g.fillStyle(0xffffff, 0.55 + 0.45 * Math.max(0, -Math.cos(t))); g.fillRect(Math.round(b) - 1, y, 3, 1)
        if (y % 5 === 2) { g.fillStyle(0xffffff, 0.45); g.fillRect(Math.min(a, b), y, Math.abs(a - b), 1) }
      }
    })
    // Pachinko cabinets in five frame colours: a white sign, a navy panel with a round wheel, an orange tray.
    const frames = [0xe83aa0, 0x30c8e8, 0xe8d830, 0x50c850, 0x9858e0]
    const rand = seeded(77)
    frames.forEach((frame, n) => {
      bake(this, `nc-pachi-${n}`, 64, 104, g => {
        g.fillStyle(frame, 1); g.fillRect(0, 0, 64, 104)
        g.fillStyle(0xffffff, 0.3); g.fillRect(0, 0, 3, 104)
        g.fillStyle(0x000000, 0.18); g.fillRect(61, 0, 3, 104)
        g.fillStyle(0xffffff, 1); g.fillRect(4, 4, 56, 16)
        g.fillStyle(0x24305a, 1); g.fillRect(8, 8, 36, 3); g.fillRect(8, 14, 24, 3)
        g.fillStyle(frame, 1); g.fillRect(48, 8, 8, 8)
        g.fillStyle(0x1d2a52, 1); g.fillRect(6, 24, 52, 54)
        g.fillStyle(0xffffff, 1); g.fillCircle(32, 50, 20)
        g.fillStyle(0xffd23a, 1); g.fillCircle(32, 50, 16)
        g.fillStyle(0xff8a2a, 1); g.fillCircle(32, 50, 10)
        g.fillStyle(0xffffff, 1); g.fillCircle(32, 50, 4)
        g.fillStyle(0xffffff, 0.8); for (let i = 0; i < 12; i++) g.fillRect(9 + Math.floor(rand() * 46), 27 + Math.floor(rand() * 48), 2, 2)
        g.fillStyle(0xff9a2a, 1); g.fillRect(6, 82, 52, 16)
        g.fillStyle(0xc06a10, 1); g.fillRect(6, 94, 52, 4)
        g.fillStyle(0xdfe7ff, 1); for (let i = 0; i < 6; i++) g.fillCircle(13 + i * 8, 89, 2)
      })
    })
    // Warm marquee bulbs along the top sign, in three frames so they can twinkle gently.
    for (let frame = 0; frame < 3; frame++) {
      bake(this, `nc-pachi-lights-${frame}`, 64, 104, g => {
        for (let x = 6; x <= 58; x += 6) if (((x / 6) | 0) % 3 === frame) { g.fillStyle(0xfff2a0, 1); g.fillRect(x - 1, 1, 3, 3) }
      })
    }
    // Parlour furniture: an orange bench, a pink prize counter with a register, a bright vending machine.
    bake(this, "nc-bench", 110, 40, g => {
      g.fillStyle(0xf0a030, 1); g.fillRect(0, 0, 110, 10)
      g.fillStyle(0xc07818, 1); g.fillRect(0, 8, 110, 3)
      g.fillStyle(0xf8b848, 1); g.fillRect(0, 12, 110, 8)
      g.fillStyle(0x8a5818, 1); g.fillRect(8, 20, 6, 20); g.fillRect(96, 20, 6, 20)
    })
    bake(this, "nc-counter", 130, 72, g => {
      g.fillStyle(0xf060b0, 1); g.fillRect(0, 20, 130, 52)
      g.fillStyle(0xffa0d8, 1); g.fillRect(0, 20, 130, 8)
      g.fillStyle(0xc03a88, 1); g.fillRect(0, 62, 130, 10); for (let x = 12; x < 130; x += 40) g.fillRect(x, 32, 3, 28)
      g.fillStyle(0xffffff, 1); g.fillRect(84, 4, 38, 18)
      g.fillStyle(0x24305a, 1); g.fillRect(90, 8, 26, 8)
    })
    bake(this, "nc-vending2", 44, 72, g => {
      g.fillStyle(0x3a6ad8, 1); g.fillRect(0, 0, 44, 72)
      g.fillStyle(0xffffff, 1); g.fillRect(4, 4, 36, 28)
      const cans = [0xff5a5a, 0x5aa8ff, 0xffd23a, 0x6adf6a]
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { g.fillStyle(cans[(r + c) % 4], 1); g.fillRect(7 + c * 8, 8 + r * 11, 6, 8) }
      g.fillStyle(0x24305a, 1); g.fillRect(8, 36, 28, 6)
      g.fillStyle(0x6a5ad8, 1); g.fillRect(4, 46, 36, 22)
      g.fillStyle(0xffffff, 0.8); g.fillCircle(14, 54, 5); g.fillCircle(30, 60, 3)
    })
    // A holographic control console.
    bake(this, "nc-console", 96, 46, g => {
      g.fillStyle(0x0b141b, 1); g.fillRect(0, 30, 96, 16)
      g.fillStyle(0x16222d, 1); g.fillTriangle(4, 30, 92, 30, 82, 8); g.fillTriangle(4, 30, 14, 8, 82, 8)
      g.fillStyle(0xffffff, 0.9); g.fillRect(18, 11, 60, 16)
      g.fillStyle(0x000000, 0.4); for (let y = 13; y < 26; y += 3) g.fillRect(18, y, 60, 1)
      g.fillStyle(0x000000, 0.45); g.fillRect(24, 15, 22, 2); g.fillRect(24, 20, 36, 2)
      for (let i = 0; i < 5; i++) { g.fillStyle(i % 2 ? 0xd9ff57 : 0xffffff, 1); g.fillRect(14 + i * 14, 36, 8, 4) }
    })
  }

  private bakeTerminal() {
    bake(this, "nc-terminal", 14 * S, 20 * S, g => {
      const r = (x: number, y: number, w: number, h: number, color: number, a = 1) => { g.fillStyle(color, a); g.fillRect(x * S, y * S, w * S, h * S) }
      r(1, 0, 12, 20, 0x10142a)
      r(0, 0, 14, 1, COLOR.magenta)
      r(2, 2, 10, 8, 0x0b3b4a)
      for (let y = 3; y < 10; y += 2) r(3, y, 8, 1, COLOR.cyan, 0.8)
      r(2, 11, 10, 2, 0x1a2145)
      r(3, 14, 2, 2, COLOR.amber); r(6, 14, 2, 2, COLOR.cyan); r(9, 14, 2, 2, COLOR.magenta)
      r(0, 19, 14, 1, 0x050510)
    })
  }
}

import Phaser from "phaser"
import { COLOR, GAME_H } from "../config"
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
      g.fillStyle(0x0b1a20, 1); g.fillRect(0, 10, 108, 20)
      g.fillStyle(0x16323a, 1); g.fillRect(6, 0, 96, 12)
      g.fillStyle(0x2c5a66, 1); g.fillRect(6, 0, 96, 3)
      for (let i = 0; i < 4; i++) { g.fillStyle(i % 2 ? COLOR.cyan : 0xd9ff57, 1); g.fillRect(18 + i * 22, 16, 8, 6) }
    })
    bake(this, "nc-pod-cap", 108, 26, g => {
      g.fillStyle(0x16323a, 1); g.fillRect(6, 10, 96, 16)
      g.fillStyle(0x2c5a66, 1); g.fillRect(6, 10, 96, 3)
      g.fillStyle(0x0b1a20, 1); g.fillRect(44, 0, 20, 12)
      g.fillStyle(0x2c5a66, 1); g.fillRect(48, 0, 12, 4)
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
    // Lab walls: rows of dim capsules and pipework, tiled and scrolled as parallax layers.
    const lab = (key: string, width: number, body: number, detail: number, alpha: number, seed: number) => {
      const rand = seeded(seed)
      bake(this, key, width, GAME_H, g => {
        for (let x = 20; x < width - 40; x += 70 + Math.floor(rand() * 50)) {
          const h = 160 + Math.floor(rand() * 120)
          g.fillStyle(body, 1); g.fillRoundedRect(x, GAME_H - h - 40, 44, h, 20)
          g.fillStyle(detail, alpha); g.fillRoundedRect(x + 6, GAME_H - h - 34, 32, h - 12, 14)
          g.fillStyle(body, 1); g.fillRect(x + 18, 0, 8, GAME_H - h - 40)
        }
        g.fillStyle(body, 1); g.fillRect(0, 40 + Math.floor(rand() * 40), width, 8); g.fillRect(0, 150 + Math.floor(rand() * 60), width, 5)
      })
    }
    lab("nc-lab-far", 480, 0x0c2a30, 0x2fe0b8, 0.28, 5)
    lab("nc-lab-mid", 640, 0x081c22, 0x22e8ff, 0.4, 9)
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

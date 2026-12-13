import Phaser from "phaser"
import { COLOR, GAME_H } from "../config"
import { bakeBarTextures } from "../barTextures"
import { bakeWomanTextures } from "../woman"
import { bakeMonkTextures } from "../monk"
import { bakeArcadeTextures } from "../arcadeTextures"
import { bakeClinicTextures } from "../clinicTextures"
import { bakeCityTextures } from "../cityTextures"
import { bakeCinemaTextures } from "../cinemaTextures"
import { bakeArcadeInterior } from "../arcadeInterior"
import { CAT_PALETTE, drawCat, drawRogue, NPC_PALETTE, ROGUE_H, ROGUE_POSES, ROGUE_W } from "../rogue"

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
    bakeMonkTextures(this)
    bakeArcadeTextures(this)
    bakeClinicTextures(this)
    bakeCityTextures(this)
    bakeCinemaTextures(this)
    bakeArcadeInterior(this)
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
    // a riveted steel walkway: a worn plate on top, bolted girders below with a cyan strip light
    bake(this, "nc-ground", 32, 48, g => {
      g.fillStyle(0x1c2230, 1); g.fillRect(0, 0, 32, 48)
      g.fillStyle(0x5a6680, 1); g.fillRect(0, 0, 32, 2)
      g.fillStyle(0x333c52, 1); g.fillRect(0, 2, 32, 12)
      g.fillStyle(0x262d40, 1); g.fillRect(0, 14, 32, 2)
      g.fillStyle(0x7a86a2, 1); for (const x of [3, 27]) g.fillRect(x, 6, 2, 2)
      g.fillStyle(0x151a28, 1); g.fillRect(0, 16, 32, 32)
      g.fillStyle(0x222a3e, 1); g.fillRect(0, 22, 32, 2); g.fillRect(15, 16, 2, 32)
      g.fillStyle(0x6a7692, 1); g.fillRect(3, 19, 2, 2); g.fillRect(27, 19, 2, 2)
      g.fillStyle(COLOR.cyan, 1); g.fillRect(6, 36, 20, 2)
      g.fillStyle(COLOR.cyan, 0.25); g.fillRect(4, 34, 24, 6)
    })
    // a chain railing: posts with ball tops and a sagging chain between them
    bake(this, "nc-rail", 64, 26, g => {
      g.fillStyle(0x14161f, 1); g.fillRect(0, 6, 4, 20); g.fillRect(60, 6, 4, 20)
      g.fillCircle(2, 5, 4); g.fillCircle(62, 5, 4)
      g.fillStyle(0x6a5a40, 0.9); g.fillRect(1, 3, 2, 2); g.fillRect(61, 3, 2, 2)
      g.lineStyle(2, 0x2a2e3c, 1)
      g.beginPath(); g.moveTo(4, 8)
      for (let x = 4; x <= 60; x += 4) g.lineTo(x, 8 + Math.sin(((x - 4) / 56) * Math.PI) * 8)
      g.strokePath()
      g.fillStyle(0xffb060, 0.5); for (let x = 12; x < 56; x += 8) g.fillRect(x, 8 + Math.sin(((x - 4) / 56) * Math.PI) * 8, 2, 2)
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
      bake(this, `nc-player-${name}`, ROGUE_W, ROGUE_H, g => drawCat(g, CAT_PALETTE, pose))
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
    // Apartment blocks in the style of a rainy back-alley: teal plaster or ochre brick, shuttered windows warmly
    // lit from inside, balcony rails on every floor, wall-mounted air conditioners and a vertical neon sign.
    type Wall = { base: number; light: number; dark: number; shutter: number; brick: boolean }
    const TEAL: Wall = { base: 0x3a6a62, light: 0x4a8276, dark: 0x264a46, shutter: 0x2a5a3a, brick: false }
    const OCHRE: Wall = { base: 0xb8903e, light: 0xd2a84e, dark: 0x8a6a2a, shutter: 0x3a5a62, brick: true }
    const WARM = [0xffb060, 0xffa040, 0xffcf80, 0xff8a50]
    const wallPattern = (g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, wall: Wall, rand: () => number) => {
      g.fillStyle(wall.base, 1); g.fillRect(x, y, w, h)
      if (wall.brick) {
        g.fillStyle(wall.dark, 0.5)
        for (let row = 0, yy = y; yy < y + h; row++, yy += 8) {
          g.fillRect(x, yy, w, 1)
          for (let xx = x + (row % 2) * 8; xx < x + w; xx += 16) g.fillRect(xx, yy, 1, 8)
        }
        g.fillStyle(wall.light, 0.35)
        for (let i = 0; i < w * h / 500; i++) g.fillRect(x + Math.floor(rand() * w), y + Math.floor(rand() * h), 10, 6)
      } else {
        g.fillStyle(wall.dark, 0.35)
        for (let i = 0; i < w * h / 260; i++) g.fillRect(x + Math.floor(rand() * w), y + Math.floor(rand() * h), 3 + Math.floor(rand() * 9), 2)
        g.fillStyle(wall.light, 0.3)
        for (let i = 0; i < w * h / 600; i++) g.fillRect(x + Math.floor(rand() * w), y + Math.floor(rand() * h), 12, 3)
      }
    }
    /** A shuttered window; `lit` shows warm light and sometimes a silhouette or a flower box. */
    const windowAt = (g: Phaser.GameObjects.Graphics, x: number, y: number, wall: Wall, rand: () => number) => {
      const lit = rand() < 0.55
      g.fillStyle(0x15151f, 1); g.fillRect(x - 1, y - 1, 18, 26)
      const glass = lit ? WARM[Math.floor(rand() * WARM.length)] : 0x2a3548
      g.fillStyle(glass, 1); g.fillRect(x + 1, y + 1, 14, 22)
      if (lit) {
        g.fillStyle(0xffffff, 0.25); g.fillRect(x + 1, y + 1, 14, 5)
        g.fillStyle(0x000000, 0.35); g.fillRect(x + 1, y + 1, 1, 22); g.fillRect(x + 14, y + 1, 1, 22)
        if (rand() < 0.25) { g.fillStyle(0x3a1f1a, 0.8); g.fillRect(x + 6, y + 10, 5, 13) }
      } else { g.fillStyle(0xffffff, 0.1); g.fillTriangle(x + 1, y + 1, x + 10, y + 1, x + 1, y + 14) }
      g.fillStyle(0x15151f, 1); g.fillRect(x + 7, y + 1, 2, 22)
      // louvred shutters either side
      for (const sx of [x - 6, x + 17]) {
        g.fillStyle(wall.shutter, 1); g.fillRect(sx, y - 1, 5, 26)
        g.fillStyle(0x000000, 0.3); for (let k = 1; k < 26; k += 3) g.fillRect(sx, y - 1 + k, 5, 1)
      }
    }
    const tower = (key: string, w: number, h: number, seed: number, neon: number, wall: Wall) => {
      const rand = seeded(seed)
      const top = 44
      bake(this, key, w, h + top, g => {
        wallPattern(g, 0, top, w, h, wall, rand)
        // roofline: cornice, parapet and a rooftop water tank, an antenna with its beacon
        g.fillStyle(wall.dark, 1); g.fillRect(-2, top - 4, w + 4, 8)
        g.fillStyle(wall.light, 1); g.fillRect(-2, top - 4, w + 4, 2)
        g.fillStyle(0x2a2a36, 1); g.fillRect(18, top - 22, 34, 18); g.fillStyle(0x4a4a5a, 1); g.fillRect(18, top - 22, 34, 3)
        g.fillStyle(0x2a3a5a, 1); g.fillRect(w / 2 - 2, 6, 4, top - 8)
        g.fillStyle(0xff3a3a, 1); g.fillRect(w / 2 - 3, 0, 6, 6)
        // edge shading
        g.fillStyle(0x000000, 0.28); g.fillRect(w - 6, top, 6, h); g.fillStyle(0xffffff, 0.08); g.fillRect(0, top, 3, h)
        const cols = Math.max(2, Math.floor((w - 56) / 40))
        const gap = (w - 56) / cols
        const rows = Math.floor((h - 100) / 48)
        for (let r = 0; r < rows; r++) {
          const y0 = top + 14 + r * 48
          for (let c = 0; c < cols; c++) windowAt(g, 28 + c * gap + (gap - 16) / 2 - 8, y0, wall, rand)
          // balcony: slab, rail and a few hanging plants or laundry
          g.fillStyle(wall.dark, 1); g.fillRect(6, y0 + 34, w - 24, 4)
          g.fillStyle(0x15151f, 1); g.fillRect(6, y0 + 26, w - 24, 2)
          for (let x = 8; x < w - 18; x += 5) g.fillRect(x, y0 + 28, 1, 6)
          if (rand() < 0.4) { g.fillStyle(0x3a9a4a, 1); g.fillRect(14 + Math.floor(rand() * (w - 60)), y0 + 22, 12, 6) }
          // wall air conditioner on some floors
          if (rand() < 0.35) { g.fillStyle(0xd8dce6, 1); g.fillRect(w - 52, y0 + 4, 26, 16); g.fillStyle(0x6a7080, 1); g.fillCircle(w - 39, y0 + 12, 6); g.fillStyle(0x000000, 0.25); g.fillRect(w - 52, y0 + 18, 26, 2) }
        }
        // vertical neon sign running down the right edge, with its bracket
        g.fillStyle(0x15151f, 1); g.fillRect(w - 24, top + 20, 16, 120)
        g.fillStyle(neon, 1); g.fillRect(w - 21, top + 24, 10, 112)
        g.fillStyle(0x15151f, 1); for (let i = 0; i < 8; i++) g.fillRect(w - 21, top + 32 + i * 13, 10, 3)
        g.fillStyle(neon, 0.6); g.fillRect(w - 28, top + 20, 4, 2)
        // lobby: dark recess with a door frame
        g.fillStyle(0x10141c, 1); g.fillRect(w / 2 - 34, top + h - 60, 68, 60)
        g.fillStyle(neon, 0.85); g.fillRect(w / 2 - 34, top + h - 62, 68, 3)
        g.fillStyle(0x07131c, 1); g.fillRect(w / 2 - 1, top + h - 56, 2, 56)
      })
    }
    tower("nc-tower-0", 240, 400, 31, 0x6aff9a, TEAL)
    tower("nc-tower-1", 200, 340, 47, COLOR.magenta, OCHRE)
    tower("nc-tower-2", 280, 430, 59, 0x6aff9a, TEAL)
    tower("nc-tower-3", 220, 300, 73, COLOR.cyan, OCHRE)

    const shop = (key: string, w: number, h: number, seed: number, glass: number, awnA: number, awnB: number) => {
      const rand = seeded(seed)
      const wall = seed % 2 ? OCHRE : TEAL
      bake(this, key, w, h, g => {
        wallPattern(g, 0, 0, w, h, wall, rand)
        g.fillStyle(0x000000, 0.28); g.fillRect(w - 4, 0, 4, h); g.fillStyle(0xffffff, 0.08); g.fillRect(0, 0, 3, h)
        g.fillStyle(wall.dark, 1); g.fillRect(-2, 0, w + 4, 6); g.fillStyle(wall.light, 1); g.fillRect(-2, 0, w + 4, 2)
        for (let c = 0; c < Math.floor((w - 70) / 44); c++) windowAt(g, 22 + c * 44, 14, wall, rand)
        g.fillStyle(0x15151f, 1); g.fillRect(14, 42, w - 70, 2)
        g.fillStyle(0xd8dce6, 1); g.fillRect(w - 56, 14, 26, 16); g.fillStyle(0x6a7080, 1); g.fillCircle(w - 43, 22, 6)
        g.fillStyle(0x07090f, 1); g.fillRect(14, h - 112, w - 28, 28)
        g.lineStyle(2, awnA, 0.9); g.strokeRect(14, h - 112, w - 28, 28)
        // scalloped tile awning, like clay roof tiles
        for (let x = 0; x < w; x += 20) {
          g.fillStyle(((x / 20) | 0) % 2 ? awnB : awnA, 1); g.fillRect(x, h - 78, 20, 16)
          g.fillStyle(0xd8802a, 1); g.fillTriangle(x, h - 62, x + 20, h - 62, x + 10, h - 54)
        }
        g.fillStyle(0x000000, 0.3); g.fillRect(0, h - 78, w, 2)
        g.fillStyle(glass, 0.85); g.fillRect(14, h - 52, w - 70, 46)
        g.fillStyle(0x000000, 0.28); g.fillRect(14, h - 20, w - 70, 14); g.fillRect(24, h - 38, 16, 18); g.fillRect(70, h - 40, 20, 20)
        g.fillStyle(0x15151f, 1); g.fillRect(w - 46, h - 52, 34, 52)
        g.fillStyle(glass, 0.55); g.fillRect(w - 42, h - 48, 26, 30)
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

import Phaser from "phaser"
import { drawRogue, RoguePalette, ROGUE_H, ROGUE_POSES, ROGUE_W } from "./rogue"

type Draw = (g: Phaser.GameObjects.Graphics) => void

function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: Draw) {
  const g = scene.make.graphics()
  draw(g)
  g.generateTexture(key, width, height)
  g.destroy()
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST)
}

function seeded(seed: number) {
  let state = seed
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x100000000 }
}

/** `flats` are the ordinary residential blocks: a shuttered storefront and a plain entrance, no neon. */
export type Store = "bar" | "clinic" | "arcade" | "cinema" | "flats"
type Wall = { base: number; dark: number; light: number; brick: boolean }
const WALLS = {
  brick: { base: 0xc4622e, dark: 0x8a3e1e, light: 0xe8864c, brick: true },
  rust: { base: 0xb2542a, dark: 0x76321a, light: 0xd8723a, brick: true },
  wood: { base: 0x6a4026, dark: 0x3e2414, light: 0x8a5a38, brick: false },
  pink: { base: 0xf59ac8, dark: 0xc4709f, light: 0xffd2ea, brick: false },
  white: { base: 0xe6eaf2, dark: 0xaab2c4, light: 0xffffff, brick: false },
} satisfies Record<string, Wall>

/** One building: floors above the ground floor, wall material, and shopfront. Positions live in city.ts. */
export type Building = { key: string; w: number; floors: number; wall: keyof typeof WALLS; store: Store; neon: number; h: number; roofH: number; groundH: number; seed: number }
const ROOF_H = 78, FLOOR_H = 58, GROUND_H = 112
/** The neon sign band at the top of the ground floor, where the scene lays the shop's name. */
export const SIGN_H = 36
const building = (id: string, w: number, floors: number, wall: keyof typeof WALLS, store: Store, neon: number, seed: number): [string, Building] =>
  [id, { key: `nc-bld-${id}`, w, floors, wall, store, neon, h: ROOF_H + floors * FLOOR_H + GROUND_H, roofH: ROOF_H, groundH: GROUND_H, seed }]

export const BUILDINGS: Record<string, Building> = Object.fromEntries([
  building("bar", 400, 2, "wood", "bar", 0xff2a8a, 3),
  building("clinic", 420, 2, "white", "clinic", 0x22e8ff, 5),
  building("flatsF", 320, 3, "rust", "flats", 0xd9a0ff, 9),
  building("incubator", 340, 2, "pink", "arcade", 0xffb0e0, 13),
  building("flatsA", 150, 3, "brick", "flats", 0x22e8ff, 8),
  building("flatsB", 340, 3, "rust", "flats", 0xffb02e, 17),
  building("cinema", 440, 2, "brick", "cinema", 0xffb02e, 31),
  building("flatsC", 170, 2, "brick", "flats", 0xd9a0ff, 21),
])


type Face = { bg: number; hair: number; skin: number; accent: number; eye: number }
const FACES: Face[] = [
  { bg: 0xd8406a, hair: 0x2ec27a, skin: 0xffd8c0, accent: 0xff9ad0, eye: 0x1a5a3a },
  { bg: 0x1a4a8a, hair: 0x1a1a2e, skin: 0xf2c4a0, accent: 0x7ae8ff, eye: 0x7ae8ff },
  { bg: 0x6a2a9a, hair: 0xff7a4a, skin: 0xffe0cc, accent: 0xffd35a, eye: 0x6a2a2a },
]

/** A stylised portrait: backdrop, long hair, face with eyes and lips, drawn at any size from a single w x h box. */
function portrait(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, f: Face) {
  const fill = (color: number, alpha = 1) => g.fillStyle(color, alpha)
  const cx = x + w / 2, fy = y + h * 0.46, fr = Math.min(w * 0.27, h * 0.27)
  fill(f.bg); g.fillRect(x, y, w, h)
  fill(f.accent, 0.35); g.fillCircle(cx, fy, Math.min(w, h) * 0.46)
  fill(f.accent, 0.8); for (let i = 0; i < 5; i++) g.fillRect(x + w * 0.06 + i * w * 0.2, y + h * 0.04, w * 0.04, h * 0.05)
  fill(f.hair); g.fillEllipse(cx, fy - fr * 0.1, fr * 2.9, fr * 2.8); g.fillRect(cx - fr * 1.45, fy, fr * 0.8, h * 0.5); g.fillRect(cx + fr * 0.65, fy, fr * 0.8, h * 0.5)
  fill(f.skin); g.fillEllipse(cx, fy + fr * 0.15, fr * 1.8, fr * 2.1)
  fill(f.hair); g.fillTriangle(cx - fr * 0.95, fy - fr * 0.5, cx + fr * 0.95, fy - fr * 0.5, cx - fr * 0.1, fy + fr * 0.25) // bangs
  g.fillTriangle(cx + fr * 0.95, fy - fr * 0.5, cx + fr * 0.95, fy + fr * 0.2, cx + fr * 0.35, fy - fr * 0.2)
  for (const dx of [-0.42, 0.42]) { // eyes: dark lid, coloured iris, highlight
    fill(0xffffff); g.fillEllipse(cx + fr * dx, fy + fr * 0.28, fr * 0.5, fr * 0.36)
    fill(f.eye); g.fillEllipse(cx + fr * dx, fy + fr * 0.3, fr * 0.3, fr * 0.34)
    fill(0x101018); g.fillRect(cx + fr * dx - fr * 0.27, fy + fr * 0.08, fr * 0.54, Math.max(1, fr * 0.07))
    fill(0xffffff); g.fillRect(cx + fr * dx + fr * 0.04, fy + fr * 0.2, Math.max(1, fr * 0.09), Math.max(1, fr * 0.09))
  }
  fill(0xe0506a); g.fillEllipse(cx, fy + fr * 0.82, fr * 0.5, fr * 0.2)
  fill(f.skin); g.fillRect(cx - fr * 0.25, fy + fr * 1.1, fr * 0.5, h * 0.12)
  fill(f.accent); g.fillTriangle(cx - fr * 1.2, y + h, cx + fr * 1.2, y + h, cx, fy + fr * 1.35)
}

const GLASS: Record<Store, number> = { bar: 0x34123e, clinic: 0x8af0ff, arcade: 0x5a2a7a, cinema: 0x24141e, flats: 0x1c2a3a }
const NEON_PIPE = [0xff2a8a, 0x22e8ff, 0x9aff3a, 0xffb02e]

function drawBuilding(g: Phaser.GameObjects.Graphics, b: Building) {
  const { w, h, roofH, floors, groundH } = b
  const wall = WALLS[b.wall]
  const rand = seeded(b.seed)
  const rect = (x: number, y: number, ww: number, hh: number, color: number, alpha = 1) => { g.fillStyle(color, alpha); g.fillRect(x, y, ww, hh) }
  const wallTop = roofH, groundTop = roofH + floors * FLOOR_H

  // ---- roof, seen from above: gritty concrete with a tank, units, vents, pipes and an antenna
  rect(0, 0, w, roofH, 0x5a606e)
  for (let i = 0; i < w * roofH / 70; i++) rect(Math.floor(rand() * w), Math.floor(rand() * (roofH - 16)), 3 + Math.floor(rand() * 9), 1, rand() > 0.5 ? 0x6c7282 : 0x4a505e, 0.8)
  rect(0, 0, w, 5, 0xb4bac6); rect(0, 5, w, 2, 0x8a909c); rect(0, 0, 5, roofH, 0x8a909c); rect(w - 5, 0, 5, roofH, 0x8a909c)
  const units = 1 + Math.floor(w / 170)
  for (let i = 0; i < units; i++) {
    const ux = 18 + Math.floor(rand() * (w - 90)), uy = 14 + Math.floor(rand() * 20)
    rect(ux, uy, 38, 26, 0xc8ccd4); rect(ux, uy, 38, 4, 0xeceff6); rect(ux, uy + 22, 38, 4, 0x8a909c)
    g.fillStyle(0x4a4e58, 1); g.fillCircle(ux + 13, uy + 14, 8); g.fillStyle(0x6a6e78, 1); g.fillCircle(ux + 13, uy + 14, 3)
    for (let k = 0; k < 3; k++) rect(ux + 24, uy + 7 + k * 5, 11, 2, 0x4a4e58)
  }
  if (rand() < 0.7) { // a water tank on stilts
    const tx = 20 + Math.floor(rand() * (w - 80))
    g.fillStyle(0x8a5a3a, 1); g.fillRect(tx, 18, 32, 28); g.fillStyle(0xa8724a, 1); g.fillRect(tx, 18, 8, 28)
    g.fillStyle(0x3a2418, 1); g.fillRect(tx, 24, 32, 2); g.fillRect(tx, 36, 32, 2); g.fillStyle(0x6a4a30, 1); g.fillTriangle(tx - 2, 18, tx + 34, 18, tx + 16, 8)
  }
  for (let i = 0; i < 2; i++) { const vx = 14 + Math.floor(rand() * (w - 40)); rect(vx, 38, 14, 14, 0x7a808e); rect(vx, 38, 14, 3, 0xaab0bc); rect(vx + 4, 44, 6, 6, 0x3a3e4a) }
  rect(w - 40, 10, 2, 30, 0x2a2e38); rect(w - 48, 18, 18, 2, 0x2a2e38); rect(w - 46, 26, 14, 2, 0x2a2e38)
  rect(0, roofH - 18, w, 18, 0x8c92a0); rect(0, roofH - 18, w, 2, 0xb8becc); rect(0, roofH - 4, w, 2, 0x4a505e); rect(0, roofH - 2, w, 2, 0x20242e)

  if (b.store === "clinic") { // an all-white roof: clean panels, white units and a helipad with a red cross
    rect(0, 0, w, roofH - 18, 0xf4f7fb)
    for (let x = 0; x < w; x += 40) rect(x, 0, 1, roofH - 18, 0xd6dde8)
    for (let y = 16; y < roofH - 18; y += 20) rect(0, y, w, 1, 0xd6dde8)
    rect(0, 0, w, 5, 0xffffff); rect(0, 5, w, 2, 0xdfe5ee); rect(0, 0, 5, roofH, 0xdfe5ee); rect(w - 5, 0, 5, roofH, 0xdfe5ee)
    for (const ux of [22, w - 80]) { rect(ux, 14, 38, 26, 0xffffff); rect(ux, 14, 38, 4, 0xeef2f8); rect(ux, 36, 38, 4, 0xc4ccd8); g.fillStyle(0xdfe5ee, 1); g.fillCircle(ux + 13, 28, 8); g.fillStyle(0xb8c2d0, 1); g.fillCircle(ux + 13, 28, 3) }
    g.lineStyle(3, 0xe02a3a, 1); g.strokeCircle(w / 2, 28, 22); rect(w / 2 - 4, 14, 8, 28, 0xe02a3a); rect(w / 2 - 14, 24, 28, 8, 0xe02a3a)
    rect(0, roofH - 18, w, 18, 0xe6ebf3); rect(0, roofH - 18, w, 2, 0xffffff); rect(0, roofH - 4, w, 2, 0xb4bccb); rect(0, roofH - 2, w, 2, 0x8a93a6)
  }
  if (b.store === "arcade") { // a pastel checkerboard roof with a candy-striped parapet
    for (let y = 0, r = 0; y < roofH - 18; y += 14, r++) for (let x = 0, c = 0; x < w; x += 14, c++) rect(x, y, 14, Math.min(14, roofH - 18 - y), (r + c) % 2 ? 0xff9ac8 : 0xfff4fa)
    for (const ux of [24, w - 70]) { rect(ux, 14, 38, 26, 0x9af0e0); rect(ux, 14, 38, 4, 0xd8fff8); rect(ux, 36, 38, 4, 0x5ac8b4); g.fillStyle(0xff6ab0, 1); g.fillCircle(ux + 13, 28, 8); g.fillStyle(0xffffff, 1); g.fillCircle(ux + 13, 28, 3) }
    for (let x = 0, c = 0; x < w; x += 12, c++) { rect(x, roofH - 18, 12, 18, c % 2 ? 0x7af0d8 : 0xff6ab0); rect(x, roofH - 18, 12, 2, 0xffffff, 0.6) }
    rect(0, roofH - 4, w, 4, 0x3a2a6a)
  }
  if (b.store === "bar") { // a cyberpunk hanok: dark grey giwa tiles, a ridge with neon end caps, upturned eaves
    rect(0, 0, w, roofH, 0x2c3a44)
    for (let y = 8; y < roofH - 14; y += 8) for (let x = ((y / 8) | 0) % 2 * 6; x < w; x += 12) { rect(x, y, 10, 5, 0x3c4e5a); rect(x, y + 5, 10, 1, 0x161e24) }
    rect(0, 20, w, 10, 0x1a242a); rect(0, 20, w, 3, 0x56707e)
    for (let x = 6; x < w - 6; x += 20) rect(x, 14, 8, 6, 0x2c3a44)
    g.fillStyle(0xff2a8a, 1); g.fillCircle(8, 26, 7); g.fillCircle(w - 8, 26, 7); g.fillStyle(0xfff0f8, 0.7); g.fillCircle(8, 26, 3); g.fillCircle(w - 8, 26, 3)
    rect(0, roofH - 18, w, 18, 0x4e1a2e); rect(0, roofH - 18, w, 3, 0x22e8ff)
    for (let x = 4; x < w - 4; x += 16) { g.fillStyle(0xff2a8a, 1); g.fillTriangle(x, roofH - 15, x + 12, roofH - 15, x + 6, roofH - 2) } // eave end tiles
    g.fillStyle(0x2c3a44, 1); g.fillTriangle(0, roofH - 18, 0, roofH - 34, 22, roofH - 18); g.fillTriangle(w, roofH - 18, w, roofH - 34, w - 22, roofH - 18) // upturned corners
  }

  // ---- wall: brick courses or concrete panels with stains, drainpipe and cables
  rect(0, wallTop, w, h - wallTop, wall.base)
  if (wall.brick) {
    for (let row = 0, y = wallTop; y < h; row++, y += 6) {
      rect(0, y, w, 1, wall.dark, 0.55)
      for (let x = (row % 2) * 6; x < w; x += 12) rect(x, y, 1, 6, wall.dark, 0.38)
    }
    for (let i = 0; i < w * (h - wallTop) / 260; i++) rect(Math.floor(rand() * w), wallTop + Math.floor(rand() * (h - wallTop)), 11, 5, rand() > 0.5 ? wall.light : wall.dark, 0.2)
  } else {
    for (let x = 0; x < w; x += 46) rect(x, wallTop, 2, h - wallTop, wall.dark, 0.6)
    for (let y = wallTop + 29; y < h; y += FLOOR_H) rect(0, y, w, 1, wall.dark, 0.4)
    for (let i = 0; i < w * (h - wallTop) / 220; i++) rect(Math.floor(rand() * w), wallTop + Math.floor(rand() * (h - wallTop)), 9, 2, rand() > 0.5 ? wall.light : wall.dark, 0.3)
  }
  for (let i = 0; i < 8; i++) rect(Math.floor(rand() * (w - 20)), wallTop + 8 + Math.floor(rand() * 20), 3, 24 + Math.floor(rand() * 40), 0x1a0c06, 0.16) // soot streaks
  rect(0, h - 40, w, 34, 0x1a0c06, 0.22); rect(0, wallTop, w, 14, 0x1a0c06, 0.2) // grime at the foot of the wall and under the eaves
  rect(w - 6, wallTop, 6, h - wallTop, 0x000000, 0.3); rect(0, wallTop, 3, h - wallTop, 0xffffff, 0.07)
  rect(8, wallTop + 4, 5, h - wallTop - 14, 0x4a4e5a); rect(8, wallTop + 4, 2, h - wallTop - 14, 0x7a808e)
  for (let y = wallTop + 20; y < h - 20; y += 44) rect(6, y, 9, 3, 0x2a2e38)
  g.lineStyle(2, 0x14161e, 0.9); g.beginPath(); g.moveTo(14, wallTop + 22); g.lineTo(w * 0.4, wallTop + 30); g.lineTo(w * 0.7, wallTop + 22); g.lineTo(w - 6, wallTop + 34); g.strokePath()

  // ---- upper floors: lit and dark windows with sills, planters, balconies, air conditioners, neon tubes and graffiti
  const cols = Math.max(2, Math.floor((w - 60) / 62))
  const gap = (w - 60) / cols
  for (let f = 0; f < floors; f++) {
    const y0 = wallTop + f * FLOOR_H
    rect(0, y0, w, 3, wall.dark); rect(0, y0 + 3, w, 1, wall.light, 0.5)
    for (let c = 0; c < cols; c++) {
      const x = 30 + c * gap + (gap - 30) / 2, y = y0 + 11
      const lit = rand() < 0.62
      rect(x - 3, y - 3, 36, 44, 0x1c1410)
      rect(x, y, 30, 38, lit ? [0xffc060, 0xffa840, 0xffd890, 0xff9a50][Math.floor(rand() * 4)] : 0x22324c)
      if (lit) { rect(x, y, 30, 9, 0xffffff, 0.24); rect(x, y + 28, 30, 10, 0x000000, 0.12); if (rand() < 0.3) { rect(x + 11, y + 14, 9, 24, 0x2a1810, 0.85); g.fillStyle(0x2a1810, 0.85); g.fillCircle(x + 15, y + 12, 5) } }
      else { g.fillStyle(0xffffff, 0.1); g.fillTriangle(x, y, x + 20, y, x, y + 24) }
      rect(x + 14, y, 2, 38, 0x1c1410); rect(x - 4, y + 38, 38, 4, wall.light); rect(x - 4, y + 42, 38, 2, 0x000000, 0.3)
      const extra = rand()
      if (extra < 0.3) { rect(x - 3, y + 44, 36, 7, 0x4a3426); rect(x - 1, y + 41, 32, 4, 0x3aa04a); for (let k = 0; k < 4; k++) rect(x + 2 + k * 8, y + 39, 3, 3, [0xff5a8a, 0xffd030][k % 2]) }
      else if (extra < 0.45) { rect(x + 2, y + 44, 26, 15, 0xd8dce6); g.fillStyle(0x6a707e, 1); g.fillCircle(x + 10, y + 52, 5); rect(x + 18, y + 48, 8, 2, 0x6a707e) }
      else if (extra < 0.55) { rect(x - 6, y + 40, 42, 3, 0x14161e); for (let k = 0; k < 8; k++) rect(x - 5 + k * 5, y + 40, 1, 9, 0x14161e); rect(x + 4, y + 36, 8, 8, 0x4a8aff, 0.55) }
    }
    if (rand() < 0.65) { // neon scribbles
      const gx = 30 + Math.floor(rand() * (w - 130)), gy = y0 + 44
      for (let i = 0; i < 7; i++) rect(gx + i * 9, gy + Math.floor(rand() * 8), 7, 3, NEON_PIPE[(i + f) % 4], 0.9)
    }
  }
  // fire escape down the right side of taller buildings, zigzag stairs and railings
  if (floors >= 3 || w >= 330) {
    const fx = w - 70
    for (let f = 0; f < floors; f++) {
      const y = wallTop + f * FLOOR_H + 48
      rect(fx, y, 52, 3, 0x14161e); rect(fx, y - 14, 2, 14, 0x14161e); rect(fx + 50, y - 14, 2, 14, 0x14161e); rect(fx, y - 14, 52, 2, 0x14161e)
      for (let k = 0; k < 5; k++) rect(fx + 6 + k * 10, y - 12, 1, 12, 0x14161e)
      g.lineStyle(3, 0x14161e, 1); g.beginPath(); g.moveTo(fx + 6, y + 3); g.lineTo(fx + 44, y + FLOOR_H - 3); g.strokePath()
    }
  }

  if (b.store === "cinema") { // a lit billboard with a big portrait, bulbs along the top
    const tall = floors >= 3
    const bx = 22, by = tall ? wallTop + FLOOR_H + 16 : wallTop + 12, bw = w - 110, bh = tall ? FLOOR_H * 2 - 24 : floors * FLOOR_H - 22
    rect(bx - 6, by - 6, bw + 12, bh + 12, 0x1a0a10); rect(bx - 3, by - 3, bw + 6, bh + 6, 0xffd070)
    portrait(g, bx, by, bw, bh, FACES[0])
    rect(bx, by + bh - 22, bw, 22, 0x14060e, 0.85); rect(bx + 12, by + bh - 15, bw * 0.5, 4, 0xffffff, 0.9); rect(bx + 12, by + bh - 8, bw * 0.3, 3, 0xffd070, 0.8)
    rect(bx + bw - 44, by + 8, 36, 16, 0xff2a8a); rect(bx + bw - 40, by + 13, 28, 3, 0xffffff, 0.9)
    for (let x = bx; x < bx + bw; x += 14) { g.fillStyle(0xfff0a0, 1); g.fillCircle(x + 3, by - 8, 3) }
  }

  if (b.store === "clinic") { // a big red cross, a heartbeat line and a green cross pennant: unmistakably a hospital
    const mx = Math.round(w / 2), my = wallTop + (floors >= 3 ? FLOOR_H + 6 : 34)
    rect(mx - 40, my - 4, 80, 80, 0x0a1a24); rect(mx - 37, my - 1, 74, 74, 0xffffff)
    rect(mx - 10, my + 8, 20, 56, 0xe02a3a); rect(mx - 28, my + 26, 56, 20, 0xe02a3a)
    rect(mx - 10, my + 8, 20, 4, 0xff7a88, 0.9)
    g.lineStyle(3, 0x1ec86a, 1); g.beginPath(); g.moveTo(14, wallTop + 22)
    if (floors >= 3) for (let x = 14; x < w - 14; x += 40) { g.lineTo(x + 8, wallTop + 22); g.lineTo(x + 14, wallTop + 8); g.lineTo(x + 20, wallTop + 34); g.lineTo(x + 26, wallTop + 22); g.lineTo(x + 40, wallTop + 22) }
    g.strokePath()
    for (const px of [18, w - 62]) { rect(px, my + 8, 44, 44, 0x1ec86a); rect(px + 17, my + 14, 10, 32, 0xffffff); rect(px + 7, my + 25, 30, 10, 0xffffff) }
  }

  if (b.store === "arcade") { // a kitsch pastel billboard: candy-checker frame, pixel invader, ghost and a joystick
    const tall = floors >= 3
    const bx = 22, by = tall ? wallTop + FLOOR_H + 16 : wallTop + 12, bw = w - 44, bh = tall ? FLOOR_H * 2 - 24 : floors * FLOOR_H - 22
    rect(bx - 6, by - 6, bw + 12, bh + 12, 0xffffff)
    for (let x = bx - 6, i = 0; x < bx + bw + 6; x += 8, i++) for (const y of [by - 6, by + bh - 2]) rect(x, y, 8, 8, i % 2 ? 0xff6ab0 : 0x7af0d8)
    rect(bx, by, bw, bh, 0x9af0e0)
    for (let x = bx; x < bx + bw; x += 24) rect(x, by, 12, bh, 0xb8f8ec)
    const px = (ox: number, oy: number, rows: string[], size: number, color: number) => rows.forEach((row, ry) => [...row].forEach((c, rx) => { if (c === "1") rect(ox + rx * size, oy + ry * size, size, size, color) }))
    const invader = ["00100000100", "00010001000", "00111111100", "01101110110", "11111111111", "10111111101", "10100000101", "00011011000"]
    const cy0 = by + Math.floor((bh - 8 * 5) / 2)
    px(bx + 18, cy0, invader, 5, 0xff4aa0)
    // pac-style ghost
    const gx = bx + Math.floor(bw / 2) - 22, gy = cy0 - 2
    g.fillStyle(0xffd23a, 1); g.fillCircle(gx + 22, gy + 20, 22); rect(gx, gy + 20, 44, 22, 0xffd23a)
    for (let i = 0; i < 4; i++) g.fillTriangle(gx + i * 11, gy + 42, gx + i * 11 + 11, gy + 42, gx + i * 11 + 5, gy + 50)
    rect(gx + 9, gy + 12, 10, 12, 0xffffff); rect(gx + 25, gy + 12, 10, 12, 0xffffff); rect(gx + 13, gy + 16, 5, 8, 0x2a2a6a); rect(gx + 29, gy + 16, 5, 8, 0x2a2a6a)
    // joystick
    const jx = bx + bw - 70, jy = cy0 + 6
    rect(jx, jy + 26, 52, 14, 0x3a2a6a); rect(jx + 4, jy + 22, 44, 6, 0x6a5ab0); rect(jx + 23, jy + 6, 6, 20, 0xdcdcf0)
    g.fillStyle(0xff3a6a, 1); g.fillCircle(jx + 26, jy + 5, 11); g.fillStyle(0xffffff, 0.6); g.fillCircle(jx + 22, jy + 1, 3)
    g.fillStyle(0x7ae8ff, 1); g.fillCircle(jx + 8, jy + 32, 4); g.fillStyle(0xffd23a, 1); g.fillCircle(jx + 44, jy + 32, 4)
    // confetti stars
    for (let x = 0, c = 0; x < w; x += 10, c++) for (const [y, r] of [[wallTop, 0], [groundTop - 10, 1]] as const) rect(x, y, 10, 10, (c + r) % 2 ? 0xff6ab0 : 0xfff4fa)
    for (let i = 0; i < 9; i++) { const sx = bx + 8 + Math.floor(rand() * (bw - 16)), sy = by + 6 + Math.floor(rand() * (bh - 12)); rect(sx, sy, 4, 4, [0xff6ab0, 0xffd23a, 0xffffff][i % 3]) }
  }
  if (b.store === "bar") { // hanok frame: red-brown pillars, a neon-lit beam and paper lattice windows
    for (let f = 0; f < floors; f++) {
      const y0 = wallTop + f * FLOOR_H
      for (let c = 0; c < cols; c++) {
        const x = 30 + c * gap + (gap - 30) / 2, y = y0 + 11
        rect(x - 3, y - 3, 36, 44, 0x3a1a10); rect(x, y, 30, 38, 0xffe4a8)
        for (let k = 0; k < 4; k++) rect(x + k * 10, y, 2, 38, 0x4a2414); for (let k = 0; k < 4; k++) rect(x, y + k * 10, 30, 2, 0x4a2414)
        rect(x, y, 30, 38, 0xff7ac8, 0.16)
      }
      rect(0, y0, w, 6, 0x4e1a2e); rect(0, y0 + 6, w, 2, 0xff2a8a, 0.9)
    }
    for (const px of [0, w - 12]) { rect(px, wallTop, 12, floors * FLOOR_H, 0x7a1a24); rect(px + 2, wallTop, 3, floors * FLOOR_H, 0xb03a3a); rect(px, wallTop, 12, 4, 0x22e8ff) }
  }

  // ---- ground floor: a darker band; the sign band on top, then the shopfront
  rect(0, groundTop, w, groundH, 0x22242f)
  rect(0, groundTop, w, 3, wall.dark)
  rect(6, groundTop + 3, w - 12, SIGN_H - 4, 0x0a0612); g.lineStyle(2, b.neon, 0.95); g.strokeRect(6, groundTop + 3, w - 12, SIGN_H - 4)
  rect(0, groundTop + SIGN_H, w, 3, b.neon, 0.85)
  const cx = Math.round(w / 2), doorH = 80, bottom = h - 6
  const winTop = groundTop + SIGN_H + 12, winH = bottom - winTop - 6
  if (b.store === "flats") {
    // a pulled-down shutter with graffiti, and an entrance with steps
    rect(12, winTop - 4, w - 24, winH + 6, 0x7a808e)
    for (let y = winTop - 2; y < winTop + winH + 2; y += 5) rect(12, y, w - 24, 1, 0x4a505e)
    rect(12, winTop - 4, w - 24, 3, 0xa8aebb)
    for (let i = 0; i < 5; i++) rect(24 + Math.floor(rand() * (w - 120)), winTop + 6 + Math.floor(rand() * (winH - 18)), 30 + Math.floor(rand() * 40), 4, NEON_PIPE[i % 4], 0.85)
    rect(cx - 24, bottom - doorH, 48, doorH, 0x0e1018); rect(cx - 20, bottom - doorH + 4, 40, doorH - 4, 0x2a3a4e)
    rect(cx - 20, bottom - doorH + 4, 40, 8, 0xffffff, 0.12); rect(cx - 1, bottom - doorH + 4, 2, doorH - 4, 0x0e1018); rect(cx - 8, bottom - 36, 3, 12, 0xc8ccd4)
    rect(cx - 30, bottom - 6, 60, 6, 0x8a8c9c); rect(cx - 26, bottom - 12, 52, 6, 0x74768a)
    rect(cx + 32, bottom - 40, 14, 18, 0x4a4e5a); rect(cx + 34, bottom - 36, 10, 6, 0xffd030)
  } else {
    const glass = GLASS[b.store]
    for (const [x0, x1] of [[16, cx - 34], [cx + 34, w - 16]] as const) {
      const ww = x1 - x0
      rect(x0 - 3, winTop - 3, ww + 6, winH + 6, 0x0a0c14)
      rect(x0, winTop, ww, winH, glass, 0.95)
      rect(x0, winTop, ww, 3, 0xffffff, 0.2)
      g.fillStyle(0xffffff, 0.13); g.fillTriangle(x0, winTop, x0 + ww * 0.5, winTop, x0, winTop + winH * 0.8)
      rect(x0, winTop + winH - 3, ww, 3, b.neon, 0.95)
      if (b.store === "bar") {
        rect(x0 + 4, winTop + 22, ww - 8, 3, 0x6a3a2a); rect(x0 + 4, winTop + 44, ww - 8, 3, 0x6a3a2a)
        for (let i = 0; i < ww / 11; i++) { rect(x0 + 6 + i * 11, winTop + 8 + (i % 2) * 3, 6, 14, NEON_PIPE[i % 4], 0.9); rect(x0 + 6 + i * 11, winTop + 30 + (i % 3) * 2, 6, 14, NEON_PIPE[(i + 1) % 4], 0.9) }
        g.fillStyle(0xfff0c0, 0.5); g.fillCircle(x0 + ww / 2, winTop + 12, 14)
      } else if (b.store === "clinic") {
        rect(x0 + ww / 2 - 4, winTop + 10, 8, 26, 0xff2a8a); rect(x0 + ww / 2 - 13, winTop + 19, 26, 8, 0xff2a8a)
        rect(x0 + 6, winTop + winH - 14, ww - 12, 3, 0xffffff, 0.45)
      } else if (b.store === "cinema") {
        // framed film posters, each with a bold block of colour and a title strip
        for (let i = 0; i < Math.max(1, Math.floor(ww / 54)); i++) {
          const px = x0 + 8 + i * 54
          rect(px - 2, winTop + 6, 44, 62, 0xffd070)
          portrait(g, px, winTop + 8, 40, 46, FACES[(i + 1) % 3])
          rect(px, winTop + 54, 40, 12, 0x14060e); rect(px + 4, winTop + 57, 32, 3, 0xffffff, 0.85); rect(px + 8, winTop + 62, 24, 2, 0xffd070, 0.8)
        }
      } else {
        for (let i = 0; i < ww / 30; i++) { rect(x0 + 6 + i * 30, winTop + 8, 22, 36, 0x14102a); rect(x0 + 9 + i * 30, winTop + 12, 16, 14, NEON_PIPE[i % 4], 0.95); rect(x0 + 11 + i * 30, winTop + 32, 12, 3, 0xffffff, 0.8); rect(x0 + 7 + i * 30, winTop + 40, 4, 4, 0xff2a8a) }
      }
    }
    rect(cx - 28, bottom - doorH - 2, 56, doorH + 2, 0x0a0c14)
    rect(cx - 24, bottom - doorH, 48, doorH, 0x1a3a4a); rect(cx - 24, bottom - doorH, 48, 7, 0xffffff, 0.16)
    g.fillStyle(0xffffff, 0.13); g.fillTriangle(cx - 24, bottom - doorH, cx, bottom - doorH, cx - 24, bottom - doorH + 44)
    rect(cx - 1, bottom - doorH, 2, doorH, 0x0a0c14); rect(cx - 9, bottom - 40, 3, 14, 0xc8ccd4); rect(cx + 6, bottom - 40, 3, 14, 0xc8ccd4)
    rect(cx - 28, bottom - doorH - 5, 56, 4, b.neon)
    if (b.store === "cinema") { // a lit marquee over the doors, framed in bulbs
      rect(cx - 96, groundTop + SIGN_H + 8, 192, 26, 0xfff0c8); rect(cx - 92, groundTop + SIGN_H + 12, 184, 18, 0x2a0a10)
      for (let x = cx - 94; x < cx + 96; x += 12) { g.fillStyle(0xfff0a0, 1); g.fillCircle(x, groundTop + SIGN_H + 10, 2.5); g.fillCircle(x, groundTop + SIGN_H + 32, 2.5) }
    }
    if (b.store === "arcade") for (let x = 0; x < w; x += 24) { rect(x, groundTop + SIGN_H + 3, 12, 8, 0xff6ab0); rect(x + 12, groundTop + SIGN_H + 3, 12, 8, 0x7af0d8) }
    if (b.store === "bar") { // awning with scallops
      for (let x = 0; x < w; x += 24) {
        rect(x, groundTop + SIGN_H + 3, 12, 12, 0xc0303a); rect(x + 12, groundTop + SIGN_H + 3, 12, 12, 0xf6ead0)
        g.fillStyle(0xc0303a, 1); g.fillTriangle(x, groundTop + SIGN_H + 15, x + 12, groundTop + SIGN_H + 15, x + 6, groundTop + SIGN_H + 22)
        g.fillStyle(0xf6ead0, 1); g.fillTriangle(x + 12, groundTop + SIGN_H + 15, x + 24, groundTop + SIGN_H + 15, x + 18, groundTop + SIGN_H + 22)
      }
    }
    if (b.store === "clinic") for (let x = 0; x < w; x += 20) { rect(x, groundTop + SIGN_H + 3, 20, 6, ((x / 20) | 0) % 2 ? 0xe8fcff : 0x22b8d8) }
  }
  rect(0, h - 6, w, 6, 0x3c404c); rect(0, h - 6, w, 1, 0x7a7e8e)
}

const PEDESTRIANS: RoguePalette[] = [
  { hood: 0x2a3a5a, band: 0x22e8ff, skin: 0xe8b894, mask: 0x14142a, jacket: 0x3a4a6a, scarf: 0x22e8ff, belt: 0x22e8ff, legs: 0x1a2030, boots: 0x0b0b1a, sole: 0x22e8ff, eye: 0xffffff, blade: null },
  { hood: 0x5a2a3a, band: 0xffb02e, skin: 0xe8b894, mask: 0x2a1418, jacket: 0x7a3a4a, scarf: 0xffb02e, belt: 0xffb02e, legs: 0x201418, boots: 0x0b0b1a, sole: 0xffb02e, eye: 0xffffff, blade: null },
  { hood: 0x2a5a4a, band: 0xff2a8a, skin: 0xe8b894, mask: 0x0e2018, jacket: 0x3a7a5a, scarf: 0xff2a8a, belt: 0xff2a8a, legs: 0x142018, boots: 0x0b0b1a, sole: 0xff2a8a, eye: 0xffffff, blade: null },
]

/** Everything the city map is built from: terrain tiles, buildings, street furniture and passers-by. */
export function bakeCityTextures(scene: Phaser.Scene) {
  const rand = seeded(11)
  bake(scene, "nc-asphalt", 64, 64, g => {
    g.fillStyle(0x3a3532, 1); g.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 90; i++) { g.fillStyle(rand() > 0.5 ? 0x4a4440 : 0x2c2826, 1); g.fillRect(Math.floor(rand() * 62), Math.floor(rand() * 62), 2 + Math.floor(rand() * 3), 2) }
    g.lineStyle(1, 0x1a1c24, 1); g.beginPath(); g.moveTo(6, 20); g.lineTo(22, 28); g.lineTo(30, 44); g.moveTo(44, 4); g.lineTo(50, 18); g.lineTo(58, 22); g.strokePath()
    g.fillStyle(0x2a2c36, 0.7); g.fillRect(36, 40, 18, 6)
  })
  bake(scene, "nc-walk", 64, 64, g => {
    g.fillStyle(0x7a4a36, 1); g.fillRect(0, 0, 64, 64)
    g.fillStyle(0x4e2c20, 1); g.fillRect(0, 0, 64, 2); g.fillRect(0, 32, 64, 2); g.fillRect(0, 0, 2, 32); g.fillRect(32, 32, 2, 32)
    g.fillStyle(0x9a6046, 1); g.fillRect(4, 4, 22, 3); g.fillRect(38, 36, 20, 3)
    for (let i = 0; i < 34; i++) { g.fillStyle(rand() > 0.5 ? 0x6a3e2c : 0x8c5640, 1); g.fillRect(Math.floor(rand() * 62), Math.floor(rand() * 62), 3, 2) }
    g.lineStyle(1, 0x2e1a12, 1); g.beginPath(); g.moveTo(10, 40); g.lineTo(18, 50); g.lineTo(16, 62); g.moveTo(40, 8); g.lineTo(46, 20); g.strokePath()
    g.fillStyle(0x2e1a12, 0.5); g.fillRect(44, 44, 14, 8)
  })
  bake(scene, "nc-kerb", 64, 10, g => {
    g.fillStyle(0x9a9caa, 1); g.fillRect(0, 0, 64, 5); g.fillStyle(0x4a4c5c, 1); g.fillRect(0, 5, 64, 5)
    g.fillStyle(0xffb02e, 0.85); for (let x = 0; x < 64; x += 32) g.fillRect(x, 1, 16, 2)
  })
  bake(scene, "nc-hazard", 64, 12, g => {
    for (let x = 0; x < 64; x += 16) { g.fillStyle(((x / 16) | 0) % 2 ? 0xffd030 : 0x14161e, 1); g.fillRect(x, 0, 16, 12) }
  })

  for (const b of Object.values(BUILDINGS)) bake(scene, b.key, b.w, b.h, g => drawBuilding(g, b))

  bake(scene, "nc-lamp", 30, 120, g => {
    g.fillStyle(0x2a2e3a, 1); g.fillRect(11, 22, 5, 98); g.fillRect(7, 110, 14, 10); g.fillRect(11, 16, 18, 5)
    g.fillStyle(0x3a3e4a, 1); g.fillRect(22, 16, 8, 10); g.fillStyle(0xfff0b0, 1); g.fillRect(22, 25, 8, 3)
  })
  // neon-tube street lamps: the same post, with a glowing tube down its side and a coloured lamp head
  for (const [key, head, tube] of [["nc-lamp-cyan", 0xb8f8ff, 0x22e8ff], ["nc-lamp-magenta", 0xffc0e0, 0xff2a8a]] as const) {
    bake(scene, key, 30, 120, g => {
      g.fillStyle(0x2a2e3a, 1); g.fillRect(11, 22, 5, 98); g.fillRect(7, 110, 14, 10); g.fillRect(11, 16, 18, 5)
      g.fillStyle(0x3a3e4a, 1); g.fillRect(22, 16, 8, 10); g.fillStyle(head, 1); g.fillRect(22, 25, 8, 3)
      g.fillStyle(tube, 1); g.fillRect(7, 36, 3, 64); g.fillStyle(0xffffff, 0.9); g.fillRect(8, 36, 1, 64)
      g.fillStyle(0x14161e, 1); g.fillRect(6, 34, 5, 2); g.fillRect(6, 100, 5, 2)
    })
  }
  // a street lamp that has been knocked sideways: the post bends, the head hangs by its wires and the glass is gone
  bake(scene, "nc-lamp-broken", 40, 120, g => {
    g.fillStyle(0x2a2e3a, 1); g.fillRect(17, 56, 5, 54); g.fillRect(13, 110, 14, 10)
    g.fillStyle(0x1a1c24, 1); g.fillRect(17, 56, 2, 54)
    g.lineStyle(5, 0x2a2e3a, 1); g.lineBetween(19, 58, 10, 36)
    g.fillStyle(0x1a1c24, 1); g.fillRect(17, 54, 7, 3)
    g.fillStyle(0x3a3e4a, 1); g.fillRect(1, 36, 14, 7); g.fillStyle(0x1a1c24, 1); g.fillRect(2, 42, 12, 2)
    g.fillStyle(0xfff0b0, 0.9); g.fillTriangle(3, 42, 6, 42, 4, 46); g.fillTriangle(10, 42, 13, 42, 12, 45)
    g.lineStyle(1, 0x0a0a10, 1); g.beginPath(); g.moveTo(8, 43); g.lineTo(6, 52); g.lineTo(8, 60); g.strokePath()
    g.fillStyle(0x0a0a10, 1); g.fillRect(24, 76, 3, 2)
    g.fillStyle(0xff7a2a, 1); g.fillRect(7, 59, 2, 2)
  })
  // a barrier with a hazard band; the scene adds the blinking warning light
  bake(scene, "nc-barrier", 46, 26, g => {
    g.fillStyle(0x14161e, 1); g.fillRect(3, 20, 4, 6); g.fillRect(39, 20, 4, 6)
    for (let x = 0; x < 46; x += 8) { g.fillStyle(((x / 8) | 0) % 2 ? 0xffd030 : 0x14161e, 1); g.fillRect(x, 8, 8, 10) }
    g.fillStyle(0x3a3e4e, 1); g.fillRect(0, 6, 46, 2); g.fillRect(0, 18, 46, 2)
    g.fillStyle(0x14161e, 1); g.fillRect(20, 0, 6, 6)
  })
  // a hologram projector: a squat casing with a bright lens on top
  bake(scene, "nc-projector", 26, 16, g => {
    g.fillStyle(0x1a1c26, 1); g.fillRect(0, 5, 26, 11); g.fillStyle(0x3a3e4e, 1); g.fillRect(2, 2, 22, 5)
    g.fillStyle(0xffffff, 1); g.fillRect(8, 0, 10, 3)
    g.fillStyle(0x0a0c14, 1); g.fillRect(3, 10, 20, 2)
  })
  bake(scene, "nc-pole", 48, 150, g => {
    g.fillStyle(0x5a4030, 1); g.fillRect(21, 12, 6, 138); g.fillStyle(0x3a2a1c, 1); g.fillRect(21, 12, 2, 138)
    g.fillStyle(0x4a3424, 1); g.fillRect(4, 22, 40, 4); g.fillRect(8, 42, 32, 3)
    g.fillStyle(0xd8dce6, 1); for (const x of [6, 14, 32, 40]) g.fillRect(x, 18, 3, 4)
    g.fillStyle(0x3a4a58, 1); g.fillRect(28, 60, 16, 24); g.fillStyle(0x6a7a88, 1); g.fillRect(28, 60, 16, 3)
    g.fillStyle(0xff3a3a, 1); g.fillRect(8, 48, 3, 3)
  })
  bake(scene, "nc-dumpster", 66, 44, g => {
    g.fillStyle(0x2a6a4a, 1); g.fillRect(0, 10, 66, 34); g.fillStyle(0x1a4a32, 1); g.fillRect(0, 34, 66, 10)
    g.fillStyle(0x3a8a62, 1); g.fillRect(0, 0, 66, 12); g.fillStyle(0x1a4a32, 1); g.fillRect(0, 10, 66, 2)
    g.fillStyle(0x14301f, 1); for (let x = 8; x < 66; x += 14) g.fillRect(x, 16, 2, 16)
    g.fillStyle(0x2a2e3a, 1); g.fillRect(6, 42, 9, 6); g.fillRect(50, 42, 9, 6)
    g.fillStyle(0xe8e0c0, 1); g.fillRect(40, 2, 12, 6)
  })
  bake(scene, "nc-barrel", 26, 32, g => {
    g.fillStyle(0xc0502a, 1); g.fillRect(2, 5, 22, 27); g.fillStyle(0xe06a3a, 1); g.fillRect(2, 5, 6, 27)
    g.fillStyle(0x7a3018, 1); g.fillRect(2, 12, 22, 2); g.fillRect(2, 23, 22, 2)
    g.fillStyle(0x8a4020, 1); g.fillRect(3, 0, 20, 7); g.fillStyle(0x2a1810, 1); g.fillRect(7, 2, 12, 3)
  })
  bake(scene, "nc-vend", 34, 56, g => {
    g.fillStyle(0x2a3a5a, 1); g.fillRect(0, 0, 34, 56)
    g.fillStyle(0xcff4ff, 1); g.fillRect(3, 4, 28, 32)
    g.fillStyle(0x000000, 0.3); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.fillRect(5 + j * 9, 6 + i * 10, 7, 7)
    g.fillStyle(0xff2a8a, 1); g.fillRect(3, 38, 28, 3); g.fillStyle(0x0c0e16, 1); g.fillRect(6, 45, 22, 8)
  })
  bake(scene, "nc-bin", 20, 26, g => {
    g.fillStyle(0x3a5a8a, 1); g.fillRect(2, 4, 16, 22); g.fillStyle(0x5a7aaa, 1); g.fillRect(2, 4, 5, 22); g.fillStyle(0x2a3a5a, 1); g.fillRect(0, 0, 20, 6)
  })
  bake(scene, "nc-bike", 70, 40, g => {
    g.fillStyle(0x14161e, 1); g.fillCircle(13, 30, 10); g.fillCircle(57, 30, 10)
    g.fillStyle(0x8a8c9c, 1); g.fillCircle(13, 30, 4); g.fillCircle(57, 30, 4)
    g.fillStyle(0xff2a8a, 1); g.fillRect(15, 13, 36, 15); g.fillRect(42, 6, 15, 13)
    g.fillStyle(0xffffff, 0.35); g.fillRect(17, 15, 24, 3)
    g.fillStyle(0x14161e, 1); g.fillRect(24, 9, 17, 6); g.fillRect(55, 2, 9, 4)
    g.fillStyle(0xffe070, 1); g.fillRect(63, 11, 6, 4)
  })
  bake(scene, "nc-van", 124, 68, g => {
    g.fillStyle(0xb8602a, 1); g.fillRect(0, 8, 124, 54); g.fillStyle(0xd8803a, 1); g.fillRect(0, 8, 124, 6)
    g.fillStyle(0x8a4018, 1); g.fillRect(0, 46, 124, 16)
    g.fillStyle(0x7ae8ff, 0.85); g.fillRect(86, 16, 32, 22); g.fillStyle(0xffffff, 0.3); g.fillTriangle(86, 16, 104, 16, 86, 34)
    g.fillStyle(0x6a2a10, 1); g.fillRect(8, 18, 6, 6); g.fillRect(30, 26, 8, 5); g.fillRect(58, 16, 5, 7)
    g.fillStyle(0x14161e, 1); g.fillCircle(26, 62, 8); g.fillCircle(96, 62, 8)
    g.fillStyle(0xffe070, 1); g.fillRect(118, 46, 6, 6)
  })
  bake(scene, "nc-car", 104, 54, g => {
    g.fillStyle(0x5a6a8a, 1); g.fillRect(0, 14, 104, 32); g.fillStyle(0x7a8aaa, 1); g.fillRect(22, 4, 56, 16)
    g.fillStyle(0x7ae8ff, 0.8); g.fillRect(26, 7, 22, 11); g.fillRect(52, 7, 22, 11)
    g.fillStyle(0x3a4660, 1); g.fillRect(0, 36, 104, 10)
    g.fillStyle(0x8a4a2a, 1); g.fillRect(10, 18, 14, 8); g.fillRect(62, 24, 18, 6)
    g.fillStyle(0x14161e, 1); g.fillCircle(24, 46, 8); g.fillCircle(80, 46, 8)
    g.fillStyle(0xff2a4a, 1); g.fillRect(0, 22, 4, 6)
  })
  bake(scene, "nc-crate", 30, 26, g => {
    g.fillStyle(0xa87a4a, 1); g.fillRect(0, 0, 30, 26); g.fillStyle(0x7a5430, 1); g.fillRect(0, 11, 30, 3); g.fillRect(13, 0, 3, 26); g.fillStyle(0xc89a62, 1); g.fillRect(0, 0, 30, 3)
  })
  bake(scene, "nc-bulbs", 48, 22, g => {
    g.lineStyle(2, 0x14161e, 1); g.beginPath(); g.moveTo(0, 4)
    for (let x = 0; x <= 48; x += 4) g.lineTo(x, 4 + Math.sin((x / 48) * Math.PI) * 6)
    g.strokePath()
    for (const x of [8, 24, 40]) { const y = 4 + Math.sin((x / 48) * Math.PI) * 6; g.fillStyle(0xffe090, 1); g.fillCircle(x, y + 5, 3); g.fillStyle(0xffffff, 0.8); g.fillRect(x - 1, y + 3, 2, 2) }
  })
  bake(scene, "nc-bag", 26, 24, g => {
    g.fillStyle(0x14161e, 1); g.fillEllipse(13, 15, 24, 18); g.fillRect(9, 2, 8, 6); g.fillTriangle(8, 8, 18, 8, 13, 14)
    g.fillStyle(0x3a3e4e, 1); g.fillEllipse(8, 12, 7, 5)
    g.fillStyle(0x0a0a10, 1); g.fillRect(11, 1, 4, 3)
  })
  // washing hung across the alley: a sagging line with a few pieces of cloth
  bake(scene, "nc-laundry", 64, 36, g => {
    g.lineStyle(2, 0x1a0c06, 1); g.beginPath(); g.moveTo(0, 3)
    for (let x = 0; x <= 64; x += 4) g.lineTo(x, 3 + Math.sin((x / 64) * Math.PI) * 5)
    g.strokePath()
    const cloth: [number, number, number, number, number][] = [[8, 0xe8e0c8, 10, 18, 0], [26, 0x4a8aa8, 12, 14, 1], [44, 0xd8584a, 9, 20, 2]]
    for (const [x, color, cw, ch] of cloth.map(c => [c[0], c[1], c[2], c[3]] as const)) {
      const y = 3 + Math.sin((x / 64) * Math.PI) * 5
      g.fillStyle(color, 1); g.fillRect(x, y + 1, cw, ch); g.fillStyle(0x000000, 0.18); g.fillRect(x, y + ch - 3, cw, 3)
    }
  })
  // a floating hologram panel: scanlines and a bright frame, tinted and animated in the scene
  bake(scene, "nc-holo", 70, 50, g => {
    g.fillStyle(0xffffff, 0.16); g.fillRect(0, 0, 70, 50)
    g.lineStyle(2, 0xffffff, 0.95); g.strokeRect(1, 1, 68, 48)
    g.fillStyle(0xffffff, 0.35); for (let y = 6; y < 48; y += 5) g.fillRect(4, y, 62, 1)
    g.fillStyle(0xffffff, 0.8); g.fillRect(8, 10, 26, 4); g.fillRect(8, 20, 40, 3); g.fillRect(8, 30, 18, 3); g.fillCircle(52, 36, 7)
  })
  // an archive kiosk: dark casing with a screen drawn white, so the scene can tint it per topic
  bake(scene, "nc-kiosk", 44, 88, g => {
    g.fillStyle(0x1a1c26, 1); g.fillRect(2, 8, 40, 76); g.fillStyle(0x2a2e3a, 1); g.fillRect(0, 80, 44, 8)
    g.fillStyle(0x3a3e4e, 1); g.fillRect(2, 8, 40, 4)
    g.fillStyle(0xffffff, 1); g.fillRect(8, 16, 28, 34)
    g.fillStyle(0xaaaaaa, 1); for (let i = 0; i < 5; i++) g.fillRect(12, 20 + i * 6, 14 + (i % 3) * 4, 2)
    g.fillStyle(0xffffff, 1); g.fillRect(8, 56, 12, 6); g.fillStyle(0x0a0c14, 1); g.fillRect(24, 56, 12, 6)
    g.fillStyle(0xffffff, 1); g.fillRect(20, 0, 4, 10)
  })

  PEDESTRIANS.forEach((palette, index) => {
    for (const pose of ["idle0", "run0", "run1", "run2", "run3"] as const) bake(scene, `nc-ped${index}-${pose}`, ROGUE_W, ROGUE_H, g => drawRogue(g, palette, ROGUE_POSES[pose]))
    scene.anims.create({ key: `nc-ped${index}-run`, frames: ["run0", "run1", "run2", "run3"].map(pose => ({ key: `nc-ped${index}-${pose}` })), frameRate: 8, repeat: -1 })
  })
}

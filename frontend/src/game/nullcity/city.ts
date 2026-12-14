import Phaser from "phaser"
import { COLOR } from "./config"
import { glowAt, neonText, pulse } from "./fx"
import { BUILDINGS, SIGN_H } from "./cityTextures"

/** The whole district fits one screen at half zoom: 1920 x 1080 world pixels. */
export const CITY_W = 1920
export const CITY_H = 1080

/** The main road runs east-west; a side street joins it from the north. South of it is the paved plaza. */
export const ROAD = { top: 520, bottom: 640 }
const SIDE_ROAD = { x1: 880, x2: 1000 }
const SOUTH_ROAD = { top: 1030 }
/** NPCs gather at the top of the plaza; archive kiosks stand lower down. */
export const PLAZA = { x: 960, y: 730 }

const NORTH = 475 // the north row's shopfronts stand on the north sidewalk
const SOUTH = 1025 // the south row faces the south street
/** Every building is drawn this much larger than its texture, and the rows are packed close together. */
const S = 1.35

type Placed = { id: string; x: number; base: number; sign?: string; vertical?: string; color?: string; hex?: number }
const PLACED: Placed[] = [
  { id: "flatsA", x: 105, base: NORTH },
  { id: "bar", x: 490, base: NORTH, sign: "VOID JAZZ BAR", vertical: "재즈", color: "#ff2a8a", hex: COLOR.magenta },
  { id: "incubator", x: 1430, base: NORTH, sign: "오락실 ARCADE", vertical: "오락실", color: "#ffb0e0", hex: 0xff7ac8 },
  { id: "flatsC", x: 1792, base: NORTH },
  { id: "clinic", x: 560, base: SOUTH, sign: "의원 CYBER CLINIC", vertical: "의원", color: "#22e8ff", hex: COLOR.cyan },
  { id: "cinema", x: 1380, base: SOUTH, sign: "영화관 CYBER CINEMA", vertical: "영화관", color: "#ffd070", hex: COLOR.amber },
]

function seeded(seed: number) {
  let state = seed
  return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x100000000 }
}

const DOOR_STEP = 30
/** An invisible rectangle with a static physics body, added to `solids`. */
export function addSolid(scene: Phaser.Scene, solids: Phaser.Physics.Arcade.StaticGroup, x: number, y: number, w: number, h: number) {
  const rect = scene.add.rectangle(x, y, w, h, 0x000000, 0)
  scene.physics.add.existing(rect, true)
  solids.add(rect)
  return rect
}

/** Where the player stands to use a door: just in front of it. */
export type Door = { x: number; y: number }
export type City = { solids: Phaser.Physics.Arcade.StaticGroup; barDoor: Door; clinicDoor: Door; incubatorDoor: Door; cinemaDoor: Door; buildings: Record<string, Phaser.GameObjects.Image>; walkers: Phaser.GameObjects.Sprite[] }

/**
 * A back-alley cyberpunk district seen from above at an angle: orange brick blocks with rooftop
 * units and neon shop signs, worn asphalt roads with crosswalks and oil stains, brick-red pavement, laundry
 * lines, festoon lights and clutter. Only four shops are real (the bar, the clinic, the incubator and the cinema); the
 * rest are plain residential blocks. Everything with a footprint blocks at its base and is depth-sorted by
 * its feet, so the player walks behind buildings and in front of their walls.
 */
export function buildCity(scene: Phaser.Scene, calm: boolean): City {
  const add = scene.add
  const solids = scene.physics.add.staticGroup()
  const block = (x: number, y: number, w: number, h: number) => addSolid(scene, solids, x, y, w, h)
  const rand = seeded(9)
  const sign = (x: number, y: number, text: string, size: number, color: string, hex: number, depth: number) => {
    neonText(scene, x, y, text, size, color).setStroke("#0a0612", 5).setDepth(depth)
    glowAt(scene, x, y, hex, Math.max(1.6, text.length * size / 56), 0.8, 0.28, depth - 0.05)
  }

  // ground: pavement everywhere, then asphalt roads, kerbs and lane markings on top
  add.tileSprite(CITY_W / 2, CITY_H / 2, CITY_W, CITY_H, "nc-walk").setDepth(-100)
  const asphalt = (x1: number, y1: number, x2: number, y2: number) => add.tileSprite((x1 + x2) / 2, (y1 + y2) / 2, x2 - x1, y2 - y1, "nc-asphalt").setDepth(-90)
  asphalt(0, ROAD.top, CITY_W, ROAD.bottom)
  asphalt(SIDE_ROAD.x1, 0, SIDE_ROAD.x2, ROAD.top)
  asphalt(0, SOUTH_ROAD.top, CITY_W, CITY_H)
  for (const y of [ROAD.top - 5, ROAD.bottom + 5, SOUTH_ROAD.top - 5]) add.tileSprite(CITY_W / 2, y, CITY_W, 10, "nc-kerb").setDepth(-89)
  for (const x of [SIDE_ROAD.x1 - 5, SIDE_ROAD.x2 + 5]) add.rectangle(x, ROAD.top / 2, 10, ROAD.top, 0x7a7c8c).setDepth(-89)
  const centreY = (ROAD.top + ROAD.bottom) / 2
  for (let x = 20; x < CITY_W; x += 70) add.rectangle(x, centreY, 36, 4, 0xe8c040, 0.9).setDepth(-88)
  for (let x = 20; x < CITY_W; x += 70) add.rectangle(x, SOUTH_ROAD.top + 26, 36, 4, 0xe8c040, 0.9).setDepth(-88)
  for (let y = 20; y < ROAD.top - 30; y += 60) add.rectangle((SIDE_ROAD.x1 + SIDE_ROAD.x2) / 2, y, 4, 34, 0xe8c040, 0.9).setDepth(-88)
  for (const zx of [815, 1065]) for (let y = ROAD.top + 8; y < ROAD.bottom - 4; y += 15) add.rectangle(zx, y, 66, 8, 0xe8eaf4, 0.85).setDepth(-88)
  for (let x = SIDE_ROAD.x1 + 8; x < SIDE_ROAD.x2 - 4; x += 15) add.rectangle(x, 400, 8, 44, 0xe8eaf4, 0.85).setDepth(-88)
  add.tileSprite(430, ROAD.bottom - 6, 120, 12, "nc-hazard").setDepth(-87)
  add.tileSprite(1540, ROAD.top + 6, 120, 12, "nc-hazard").setDepth(-87)

  // grimy street: dark oil stains in the asphalt, and steam from the manholes
  for (let i = 0; i < 20; i++) {
    const onMain = rand() < 0.65
    const x = rand() * CITY_W, y = onMain ? ROAD.top + 16 + rand() * (ROAD.bottom - ROAD.top - 32) : SOUTH_ROAD.top + 12 + rand() * (CITY_H - SOUTH_ROAD.top - 24)
    add.ellipse(x, y, 40 + rand() * 80, 8 + rand() * 12, 0x0e0a08, 0.3).setDepth(-87)
  }
  for (const [mx, my] of [[300, 600], [1130, 560], [1500, 600], [780, 900]]) {
    add.ellipse(mx, my, 34, 9, 0x0a0c14).setDepth(-86)
    add.particles(mx, my - 6, "nc-glow", {
      speedY: { min: -50, max: -26 }, speedX: { min: -10, max: 10 }, lifespan: 2800,
      alpha: { start: 0.22, end: 0 }, scale: { start: 0.25, end: 1 }, tint: 0xa8b8d0, frequency: calm ? 520 : 170,
    }).setDepth(my + 200)
  }

  // buildings with their neon signs; only the bar, the clinic, the incubator and the cinema have shop names
  const doors: Record<string, Door> = {}
  const images: Record<string, Phaser.GameObjects.Image> = {}
  for (const place of PLACED) {
    const b = BUILDINGS[place.id]
    const top = place.base - b.h * S
    images[place.id] = add.image(place.x, place.base, b.key).setOrigin(0.5, 1).setScale(S).setDepth(place.base)
    block(place.x, place.base - 20, (b.w - 12) * S, 40)
    doors[place.id] = { x: place.x, y: place.base + DOOR_STEP }
    if (!place.sign || place.hex === undefined || !place.color) continue
    const groundTop = top + (b.roofH + b.floors * 58) * S
    sign(place.x, groundTop + (3 + (SIGN_H - 4) / 2) * S, place.sign, (place.sign.length > 12 ? 19 : 24) * S, place.color, place.hex, place.base + 0.1)
    if (place.vertical) {
      const vx = place.x - b.w * S / 2 + 34 * S, vy = groundTop - 58 * S, rows = [...place.vertical]
      add.rectangle(vx, vy, 36 * S, (18 + rows.length * 26) * S, 0x0a0612, 0.94).setStrokeStyle(2, place.hex).setDepth(place.base + 0.1)
      neonText(scene, vx, vy, rows.join("\n"), 20 * S, place.color).setLineSpacing(4).setAlign("center").setDepth(place.base + 0.2)
      glowAt(scene, vx, vy, place.hex, 1.1 * S, 1.8 * S, 0.26, place.base + 0.05)
    }
  }

  // the bar: three hanging oil lanterns (호롱불) in front of the shopfront
  const bar = PLACED.find(place => place.id === "bar")
  if (bar) {
    const bw = BUILDINGS.bar.w * S
    const lanternY = bar.base - 62 * S
    for (let i = 0; i < 3; i++) {
      const lx = bar.x - bw / 2 + 60 + i * ((bw - 120) / 2)
      add.rectangle(lx, lanternY - 14, 2, 12, 0x2a1a10).setDepth(bar.base + 40)
      const lantern = add.rectangle(lx, lanternY, 12, 16, 0xffa030).setStrokeStyle(2, 0x6a2a10).setDepth(bar.base + 41)
      add.rectangle(lx, lanternY - 9, 14, 3, 0x2a1a10).setDepth(bar.base + 41)
      const glow = glowAt(scene, lx, lanternY, 0xffa040, 0.55, 0.55, 0.3, bar.base + 39)
      if (!calm) scene.tweens.add({ targets: [glow, lantern], alpha: { from: 1, to: 0.7 }, duration: 700 + i * 130, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
    }
  }

  // the arcade glows from inside; the clinic glows white-blue
  for (const place of PLACED) if (place.hex !== undefined) glowAt(scene, place.x, place.base - 40 * S, place.hex, BUILDINGS[place.id].w / 60 * S, 1.2, 0.1, place.base + 0.05)

  // street lamps with a warm pool of light, utility poles, and festoon lights strung over the streets
  /** Randomly drops lights to a low alpha and back, like a failing tube. Still (dim) in calm mode. */
  const flicker = (lights: [{ setAlpha: (value: number) => unknown }, number][]) => {
    if (calm) { for (const [light, on] of lights) light.setAlpha(on * 0.5); return }
    const step = () => {
      const off = rand() < 0.45
      for (const [light, on] of lights) light.setAlpha(off ? on * 0.1 : on)
      scene.time.delayedCall(off ? 40 + rand() * 120 : 350 + rand() * 1700, step)
    }
    step()
  }
  const LAMP_LIGHT = { warm: 0xffd890, cyan: 0x40e8ff, magenta: 0xff4aa8 } as const
  const lamp = (x: number, y: number, kind: "warm" | "cyan" | "magenta" | "broken" = "warm") => {
    if (kind === "broken") {
      add.image(x, y, "nc-lamp-broken").setOrigin(0.5, 1).setDepth(y)
      block(x, y - 6, 14, 12)
      // a dead lamp: only a faint, failing glow and a shower of sparks from the torn wires
      flicker([[glowAt(scene, x - 12, y - 78, 0xffd890, 1.4, 1.4, 0.2, y + 0.2), 0.2]])
      add.particles(x - 8, y - 70, "nc-dot", {
        speedX: { min: -50, max: 50 }, speedY: { min: -90, max: -20 }, gravityY: 380, lifespan: 480,
        alpha: { start: 1, end: 0 }, scale: { start: 1.3, end: 0.2 }, tint: 0xfff0a0, blendMode: "ADD",
        frequency: calm ? 3600 : 1500, quantity: 6,
      }).setDepth(y + 1)
      return
    }
    add.image(x, y, kind === "warm" ? "nc-lamp" : `nc-lamp-${kind}`).setOrigin(0.5, 1).setDepth(y)
    block(x, y - 6, 14, 12)
    const color = LAMP_LIGHT[kind]
    const pool = glowAt(scene, x + 16, y - 92, color, 2, 2, 0.15, y + 0.2)
    pulse(scene, pool, 0.14, 1700 + (x % 9) * 120, calm)
    glowAt(scene, x + 12, y - 2, color, 4.5, 1.1, kind === "warm" ? 0.13 : 0.17, -85)
  }
  lamp(560, ROAD.top - 8); lamp(1110, ROAD.top - 8, "cyan"); lamp(1480, ROAD.top - 8, "broken"); lamp(1780, ROAD.top - 8, "magenta")
  lamp(150, ROAD.bottom + 56, "magenta"); lamp(800, ROAD.bottom + 56); lamp(1110, ROAD.bottom + 56, "cyan"); lamp(1800, ROAD.bottom + 56, "broken")
  for (const [x, y] of [[858, 505], [1022, 505], [858, 690], [1022, 690]]) { add.image(x, y, "nc-pole").setOrigin(0.5, 1).setDepth(y); block(x, y - 6, 14, 12) }
  const festoon = (x1: number, x2: number, y: number) => {
    add.tileSprite((x1 + x2) / 2, y, x2 - x1, 22, "nc-bulbs").setDepth(CITY_H + 200)
    glowAt(scene, (x1 + x2) / 2, y + 6, 0xffd070, (x2 - x1) / 30, 0.9, 0.18, CITY_H + 199)
  }
  festoon(858, 1022, 190); festoon(858, 1022, 290); festoon(552, 858, 505); festoon(1022, 1330, 505); festoon(858, 1022, 690)

  // overhead cables across the side street, one of them torn loose and spitting sparks
  const wires = add.graphics().setDepth(CITY_H + 201)
  wires.lineStyle(2, 0x0c0a10, 1)
  for (const [y, sag] of [[380, 16], [388, 20], [396, 14]] as const) {
    wires.beginPath(); wires.moveTo(878, y)
    for (let x = 878; x <= 1002; x += 8) wires.lineTo(x, y + Math.sin(((x - 878) / 124) * Math.PI) * sag)
    wires.strokePath()
  }
  wires.beginPath(); wires.moveTo(1042, 380); wires.lineTo(1050, 410); wires.lineTo(1047, 440); wires.lineTo(1056, 470); wires.strokePath()
  flicker([[glowAt(scene, 1056, 472, 0xfff0a0, 0.7, 0.7, 0.55, CITY_H + 200), 0.55]])
  add.particles(1056, 472, "nc-dot", {
    speedX: { min: -70, max: 70 }, speedY: { min: -110, max: -30 }, gravityY: 420, lifespan: 520,
    alpha: { start: 1, end: 0 }, scale: { start: 1.4, end: 0.2 }, tint: 0xfff0a0, blendMode: "ADD",
    frequency: calm ? 3400 : 1200, quantity: 7,
  }).setDepth(CITY_H + 201)

  // neon blade signs on the plain blocks, one of them on its last legs
  const blade = (x: number, y: number, text: string, color: string, hex: number, failing: boolean) => {
    const rows = [...text]
    const panel = add.rectangle(x, y, 36 * S, (18 + rows.length * 26) * S, 0x0a0612, 0.94).setStrokeStyle(2, hex).setDepth(NORTH + 0.1)
    const label = neonText(scene, x, y, rows.join("\n"), 20 * S, color).setLineSpacing(4).setAlign("center").setDepth(NORTH + 0.2)
    const glow = glowAt(scene, x, y, hex, 1.1 * S, 1.8 * S, 0.3, NORTH + 0.05)
    if (failing) flicker([[label, 1], [glow, 0.3], [panel, 0.94]])
  }
  blade(105 + BUILDINGS.flatsA.w * S / 2 - 30, 246, "라멘", "#22e8ff", COLOR.cyan, false)
  blade(1792 + BUILDINGS.flatsC.w * S / 2 - 30, 330, "전당포", "#ffb02e", COLOR.amber, true)

  // neon spilling onto the pavement in front of each shop
  for (const place of PLACED) if (place.hex !== undefined) glowAt(scene, place.x, place.base + 38, place.hex, BUILDINGS[place.id].w * S / 100, 0.55, 0.16, -84)

  // hologram ad pillars on the plaza: a floating, flickering panel above a projector
  const hologram = (x: number, y: number, color: number) => {
    add.image(x, y, "nc-projector").setOrigin(0.5, 1).setDepth(y)
    block(x, y - 6, 24, 10)
    glowAt(scene, x, y - 4, color, 1.2, 0.4, 0.3, y + 0.1)
    const panel = add.image(x, y - 64, "nc-holo").setTint(color).setScale(1.7).setAlpha(0.72).setDepth(y + 0.2)
    const halo = glowAt(scene, x, y - 64, color, 1.9, 1.4, 0.2, y + 0.15)
    if (calm) return
    scene.tweens.add({ targets: [panel, halo], y: "-=5", duration: 1700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
    const glitch = () => {
      panel.setX(x + (rand() - 0.5) * 8).setAlpha(0.35 + rand() * 0.4)
      scene.time.delayedCall(60 + rand() * 90, () => { panel.setX(x).setAlpha(0.72); scene.time.delayedCall(900 + rand() * 2600, glitch) })
    }
    scene.time.delayedCall(800 + rand() * 1500, glitch)
  }
  hologram(330, 800, COLOR.cyan); hologram(1620, 800, COLOR.magenta)

  // barriers with blinking warning lights where the lamps came down
  const barrier = (x: number, y: number) => {
    prop("nc-barrier", x, y, 40, 10)
    const light = add.circle(x, y - 22, 3, 0xff3a3a).setDepth(y + 0.1)
    const glow = glowAt(scene, x, y - 22, 0xff3a3a, 0.7, 0.7, 0.4, y + 0.05)
    if (!calm) scene.tweens.add({ targets: [light, glow], alpha: { from: 1, to: 0.1 }, duration: 520, yoyo: true, repeat: -1 })
  }

  // laundry across the side street, and a warm wall lamp over every plain block's door
  add.tileSprite(940, 360, 164, 36, "nc-laundry").setDepth(CITY_H + 200)
  for (const place of PLACED) if (BUILDINGS[place.id].store === "flats") glowAt(scene, place.x, place.base - 30 * S, 0xffa040, BUILDINGS[place.id].w / 90 * S, 1.1, 0.2, place.base + 0.05)

  // street furniture against the building walls, a vending machine or two, barriers and parked vehicles
  const prop = (key: string, x: number, y: number, footW: number, footH = 12) => {
    add.image(x, y, key).setOrigin(0.5, 1).setDepth(y)
    block(x, y - footH / 2, footW, footH)
  }
  prop("nc-bag", 700, NORTH + 34, 20, 12); prop("nc-bag", 1195, NORTH + 36, 20, 12); prop("nc-bag", 1738, NORTH + 34, 20, 12); prop("nc-bag", 930, SOUTH - 4, 20, 12)
  prop("nc-vend", 800, NORTH + 22, 30, 14); prop("nc-bin", 830, NORTH + 22, 18, 12)
  prop("nc-dumpster", 1085, NORTH + 36, 60, 14); prop("nc-barrel", 1140, NORTH + 28, 22); prop("nc-barrel", 1166, NORTH + 32, 22)
  prop("nc-crate", 772, NORTH + 28, 28); prop("nc-bin", 1700, NORTH + 26, 18, 12)
  prop("nc-vend", 872, SOUTH - 8, 30, 14); prop("nc-bin", 910, SOUTH - 8, 18, 12)
  prop("nc-vend", 1052, SOUTH - 8, 30, 14); prop("nc-dumpster", 995, SOUTH - 4, 60, 14)
  prop("nc-car", 460, CITY_H - 6, 96, 22); prop("nc-bike", 1010, CITY_H - 12, 60, 14); prop("nc-bike", 1100, CITY_H - 4, 60, 14); prop("nc-van", 800, CITY_H - 4, 116, 26)
  for (const [x, y, c] of [[460, CITY_H - 20, 0xff2a4a], [1010, CITY_H - 26, 0xff2a8a], [800, CITY_H - 24, 0xffe070]] as const) glowAt(scene, x, y, c, 1.8, 0.7, 0.2, -80)

  barrier(1525, ROAD.top - 8); barrier(1756, ROAD.bottom + 60)

  const walkers: Phaser.GameObjects.Sprite[] = [] // the streets are empty: only the NPCs live here

  return { solids, barDoor: doors.bar, clinicDoor: doors.clinic, incubatorDoor: doors.incubator, cinemaDoor: doors.cinema, buildings: images, walkers }
}

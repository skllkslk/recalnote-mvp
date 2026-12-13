import Phaser from "phaser"
import { GAME_H } from "./config"
import { ROGUE_H, ROGUE_SCALE, ROGUE_W } from "./rogue"

type Draw = (g: Phaser.GameObjects.Graphics) => void

function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: Draw) {
  const g = scene.make.graphics()
  draw(g)
  g.generateTexture(key, width, height)
  g.destroy()
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST)
}

/**
 * Dr. Mira: a calm woman doctor with long silver-lavender hair, side-swept bangs, cyan-framed glasses, a cyan
 * earpiece, a white coat over a teal top and a stethoscope. Drawn on the 16 x 22 grid used by the other
 * characters; `bob` lifts the upper body one art pixel for the second idle frame.
 */
export function drawDoctor(g: Phaser.GameObjects.Graphics, bob: 0 | 1) {
  const S = ROGUE_SCALE
  const top = 2
  const r = (x: number, y: number, w: number, h: number, color: number, alpha = 1) => {
    g.fillStyle(color, alpha)
    g.fillRect(x * S, (y + top) * S, w * S, h * S)
  }
  const hair = 0x14141f, skin = 0xdfe8f4, dress = 0xf6f8ff, lace = 0xcfdcf0, veil = 0xeef4ff, glow = 0x7ae8ff, bloom = 0xa8d8ff
  const b = bob

  // long black hair behind the veil and shoulders
  r(3, 1 - b, 10, 3, hair)
  r(2, 3 - b, 2, 11, hair); r(12, 3 - b, 2, 11, hair)
  // the gown: long and tattered, ending in a ragged hem with no feet showing
  r(3, 10 - b, 10, 8, dress); r(2, 17, 12, 4, dress)
  r(2, 21, 2, 1, dress); r(5, 21, 2, 1, dress); r(8, 21, 1, 1, dress); r(11, 21, 3, 1, dress)
  r(4, 17, 8, 1, lace); r(2, 19, 12, 1, lace, 0.7)
  r(5, 10 - b, 6, 3, lace); r(7, 10 - b, 2, 3, dress); r(6, 13 - b, 4, 1, lace)
  r(7, 13 - b, 2, 1, glow)
  // sleeves, pale hands holding a bouquet of ghostly blue flowers
  r(1, 11 - b, 2, 5, dress); r(13, 11 - b, 2, 5, dress)
  r(1, 16 - b, 2, 1, skin); r(13, 16 - b, 2, 1, skin)
  r(0, 14 - b, 4, 3, bloom); r(1, 13 - b, 2, 1, 0xffffff); r(0, 15 - b, 1, 1, 0xffffff); r(3, 16 - b, 1, 1, 0x4a8a6a)
  // neck and a deathly pale face: hollow eyes with a faint glow, violet lips, a tear
  r(7, 9 - b, 2, 1, skin)
  r(4, 4 - b, 8, 5, skin)
  r(4, 7 - b, 2, 1, 0xbcd0ea); r(10, 7 - b, 2, 1, 0xbcd0ea)
  r(5, 5 - b, 2, 3, 0x0a0a14); r(9, 5 - b, 2, 3, 0x0a0a14)
  r(6, 6 - b, 1, 1, glow); r(10, 6 - b, 1, 1, glow)
  r(5, 8 - b, 1, 1, glow, 0.8)
  r(7, 8 - b, 2, 1, 0x6a4a8a)
  // veil over the head and sheer to the shoulders, with a crown of pale flowers
  r(3, 0 - b, 10, 2, veil, 0.92); r(2, 2 - b, 2, 13, veil, 0.55); r(12, 2 - b, 2, 13, veil, 0.55)
  r(4, 3 - b, 8, 1, hair); r(4, 4 - b, 1, 1, hair); r(11, 4 - b, 1, 1, hair)
  r(4, 1 - b, 1, 1, bloom); r(6, 0 - b, 1, 1, 0xffffff); r(8, 1 - b, 1, 1, bloom); r(10, 0 - b, 1, 1, 0xffffff); r(11, 1 - b, 1, 1, bloom)
}

/** The clinic's furniture, wall layers, door, scanner, a holographic body and Dr. Mira. All drawn in code. */
export function bakeClinicTextures(scene: Phaser.Scene) {
  bake(scene, "nc-clinic-wall", 480, GAME_H, g => {
    g.fillStyle(0xdcecf2, 1); g.fillRect(0, 0, 480, GAME_H)
    g.fillStyle(0xc4dce6, 1); g.fillRect(0, 0, 480, 40)
    g.fillStyle(0xffffff, 1); for (let x = 20; x < 480; x += 120) g.fillRect(x, 10, 70, 12)
    g.fillStyle(0xc4dce6, 1); for (let x = 0; x < 480; x += 120) g.fillRect(x, 40, 2, 310)
    g.fillStyle(0x22e8ff, 0.9); g.fillRect(0, 150, 480, 3)
    g.fillStyle(0xff2a8a, 0.7); g.fillRect(0, 156, 480, 1)
    g.fillStyle(0xb8d4de, 1); g.fillRect(0, 350, 480, GAME_H - 350)
    g.fillStyle(0xffffff, 1); g.fillRect(0, 350, 480, 4)
    g.fillStyle(0xa4c4d0, 1); for (let x = 0; x < 480; x += 80) g.fillRect(x, 354, 2, GAME_H - 354)
  })

  bake(scene, "nc-clinic-mid", 640, GAME_H, g => {
    // a glass medicine cabinet with coloured vials
    g.fillStyle(0xffffff, 1); g.fillRect(40, 200, 150, 120)
    g.fillStyle(0xe8f4f8, 1); g.fillRect(46, 206, 138, 108)
    g.fillStyle(0xc4dce6, 1); g.fillRect(46, 246, 138, 3); g.fillRect(46, 284, 138, 3)
    const vials = [0x22e8ff, 0xff7ab8, 0x9aff9a, 0xffd070, 0xb8a0f0]
    for (let shelf = 0; shelf < 3; shelf++) for (let i = 0; i < 8; i++) {
      g.fillStyle(vials[(i + shelf) % vials.length], 1); g.fillRect(54 + i * 16, 222 + shelf * 38 - (i % 2) * 2, 8, 20 + (i % 3) * 2)
    }
    // a holographic anatomy board
    g.fillStyle(0x0b1a2a, 1); g.fillRect(250, 196, 130, 150)
    g.lineStyle(2, 0x22e8ff, 1); g.strokeRect(250, 196, 130, 150)
    g.strokeCircle(315, 232, 16); g.strokeRect(298, 252, 34, 54)
    g.beginPath(); g.moveTo(298, 258); g.lineTo(274, 290); g.moveTo(332, 258); g.lineTo(356, 290); g.moveTo(306, 306); g.lineTo(302, 336); g.moveTo(324, 306); g.lineTo(328, 336); g.strokePath()
    g.fillStyle(0xff2a8a, 0.9); g.fillCircle(315, 272, 4)
    g.fillStyle(0x22e8ff, 0.6); for (let i = 0; i < 4; i++) g.fillRect(264, 214 + i * 12, 14, 3)
    // an eye chart, a clock, and a cross sign
    g.fillStyle(0xffffff, 1); g.fillRect(430, 220, 70, 96)
    g.fillStyle(0x24305a, 1); for (let i = 0; i < 6; i++) g.fillRect(442, 230 + i * 13, 46 - i * 6, 4 + (i < 2 ? 4 : 0) - (i > 3 ? 1 : 0))
    g.fillStyle(0xffffff, 1); g.fillCircle(552, 232, 22)
    g.lineStyle(2, 0x24305a, 1); g.strokeCircle(552, 232, 22)
    g.beginPath(); g.moveTo(552, 232); g.lineTo(552, 216); g.moveTo(552, 232); g.lineTo(564, 238); g.strokePath()
    g.fillStyle(0x22e8ff, 1); g.fillRect(594, 210, 12, 36); g.fillRect(582, 222, 36, 12)
  })

  bake(scene, "nc-clinic-floor", 32, 48, g => {
    g.fillStyle(0xffffff, 1); g.fillRect(0, 0, 32, 3)
    g.fillStyle(0xcfd8e0, 1); g.fillRect(0, 3, 32, 45)
    g.fillStyle(0xaebcc8, 1); g.fillRect(0, 3, 2, 45); g.fillRect(0, 24, 32, 2)
    g.fillStyle(0xdbe4ec, 1); g.fillRect(3, 6, 13, 16)
  })

  bake(scene, "nc-clinic-desk", 220, 62, g => {
    g.fillStyle(0xf4fbff, 1); g.fillRect(0, 0, 220, 8)
    g.fillStyle(0x22e8ff, 1); g.fillRect(0, 8, 220, 2)
    g.fillStyle(0xdbe8ee, 1); g.fillRect(0, 10, 220, 52)
    for (let i = 0; i < 3; i++) {
      g.fillStyle(0xc4d6de, 1); g.fillRect(10 + i * 70, 16, 60, 38)
      g.fillStyle(0xaab4c0, 1); g.fillRect(32 + i * 70, 30, 16, 4)
    }
    g.fillStyle(0xff2a8a, 0.8); g.fillRect(0, 58, 220, 2)
  })

  bake(scene, "nc-clinic-bed", 150, 56, g => {
    g.fillStyle(0xf4fbff, 1); g.fillRect(0, 14, 150, 14)
    g.fillStyle(0x22e8ff, 1); g.fillRect(0, 18, 150, 3)
    g.fillStyle(0xffffff, 1); g.fillRect(4, 6, 30, 10)
    g.fillStyle(0xb8c8d4, 1); g.fillRect(8, 28, 134, 10)
    g.fillStyle(0x8a9aa8, 1); g.fillRect(14, 38, 8, 18); g.fillRect(128, 38, 8, 18)
  })

  bake(scene, "nc-scanner", 70, 120, g => {
    g.fillStyle(0xd0e0ea, 1); g.fillRect(0, 0, 70, 14); g.fillRect(0, 10, 10, 110); g.fillRect(60, 10, 10, 110)
    g.fillStyle(0x9adcf0, 0.2); g.fillRect(10, 14, 50, 100)
    g.fillStyle(0x22e8ff, 0.9); g.fillRect(8, 10, 2, 100); g.fillRect(60, 10, 2, 100); g.fillRect(0, 12, 70, 2)
    g.fillStyle(0x8a9aa8, 1); g.fillRect(0, 112, 70, 8)
  })

  bake(scene, "nc-iv", 28, 84, g => {
    g.fillStyle(0xb8c0c8, 1); g.fillRect(13, 0, 3, 78); g.fillRect(6, 4, 16, 2)
    g.fillStyle(0x7af0ff, 0.85); g.fillRect(8, 8, 12, 18)
    g.lineStyle(1, 0xffffff, 0.9); g.strokeRect(8, 8, 12, 18)
    g.fillStyle(0x7af0ff, 0.7); g.fillRect(14, 26, 1, 30)
    g.fillStyle(0x2a3a4a, 1); g.fillRect(4, 78, 20, 6)
  })

  bake(scene, "nc-clinic-door", 48, 80, g => {
    g.fillStyle(0xdbe8ee, 1); g.fillRect(0, 0, 48, 80)
    g.fillStyle(0x9adcf0, 0.8); g.fillRect(6, 6, 36, 70)
    g.fillStyle(0xffffff, 0.3); g.fillTriangle(8, 8, 24, 8, 8, 40); g.fillTriangle(26, 8, 40, 8, 40, 30)
    g.fillStyle(0xaab4c0, 1); g.fillRect(38, 40, 3, 16)
    g.fillStyle(0xb8c8d4, 1); g.fillRect(6, 64, 36, 12)
    g.fillStyle(0x22e8ff, 1); g.fillRect(0, 0, 48, 2)
  })

  // a white outline of a body, tinted and glowed in the scene to read as a hologram
  bake(scene, "nc-holo-body", 56, 100, g => {
    g.lineStyle(2, 0xffffff, 1)
    g.strokeCircle(28, 14, 10); g.strokeRect(16, 28, 24, 38)
    g.beginPath()
    g.moveTo(16, 32); g.lineTo(6, 62); g.moveTo(40, 32); g.lineTo(50, 62)
    g.moveTo(21, 66); g.lineTo(18, 98); g.moveTo(35, 66); g.lineTo(38, 98)
    g.moveTo(28, 24); g.lineTo(28, 28)
    g.strokePath()
    g.fillStyle(0xffffff, 0.9); g.fillCircle(28, 44, 4)
  })

  bake(scene, "nc-doctor-0", ROGUE_W, ROGUE_H, g => drawDoctor(g, 0))
  bake(scene, "nc-doctor-1", ROGUE_W, ROGUE_H, g => drawDoctor(g, 1))
  scene.anims.create({ key: "nc-doctor-idle", frames: [{ key: "nc-doctor-0" }, { key: "nc-doctor-1" }], frameRate: 1.4, repeat: -1 })
}

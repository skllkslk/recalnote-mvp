import Phaser from "phaser"
import { ROGUE_H, ROGUE_SCALE, ROGUE_W } from "./rogue"

/**
 * A young woman with straight-cut bangs and long side hair, drawn on the same 16 x 22 grid as the hero. `bob`
 * lifts the head and torso one art pixel for the second idle frame, so she appears to breathe.
 */
export function drawWoman(g: Phaser.GameObjects.Graphics, bob: 0 | 1) {
  const S = ROGUE_SCALE
  const top = 2 // two rows of headroom at the top of the grid, as for the hero
  const r = (x: number, y: number, w: number, h: number, color: number, alpha = 1) => {
    g.fillStyle(color, alpha)
    g.fillRect(x * S, (y + top) * S, w * S, h * S)
  }
  const hair = 0x2a1a30, hairLight = 0x4a3050, skin = 0xf2c8a8, jacket = 0xe8f0ff, inner = 0x24305a, trim = 0x22e8ff, accent = 0xff7ab8
  const b = bob

  // legs, boots and pleated skirt stay put while the body breathes
  r(5, 17, 2, 3, skin); r(9, 17, 2, 3, skin)
  r(4, 19, 4, 2, 0x14141f); r(8, 19, 4, 2, 0x14141f)
  r(4, 20, 4, 1, trim); r(8, 20, 4, 1, trim)
  r(4, 14, 8, 4, inner)
  g.fillStyle(0x3a4a7a, 1)
  for (let x = 5; x < 12; x += 2) g.fillRect(x * S, (14 + top) * S, S, 4 * S)

  // back hair and the long side locks
  r(3, 1 - b, 10, 3, hair)
  r(2, 3 - b, 2, 10, hair); r(12, 3 - b, 2, 10, hair)
  r(2, 12 - b, 2, 1, accent); r(12, 12 - b, 2, 1, accent)
  r(5, 1 - b, 3, 1, hairLight)

  // torso: white crop jacket over a navy top, cyan hem, arms
  r(4, 10 - b, 8, 5, jacket)
  r(6, 10 - b, 4, 3, inner)
  r(4, 14 - b, 8, 1, trim)
  r(3, 11 - b, 1, 4, jacket); r(3, 15 - b, 1, 1, skin)
  r(12, 11 - b, 1, 4, jacket); r(12, 15 - b, 1, 1, skin)

  // face, neck, big eyes, blush, small smile
  r(7, 9 - b, 2, 1, skin)
  r(4, 4 - b, 8, 5, skin)
  r(5, 6 - b, 2, 2, 0x1c2244); r(9, 6 - b, 2, 2, 0x1c2244)
  r(5, 6 - b, 1, 1, 0xffffff); r(9, 6 - b, 1, 1, 0xffffff)
  r(4, 8 - b, 2, 1, 0xf09aa8, 0.9); r(10, 8 - b, 2, 1, 0xf09aa8, 0.9)
  r(7, 8 - b, 2, 1, 0xc04a5a)

  // the bangs: a straight fringe across the forehead, drawn last so it overlaps the face
  r(4, 3 - b, 8, 2, hair)
  r(4, 5 - b, 1, 1, hair); r(11, 5 - b, 1, 1, hair)
  r(6, 3 - b, 2, 1, hairLight)
}

/** Bakes the two idle frames and their animation. Call once while booting. */
export function bakeWomanTextures(scene: Phaser.Scene) {
  for (const bob of [0, 1] as const) {
    const g = scene.make.graphics()
    drawWoman(g, bob)
    g.generateTexture(`nc-woman-${bob}`, ROGUE_W, ROGUE_H)
    g.destroy()
    scene.textures.get(`nc-woman-${bob}`).setFilter(Phaser.Textures.FilterMode.NEAREST)
  }
  scene.anims.create({ key: "nc-woman-idle", frames: [{ key: "nc-woman-0" }, { key: "nc-woman-1" }], frameRate: 1.6, repeat: -1 })
}

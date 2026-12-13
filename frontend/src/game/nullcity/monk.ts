import Phaser from "phaser"
import { ROGUE_H, ROGUE_SCALE, ROGUE_W } from "./rogue"

/**
 * MC Cheonra: a DJ monk. Shaved head with neon headphones, tinted shades, an ochre robe with a grey outer
 * sash, and prayer beads at the chest. Drawn on the same 16 x 22 grid as the other characters; `bob` lifts
 * the head and torso one art pixel, so he nods to the beat.
 */
export function drawMonk(g: Phaser.GameObjects.Graphics, bob: 0 | 1) {
  const S = ROGUE_SCALE
  const top = 2
  const r = (x: number, y: number, w: number, h: number, color: number, alpha = 1) => {
    g.fillStyle(color, alpha)
    g.fillRect(x * S, (y + top) * S, w * S, h * S)
  }
  const skin = 0xe8b890, robe = 0xe8892a, robeDark = 0xb8601a, sash = 0x6a6e80, magenta = 0xff2a8a, cyan = 0x22e8ff
  const b = bob

  // sandals and the long robe skirt stay put
  r(4, 20, 4, 1, 0x3a2a1a); r(8, 20, 4, 1, 0x3a2a1a)
  r(4, 14, 8, 6, robe); r(4, 18, 8, 1, robeDark); r(7, 14, 1, 6, robeDark)

  // torso: ochre robe, grey sash across the chest, arms bent up toward the decks
  r(4, 10 - b, 8, 5, robe)
  r(4, 10 - b, 3, 5, sash); r(6, 11 - b, 2, 1, sash); r(8, 12 - b, 2, 1, sash)
  r(3, 11 - b, 1, 4, robe); r(12, 11 - b, 1, 4, robe)
  r(3, 15 - b, 1, 1, skin); r(12, 15 - b, 1, 1, skin)
  // prayer beads
  for (const [x, y] of [[6, 13], [7, 14], [9, 14], [10, 13]]) r(x, y - b, 1, 1, 0x7a2a1a)
  r(8, 15 - b, 1, 1, 0xffd35a)

  // neck, shaved head, ears, tinted shades, small calm mouth
  r(7, 9 - b, 2, 1, skin)
  r(4, 3 - b, 8, 6, skin)
  r(5, 2 - b, 6, 1, skin)
  r(3, 5 - b, 1, 2, skin); r(12, 5 - b, 1, 2, skin)
  r(4, 5 - b, 8, 2, 0x14141f); r(5, 5 - b, 2, 1, cyan, 0.8); r(9, 5 - b, 2, 1, cyan, 0.8)
  r(7, 8 - b, 2, 1, 0xa0503a)
  // headphones over the bare scalp
  r(4, 1 - b, 8, 1, magenta); r(3, 2 - b, 1, 1, magenta); r(12, 2 - b, 1, 1, magenta)
  r(2, 3 - b, 2, 4, magenta); r(12, 3 - b, 2, 4, magenta)
  r(2, 4 - b, 1, 2, cyan); r(13, 4 - b, 1, 2, cyan)
  // a little shine on the head
  r(6, 2 - b, 2, 1, 0xfff0d8, 0.7)
}

/** Bakes the two idle frames, the DJ booth and the animation. Call once while booting. */
export function bakeMonkTextures(scene: Phaser.Scene) {
  for (const bob of [0, 1] as const) {
    const g = scene.make.graphics()
    drawMonk(g, bob)
    g.generateTexture(`nc-monk-${bob}`, ROGUE_W, ROGUE_H)
    g.destroy()
    scene.textures.get(`nc-monk-${bob}`).setFilter(Phaser.Textures.FilterMode.NEAREST)
  }
  scene.anims.create({ key: "nc-monk-idle", frames: [{ key: "nc-monk-0" }, { key: "nc-monk-1" }], frameRate: 2.4, repeat: -1 })

  // a DJ table: dark front panel with a neon strip, two platters and a mixer between them
  const g = scene.make.graphics()
  g.fillStyle(0x1a1233, 1); g.fillRect(0, 10, 150, 40)
  g.fillStyle(0xff2a8a, 1); g.fillRect(0, 10, 150, 2)
  g.fillStyle(0x22e8ff, 0.9); g.fillRect(0, 48, 150, 2)
  g.fillStyle(0x2c2250, 1); g.fillRect(0, 0, 150, 10)
  for (const cx of [32, 118]) {
    g.fillStyle(0x0a0818, 1); g.fillEllipse(cx, 5, 44, 10); g.fillStyle(0x22e8ff, 1); g.fillEllipse(cx, 5, 8, 3)
    g.lineStyle(1, 0x6a5aa0, 1); g.strokeEllipse(cx, 5, 30, 7)
  }
  g.fillStyle(0x3a2f66, 1); g.fillRect(58, 0, 34, 10)
  g.fillStyle(0xd9ff57, 1); for (let i = 0; i < 4; i++) g.fillRect(62 + i * 8, 2, 3, 6)
  g.generateTexture("nc-dj-booth", 150, 50)
  g.destroy()
  scene.textures.get("nc-dj-booth").setFilter(Phaser.Textures.FilterMode.NEAREST)
}

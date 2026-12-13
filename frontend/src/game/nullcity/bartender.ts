import type Phaser from "phaser"
import { ROGUE_SCALE } from "./rogue"

/** Which of the two idle frames to draw: 0 holds a glass low, 1 lifts it while polishing. */
export type BartenderPose = 0 | 1

/**
 * The regular's bartender: a Black bartender with close-cropped hair, a moustache, a black eyepatch over one eye and a scar, white shirt,
 * dark vest, red bow tie and an apron. Drawn on the same 16 x 22 grid as the hero; the bar counter hides the legs.
 */
export function drawBartender(g: Phaser.GameObjects.Graphics, pose: BartenderPose) {
  const S = ROGUE_SCALE
  const r = (x: number, y: number, w: number, h: number, color: number, alpha = 1) => {
    g.fillStyle(color, alpha)
    g.fillRect(x * S, y * S, w * S, h * S)
  }
  const skin = 0x7a4a2e, hair = 0x14100e, vest = 0x16161f, shirt = 0xf4f0e8, tie = 0xc0303a
  r(5, 16, 3, 6, 0x1a1a24); r(9, 16, 3, 6, 0x1a1a24)
  r(4, 14, 8, 8, 0xe8e2d6)
  r(3, 10, 10, 7, shirt)
  r(3, 10, 3, 7, vest); r(10, 10, 3, 7, vest)
  r(6, 12, 1, 1, 0x888890); r(9, 12, 1, 1, 0x888890)
  r(6, 10, 4, 1, tie); r(7, 10, 2, 1, 0x8a1f28)
  r(7, 9, 2, 1, skin)
  // back arm
  r(1, 11, 2, 6, shirt); r(1, 17, 2, 1, skin)
  // hair, ears, face
  r(4, 0, 8, 3, hair); r(3, 1, 1, 4, hair); r(12, 1, 1, 4, hair); r(5, 0, 3, 1, 0x5a3a28)
  r(3, 5, 1, 2, skin); r(12, 5, 1, 2, skin)
  r(4, 3, 8, 6, skin)
  r(4, 6, 2, 1, 0x9a5a48); r(10, 6, 2, 1, 0x9a5a48); r(4, 3, 8, 1, 0x8f5a38)
  r(5, 4, 2, 1, hair); r(9, 4, 2, 1, hair)
  r(5, 5, 2, 2, 0x1a1a24)
  r(5, 5, 1, 1, 0xffffff)
  // the right eye is gone: a black eyepatch on a strap across the brow, and an old scar
  r(8, 4, 4, 4, 0x0a0a10); r(8, 4, 4, 1, 0x2a2a34); r(3, 3, 9, 1, 0x0a0a10); r(12, 4, 1, 1, 0x0a0a10)
  r(9, 8, 1, 2, 0x5a3220)
  r(6, 7, 4, 1, hair)
  r(6, 8, 4, 1, 0x4a1a1a); r(5, 7, 1, 1, 0x4a1a1a); r(10, 7, 1, 1, 0x4a1a1a)
  // front arm: holding a glass low, or lifting it to polish
  if (pose === 0) {
    r(13, 11, 2, 5, shirt); r(13, 16, 2, 1, skin)
    r(14, 13, 2, 3, 0xcfe8f0, 0.85)
  } else {
    r(13, 9, 2, 4, shirt); r(13, 8, 2, 1, skin)
    r(14, 5, 2, 3, 0xcfe8f0, 0.85); r(12, 7, 2, 2, 0xf4f0e8)
  }
}

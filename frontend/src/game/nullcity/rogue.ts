import type Phaser from "phaser"

/** Art pixel size in texture pixels. The thief is drawn on a 16 x 22 grid (two rows above the head are for the ears). */
export const ROGUE_SCALE = 3
export const ROGUE_W = 16 * ROGUE_SCALE
export const ROGUE_H = 22 * ROGUE_SCALE
const TOP = 2

export type RoguePalette = {
  hood: number; band: number; skin: number; mask: number; jacket: number; scarf: number
  belt: number; legs: number; boots: number; sole: number; eye: number; blade: number | null
}

type Rect = [number, number, number, number]
export type RoguePose = { bob: number; legs: Rect[]; boots: Rect[]; scarfLift: number; arm: number }

const STAND: Pick<RoguePose, "legs" | "boots"> = {
  legs: [[5, 14, 2, 4], [9, 14, 2, 4]],
  boots: [[5, 18, 3, 2], [9, 18, 3, 2]],
}

/** Frames for idle (a breath), run (four steps) and jump (knees tucked, tail lifted). */
export const ROGUE_POSES: Record<string, RoguePose> = {
  idle0: { bob: 0, ...STAND, scarfLift: 0, arm: 0 },
  idle1: { bob: 1, ...STAND, scarfLift: 1, arm: 0 },
  run0: { bob: 0, legs: [[3, 14, 2, 4], [11, 14, 2, 4]], boots: [[2, 18, 3, 2], [11, 18, 3, 2]], scarfLift: 1, arm: -1 },
  run1: { bob: 1, legs: [[5, 14, 2, 4], [9, 14, 2, 3]], boots: [[5, 18, 3, 2], [9, 17, 3, 2]], scarfLift: 0, arm: 0 },
  run2: { bob: 0, legs: [[11, 14, 2, 4], [3, 14, 2, 4]], boots: [[11, 18, 3, 2], [2, 18, 3, 2]], scarfLift: 1, arm: 1 },
  run3: { bob: 1, legs: [[5, 14, 2, 3], [9, 14, 2, 4]], boots: [[5, 17, 3, 2], [9, 18, 3, 2]], scarfLift: 0, arm: 0 },
  jump: { bob: 0, legs: [[4, 14, 3, 3], [9, 14, 3, 2]], boots: [[3, 17, 3, 2], [10, 16, 3, 2]], scarfLift: 3, arm: -2 },
}

export const PLAYER_PALETTE: RoguePalette = {
  hood: 0x2b1a5e, band: 0xff2a8a, skin: 0xe8b894, mask: 0x14142a, jacket: 0x1a2146, scarf: 0xff2a8a,
  belt: 0x22e8ff, legs: 0x101428, boots: 0x0b0b1a, sole: 0x22e8ff, eye: 0xd9ff57, blade: 0xdfe7ff,
}

export const NPC_PALETTE: RoguePalette = {
  hood: 0xe9eeff, band: 0x22e8ff, skin: 0xf0d2b8, mask: 0x3a2a10, jacket: 0xb86a0a, scarf: 0x22e8ff,
  belt: 0xffd35a, legs: 0x241a0d, boots: 0x140e06, sole: 0xffd35a, eye: 0x22e8ff, blade: null,
}

/**
 * A hooded cat burglar in the chunky big-head style of side-scrolling action RPGs, facing right: pointed ears
 * on the hood, a bandit mask over glowing slit-pupil eyes, whiskers, and a tail that curls up behind.
 */
export function drawRogue(g: Phaser.GameObjects.Graphics, p: RoguePalette, pose: RoguePose) {
  const r = (x: number, y: number, w: number, h: number, color: number) => {
    g.fillStyle(color, 1)
    g.fillRect(x * ROGUE_SCALE, (y + TOP) * ROGUE_SCALE, w * ROGUE_SCALE, h * ROGUE_SCALE)
  }
  const b = pose.bob
  const lift = pose.scarfLift

  // tail curling up behind (left), drawn first so the body overlaps its root
  r(2, 14, 2, 1, p.hood)
  r(1, 12, 2, 2, p.hood)
  r(0, 9 - lift, 2, 3 + lift, p.hood)
  r(0, 8 - lift, 2, 1, p.scarf)

  // legs and boots so the jacket overlaps their tops
  for (const leg of pose.legs) r(leg[0], leg[1], leg[2], leg[3], p.legs)
  for (const boot of pose.boots) { r(boot[0], boot[1], boot[2], boot[3], p.boots); r(boot[0], boot[1] + boot[3] - 1, boot[2], 1, p.sole) }

  // torso, belt, back arm
  r(4, 9 - b, 8, 5, p.jacket)
  r(4, 13 - b, 8, 1, p.belt)
  r(3, 10 - b, 1, 4, p.jacket)
  r(3, 14 - b, 1, 1, p.skin)

  // neck scarf
  r(4, 8 - b, 8, 1, p.scarf)

  // pointed ears with pink insides, then the oversized hood and headband
  r(3, -2 - b, 1, 1, p.hood); r(3, -1 - b, 2, 1, p.hood); r(4, -1 - b, 1, 1, p.scarf)
  r(12, -2 - b, 1, 1, p.hood); r(11, -1 - b, 2, 1, p.hood); r(11, -1 - b, 1, 1, p.scarf)
  r(4, 0 - b, 8, 2, p.hood)
  r(3, 2 - b, 10, 2, p.hood)
  r(2, 4 - b, 2, 4, p.hood)
  r(12, 4 - b, 2, 4, p.hood)
  r(3, 3 - b, 10, 1, p.band)

  // face: bandit mask across the eyes, glowing eyes with slit pupils, pink nose, tiny mouth, whiskers
  r(4, 4 - b, 8, 4, p.skin)
  r(4, 4 - b, 8, 3, p.mask)
  r(5, 5 - b, 2, 2, p.eye); r(9, 5 - b, 2, 2, p.eye)
  r(6, 5 - b, 1, 2, 0x0a0a1a); r(10, 5 - b, 1, 2, 0x0a0a1a)
  r(7, 7 - b, 2, 1, p.scarf)
  r(6, 7 - b, 1, 1, p.mask); r(9, 7 - b, 1, 1, p.mask)
  r(0, 6 - b, 3, 1, 0xdfe7ff); r(13, 6 - b, 3, 1, 0xdfe7ff)

  // front arm, and the dagger held forward
  const armY = 10 - b + pose.arm
  r(12, armY, 1, 4, p.jacket)
  r(12, armY + 4, 1, 1, p.skin)
  if (p.blade !== null) {
    r(13, armY + 3, 1, 2, 0x6a4a1a)
    r(13, armY + 2, 2, 1, 0xffd35a)
    r(14, armY - 2, 1, 4, p.blade)
    r(14, armY - 3, 1, 1, 0xffffff)
  }
}

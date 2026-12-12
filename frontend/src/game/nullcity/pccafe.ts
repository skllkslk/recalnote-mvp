import Phaser from "phaser"
import { CAFE_X, COLOR, GROUND_TOP } from "./config"
import { glowAt, neonText, NEON_HEX, pulse } from "./fx"

/** A platform you can land on from above and jump up through from below. */
export function oneWay(platforms: Phaser.Physics.Arcade.StaticGroup, x: number, y: number, key: string) {
  const platform = platforms.create(x, y, key) as Phaser.Physics.Arcade.Image
  const body = platform.body as Phaser.Physics.Arcade.StaticBody
  body.checkCollision.down = false
  body.checkCollision.left = false
  body.checkCollision.right = false
  return platform
}

const SCREEN_TINTS = [COLOR.cyan, COLOR.magenta, 0x6aff9a, COLOR.amber]
const DESK_TOP = GROUND_TOP - 56 // a normal jump (about 112px) clears this comfortably
const LOFT_TOP = GROUND_TOP - 140 // 84px above the desks, so the loft is reached desk first, then up

/**
 * The PC cafe district at the east end of the street: a back wall of glowing monitors, rows of desks with
 * screens and gaming chairs, and a VIP loft. Desks and loft seats are one-way platforms, so the loft can only
 * be reached by jumping from the desks.
 */
export function addPcCafe(scene: Phaser.Scene, platforms: Phaser.Physics.Arcade.StaticGroup, calm: boolean) {
  const width = 820
  const middle = CAFE_X + width / 2

  scene.add.rectangle(middle, GROUND_TOP - 125, width, 250, 0x0a0f1e, 0.78).setStrokeStyle(2, COLOR.cyan, 0.5).setDepth(-4)
  glowAt(scene, middle, GROUND_TOP + 2, COLOR.cyan, 9, 0.5, 0.35, 3)

  // storefront sign
  glowAt(scene, middle, GROUND_TOP - 292, COLOR.magenta, 6, 1.5, 0.5, -5)
  const sign = neonText(scene, middle, GROUND_TOP - 292, "PC방  24H", 54, NEON_HEX.magenta).setDepth(-3)
  neonText(scene, middle, GROUND_TOP - 252, "INTERNET CAFE · GAME ZONE", 13, NEON_HEX.cyan).setDepth(-3)
  if (!calm) scene.tweens.add({ targets: sign, alpha: 0.6, duration: 120, yoyo: true, repeat: -1, repeatDelay: 2400, hold: 80 })

  // a wall of monitors in the back, each glowing and flickering on its own
  for (let i = 0; i < 10; i++) {
    const x = CAFE_X + 50 + i * 80
    const tint = SCREEN_TINTS[i % SCREEN_TINTS.length]
    glowAt(scene, x, GROUND_TOP - 205, tint, 1.2, 0.9, 0.28, -4)
    const monitor = scene.add.image(x, GROUND_TOP - 205, "nc-pc-monitor").setScale(2).setTint(tint).setDepth(-3)
    pulse(scene, monitor, 0.55, 500 + ((i * 137) % 700), calm)
  }

  // desks with monitors and chairs
  for (let i = 0; i < 6; i++) {
    const x = CAFE_X + 70 + i * 125
    scene.add.image(x, GROUND_TOP, "nc-chair").setOrigin(0.5, 1).setScale(1.5).setDepth(2)
    const tint = SCREEN_TINTS[(i + 1) % SCREEN_TINTS.length]
    oneWay(platforms, x, DESK_TOP + 7, "nc-desk").setDepth(3)
    glowAt(scene, x, DESK_TOP - 18, tint, 1, 0.8, 0.4, 3)
    const monitor = scene.add.image(x, DESK_TOP, "nc-pc-monitor").setOrigin(0.5, 1).setScale(1.5).setTint(tint).setDepth(4)
    pulse(scene, monitor, 0.7, 700 + ((i * 211) % 600), calm)
  }

  // the VIP loft: reachable only by jumping desk to loft
  for (let i = 0; i < 3; i++) {
    const x = CAFE_X + 160 + i * 200
    oneWay(platforms, x, LOFT_TOP + 7, "nc-desk").setDepth(3)
    for (const dx of [-18, 18]) {
      const tint = SCREEN_TINTS[(i + (dx > 0 ? 2 : 0)) % SCREEN_TINTS.length]
      glowAt(scene, x + dx, LOFT_TOP - 20, tint, 0.9, 0.7, 0.45, 3)
      const monitor = scene.add.image(x + dx, LOFT_TOP, "nc-pc-monitor").setOrigin(0.5, 1).setScale(1.6).setTint(tint).setDepth(4)
      pulse(scene, monitor, 0.65, 800 + ((i * 97 + dx) % 500), calm)
    }
    neonText(scene, x, LOFT_TOP - 62, "VIP", 14, NEON_HEX.amber).setDepth(4)
  }
}

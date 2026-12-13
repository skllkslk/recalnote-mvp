import Phaser from "phaser"
import { FONT, GAME_W, GROUND_TOP } from "./config"

/** True on touch-first devices and for people who asked for less motion: effects run lighter there. */
export function lowEffects(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(pointer: coarse)").matches
  } catch { return false }
}

/** A soft additive light blob. Cheap stand-in for dynamic lights: tint, scale and place it under a lamp or sign. */
export function glowAt(scene: Phaser.Scene, x: number, y: number, color: number, scaleX: number, scaleY: number, alpha: number, depth: number) {
  return scene.add.image(x, y, "nc-glow").setTint(color).setScale(scaleX, scaleY).setAlpha(alpha).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth)
}

export function pulse(scene: Phaser.Scene, target: Phaser.GameObjects.GameObject, to: number, duration: number, calm: boolean) {
  if (calm) return
  scene.tweens.add({ targets: target, alpha: to, duration, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
}

/** Rain falling past the camera plus ripples on the street. Screen-space, so it never scrolls with the world. */
/** Rain across the screen. `topDown` draws it over everything and skips the splash line that only suits a side view. */
export function addRain(scene: Phaser.Scene, calm: boolean, topDown = false) {
  const rain = scene.add.particles(-100, -24, "nc-drop", {
    emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, GAME_W + 200, 1) },
    angle: { min: 99, max: 103 },
    speed: { min: 620, max: 760 },
    lifespan: 900,
    rotate: 11,
    alpha: { start: 0.4, end: 0.1 },
    frequency: calm ? 22 : 9,
    blendMode: "ADD",
  })
  rain.setScrollFactor(0).setDepth(topDown ? 100000 : 40)
  if (topDown) return
  const splash = scene.add.particles(0, GROUND_TOP, "nc-dot", {
    emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, GAME_W, 1) },
    speedX: { min: -40, max: 40 },
    speedY: { min: -90, max: -40 },
    gravityY: 420,
    lifespan: 260,
    alpha: { start: 0.7, end: 0 },
    scale: { start: 1, end: 0.3 },
    frequency: calm ? 60 : 24,
    quantity: 2,
    blendMode: "ADD",
  })
  splash.setScrollFactor(0).setDepth(6)
}

/** Whole-screen bloom and vignette. WebGL only; any failure leaves the plain scene untouched. */
export function addScreenFx(scene: Phaser.Scene, calm: boolean, vignette = 0.28) {
  if (scene.renderer.type !== Phaser.WEBGL) return
  try {
    const camera = scene.cameras.main
    if (!calm) Phaser.Actions.AddEffectBloom(camera, { threshold: 0.85, blurRadius: 2, blendAmount: 0.45 })
    camera.filters.external.addVignette(0.5, 0.5, 0.8, vignette)
  } catch (error) {
    console.warn("Null City: screen effects disabled", error)
  }
}

export function neonText(scene: Phaser.Scene, x: number, y: number, text: string, size: number, color: string) {
  return scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: "bold", resolution: 2 }).setOrigin(0.5)
}

export const NEON_HEX = { cyan: "#22e8ff", magenta: "#ff2a8a", amber: "#ffb02e" } as const

/** A dark edge around the screen for dim rooms. WebGL only; a failure leaves the scene as it is. */
export function addVignette(scene: Phaser.Scene, radius: number, strength: number) {
  if (scene.renderer.type !== Phaser.WEBGL) return
  try {
    scene.cameras.main.filters.external.addVignette(0.5, 0.5, radius, strength)
  } catch (error) {
    console.warn("Null City: vignette disabled", error)
  }
}

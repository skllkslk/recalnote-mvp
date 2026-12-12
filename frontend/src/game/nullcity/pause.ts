import Phaser from "phaser"
import { REGISTRY } from "./bridge"

/**
 * Freezes `scene` while React shows an overlay (record drawer, recall form). Keyboard capture is released so
 * the page's inputs receive Space and the arrow keys; it is restored when the game resumes.
 *
 * A scene's keyboard plugin keeps its `enabled` flag when the scene is stopped and started again, and React's
 * "paused" signal can arrive while a scene is already on its way out. So every scene starts from a known state
 * and always leaves with its keyboard enabled; otherwise coming back to a scene could find its keys dead.
 */
export function bindPause(scene: Phaser.Scene) {
  const keyboard = scene.input.keyboard
  const enable = () => {
    if (!keyboard) return
    keyboard.enabled = true
    keyboard.enableGlobalCapture()
  }
  const apply = (_parent: unknown, paused: boolean) => {
    if (!keyboard) return
    if (paused) {
      keyboard.enabled = false
      keyboard.disableGlobalCapture()
      scene.scene.pause()
    } else {
      scene.scene.resume()
      keyboard.resetKeys()
      enable()
    }
  }
  const event = `changedata-${REGISTRY.paused}`
  scene.registry.events.on(event, apply)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.registry.events.off(event, apply)
    enable()
  })
  enable()
  // Pausing inside create() is overwritten when the scene finishes starting, so apply it on the first tick.
  scene.time.delayedCall(0, () => { if (scene.registry.get(REGISTRY.paused)) apply(scene.registry, true) })
}

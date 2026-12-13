import Phaser from "phaser"
import { GAME_H, GAME_W, GRAVITY_Y, RES } from "./config"
import { GameRecord, NullCityHost, REGISTRY } from "./bridge"
import { BootScene } from "./scenes/BootScene"
import { BarScene } from "./scenes/BarScene"
import { CinemaScene } from "./scenes/CinemaScene"
import { ClinicScene } from "./scenes/ClinicScene"
import { CityScene } from "./scenes/CityScene"
import { MemoryScene } from "./scenes/MemoryScene"

export function createNullCityGame(parent: HTMLElement, initial: { records: GameRecord[]; restored: string[]; paused: boolean; host: NullCityHost }) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_W * RES,
    height: GAME_H * RES,
    backgroundColor: "#050510",
    banner: false,
    disableContextMenu: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, expandParent: false },
    physics: { default: "arcade", arcade: { gravity: { x: 0, y: GRAVITY_Y }, debug: false } },
    scene: [BootScene, CityScene, MemoryScene, BarScene, ClinicScene, CinemaScene],
    callbacks: {
      preBoot: game => {
        game.registry.set(REGISTRY.host, initial.host)
        game.registry.set(REGISTRY.records, initial.records)
        game.registry.set(REGISTRY.restored, initial.restored)
        game.registry.set(REGISTRY.dive, null)
        game.registry.set(REGISTRY.paused, initial.paused)
      },
    },
  })
}

/**
 * Tears the game down. Phaser destroys scenes first and releases the window key listeners last, on the next
 * frame, so one failure in between would leave the page with captured keys (A, D, W, S, E, Q, Space, Enter,
 * Esc and the arrows would stop working in every input). Release the keyboard immediately instead.
 */
export function destroyNullCityGame(game: Phaser.Game) {
  try {
    const keyboard = game.input?.keyboard
    keyboard?.stopListeners()
    keyboard?.clearCaptures()
  } catch (error) {
    console.warn("Null City: could not release the keyboard", error)
  }
  try {
    game.destroy(true)
  } catch (error) {
    console.warn("Null City: game destroy failed", error)
  }
  window.setTimeout(() => {
    if ((game as unknown as { pendingDestroy?: boolean }).pendingDestroy) console.warn("Null City: the game did not finish destroying")
  }, 1500)
}

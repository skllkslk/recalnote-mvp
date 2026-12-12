import Phaser from "phaser"
import { GAME_H, GAME_W, GRAVITY_Y } from "./config"
import { GameRecord, NullCityHost, REGISTRY } from "./bridge"
import { BootScene } from "./scenes/BootScene"
import { CityScene } from "./scenes/CityScene"
import { MemoryScene } from "./scenes/MemoryScene"

export function createNullCityGame(parent: HTMLElement, initial: { records: GameRecord[]; restored: string[]; paused: boolean; host: NullCityHost }) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_W,
    height: GAME_H,
    backgroundColor: "#050510",
    banner: false,
    disableContextMenu: true,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, expandParent: false },
    physics: { default: "arcade", arcade: { gravity: { x: 0, y: GRAVITY_Y }, debug: false } },
    scene: [BootScene, CityScene, MemoryScene],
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

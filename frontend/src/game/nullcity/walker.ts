import Phaser from "phaser"
import { PLAYER } from "./config"
import type { Keys } from "./player"

/** Distance from the sprite's centre to its feet; the village sorts everything by its feet. */
export const FEET = 33

/**
 * The top-down walker used in the village: eight-way movement with no gravity and no jump. Collision uses a
 * small box at the feet, so the head can pass behind a roof while the feet stop at a wall.
 */
export class Walker {
  readonly sprite: Phaser.Physics.Arcade.Sprite
  readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys
  readonly keys: Keys

  readonly scale: number

  /** `scale` enlarges the character (and its collision box) for wide maps. */
  constructor(scene: Phaser.Scene, x: number, y: number, scale = 1) {
    this.scale = scale
    this.sprite = scene.physics.add.sprite(x, y, "nc-player-idle0")
    this.sprite.setScale(scale).setCollideWorldBounds(true)
    const body = this.sprite.body as Phaser.Physics.Arcade.Body
    body.setAllowGravity(false)
    body.setSize(22, 14).setOffset(13, 52)
    const keyboard = scene.input.keyboard!
    this.cursors = keyboard.createCursorKeys()
    this.keys = keyboard.addKeys({ left: "A", right: "D", up: "W", down: "S", use: "E", enter: "ENTER", esc: "ESC", q: "Q" }) as Keys
  }

  get x() { return this.sprite.x }
  /** The y of the feet, which is where the walker touches the ground. */
  get feetY() { return this.sprite.y + FEET * this.scale }

  /** `frozen` keeps the walker still while a menu is open. */
  update(frozen: boolean) {
    const dx = frozen ? 0 : Number(this.cursors.right.isDown || this.keys.right.isDown) - Number(this.cursors.left.isDown || this.keys.left.isDown)
    const dy = frozen ? 0 : Number(this.cursors.down.isDown || this.keys.down.isDown) - Number(this.cursors.up.isDown || this.keys.up.isDown)
    const length = Math.hypot(dx, dy) || 1
    this.sprite.setVelocity((dx / length) * PLAYER.speed, (dy / length) * PLAYER.speed)
    if (dx) this.sprite.setFlipX(dx < 0)
    this.sprite.setDepth(this.feetY)
    this.sprite.anims.play(dx || dy ? "nc-run" : "nc-idle", true)
  }

  pressedUse(): boolean {
    return Phaser.Input.Keyboard.JustDown(this.keys.use) || Phaser.Input.Keyboard.JustDown(this.keys.enter)
  }
}

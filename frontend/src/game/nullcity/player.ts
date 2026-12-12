import Phaser from "phaser"
import { PLAYER } from "./config"

export type Keys = Record<"left" | "right" | "up" | "down" | "use" | "enter" | "esc" | "q", Phaser.Input.Keyboard.Key>

/** The runner: sprite, keys, and the run / coyote-jump / variable-height-jump feel shared by every scene. */
export class Hero {
  readonly sprite: Phaser.Physics.Arcade.Sprite
  readonly cursors: Phaser.Types.Input.Keyboard.CursorKeys
  readonly keys: Keys
  private lastGrounded = 0
  private lastJumpPress = -Infinity

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.sprite = scene.physics.add.sprite(x, y, "nc-player-idle0").setDepth(5)
    this.sprite.setCollideWorldBounds(true)
    this.sprite.body!.setSize(22, 50).setOffset(13, 16)
    const keyboard = scene.input.keyboard!
    this.cursors = keyboard.createCursorKeys()
    this.keys = keyboard.addKeys({ left: "A", right: "D", up: "W", down: "S", use: "E", enter: "ENTER", esc: "ESC", q: "Q" }) as Keys
  }

  get x() { return this.sprite.x }

  /** `frozen` keeps the runner still (a menu is open) while gravity keeps working. */
  update(time: number, frozen: boolean) {
    if (frozen) { this.sprite.setVelocityX(0); this.animate(false); return }
    const { left, right, up, space } = this.cursors
    const direction = Number(right.isDown || this.keys.right.isDown) - Number(left.isDown || this.keys.left.isDown)
    this.sprite.setVelocityX(direction * PLAYER.speed)
    if (direction) this.sprite.setFlipX(direction < 0)

    const body = this.sprite.body as Phaser.Physics.Arcade.Body
    if (body.blocked.down) this.lastGrounded = time
    const JustDown = Phaser.Input.Keyboard.JustDown
    if (JustDown(up) || JustDown(space) || JustDown(this.keys.up)) this.lastJumpPress = time
    if (time - this.lastJumpPress <= PLAYER.bufferMs && time - this.lastGrounded <= PLAYER.coyoteMs) {
      this.sprite.setVelocityY(-PLAYER.jump)
      this.lastJumpPress = -Infinity
      this.lastGrounded = -Infinity
    }
    const jumpHeld = up.isDown || space.isDown || this.keys.up.isDown
    if (!jumpHeld && body.velocity.y < -PLAYER.jumpCut) this.sprite.setVelocityY(-PLAYER.jumpCut)
    this.animate(direction !== 0)
  }

  private animate(running: boolean) {
    const grounded = (this.sprite.body as Phaser.Physics.Arcade.Body).blocked.down
    this.sprite.anims.play(!grounded ? "nc-jump" : running ? "nc-run" : "nc-idle", true)
  }

  pressedUse(): boolean {
    return Phaser.Input.Keyboard.JustDown(this.keys.use) || Phaser.Input.Keyboard.JustDown(this.keys.enter)
  }
}

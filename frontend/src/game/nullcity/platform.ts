import Phaser from "phaser"

/** A platform you can land on from above and jump up through from below. */
export function oneWay(platforms: Phaser.Physics.Arcade.StaticGroup, x: number, y: number, key: string) {
  const platform = platforms.create(x, y, key) as Phaser.Physics.Arcade.Image
  const body = platform.body as Phaser.Physics.Arcade.StaticBody
  body.checkCollision.down = false
  body.checkCollision.left = false
  body.checkCollision.right = false
  return platform
}

import Phaser from "phaser"
import { COLOR, GAME_H, GAME_W } from "./config"
import { glowAt, neonText, NEON_HEX, pulse } from "./fx"

/**
 * The sky and parallax skyline: four depth layers with fog between them, hologram billboards that scroll with
 * the middle layer, and traffic and beacons far away. Everything is screen-space except the billboards, which
 * share the middle layer's scroll factor so they stay attached to its buildings.
 */
export class Backdrop {
  private far2: Phaser.GameObjects.TileSprite
  private far: Phaser.GameObjects.TileSprite
  private mid: Phaser.GameObjects.TileSprite
  private beacons: Phaser.GameObjects.Image[] = []

  constructor(private scene: Phaser.Scene, calm: boolean) {
    const add = scene.add
    add.image(0, 0, "nc-sky").setOrigin(0).setDisplaySize(GAME_W, GAME_H).setScrollFactor(0).setDepth(-30)
    this.far2 = add.tileSprite(0, 0, GAME_W, GAME_H, "nc-far2").setOrigin(0).setScrollFactor(0).setDepth(-28)
    this.fog(0x7a2a8a, 0.45, -27)
    this.traffic(calm)
    this.far = add.tileSprite(0, 0, GAME_W, GAME_H, "nc-far").setOrigin(0).setScrollFactor(0).setDepth(-20)
    this.fog(0xc0307e, 0.5, -19)
    this.mid = add.tileSprite(0, 0, GAME_W, GAME_H, "nc-mid").setOrigin(0).setScrollFactor(0).setDepth(-10)
    this.billboards(calm)
    this.fog(0x1f9fc0, 0.28, -8)
    this.beaconLights(calm)
  }

  update(scrollX: number) {
    this.far2.tilePositionX = scrollX * 0.05
    this.far.tilePositionX = scrollX * 0.12
    this.mid.tilePositionX = scrollX * 0.35
  }

  private fog(tint: number, alpha: number, depth: number) {
    this.scene.add.image(0, 0, "nc-fog").setOrigin(0).setDisplaySize(GAME_W, GAME_H).setScrollFactor(0).setTint(tint).setAlpha(alpha).setDepth(depth)
  }

  /** Flying cars crossing the far sky, each on its own lane and timing. */
  private traffic(calm: boolean) {
    const lanes = calm ? 2 : 4
    for (let i = 0; i < lanes; i++) {
      const ltr = i % 2 === 0
      const car = this.scene.add.image(ltr ? -40 : GAME_W + 40, 50 + i * 38, "nc-car").setScrollFactor(0).setDepth(-26).setFlipX(!ltr).setScale(1 + (i % 2) * 0.5)
      this.scene.tweens.add({
        targets: car, x: ltr ? GAME_W + 40 : -40, duration: 9000 + i * 2300, delay: i * 1800, repeat: -1,
        onRepeat: () => { car.y = Phaser.Math.Between(40, 190) },
      })
    }
  }

  /** Neon billboards pinned to the middle layer. They flicker like faulty signs. */
  private billboards(calm: boolean) {
    const signs = [
      { x: 520, y: 150, text: "ヌルシティ", color: NEON_HEX.magenta, tint: COLOR.magenta },
      { x: 1050, y: 190, text: "RECALL", color: NEON_HEX.cyan, tint: COLOR.cyan },
      { x: 1620, y: 140, text: "記憶 // 0xNULL", color: NEON_HEX.amber, tint: COLOR.amber },
    ]
    for (const sign of signs) {
      const glow = glowAt(this.scene, sign.x, sign.y, sign.tint, 3.2, 1.1, 0.5, -9).setScrollFactor(0.35)
      this.scene.add.rectangle(sign.x, sign.y, sign.text.length * 24 + 28, 54, 0x07091a, 0.85).setStrokeStyle(2, sign.tint).setScrollFactor(0.35).setDepth(-9)
      const label = neonText(this.scene, sign.x, sign.y, sign.text, 28, sign.color).setScrollFactor(0.35).setDepth(-9)
      if (!calm) this.scene.tweens.add({ targets: [label, glow], alpha: 0.35, duration: 90, yoyo: true, repeat: -1, repeatDelay: 1800 + (sign.x % 7) * 400, hold: 60 })
    }
  }

  /** Red aircraft warning lights hanging over the skyline. */
  private beaconLights(calm: boolean) {
    for (const [x, y] of [[180, 96], [610, 70], [820, 120], [1240, 84]]) {
      const light = glowAt(this.scene, x, y, 0xff3a3a, 0.35, 0.35, 0.9, -23).setScrollFactor(0.12)
      this.beacons.push(light)
      pulse(this.scene, light, 0.15, 900 + (x % 5) * 140, calm)
    }
  }
}

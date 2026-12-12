import Phaser from "phaser"
import { FONT, GAME_H, GAME_W, GROUND_H, GROUND_TOP, INTERACT_RANGE } from "../config"
import { NullCityHost, REGISTRY } from "../bridge"
import { glowAt, lowEffects, neonText, pulse } from "../fx"
import { nearestInteractable } from "../logic"
import { bindPause } from "../pause"
import { Hero } from "../player"

const CLINIC_W = 1650
const DOOR_X = 130
const DESK_X = 1230
const SCANNER_X = 520
const DOCTOR_FEET = GROUND_TOP - 36
const CYAN = 0x22e8ff
const textStyle = (size: number, color = "#16384a"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

type Spot = { x: number; range: number; label: string; open: () => void }

const GREETING = "어서 와요. 오늘은 어디가 불편해요?"
const NEAR_DESK = "차트 펼쳐둘게요. 편하게 얘기해요."

/**
 * CYBER·DOC: a clean, cool clinic. A body scanner sweeps a slow beam, a holographic body turns beside the
 * desk, and Dr. Mira sits behind it with a glowing chart. Sitting down at the desk hands over to the React
 * consultation, where the player names what they want to improve and what they would suggest.
 */
export class ClinicScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Hero
  private calm = false
  private far!: Phaser.GameObjects.TileSprite
  private mid!: Phaser.GameObjects.TileSprite
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private bubble!: Phaser.GameObjects.Text
  private greeted = false
  private hideTimer?: Phaser.Time.TimerEvent

  constructor() { super("Clinic") }

  create() {
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    this.calm = lowEffects()
    this.spots = []
    this.greeted = false
    this.physics.world.setBounds(0, 0, CLINIC_W, GAME_H)

    this.far = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-clinic-wall").setOrigin(0).setScrollFactor(0).setDepth(-28)
    this.mid = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-clinic-mid").setOrigin(0).setScrollFactor(0).setDepth(-20)

    const ground = this.add.tileSprite(CLINIC_W / 2, GAME_H - GROUND_H / 2, CLINIC_W, GROUND_H, "nc-clinic-floor")
    this.physics.add.existing(ground, true)
    this.hero = new Hero(this, 230, GROUND_TOP - 70)
    this.physics.add.collider(this.hero.sprite, ground)
    const camera = this.cameras.main
    camera.setBounds(0, 0, CLINIC_W, GAME_H)
    camera.startFollow(this.hero.sprite, true, 0.1, 0.1)

    this.addLights()
    this.addDoor()
    this.addScanner()
    this.addBed()
    this.addDesk()
    this.addHoloBody()
    this.addAmbient()

    this.prompt = this.add.text(0, 0, "", textStyle(14, "#fff27a")).setOrigin(0.5, 1).setDepth(20).setVisible(false).setStroke("#0b2a38", 4)
    this.bubble = this.add.text(DESK_X, DOCTOR_FEET - 118, GREETING, { ...textStyle(13), backgroundColor: "#eafcff", padding: { x: 9, y: 6 } })
      .setOrigin(0.5, 1).setDepth(21).setVisible(false)
    this.add.text(16, 12, "CYBER·DOC  //  사이버 진료실", { ...textStyle(14, "#d8f8ff"), backgroundColor: "#0b2a38d9", padding: { x: 8, y: 5 } }).setScrollFactor(0).setDepth(50)
    this.add.text(16, GAME_H - 30, "← → 이동 · 책상에서 E: 닥터 미라와 상담 · 왼쪽 문에서 E: 거리로", { ...textStyle(12, "#d8f8ff"), backgroundColor: "#0b2a38d9", padding: { x: 8, y: 4 } }).setScrollFactor(0).setDepth(50)

    bindPause(this)
  }

  update(time: number) {
    const scroll = this.cameras.main.scrollX
    this.far.tilePositionX = scroll * 0.1
    this.mid.tilePositionX = scroll * 0.3
    this.hero.update(time, false)

    const distance = Math.abs(this.hero.x - DESK_X)
    if (!this.greeted && distance < 520) { this.greeted = true; this.say(GREETING, 3400) }
    if (distance < 190 && this.bubble.text !== NEAR_DESK) this.say(NEAR_DESK, 0)

    const spot = nearestInteractable(this.hero.x, this.spots)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label}`).setPosition(spot.x, GROUND_TOP - 150)
      if (this.hero.pressedUse()) spot.open()
    }
  }

  /** The doctor speaks in a small pale bubble over her head. `hold` of 0 keeps it up. */
  private say(text: string, hold: number) {
    this.hideTimer?.remove(false)
    this.bubble.setText(text).setVisible(true)
    this.hideTimer = hold > 0 ? this.time.delayedCall(hold, () => this.bubble.setVisible(false)) : undefined
  }

  private addLights() {
    for (const x of [300, 800, 1300]) glowAt(this, x, 30, 0xcff4ff, 3.4, 1.6, 0.45, -3.8)
  }

  private addDoor() {
    this.add.image(DOOR_X, GROUND_TOP, "nc-clinic-door").setOrigin(0.5, 1).setDepth(3)
    glowAt(this, DOOR_X, GROUND_TOP - 50, CYAN, 1.6, 2, 0.22, 2)
    neonText(this, DOOR_X, GROUND_TOP - 100, "EXIT", 13, "#16a06a").setDepth(3).setStroke("#e8fff4", 3)
    this.spots.push({ x: DOOR_X, range: INTERACT_RANGE, label: "출입문 · 거리로 나가기", open: () => { this.host.leaveClinic(); this.scene.start("City") } })
  }

  /** A body scanner whose beam sweeps slowly up and down. */
  private addScanner() {
    const scale = 1.3
    const top = GROUND_TOP - 120 * scale
    this.add.image(SCANNER_X, GROUND_TOP, "nc-scanner").setOrigin(0.5, 1).setScale(scale).setDepth(3)
    const beam = this.add.rectangle(SCANNER_X, top + 30, 50 * scale, 4, CYAN, 0.7).setBlendMode(Phaser.BlendModes.ADD).setDepth(3.2)
    glowAt(this, SCANNER_X, GROUND_TOP - 70, CYAN, 1.8, 2.8, 0.18, 2.5)
    if (!this.calm) this.tweens.add({ targets: beam, y: GROUND_TOP - 18, duration: 2600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
  }

  private addBed() {
    this.add.image(800, GROUND_TOP, "nc-clinic-bed").setOrigin(0.5, 1).setScale(1.2).setDepth(2.5)
    this.add.image(930, GROUND_TOP, "nc-iv").setOrigin(0.5, 1).setScale(1.2).setDepth(2.6)
    glowAt(this, 930, GROUND_TOP - 80, 0x7af0ff, 0.6, 0.6, 0.35, 2.7)
  }

  /** The desk with Dr. Mira behind it, a glowing monitor and a floating chart, and a chair for the patient. */
  private addDesk() {
    const doctor = this.add.sprite(DESK_X, DOCTOR_FEET, "nc-doctor-0").setOrigin(0.5, 1).setScale(1.25).setDepth(3)
    doctor.anims.play("nc-doctor-idle", true)
    const deskScale = 1.3
    this.add.image(DESK_X, GROUND_TOP, "nc-clinic-desk").setOrigin(0.5, 1).setScale(deskScale).setDepth(4)
    const deskTop = GROUND_TOP - 62 * deskScale
    this.add.image(DESK_X - 78, deskTop, "nc-pc-monitor").setOrigin(0.5, 1).setScale(1.5).setTint(CYAN).setDepth(4.1)
    glowAt(this, DESK_X - 78, deskTop - 18, CYAN, 1.2, 0.9, 0.3, 4.05)
    const chart = this.add.rectangle(DESK_X + 70, deskTop - 26, 44, 30, 0x7af0ff, 0.22).setStrokeStyle(1, 0x7af0ff, 0.95).setDepth(4.1)
    pulse(this, chart, 0.12, 1600, this.calm)
    this.add.image(1080, GROUND_TOP, "nc-stool").setOrigin(0.5, 1).setTint(0xaee8f0).setDepth(4.6)
    neonText(this, DESK_X, 86, "CYBER·DOC", 30, "#16a0c8").setDepth(-2.5).setStroke("#e8fcff", 5)
    neonText(this, DESK_X, 118, "사이버 진료실", 16, "#d04a8a").setDepth(-2.5).setStroke("#fff0f8", 4)
    glowAt(this, DESK_X, 100, CYAN, 4.4, 1.1, 0.25, -3)
    this.spots.push({ x: DESK_X, range: 150, label: "닥터 미라와 상담하기", open: () => this.host.openClinic() })
  }

  /** A turning hologram of a body beside the desk, with a heartbeat ring. */
  private addHoloBody() {
    const x = 1480
    this.add.rectangle(x, GROUND_TOP - 4, 70, 8, 0x8a9aa8).setDepth(2.4)
    const body = this.add.image(x, GROUND_TOP - 12, "nc-holo-body").setOrigin(0.5, 1).setScale(1.7).setTint(CYAN).setAlpha(0.85).setDepth(2.5)
    const ring = glowAt(this, x, GROUND_TOP - 100, 0xff2a8a, 0.6, 0.6, 0.5, 2.6)
    glowAt(this, x, GROUND_TOP - 90, CYAN, 1.8, 3, 0.2, 2.4)
    pulse(this, ring, 0.15, 900, this.calm)
    pulse(this, body, 0.55, 2400, this.calm)
  }

  private addAmbient() {
    this.add.particles(0, GAME_H, "nc-dot", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, GAME_W, 1) },
      speedY: { min: -20, max: -8 }, speedX: { min: -4, max: 4 }, lifespan: 9000,
      alpha: { start: 0.4, end: 0 }, scale: { start: 1, end: 1.6 }, tint: 0x7af0ff,
      frequency: this.calm ? 900 : 360,
    }).setScrollFactor(0).setDepth(30)
  }
}

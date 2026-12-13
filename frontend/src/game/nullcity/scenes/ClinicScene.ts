import Phaser from "phaser"
import { FONT, GAME_H, GAME_W, INTERACT_RANGE, RES } from "../config"
import { NullCityHost, REGISTRY } from "../bridge"
import { addSolid } from "../city"
import { glowAt, lowEffects, neonText, pulse } from "../fx"
import { nearestInteractable2D } from "../logic"
import { bindPause } from "../pause"
import { Walker } from "../walker"
import { Dialogue } from "../dialogue"

const WALL_H = 150
const DOOR = { x: 120, y: GAME_H - 30 }
const DESK = { x: 480, feet: 285 }
const HERO_SCALE = 1.5
const CYAN = 0x22e8ff
const textStyle = (size: number, color = "#16384a"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

type Spot = { x: number; y: number; range: number; label: string; open: () => void }

const LINES = ["기억도 방치하면 부패합니다.\n기록했다고 해서 보존된 것은 아니에요.", "자, 차트를 펼쳐 볼까요? 편하게 얘기해요."]

/**
 * CYBER·DOC, seen from above: a bright white clinic. Dr. Mira sits behind a desk with a glowing chart, a body
 * scanner sweeps a slow beam, an exam bed with a drip stands to the right and a hologram turns in the corner.
 * Going up to the desk hands over to the React consultation.
 */
export class ClinicScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Walker
  private calm = false
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private talk!: Dialogue

  constructor() { super("Clinic") }

  create() {
    this.cameras.main.setZoom(RES).centerOn(GAME_W / 2, GAME_H / 2)
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    this.calm = lowEffects()
    this.spots = []
    this.physics.world.setBounds(0, WALL_H - 10, GAME_W, GAME_H - WALL_H + 10)
    const solids = this.physics.add.staticGroup()

    this.add.tileSprite(GAME_W / 2, WALL_H + (GAME_H - WALL_H) / 2, GAME_W, GAME_H - WALL_H, "nc-cl-tfloor").setDepth(-100)
    this.add.tileSprite(GAME_W / 2, WALL_H / 2, GAME_W, WALL_H, "nc-cl-twall").setDepth(-99)
    neonText(this, GAME_W / 2, 38, "CYBER·DOC", 30, "#16a0c8").setDepth(-50).setStroke("#e8fcff", 5)
    neonText(this, GAME_W / 2, 72, "사이버 진료실", 16, "#d04a8a").setDepth(-50).setStroke("#fff0f8", 4)
    glowAt(this, GAME_W / 2, 44, CYAN, 4.4, 1.2, 0.2, -51)

    this.addDesk(solids)
    this.addScanner(solids)
    this.addBed(solids)
    this.addHoloBody(solids)
    this.addWaiting(solids)
    this.addDoor()

    this.hero = new Walker(this, DOOR.x, DOOR.y - 50 * HERO_SCALE, HERO_SCALE)
    this.physics.add.collider(this.hero.sprite, solids)

    this.prompt = this.add.text(0, 0, "", { ...textStyle(14, "#fff27a"), stroke: "#0b2a38", strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(3000).setVisible(false)
    this.add.text(16, 12, "CYBER·DOC  //  사이버 진료실", { ...textStyle(14, "#d8f8ff"), backgroundColor: "#0b2a38d9", padding: { x: 8, y: 5 } }).setDepth(3100)
    this.add.text(16, GAME_H - 30, "← → ↑ ↓ 이동 · 책상에서 E: 닥터 미라와 상담 · 문에서 E: 거리로", { ...textStyle(12, "#d8f8ff"), backgroundColor: "#0b2a38d9", padding: { x: 8, y: 4 } }).setDepth(3100)

    this.add.particles(0, GAME_H, "nc-dot", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, GAME_W, 1) },
      speedY: { min: -20, max: -8 }, speedX: { min: -4, max: 4 }, lifespan: 9000,
      alpha: { start: 0.4, end: 0 }, scale: { start: 1, end: 1.6 }, tint: 0x7af0ff, frequency: this.calm ? 900 : 360,
    }).setDepth(1500)
    bindPause(this)
    this.talk = new Dialogue(this)
    this.time.delayedCall(450, () => this.talk.open("닥터 미라", 0x22e8ff, LINES, () => this.host.openClinic(), "nc-doctor-0"))
  }

  update() {
    if (this.talk.active) { this.hero.update(true); this.talk.update(); return }
    this.hero.update(false)
    const spot = nearestInteractable2D(this.hero.x, this.hero.feetY, this.spots)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label}`).setPosition(this.hero.x, this.hero.feetY - 125)
      if (this.hero.pressedUse()) spot.open()
    }
  }

  private addDoor() {
    this.add.image(DOOR.x, GAME_H, "nc-clinic-door").setOrigin(0.5, 1).setScale(1.3).setDepth(-20)
    glowAt(this, DOOR.x, GAME_H - 50, CYAN, 1.8, 1.4, 0.22, -19)
    neonText(this, DOOR.x, GAME_H - 118, "EXIT", 13, "#16a06a").setDepth(-18).setStroke("#e8fff4", 3)
    this.spots.push({ x: DOOR.x, y: DOOR.y, range: INTERACT_RANGE + 20, label: "출입문 · 거리로 나가기", open: () => { this.host.leaveClinic(); this.scene.start("City") } })
  }

  /** The desk up close, with Dr. Mira right behind it, a glowing monitor and a floating chart. */
  private addDesk(solids: Phaser.Physics.Arcade.StaticGroup) {
    const { x, feet } = DESK
    const doctor = this.add.sprite(x, feet - 30, "nc-doctor-0").setOrigin(0.5, 1).setScale(2.5).setDepth(feet - 30)
    doctor.anims.play("nc-doctor-idle", true)
    this.add.image(x, feet, "nc-clinic-desk").setOrigin(0.5, 1).setScale(2).setDepth(feet)
    addSolid(this, solids, x, feet - 18, 430, 36)
    this.add.image(x - 120, feet - 80, "nc-pc-monitor").setOrigin(0.5, 1).setScale(2).setTint(CYAN).setDepth(feet + 1)
    glowAt(this, x - 120, feet - 105, CYAN, 1.6, 1.2, 0.3, feet + 1)
    const chart = this.add.rectangle(x + 120, feet - 100, 70, 48, 0x7af0ff, 0.22).setStrokeStyle(2, 0x16a0c8, 0.95).setDepth(feet + 1)
    pulse(this, chart, 0.12, 1600, this.calm)
    this.add.image(x, feet + 64, "nc-stool").setOrigin(0.5, 1).setScale(1.6).setTint(0xaee8f0).setDepth(feet + 64)
    this.spots.push({ x, y: feet + 70, range: 140, label: "닥터 미라와 상담하기", open: () => this.host.openClinic() })
  }

  /** A body scanner whose beam sweeps slowly up and down. */
  private addScanner(solids: Phaser.Physics.Arcade.StaticGroup) {
    const x = 110, feet = 360, scale = 1.7
    this.add.image(x, feet, "nc-scanner").setOrigin(0.5, 1).setScale(scale).setDepth(feet)
    addSolid(this, solids, x, feet - 10, 100, 20)
    const beam = this.add.rectangle(x, feet - 190, 50 * scale, 5, CYAN, 0.7).setBlendMode(Phaser.BlendModes.ADD).setDepth(feet + 1)
    glowAt(this, x, feet - 100, CYAN, 2.4, 3.2, 0.14, feet - 1)
    if (!this.calm) this.tweens.add({ targets: beam, y: feet - 20, duration: 2600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
  }

  private addBed(solids: Phaser.Physics.Arcade.StaticGroup) {
    const x = 790, feet = 390
    this.add.image(x, feet, "nc-clinic-bed").setOrigin(0.5, 1).setScale(1.7).setDepth(feet)
    addSolid(this, solids, x, feet - 18, 250, 36)
    this.add.image(x + 135, feet - 6, "nc-iv").setOrigin(0.5, 1).setScale(1.6).setDepth(feet)
    glowAt(this, x + 135, feet - 105, 0x7af0ff, 0.9, 0.9, 0.35, feet + 1)
  }

  /** A turning hologram of a body at the back, with a heartbeat ring. */
  private addHoloBody(solids: Phaser.Physics.Arcade.StaticGroup) {
    const x = 840, feet = 250
    this.add.rectangle(x, feet - 2, 80, 10, 0x8a9aa8).setDepth(feet - 1)
    const body = this.add.image(x, feet - 10, "nc-holo-body").setOrigin(0.5, 1).setScale(1.7).setTint(CYAN).setAlpha(0.85).setDepth(feet)
    const ring = glowAt(this, x, feet - 110, 0xff2a8a, 0.8, 0.8, 0.5, feet + 1)
    pulse(this, ring, 0.15, 900, this.calm)
    pulse(this, body, 0.55, 2400, this.calm)
    addSolid(this, solids, x, feet - 6, 70, 16)
  }

  /** A waiting corner: chairs and plants. */
  private addWaiting(solids: Phaser.Physics.Arcade.StaticGroup) {
    for (const x of [300, 370, 440]) this.add.image(x, 500, "nc-stool").setOrigin(0.5, 1).setScale(1.5).setTint(0xaee8f0).setDepth(500)
    for (const [x, feet] of [[50, 230], [610, 505], [920, 520]] as const) {
      this.add.image(x, feet, "nc-ar-plant").setOrigin(0.5, 1).setScale(1.7).setDepth(feet)
      addSolid(this, solids, x, feet - 8, 30, 16)
    }
  }
}

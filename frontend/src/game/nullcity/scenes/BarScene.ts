import Phaser from "phaser"
import { FONT, GAME_H, GAME_W, INTERACT_RANGE, RES } from "../config"
import { NullCityHost, REGISTRY } from "../bridge"
import { addSolid } from "../city"
import { addVignette, glowAt, lowEffects, neonText } from "../fx"
import { nearestInteractable2D } from "../logic"
import { bindPause } from "../pause"
import { Walker } from "../walker"
import { Dialogue } from "../dialogue"

const WALL_H = 150
const DOOR = { x: 100, y: GAME_H - 30 }
const COUNTER = { x: GAME_W / 2, feet: 270 }
const HERO_SCALE = 1.5
const WARM = 0xffb060
const textStyle = (size: number, color = "#fff1d8"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

type Spot = { x: number; y: number; range: number; label: string; open: () => void }

/** The bartender opens with one of these as soon as the player walks in. */
const LINES = [
  "술에 취한 건 나인데,\n왜 자네가 기억을 못 하지?",
  "기록에 적혀 있다는 것과\n자네가 알고 있다는 건 전혀 다른 이야기야.",
  "오늘은 뭘 마시겠나?\n익숙한 기억? 아니면 잊어버린 기억?",
  "모르는 건 부끄러운 일이 아니야.\n안다고 착각하는 게 문제지.",
]
const BOTTLES = [0xffb060, 0x7ae8ff, 0xff7ac8, 0x9aff7a, 0xd9a0ff, 0xffd35a]

/**
 * VOID BAR, up close: the bartender stands right behind a broad counter, a wall of glowing bottles behind him,
 * tall standing tables and high stools on the floor in front. Going up to the counter hands over to the React
 * interview. Pure rule-based talk for now: no AI is involved.
 */
export class BarScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Walker
  private calm = false
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private talk!: Dialogue

  constructor() { super("Bar") }

  create() {
    this.cameras.main.setZoom(RES).centerOn(GAME_W / 2, GAME_H / 2)
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    this.calm = lowEffects()
    this.spots = []
    this.physics.world.setBounds(0, WALL_H - 20, GAME_W, GAME_H - WALL_H + 20)
    const solids = this.physics.add.staticGroup()

    this.add.tileSprite(GAME_W / 2, WALL_H + (GAME_H - WALL_H) / 2, GAME_W, GAME_H - WALL_H, "nc-bar-tfloor").setDepth(-100)
    this.add.rectangle(GAME_W / 2, WALL_H / 2, GAME_W, WALL_H, 0x2a160c).setDepth(-99)
    this.addBackBar()
    this.addCounter(solids)
    this.addStandingTables(solids)
    this.addDoor()

    this.hero = new Walker(this, DOOR.x, DOOR.y - 50 * HERO_SCALE, HERO_SCALE)
    this.physics.add.collider(this.hero.sprite, solids)

    this.prompt = this.add.text(0, 0, "", { ...textStyle(14, "#fff27a"), stroke: "#1a0e08", strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(3000).setVisible(false)
    this.add.text(16, 12, "VOID BAR  //  마스터의 가게", { ...textStyle(14, "#ffe2b0"), backgroundColor: "#1a0e08cc", padding: { x: 8, y: 5 } }).setDepth(3100)
    this.add.text(16, GAME_H - 30, "← → ↑ ↓ 이동 · 카운터에서 E: 마스터와 이야기 · 문에서 E: 거리로", { ...textStyle(12, "#ffe2b0"), backgroundColor: "#1a0e08cc", padding: { x: 8, y: 4 } }).setDepth(3100)

    this.addAtmosphere()
    if (!this.calm) addVignette(this, 1, 0.18)
    bindPause(this)
    this.talk = new Dialogue(this)
    this.time.delayedCall(450, () => this.talk.open("바텐더", 0xffb060, [LINES[Phaser.Math.Between(0, LINES.length - 1)], "자, 앉게. 이야기를 시작해 보지."], () => this.host.openInterview(), "nc-boss-0"))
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

  /** The back bar: two shelves of big glowing bottles, a neon sign, a record player. */
  private addBackBar() {
    for (const y of [60, 112]) {
      this.add.rectangle(GAME_W / 2, y + 22, GAME_W - 60, 8, 0x6a4228).setDepth(-80)
      this.add.rectangle(GAME_W / 2, y + 27, GAME_W - 60, 3, 0x1a0e08).setDepth(-80)
      for (let x = 50, i = 0; x < GAME_W - 40; x += 34, i++) {
        const color = BOTTLES[(i + y) % BOTTLES.length], tall = 30 + ((i * 7 + y) % 3) * 6
        this.add.rectangle(x, y + 18 - tall / 2, 15, tall, color, 0.92).setDepth(-79)
        this.add.rectangle(x, y + 18 - tall - 5, 5, 8, color, 0.9).setDepth(-79)
        this.add.rectangle(x - 3, y + 18 - tall / 2, 3, tall - 6, 0xffffff, 0.35).setDepth(-78)
      }
      glowAt(this, GAME_W / 2, y + 4, WARM, 12, 1.1, 0.2, -81)
    }
    neonText(this, GAME_W / 2, 20, "VOID BAR", 26, "#ffb060").setDepth(-70).setStroke("#2a1408", 5)
    glowAt(this, GAME_W / 2, 20, WARM, 5, 1.1, 0.3, -71)
  }

  private addCounter(solids: Phaser.Physics.Arcade.StaticGroup) {
    const { x, feet } = COUNTER
    const boss = this.add.sprite(x, feet - 26, "nc-boss-0").setOrigin(0.5, 1).setScale(2.5).setDepth(feet - 26)
    boss.anims.play("nc-boss-idle", true)
    this.add.image(x, feet, "nc-bar-counter").setOrigin(0.5, 1).setScale(2, 1.5).setDepth(feet)
    addSolid(this, solids, x, feet - 14, 860, 30)
    for (const dx of [-300, -150, 150, 300]) { // glasses on the counter
      this.add.rectangle(x + dx, feet - 82, 14, 20, 0xcfe8f0, 0.75).setDepth(feet + 1)
      glowAt(this, x + dx, feet - 82, 0xffd890, 0.5, 0.5, 0.45, feet + 1)
    }
    const vinyl = this.add.image(x + 370, feet - 90, "nc-vinyl").setScale(1.4).setDepth(feet + 1)
    if (!this.calm) this.tweens.add({ targets: vinyl, angle: 360, duration: 3600, repeat: -1 })
    for (const dx of [-330, -165, 0, 165, 330]) this.add.image(x + dx, feet + 58, "nc-stool").setOrigin(0.5, 1).setScale(1.5).setDepth(feet + 58)
    this.spots.push({ x, y: feet + 66, range: 150, label: "마스터와 이야기하기", open: () => this.host.openInterview() })
  }

  /** Tall standing tables with high stools down both sides of the floor. */
  private addStandingTables(solids: Phaser.Physics.Arcade.StaticGroup) {
    for (const [x, feet] of [[190, 430], [770, 430], [300, 500], [660, 500]] as const) {
      for (const dx of [-62, 62]) this.add.image(x + dx, feet, "nc-stool").setOrigin(0.5, 1).setScale(1.5).setDepth(feet)
      this.add.image(x, feet, "nc-table").setOrigin(0.5, 1).setScale(1.7).setDepth(feet + 1)
      addSolid(this, solids, x, feet - 12, 60, 20)
      glowAt(this, x, feet - 95, 0xffc070, 0.9, 0.9, 0.4, feet + 2)
    }
  }

  private addDoor() {
    this.add.image(DOOR.x, GAME_H, "nc-bar-door").setOrigin(0.5, 1).setScale(1.3).setDepth(-20)
    glowAt(this, DOOR.x, GAME_H - 50, WARM, 1.8, 1.4, 0.3, -19)
    neonText(this, DOOR.x, GAME_H - 118, "EXIT", 13, "#7aff9a").setDepth(-18).setStroke("#0a1a10", 3)
    this.spots.push({ x: DOOR.x, y: DOOR.y, range: INTERACT_RANGE + 20, label: "출입문 · 거리로 나가기", open: () => { this.host.leaveBar(); this.scene.start("City") } })
  }

  private addAtmosphere() {
    this.add.particles(0, GAME_H, "nc-dot", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, GAME_W, 1) },
      speedY: { min: -22, max: -8 }, speedX: { min: -5, max: 5 }, lifespan: 9000,
      alpha: { start: 0.45, end: 0 }, scale: { start: 1, end: 1.6 }, tint: 0xffd9a0, frequency: this.calm ? 900 : 300,
    }).setDepth(1500)
  }
}

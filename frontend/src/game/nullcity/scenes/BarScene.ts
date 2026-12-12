import Phaser from "phaser"
import { FONT, GAME_H, GAME_W, GROUND_H, GROUND_TOP, INTERACT_RANGE } from "../config"
import { NullCityHost, REGISTRY } from "../bridge"
import { addVignette, glowAt, lowEffects, neonText } from "../fx"
import { nearestInteractable } from "../logic"
import { bindPause } from "../pause"
import { Hero } from "../player"

const BAR_W = 1900
const DOOR_X = 130
const COUNTER_X = 1240
const PIANO_X = 1720
const BOSS_FEET = GROUND_TOP - 36
const WARM = 0xffb060
const textStyle = (size: number, color = "#fff1d8"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

type Spot = { x: number; range: number; label: string; open: () => void }

const GREETING = "어서 와요~ 오늘도 한 잔 할래요?"
const NEAR_COUNTER = "한 잔 하면서 면접 연습이라도 해볼까요?"
const NOTES = ["♪", "♫", "♩", "♬"]

/**
 * VOID BAR: a dim, warm jazz bar. Dark wood walls under a back bar of glowing bottles, pendant lamps, a piano
 * with notes drifting up from it, and the friendly regular's bartender behind the counter. Sitting down at the
 * counter hands over to the React interview. Pure rule-based talk for now: no AI is involved.
 */
export class BarScene extends Phaser.Scene {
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

  constructor() { super("Bar") }

  create() {
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    this.calm = lowEffects()
    this.spots = []
    this.greeted = false
    this.physics.world.setBounds(0, 0, BAR_W, GAME_H)

    this.far = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-bar-wall").setOrigin(0).setScrollFactor(0).setDepth(-28).setTint(0xcdb8a8)
    this.mid = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-bar-shelves").setOrigin(0).setScrollFactor(0).setDepth(-20)

    const ground = this.add.tileSprite(BAR_W / 2, GAME_H - GROUND_H / 2, BAR_W, GROUND_H, "nc-bar-floor")
    this.physics.add.existing(ground, true)
    this.hero = new Hero(this, 230, GROUND_TOP - 70)
    this.physics.add.collider(this.hero.sprite, ground)
    const camera = this.cameras.main
    camera.setBounds(0, 0, BAR_W, GAME_H)
    camera.startFollow(this.hero.sprite, true, 0.1, 0.1)

    this.addLamps()
    this.addDoor()
    this.addTables()
    this.addCounter()
    this.addPiano()
    this.addAtmosphere()

    this.prompt = this.add.text(0, 0, "", textStyle(14, "#fff27a")).setOrigin(0.5, 1).setDepth(20).setVisible(false).setStroke("#1a0e08", 4)
    this.bubble = this.add.text(COUNTER_X, BOSS_FEET - 110, GREETING, { ...textStyle(13, "#3a2012"), backgroundColor: "#fff1d8", padding: { x: 9, y: 6 } })
      .setOrigin(0.5, 1).setDepth(21).setVisible(false)
    this.add.text(16, 12, "VOID BAR  //  마스터의 가게", { ...textStyle(14, "#ffe2b0"), backgroundColor: "#1a0e08cc", padding: { x: 8, y: 5 } }).setScrollFactor(0).setDepth(50)
    this.add.text(16, GAME_H - 30, "← → 이동 · 카운터에서 E: 마스터와 이야기 · 왼쪽 문에서 E: 거리로", { ...textStyle(12, "#ffe2b0"), backgroundColor: "#1a0e08cc", padding: { x: 8, y: 4 } }).setScrollFactor(0).setDepth(50)

    if (!this.calm) addVignette(this, 0.8, 0.55)
    bindPause(this)
  }

  update(time: number) {
    const scroll = this.cameras.main.scrollX
    this.far.tilePositionX = scroll * 0.1
    this.mid.tilePositionX = scroll * 0.3
    this.hero.update(time, false)

    const distance = Math.abs(this.hero.x - COUNTER_X)
    if (!this.greeted && distance < 520) { this.greeted = true; this.say(GREETING, 3200) }
    if (distance < 170 && this.bubble.text !== NEAR_COUNTER) this.say(NEAR_COUNTER, 0)

    const spot = nearestInteractable(this.hero.x, this.spots)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label}`).setPosition(spot.x, GROUND_TOP - 150)
      if (this.hero.pressedUse()) spot.open()
    }
  }

  /** The bartender speaks in a small cream bubble over his head. `hold` of 0 keeps it up. */
  private say(text: string, hold: number) {
    this.hideTimer?.remove(false)
    this.bubble.setText(text).setVisible(true)
    this.hideTimer = hold > 0 ? this.time.delayedCall(hold, () => this.bubble.setVisible(false)) : undefined
  }

  private addLamps() {
    for (const x of [420, 900, 1380, 1760]) {
      this.add.rectangle(x, 30, 2, 60, 0x2a1a10).setDepth(-4)
      this.add.rectangle(x, 62, 38, 12, 0xd0a040).setDepth(-3.9)
      this.add.rectangle(x, 55, 22, 6, 0xe8c060).setDepth(-3.9)
      glowAt(this, x, 70, WARM, 1.1, 1.1, 0.7, -3.8)
      glowAt(this, x, 190, WARM, 3.6, 5.2, 0.2, -3.5)
      glowAt(this, x, GROUND_TOP, WARM, 4.4, 0.7, 0.3, -3.5)
    }
  }

  private addDoor() {
    this.add.image(DOOR_X, GROUND_TOP, "nc-bar-door").setOrigin(0.5, 1).setDepth(3)
    glowAt(this, DOOR_X, GROUND_TOP - 50, WARM, 1.6, 2, 0.3, 2)
    neonText(this, DOOR_X, GROUND_TOP - 100, "EXIT", 13, "#7aff9a").setDepth(3).setStroke("#0a1a10", 3)
    this.spots.push({ x: DOOR_X, range: INTERACT_RANGE, label: "출입문 · 거리로 나가기", open: () => { this.host.leaveBar(); this.scene.start("City") } })
  }

  private addTables() {
    for (const x of [470, 800]) {
      for (const dx of [-62, 62]) this.add.image(x + dx, GROUND_TOP, "nc-stool").setOrigin(0.5, 1).setDepth(2)
      this.add.image(x, GROUND_TOP, "nc-table").setOrigin(0.5, 1).setDepth(2.2)
      glowAt(this, x, GROUND_TOP - 62, 0xffc070, 0.5, 0.5, 0.55, 2.4)
    }
  }

  private addCounter() {
    this.add.rectangle(COUNTER_X, GROUND_TOP - 18, 470, 36, 0x24140c).setDepth(1.8)
    const boss = this.add.sprite(COUNTER_X, BOSS_FEET, "nc-boss-0").setOrigin(0.5, 1).setScale(1.25).setDepth(3)
    boss.anims.play("nc-boss-idle", true)
    this.add.image(COUNTER_X, GROUND_TOP, "nc-bar-counter").setOrigin(0.5, 1).setDepth(4)
    neonText(this, COUNTER_X, 78, "VOID BAR", 34, "#ffb060").setDepth(-2.5).setAngle(-1.5).setStroke("#2a1408", 5)
    glowAt(this, COUNTER_X, 78, WARM, 5.2, 1.2, 0.35, -3)
    for (const dx of [-150, -40, 90, 180]) {
      this.add.rectangle(COUNTER_X + dx, GROUND_TOP - 70, 9, 12, 0xcfe8f0, 0.75).setDepth(4.1)
      glowAt(this, COUNTER_X + dx, GROUND_TOP - 70, 0xffd890, 0.4, 0.4, 0.45, 4.05)
    }
    const vinyl = this.add.image(COUNTER_X - 200, GROUND_TOP - 78, "nc-vinyl").setDepth(4.1).setScale(1.1)
    if (!this.calm) this.tweens.add({ targets: vinyl, angle: 360, duration: 3600, repeat: -1 })
    for (const dx of [-120, 0, 120]) this.add.image(COUNTER_X + dx, GROUND_TOP, "nc-stool").setOrigin(0.5, 1).setDepth(4.6)
    this.spots.push({ x: COUNTER_X, range: 130, label: "마스터와 이야기하기", open: () => this.host.openInterview() })
  }

  private addPiano() {
    this.add.image(PIANO_X, GROUND_TOP, "nc-piano").setOrigin(0.5, 1).setScale(1.4).setDepth(2)
    this.add.image(PIANO_X + 8, GROUND_TOP, "nc-stool").setOrigin(0.5, 1).setDepth(2.4).setTint(0x704030)
    glowAt(this, PIANO_X, GROUND_TOP - 70, WARM, 3.4, 3, 0.25, 1)
    if (this.calm) return
    // notes drifting up from the piano, a couple at a time
    this.time.addEvent({
      delay: 1700, loop: true,
      callback: () => {
        const note = this.add.text(PIANO_X + Phaser.Math.Between(-50, 50), GROUND_TOP - 120, NOTES[Phaser.Math.Between(0, NOTES.length - 1)], textStyle(22, "#ffd890")).setDepth(6).setAlpha(0.9)
        this.tweens.add({
          targets: note, y: note.y - 140, x: note.x + Phaser.Math.Between(-30, 30), alpha: 0, duration: 3200, ease: "Sine.easeOut",
          onComplete: () => note.destroy(),
        })
      },
    })
  }

  /** Slow warm dust drifting through the lamplight. */
  private addAtmosphere() {
    this.add.particles(0, GAME_H, "nc-dot", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, GAME_W, 1) },
      speedY: { min: -22, max: -8 }, speedX: { min: -5, max: 5 }, lifespan: 9000,
      alpha: { start: 0.45, end: 0 }, scale: { start: 1, end: 1.6 }, tint: 0xffd9a0,
      frequency: this.calm ? 900 : 300,
    }).setScrollFactor(0).setDepth(30)
  }
}

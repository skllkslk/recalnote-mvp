import Phaser from "phaser"
import { COLOR, FONT, GAME_H, GAME_W, INTERACT_RANGE, RES } from "../config"
import { DiveView, NullCityHost, REGISTRY } from "../bridge"
import { addSolid } from "../city"
import { formatElapsed } from "../dive"
import { addVignette, glowAt, lowEffects, neonText, pulse } from "../fx"
import { nearestInteractable2D, truncateTitle } from "../logic"
import { bindPause } from "../pause"
import { Walker } from "../walker"
import { CABINET_NEON } from "../gameMachines"

const ALARM = 0xff3a5a
const STABLE = 0x22e8ff
const GOLD = 0xffd35a
const INK = "#0b1a2a"
const WALL_H = 130
const DOOR = { x: GAME_W / 2, y: GAME_H - 30 }
const textStyle = (size: number, color = "#e6edff"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

type Spot = { x: number; y: number; range: number; label: () => string; open: () => void }
type Machine = {
  x: number; feet: number
  pad: Phaser.GameObjects.Graphics
  halo: Phaser.GameObjects.Image
  label: Phaser.GameObjects.Text
  status: Phaser.GameObjects.Text
  lamp: Phaser.GameObjects.Image
}

/** Where the three memory claw machines stand, in the middle of the hall. */
const MEMORY_SLOTS = [{ x: 330, feet: 330 }, { x: 480, feet: 300 }, { x: 630, feet: 330 }]

/**
 * Inside the arcade, seen from above: a dark tiled hall under neon trim, dance machines and a prize shelf along
 * the back wall, upright cabinets on the right, roulette tables on the left, and three big claw machines in the
 * middle. Each claw machine holds one record the player chose to recall: red and damaged until it is stabilised,
 * then cyan and calm. Interacting with one hands over to the React recall form. Nothing here strobes.
 */
export class MemoryScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Walker
  private calm = false
  private machines: Machine[] = []
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private hud!: Phaser.GameObjects.Text
  private doorGlow!: Phaser.GameObjects.Image
  private view!: DiveView
  private clawHeads: { head: Phaser.GameObjects.Image; cable: Phaser.GameObjects.Rectangle; topY: number }[] = []
  /** Which machines were already stable at the last refresh, so a jackpot fires only on the change. */
  private wasRestored: boolean[] = []

  constructor() { super("Memory") }

  create() {
    this.cameras.main.setZoom(RES).centerOn(GAME_W / 2, GAME_H / 2)
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    const view = this.registry.get(REGISTRY.dive) as DiveView | null
    if (!view) { this.scene.start("City"); return }
    this.view = view
    this.calm = lowEffects()
    this.machines = []
    this.spots = []
    this.clawHeads = []
    this.wasRestored = view.shards.map(shard => shard.restored)
    this.physics.world.setBounds(0, WALL_H - 10, GAME_W, GAME_H - WALL_H + 10)
    const solids = this.physics.add.staticGroup()

    this.add.tileSprite(GAME_W / 2, WALL_H + (GAME_H - WALL_H) / 2, GAME_W, GAME_H - WALL_H, "nc-ar-floor").setDepth(-100)
    this.add.tileSprite(GAME_W / 2, WALL_H / 2, GAME_W, WALL_H, "nc-ar-wall").setDepth(-99)
    this.addWallDressing(solids)
    this.addRightCabinets(solids)
    this.addLeftSide(solids)
    this.addBottom(solids)
    this.view.shards.forEach((shard, index) => this.addMemoryMachine(solids, index, shard.title))
    this.addDoor()

    this.hero = new Walker(this, DOOR.x, DOOR.y - 60)
    this.physics.add.collider(this.hero.sprite, solids)

    this.prompt = this.add.text(0, 0, "", { ...textStyle(14, "#fff27a"), stroke: INK, strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(3000).setVisible(false)
    this.hud = this.add.text(16, 12, "", { ...textStyle(14, "#ffffff"), backgroundColor: "#14305ad9", padding: { x: 8, y: 5 } }).setDepth(3100)
    this.add.text(16, GAME_H - 30, "← → ↑ ↓ 이동 · 빛나는 클로 머신(◇)에 다가가 E · 모두 안정화하면 출구가 빛납니다", { ...textStyle(12, "#ffffff"), backgroundColor: "#14305ad9", padding: { x: 8, y: 4 } }).setDepth(3100)
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshHud() })
    if (!this.calm) addVignette(this, 0.95, 0.06)
    this.refresh()

    const onDive = (_parent: unknown, value: DiveView | null) => {
      if (!value) { this.scene.start("City"); return }
      this.view = value
      this.refresh()
    }
    this.registry.events.on(`changedata-${REGISTRY.dive}`, onDive)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.registry.events.off(`changedata-${REGISTRY.dive}`, onDive))
    bindPause(this)
  }

  update() {
    this.hero.update(false)
    for (const claw of this.clawHeads) {
      const length = Math.max(4, claw.head.y - claw.topY)
      claw.cable.setPosition(claw.head.x, claw.topY + length / 2).setSize(2, length)
    }
    const spot = nearestInteractable2D(this.hero.x, this.hero.feetY, this.spots)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label()}`).setPosition(this.hero.x, this.hero.feetY - 84)
      if (this.hero.pressedUse()) spot.open()
    }
  }

  /** A machine sprite standing on `feet`, with a foot-box collider so the player walks around it. */
  private machine(solids: Phaser.Physics.Arcade.StaticGroup, key: string, x: number, feet: number, scale: number, footW: number) {
    const image = this.add.image(x, feet, key).setOrigin(0.5, 1).setScale(scale).setDepth(feet)
    addSolid(this, solids, x, feet - 7, footW, 14)
    return image
  }

  private sign(x: number, y: number, text: string, color: string, size = 16) {
    neonText(this, x, y, text, size, color).setStroke(INK, 4).setDepth(-50)
    glowAt(this, x, y, Phaser.Display.Color.HexStringToColor(color).color, text.length / 3, 0.7, 0.16, -51)
  }

  /** Dance machines and the vending row against the back wall. */
  private addWallDressing(solids: Phaser.Physics.Arcade.StaticGroup) {
    const feet = WALL_H + 6
    for (const x of [150, 260]) {
      this.machine(solids, "nc-dance", x, feet, 0.95, 80)
      for (const [dx, dy, color] of [[-4, -52, 0xff2a8a], [-38, -24, 0x22e8ff], [30, -24, 0xffb02e], [-4, -24, 0x4aff9a]] as const) {
        pulse(this, glowAt(this, x + dx, feet + dy, color, 0.6, 0.6, 0.35, feet + 1), 0.08, 700 + dx * 9 + 700, this.calm)
      }
    }
    this.sign(205, 28, "DANCE  DANCE", "#b060ff")
    this.sign(GAME_W / 2 + 30, 30, "ARCADE  ゲームセンター", "#22e8ff", 22)
    for (const [i, x] of [690, 745].entries()) this.machine(solids, "nc-vending2", x, feet, 0.95, 38).setTint(i ? 0x9ad0ff : 0xffffff)
    this.machine(solids, "nc-photobooth", 820, feet, 0.9, 54)
    this.machine(solids, "nc-photobooth", 890, feet, 0.9, 54).setTint(0xffa0d0)
    this.sign(855, 28, "PHOTO", "#ff2a8a", 14)
    const counterX = 500
    this.add.image(counterX, feet + 6, "nc-ar-counter").setOrigin(0.5, 1).setDepth(feet + 6).setScale(0.85)
    addSolid(this, solids, counterX, feet - 14, 180, 18)
  }

  /** Two rows of upright cabinets on the right, a stool in front of each. */
  private addRightCabinets(solids: Phaser.Physics.Arcade.StaticGroup) {
    const lights: Phaser.GameObjects.Image[] = []
    for (const [row, feet] of [250, 380].entries()) {
      for (let i = 0; i < 4; i++) {
        const x = 735 + i * 60
        this.machine(solids, `nc-arcade-${(i + row * 2) % 4}`, x, feet, 0.78, 48)
        lights.push(this.add.image(x, feet, `nc-pachi-lights-${i % 3}`).setOrigin(0.5, 1).setScale(0.78).setDepth(feet + 0.1))
        this.add.image(x, feet + 22, "nc-ar-stool").setDepth(feet + 22)
        glowAt(this, x, feet - 44, CABINET_NEON[i % CABINET_NEON.length], 0.9, 0.9, 0.2, feet - 1)
      }
    }
    if (this.calm) return
    let tick = 0
    this.time.addEvent({ delay: 600, loop: true, callback: () => { tick++; lights.forEach((light, i) => light.setTexture(`nc-pachi-lights-${(tick + i) % 3}`)) } })
  }

  /** Roulette tables and a plant corner on the left. */
  private addLeftSide(solids: Phaser.Physics.Arcade.StaticGroup) {
    for (const feet of [300, 400]) {
      this.machine(solids, "nc-roulette-table", 120, feet, 0.85, 120)
      glowAt(this, 120, feet - 40, 0xffd23a, 1.4, 0.5, 0.18, feet + 1)
      for (const x of [58, 182]) this.add.image(x, feet - 4, "nc-ar-stool").setDepth(feet - 4)
    }
    this.sign(120, 210, "ROULETTE", "#22e8ff", 13)
    for (const [x, feet] of [[40, 200], [40, 470]] as const) this.machine(solids, "nc-ar-plant", x, feet, 1.2, 20)
  }

  private addBottom(solids: Phaser.Physics.Arcade.StaticGroup) {
    this.machine(solids, "nc-airhockey", 760, 490, 0.85, 110)
    const puck = this.add.image(720, 462, "nc-puck").setDepth(491)
    if (!this.calm) this.tweens.add({ targets: puck, x: 800, duration: 1500, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
    this.machine(solids, "nc-basketball", 890, 500, 0.8, 60)
    this.machine(solids, "nc-ar-plant", 640, 505, 1.1, 20)
    this.machine(solids, "nc-ar-plant", 320, 505, 1.1, 20)
    this.machine(solids, "nc-console", 150, 505, 0.8, 70).setTint(0x7ab8ff)
  }

  /** One big claw machine per memory the player chose to recall. */
  private addMemoryMachine(solids: Phaser.Physics.Arcade.StaticGroup, index: number, title: string) {
    const { x, feet } = MEMORY_SLOTS[Math.min(index, MEMORY_SLOTS.length - 1)]
    const scale = 1.05
    const pad = this.add.graphics().setDepth(-90)
    const halo = glowAt(this, x, feet - 60, ALARM, 2.4, 3, 0.3, feet - 1)
    const body = this.add.image(x, feet, `nc-claw-machine-${index % 3}`).setOrigin(0.5, 1).setScale(scale).setDepth(feet)
    addSolid(this, solids, x, feet - 8, 66, 16)
    const topY = feet - 124 * scale + 22 * scale
    const cable = this.add.rectangle(x, topY, 2, 4, 0x9aa4b8).setDepth(feet + 0.1)
    const head = this.add.image(x, topY + 8, "nc-claw-head").setOrigin(0.5, 0).setScale(0.95).setDepth(feet + 0.2)
    this.clawHeads.push({ head, cable, topY })
    if (!this.calm) this.wanderClaw(head, x, topY + 8, 20, 26, index * 900)
    const lamp = glowAt(this, x, feet - 124 * scale - 6, ALARM, 0.5, 0.5, 0.9, feet + 2)
    const label = neonText(this, x, feet - 124 * scale - 22, truncateTitle(title, 22), 12, "#ff7ac8").setStroke(INK, 4).setDepth(feet + 3)
    const status = this.add.text(x, feet + 14, "", textStyle(11, "#e6edff")).setOrigin(0.5, 0).setDepth(feet + 3).setStroke(INK, 3)
    void body
    this.machines.push({ x, feet, pad, halo, label, status, lamp })
    this.spots.push({
      x, y: feet + 26, range: INTERACT_RANGE + 10,
      label: () => this.view.shards[index]?.restored ? "안정화된 기억" : "기억 안정화 시작",
      open: () => { if (!this.view.shards[index]?.restored) this.host.interactShard(index) },
    })
  }

  private wanderClaw(head: Phaser.GameObjects.Image, centerX: number, topY: number, halfWidth: number, drop: number, delay: number) {
    const cycle = () => {
      this.tweens.add({
        targets: head, x: centerX + Phaser.Math.Between(-halfWidth, halfWidth), duration: Phaser.Math.Between(1400, 2200), ease: "Sine.easeInOut",
        onComplete: () => this.tweens.add({
          targets: head, y: topY + drop, duration: 900, ease: "Sine.easeIn", yoyo: true, hold: 400,
          onComplete: () => this.time.delayedCall(Phaser.Math.Between(600, 1600), cycle),
        }),
      })
    }
    this.time.delayedCall(delay, cycle)
  }

  private addDoor() {
    this.add.image(DOOR.x, GAME_H, "nc-gate").setOrigin(0.5, 1).setTint(GOLD).setDepth(-18)
    this.doorGlow = glowAt(this, DOOR.x, GAME_H - 36, GOLD, 1.8, 1.2, 0.12, -17)
    neonText(this, DOOR.x, GAME_H - 96, "EXIT", 13, "#6aff9a").setDepth(-16)
    this.spots.push({
      x: DOOR.x, y: DOOR.y, range: INTERACT_RANGE + 20,
      label: () => this.allRestored() ? "오락실 나가기 · 모두 안정화 완료" : "오락실 나가기 (기억 안정화 중단)",
      open: () => this.host.leaveDive(),
    })
  }

  /** A jigsaw-piece slot on the floor in front of each machine: an empty red outline until the memory is stable, then filled in. */
  private drawPad(machine: Machine, restored: boolean) {
    const g = machine.pad.clear()
    const cx = machine.x, cy = machine.feet + 52, w = 96, h = 60
    const color = restored ? STABLE : ALARM
    g.fillStyle(color, restored ? 0.55 : 0.14)
    g.lineStyle(3, restored ? 0xffffff : color, restored ? 0.9 : 0.85)
    g.fillRect(cx - w / 2, cy - h / 2, w, h); g.strokeRect(cx - w / 2, cy - h / 2, w, h)
    for (const [kx, ky] of [[cx, cy - h / 2], [cx + w / 2, cy]] as const) { g.fillCircle(kx, ky, 11); g.strokeCircle(kx, ky, 11) } // knobs
    g.lineStyle(3, color, 0.85); g.strokeCircle(cx - w / 2, cy, 11) // notch on the left: where the neighbouring piece fits
  }

  /** The reward for stabilising a memory: a burst of gold balls and a jackpot banner over the machine. */
  private jackpot(machine: Machine) {
    if (this.calm) return
    const burst = this.add.particles(machine.x, machine.feet - 90, "nc-dot", {
      speed: { min: 120, max: 280 }, angle: { min: 200, max: 340 }, gravityY: 520, lifespan: 1300,
      scale: { start: 2.2, end: 1 }, tint: [GOLD, 0xffffff, 0xff7ad9, 0x22e8ff], emitting: false,
    }).setDepth(3000)
    burst.explode(36)
    this.time.delayedCall(1600, () => burst.destroy())
    const banner = neonText(this, machine.x, machine.feet - 170, "大当たり!  JACKPOT", 20, "#ffd35a").setDepth(3001).setStroke(INK, 5)
    this.tweens.add({ targets: banner, y: banner.y - 30, alpha: 0, duration: 1700, ease: "Cubic.easeOut", onComplete: () => banner.destroy() })
  }

  /** Re-skins the claw machines and the exit from the latest dive state: soft red, or calm cyan. */
  private refresh() {
    this.view.shards.forEach((state, index) => {
      const machine = this.machines[index]
      if (!machine) return
      for (const target of [machine.halo, machine.lamp]) this.tweens.killTweensOf(target)
      const justStabilised = state.restored && this.wasRestored[index] === false
      this.wasRestored[index] = state.restored
      if (justStabilised) this.jackpot(machine)
      this.drawPad(machine, state.restored)
      if (state.restored) {
        machine.halo.setTint(STABLE).setAlpha(0.4)
        machine.lamp.setTint(0x6aff9a).setAlpha(0.9)
        machine.label.setColor("#ffd35a").setText(`✓ ${truncateTitle(state.title, 20)}`)
        machine.status.setColor("#6aff9a").setText("STABLE · 안정")
        pulse(this, machine.halo, 0.25, 2200, this.calm)
      } else {
        machine.halo.setTint(ALARM).setAlpha(0.3)
        machine.lamp.setTint(ALARM).setAlpha(0.9)
        machine.label.setColor("#ff7ac8").setText(`◇ ${truncateTitle(state.title, 20)}`)
        machine.status.setColor("#ff7a90").setText("DAMAGED · 손상")
        pulse(this, machine.lamp, 0.45, 1400, this.calm)
      }
    })
    this.doorGlow.setAlpha(this.allRestored() ? 0.7 : 0.12)
    this.refreshHud()
  }

  private allRestored(): boolean {
    return this.view.shards.length > 0 && this.view.shards.every(shard => shard.restored)
  }

  private refreshHud() {
    const done = this.view.shards.filter(shard => shard.restored).length
    this.hud.setText(`ARCADE MEMORY PUZZLE  //  ${this.view.topic}\n퍼즐 조각 ${done}/${this.view.shards.length} 맞춤  ·  경과 ${formatElapsed(Date.now() - this.view.startedAt)} / 권장 15분`)
  }
}

import Phaser from "phaser"
import { FONT, GAME_H, GAME_W, GROUND_H, GROUND_TOP, INTERACT_RANGE } from "../config"
import { DiveView, NullCityHost, REGISTRY } from "../bridge"
import { formatElapsed } from "../dive"
import { addScreenFx, glowAt, lowEffects, neonText, pulse } from "../fx"
import { nearestInteractable, truncateTitle } from "../logic"
import { bindPause } from "../pause"
import { Hero } from "../player"
import { oneWay } from "../pccafe"

const MEMORY_W = 3000
const GATE_OUT_X = 150
const GATE_DONE_X = MEMORY_W - 250
const LAB_SKY = 0x1f7a80
const LAB_SKY_DONE = 0x4aa89a
const ALARM = 0xff3a5a
const STABLE = 0xffd35a
const textStyle = (size: number, color = "#e6edff"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

/** `stand` is the y a hero standing on that spot's floor would have; capsules on upper floors need the climb. */
type Spot = { x: number; promptY: number; range: number; label: () => string; open: () => void; stand?: number }

/**
 * The climb: stepping platforms up to one capsule floor per memory. Every step is at most 70px up and 70px
 * across, well inside a normal jump (about 112px high), so the upper floors are reached by hopping.
 */
const HOPS: [number, number][] = [[480, 60], [640, 100], [1040, 150], [1190, 175], [1330, 190], [1690, 215], [1830, 230], [1970, 235]]
const FLOORS: [number, number][] = [[850, 130], [1500, 200], [2150, 240]]
const FLOOR_TINT = 0x5aa0a8
type Pod = {
  baseX: number
  midY: number
  shard: Phaser.GameObjects.Image
  liquid: Phaser.GameObjects.Rectangle
  halo: Phaser.GameObjects.Image
  glass: Phaser.GameObjects.Image
  lamp: Phaser.GameObjects.Image
  status: Phaser.GameObjects.Text
  label: Phaser.GameObjects.Text
  bubbles: Phaser.GameObjects.Particles.ParticleEmitter
}

/**
 * Inside the memory incubator: a lab of glass capsules. Each capsule holds one record the player chose to
 * recall, damaged and agitated (red light, churning bubbles) until it is stabilised, when the liquid settles
 * to a calm gold. Interacting with a capsule hands over to the React recall form.
 */
export class MemoryScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Hero
  private calm = false
  private sky!: Phaser.GameObjects.Image
  private far!: Phaser.GameObjects.TileSprite
  private mid!: Phaser.GameObjects.TileSprite
  private pods: Pod[] = []
  private platforms!: Phaser.Physics.Arcade.StaticGroup
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private hud!: Phaser.GameObjects.Text
  private gateGlow!: Phaser.GameObjects.Image
  private view!: DiveView

  constructor() { super("Memory") }

  create() {
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    const view = this.registry.get(REGISTRY.dive) as DiveView | null
    if (!view) { this.scene.start("City"); return }
    this.view = view
    this.calm = lowEffects()
    this.pods = []
    this.spots = []
    this.physics.world.setBounds(0, 0, MEMORY_W, GAME_H)

    this.sky = this.add.image(0, 0, "nc-sky").setOrigin(0).setDisplaySize(GAME_W, GAME_H).setScrollFactor(0).setDepth(-30).setTint(LAB_SKY)
    this.far = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-lab-far").setOrigin(0).setScrollFactor(0).setDepth(-28)
    this.mid = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-lab-mid").setOrigin(0).setScrollFactor(0).setDepth(-20)
    this.addMonitors()
    this.addAmbientBubbles()

    const ground = this.add.tileSprite(MEMORY_W / 2, GAME_H - GROUND_H / 2, MEMORY_W, GROUND_H, "nc-ground").setTint(0x3d7a80)
    this.physics.add.existing(ground, true)
    const platforms = this.physics.add.staticGroup()
    for (const [x, level] of HOPS) oneWay(platforms, x, GROUND_TOP - level + 7, "nc-desk").setTint(FLOOR_TINT).setDepth(3)
    this.hero = new Hero(this, 260, GROUND_TOP - 70)
    this.physics.add.collider(this.hero.sprite, ground)
    this.physics.add.collider(this.hero.sprite, platforms)
    this.platforms = platforms

    const camera = this.cameras.main
    camera.setBounds(0, 0, MEMORY_W, GAME_H)
    camera.startFollow(this.hero.sprite, true, 0.1, 0.1)

    this.addGates()
    this.view.shards.forEach((shard, index) => this.addPod(index, shard.title))

    this.prompt = this.add.text(0, 0, "", textStyle(14, "#d9ff57")).setOrigin(0.5, 1).setDepth(20).setVisible(false)
    this.hud = this.add.text(16, 12, "", textStyle(14, "#d9ff57")).setScrollFactor(0).setDepth(50)
    this.add.text(16, GAME_H - 28, "배양 캡슐 속 손상된 기억(◇)에 다가가 E · 모두 안정화하면 오른쪽 문이 열립니다", textStyle(12, "#a6d8d0")).setScrollFactor(0).setDepth(50)
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshHud() })
    this.time.addEvent({ delay: 4200, loop: true, callback: () => this.flicker() })

    addScreenFx(this, this.calm)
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

  update(time: number) {
    const scroll = this.cameras.main.scrollX
    this.far.tilePositionX = scroll * 0.1
    this.mid.tilePositionX = scroll * 0.3
    this.hero.update(time, false)

    // Agitated (unstabilised) specimens tremble inside their capsules.
    this.pods.forEach((pod, index) => {
      if (this.view.shards[index]?.restored) return
      pod.shard.x = pod.baseX + (Math.random() < 0.18 ? Phaser.Math.Between(-3, 3) : 0)
    })

    const heroY = this.hero.sprite.y
    const reachable = this.spots.filter(item => item.stand === undefined || Math.abs(heroY - item.stand) < 56)
    const spot = nearestInteractable(this.hero.x, reachable)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label()}`).setPosition(spot.x, spot.promptY)
      if (this.hero.pressedUse()) spot.open()
    }
  }

  /** Banks of monitors along the lab wall, like rows of PC stations, each flickering on its own. */
  private addMonitors() {
    const tints = [0x2fe0b8, 0x22e8ff, 0x6aff9a, 0x2fe0b8]
    for (const x of [420, 1180, 1940, 2700]) {
      glowAt(this, x + 60, 215, 0x2fe0b8, 3.2, 1.8, 0.18, -6).setScrollFactor(0.6)
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const tint = tints[(row + col) % tints.length]
          const monitor = this.add.image(x + col * 62, 190 + row * 50, "nc-pc-monitor").setScale(1.7).setTint(tint).setScrollFactor(0.6).setDepth(-5)
          pulse(this, monitor, 0.4, 480 + ((x + row * 71 + col * 133) % 700), this.calm)
        }
      }
    }
  }

  private addAmbientBubbles() {
    this.add.particles(0, GAME_H, "nc-bubble", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, GAME_W, 1) },
      speedY: { min: -40, max: -14 }, speedX: { min: -6, max: 6 }, lifespan: 7000,
      alpha: { start: 0.5, end: 0 }, scale: { start: 0.6, end: 1.4 },
      frequency: this.calm ? 600 : 220, blendMode: "ADD",
    }).setScrollFactor(0).setDepth(30)
  }

  private addGates() {
    this.add.image(GATE_OUT_X, GROUND_TOP, "nc-gate").setOrigin(0.5, 1).setTint(0x5a8a90).setDepth(3)
    glowAt(this, GATE_OUT_X, GROUND_TOP - 40, 0x5a8a90, 1.2, 1.6, 0.3, 2)
    this.spots.push({ x: GATE_OUT_X, promptY: GROUND_TOP - 90, range: INTERACT_RANGE, label: () => "배양 중단 · 도시로", open: () => this.host.leaveDive() })

    this.add.image(GATE_DONE_X, GROUND_TOP, "nc-gate").setOrigin(0.5, 1).setTint(STABLE).setDepth(3)
    this.gateGlow = glowAt(this, GATE_DONE_X, GROUND_TOP - 40, STABLE, 1.6, 2, 0.12, 2)
    this.spots.push({
      x: GATE_DONE_X, promptY: GROUND_TOP - 90, range: INTERACT_RANGE,
      label: () => this.allRestored() ? "배양 완료 · 도시로 돌아가기" : "잠긴 문 — 캡슐을 모두 안정화하세요",
      open: () => { if (this.allRestored()) this.host.leaveDive() },
    })
  }

  /** One glass capsule on a pedestal standing on its own upper floor, with the damaged memory inside. */
  private addPod(index: number, title: string) {
    const [x, level] = FLOORS[Math.min(index, FLOORS.length - 1)]
    const top = GROUND_TOP - level
    const midY = top - 96
    // the floor under the capsule: two desks side by side, one-way like the steps
    for (const dx of [-48, 48]) oneWay(this.platforms, x + dx, top + 7, "nc-desk").setTint(FLOOR_TINT).setDepth(3)
    const liquid = this.add.rectangle(x, midY, 64, 112, ALARM, 0.22).setBlendMode(Phaser.BlendModes.ADD).setDepth(3)
    const halo = glowAt(this, x, midY, ALARM, 2.2, 2.6, 0.45, 2)
    const bubbles = this.add.particles(x - 26, top - 34, "nc-bubble", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, 52, 1) },
      speedY: { min: -70, max: -36 }, lifespan: 1900, alpha: { start: 0.75, end: 0 }, scale: { start: 0.6, end: 1.2 },
      frequency: this.calm ? 420 : 150, blendMode: "ADD",
    }).setDepth(3)
    const shard = this.add.image(x, midY, "nc-shard").setScale(2).setDepth(4)
    const glass = this.add.image(x, top - 96, "nc-pod-glass").setDepth(5)
    this.add.image(x, top, "nc-pod-base").setOrigin(0.5, 1).setDepth(5)
    this.add.image(x, top - 162, "nc-pod-cap").setOrigin(0.5, 1).setDepth(5)
    const lamp = glowAt(this, x, top - 168, ALARM, 0.5, 0.5, 0.9, 6)
    const status = this.add.text(x, top - 6, "", textStyle(11, "#e6edff")).setOrigin(0.5, 1).setDepth(6)
    const label = neonText(this, x, top - 196, truncateTitle(title, 26), 14, "#ff7ac8").setDepth(6)
    this.pods.push({ baseX: x, midY, shard, liquid, halo, glass, lamp, status, label, bubbles })
    this.spots.push({
      x, promptY: top - 218, range: INTERACT_RANGE + 16, stand: top - 33,
      label: () => this.view.shards[index]?.restored ? "안정화된 기억" : "기억 안정화 시작",
      open: () => { if (!this.view.shards[index]?.restored) this.host.interactShard(index) },
    })
  }

  /** Re-skins capsules and the exit gate from the latest dive state: alarm red and churning, or calm gold. */
  private refresh() {
    this.view.shards.forEach((state, index) => {
      const pod = this.pods[index]
      if (!pod) return
      for (const target of [pod.shard, pod.halo, pod.lamp]) this.tweens.killTweensOf(target)
      pod.shard.setPosition(pod.baseX, pod.midY)
      if (state.restored) {
        pod.shard.setTint(STABLE)
        pod.liquid.setFillStyle(STABLE, 0.18)
        pod.halo.setTint(STABLE).setAlpha(0.55)
        pod.glass.setTint(0xb8ffe6)
        pod.lamp.setTint(0x6aff9a).setAlpha(0.9)
        pod.label.setColor("#ffd35a").setText(`✓ ${truncateTitle(state.title, 24)}`)
        pod.status.setColor("#6aff9a").setText("STABLE · 안정")
        pod.bubbles.setFrequency(this.calm ? 900 : 520)
        if (!this.calm) this.tweens.add({ targets: pod.shard, y: pod.midY - 8, duration: 1800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
        pulse(this, pod.halo, 0.35, 1600, this.calm)
      } else {
        pod.shard.setTint(0xff4a78)
        pod.liquid.setFillStyle(ALARM, 0.22)
        pod.halo.setTint(ALARM).setAlpha(0.45)
        pod.glass.setTint(0xff9ab0)
        pod.lamp.setTint(ALARM).setAlpha(0.9)
        pod.label.setColor("#ff7ac8").setText(`◇ ${truncateTitle(state.title, 24)}`)
        pod.status.setColor("#ff7a90").setText("DAMAGED · 손상")
        pod.bubbles.setFrequency(this.calm ? 420 : 150)
        pulse(this, pod.lamp, 0.1, 380, this.calm)
      }
    })
    this.gateGlow.setAlpha(this.allRestored() ? 0.7 : 0.12)
    this.sky.setTint(this.allRestored() ? LAB_SKY_DONE : LAB_SKY)
    this.refreshHud()
  }

  private allRestored(): boolean {
    return this.view.shards.length > 0 && this.view.shards.every(shard => shard.restored)
  }

  private refreshHud() {
    const done = this.view.shards.filter(shard => shard.restored).length
    this.hud.setText(`MEMORY INCUBATOR  //  ${this.view.topic}\n안정화 ${done}/${this.view.shards.length}  ·  경과 ${formatElapsed(Date.now() - this.view.startedAt)} / 권장 15분`)
  }

  /** Power flicker while any capsule is still damaged. */
  private flicker() {
    if (this.calm || this.allRestored()) return
    this.cameras.main.shake(120, 0.0025)
    this.sky.setTint(0x0a2a30)
    this.time.delayedCall(90, () => this.sky.setTint(this.allRestored() ? LAB_SKY_DONE : LAB_SKY))
  }
}

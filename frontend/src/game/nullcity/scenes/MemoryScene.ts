import Phaser from "phaser"
import { FONT, GAME_H, GAME_W, GROUND_H, GROUND_TOP, INTERACT_RANGE } from "../config"
import { DiveView, NullCityHost, REGISTRY } from "../bridge"
import { formatElapsed } from "../dive"
import { glowAt, lowEffects, neonText, pulse } from "../fx"
import { climbPath, nearestInteractable, truncateTitle } from "../logic"
import { bindPause } from "../pause"
import { Hero } from "../player"
import { oneWay } from "../pccafe"

const MEMORY_W = 3000
const GATE_OUT_X = 150
const GATE_DONE_X = MEMORY_W - 250
const WALL_DAMAGED = 0xe4ecf2
const WALL_STABLE = 0xffffff
const ALARM = 0xff3a5a
const LIQUID_STABLE = 0x22e8ff
const HELIX_STABLE = 0xb8ff6a
const HELIX_DAMAGED = 0xff5a8a
const GOLD = 0xffd35a
const INK = "#0b1a2a"
const textStyle = (size: number, color = "#e6edff"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

/** `stand` is the y a hero standing on that spot's floor would have; capsules on upper floors need the climb. */
type Spot = { x: number; promptY: number; range: number; label: () => string; open: () => void; stand?: number }

/** Capsules are drawn this many times larger than their textures, so each one towers over the player. */
const POD_SCALE = 1.3
/** Full capsule height: pedestal + glass + cap (30 + 132 + 26 texture pixels). */
const POD_HEIGHT = 188 * POD_SCALE
/**
 * One floor per memory. The route up (stepping slabs between the street and each floor) comes from
 * `climbPath`, so every step is a safe jump no matter where the floors are. Floors stay low enough that the
 * tallest capsule still fits on screen.
 */
const FLOORS = [{ x: 850, level: 80 }, { x: 1500, level: 130 }, { x: 2150, level: 180 }]

/**
 * Parlour furniture is parallax scenery (scroll factor 0.6), so it must sit inside the stretch of world that
 * can ever be on screen: x in [0, 960 + 0.6 * the furthest camera scroll], about 0 to 2180.
 */
const PARALLAX = 0.6
const CABINET_COLUMNS = [60, 740, 1450]
const CABINET_SPACING = 118
const CABINET_SCALE = 1.75

type Pod = {
  baseX: number
  midY: number
  helix: Phaser.GameObjects.TileSprite
  liquid: Phaser.GameObjects.Rectangle
  halo: Phaser.GameObjects.Image
  glass: Phaser.GameObjects.Image
  lamp: Phaser.GameObjects.Image
  status: Phaser.GameObjects.Text
  label: Phaser.GameObjects.Text
  bubbles: Phaser.GameObjects.Particles.ParticleEmitter
}

/**
 * Inside the memory incubator, dressed as a bright pachinko parlour: turquoise walls under a ceiling of round
 * pink ornaments, rows of colourful cabinets, benches, a prize counter and a vending machine. Large glass
 * capsules stand on upper floors, each holding one record the player chose to recall as a DNA strand: broken
 * and red until it is stabilised, then whole, cyan and calm. Interacting with a capsule hands over to the React
 * recall form. Lights move slowly here; nothing strobes.
 */
export class MemoryScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Hero
  private calm = false
  private far!: Phaser.GameObjects.TileSprite
  private mid!: Phaser.GameObjects.TileSprite
  private pods: Pod[] = []
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private hud!: Phaser.GameObjects.Text
  private gateGlow!: Phaser.GameObjects.Image
  private view!: DiveView
  /** Which capsules were already stable at the last refresh, so a jackpot fires only on the change. */
  private wasRestored: boolean[] = []

  constructor() { super("Memory") }

  create() {
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    const view = this.registry.get(REGISTRY.dive) as DiveView | null
    if (!view) { this.scene.start("City"); return }
    this.view = view
    this.calm = lowEffects()
    this.pods = []
    this.spots = []
    this.wasRestored = view.shards.map(shard => shard.restored)
    this.physics.world.setBounds(0, 0, MEMORY_W, GAME_H)

    this.far = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-lab-far").setOrigin(0).setScrollFactor(0).setDepth(-28)
    this.mid = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-lab-mid").setOrigin(0).setScrollFactor(0).setDepth(-20)
    this.addPachinko()
    this.addParlorFurniture()

    const ground = this.add.tileSprite(MEMORY_W / 2, GAME_H - GROUND_H / 2, MEMORY_W, GROUND_H, "nc-parlor-floor")
    this.physics.add.existing(ground, true)
    const platforms = this.physics.add.staticGroup()
    for (const step of climbPath(FLOORS, 400)) {
      const y = GROUND_TOP - step.level + 7
      if (step.floor) for (const dx of [-48, 48]) oneWay(platforms, step.x + dx, y, "nc-slab").setDepth(3)
      else oneWay(platforms, step.x, y, "nc-slab").setDepth(3)
    }
    this.hero = new Hero(this, 260, GROUND_TOP - 70)
    this.physics.add.collider(this.hero.sprite, ground)
    this.physics.add.collider(this.hero.sprite, platforms)

    const camera = this.cameras.main
    camera.setBounds(0, 0, MEMORY_W, GAME_H)
    camera.startFollow(this.hero.sprite, true, 0.1, 0.1)

    this.addFloorDecor()
    this.addGates()
    this.view.shards.forEach((shard, index) => this.addPod(index, shard.title))

    this.prompt = this.add.text(0, 0, "", textStyle(14, "#fff27a")).setOrigin(0.5, 1).setDepth(20).setVisible(false).setStroke(INK, 4)
    this.hud = this.add.text(16, 12, "", { ...textStyle(14, "#ffffff"), backgroundColor: "#14305ad9", padding: { x: 8, y: 5 } }).setScrollFactor(0).setDepth(50)
    this.add.text(16, GAME_H - 30, "배양 캡슐 속 손상된 기억(◇)에 다가가 E · 모두 안정화하면 오른쪽 문이 열립니다", { ...textStyle(12, "#ffffff"), backgroundColor: "#14305ad9", padding: { x: 8, y: 4 } }).setScrollFactor(0).setDepth(50)
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshHud() })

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

  update(time: number, delta: number) {
    const scroll = this.cameras.main.scrollX
    this.far.tilePositionX = scroll * 0.1
    this.mid.tilePositionX = scroll * 0.3
    this.hero.update(time, false)

    this.pods.forEach((pod, index) => {
      const restored = !!this.view.shards[index]?.restored
      // The DNA strand drifts upward through the liquid: quicker and a little unsteady while damaged.
      pod.helix.tilePositionY -= (restored ? 0.35 : 1.2) * (delta / 16)
      if (!restored) pod.helix.x = pod.baseX + (Math.random() < 0.12 ? Phaser.Math.Between(-2, 2) : 0)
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

  /**
   * Rows of pachinko cabinets along the wall, each in its own frame colour with a numbered plate. Only the
   * marquee bulbs move, twinkling slowly; reduced-motion users get them lit and still.
   */
  private addPachinko() {
    const lights: Phaser.GameObjects.Image[] = []
    let number = 1
    for (const start of CABINET_COLUMNS) {
      for (let i = 0; i < 4; i++) {
        const cx = start + i * CABINET_SPACING
        this.add.image(cx, GROUND_TOP, `nc-pachi-${(number - 1) % 5}`).setOrigin(0.5, 1).setScale(CABINET_SCALE).setScrollFactor(PARALLAX).setDepth(-5)
        lights.push(this.add.image(cx, GROUND_TOP, `nc-pachi-lights-${number % 3}`).setOrigin(0.5, 1).setScale(CABINET_SCALE).setScrollFactor(PARALLAX).setDepth(-4.9))
        this.add.rectangle(cx, GROUND_TOP - 12, 88, 18, 0x6a3aa8).setStrokeStyle(2, 0xffffff, 0.9).setScrollFactor(PARALLAX).setDepth(-4.8)
        this.add.text(cx, GROUND_TOP - 12, `パチンコ ${number}`, textStyle(12, "#ffffff")).setOrigin(0.5).setScrollFactor(PARALLAX).setDepth(-4.7)
        number++
      }
    }
    if (this.calm) return
    let tick = 0
    this.time.addEvent({
      delay: 600, loop: true,
      callback: () => { tick++; lights.forEach((light, i) => light.setTexture(`nc-pachi-lights-${(tick + i) % 3}`)) },
    })
  }

  /** Benches, a prize counter and vending machines between the cabinet rows. */
  private addParlorFurniture() {
    const place = (key: string, x: number, depth: number) =>
      this.add.image(x, GROUND_TOP, key).setOrigin(0.5, 1).setScrollFactor(PARALLAX).setDepth(depth)
    place("nc-bench", 580, -5.2)
    place("nc-vending2", 670, -5.2).setScale(1.35)
    place("nc-counter", 1290, -5.2).setScale(1.2)
    place("nc-vending2", 1385, -5.2).setScale(1.35)
    place("nc-bench", 1960, -5.2)
    place("nc-vending2", 2060, -5.2).setScale(1.35)
  }

  /** Floor clutter: thick cables snaking over the street, control consoles, and green slime. */
  private addFloorDecor() {
    const cables = this.add.graphics().setDepth(1)
    const tube = (points: [number, number][], width: number) => {
      const draw = (dy: number, w: number, color: number, alpha: number) => {
        const [a, b, c, d] = points.map(([px, py]) => new Phaser.Math.Vector2(px, py + dy))
        cables.lineStyle(w, color, alpha)
        new Phaser.Curves.CubicBezier(a, b, c, d).draw(cables, 48)
      }
      draw(0, width + 4, 0x1a2638, 1)
      draw(0, width, 0x2e4058, 1)
      draw(-width / 3, Math.max(2, width / 5), 0x7a98b8, 0.8)
    }
    const g = GROUND_TOP - 8
    tube([[300, g], [420, g - 46], [560, g + 4], [700, g - 6]], 16)
    tube([[1150, g], [1260, g - 40], [1400, g + 6], [1560, g - 4]], 18)
    tube([[1620, g], [1760, g - 52], [1900, g + 4], [2060, g - 8]], 14)
    tube([[2380, g], [2500, g - 44], [2660, g + 4], [2780, g - 6]], 18)
    for (const { x, level } of FLOORS) {
      const top = GROUND_TOP - level
      tube([[x + 50, top + 14], [x + 54, top + 90], [x + 160, g - 70], [x + 140, g - 2]], 12)
      tube([[x - 50, top + 14], [x - 54, top + 80], [x - 150, g - 60], [x - 130, g - 2]], 10)
    }
    for (const x of [700, 1420, 1860, 2520]) this.add.ellipse(x, GROUND_TOP - 1, 70, 8, 0x4ad88a, 0.55).setDepth(2)
    for (const x of [600, 1640, 2420]) this.add.image(x, GROUND_TOP, "nc-console").setOrigin(0.5, 1).setScale(1.3).setTint(0x7ab8ff).setDepth(2)
  }

  private addGates() {
    this.add.image(GATE_OUT_X, GROUND_TOP, "nc-gate").setOrigin(0.5, 1).setTint(0x5a8a90).setDepth(3)
    glowAt(this, GATE_OUT_X, GROUND_TOP - 40, 0x5a8a90, 1.2, 1.6, 0.25, 2)
    this.spots.push({ x: GATE_OUT_X, promptY: GROUND_TOP - 90, range: INTERACT_RANGE, label: () => "배양 중단 · 도시로", open: () => this.host.leaveDive() })

    this.add.image(GATE_DONE_X, GROUND_TOP, "nc-gate").setOrigin(0.5, 1).setTint(GOLD).setDepth(3)
    this.gateGlow = glowAt(this, GATE_DONE_X, GROUND_TOP - 40, GOLD, 1.6, 2, 0.12, 2)
    this.spots.push({
      x: GATE_DONE_X, promptY: GROUND_TOP - 90, range: INTERACT_RANGE,
      label: () => this.allRestored() ? "배양 완료 · 도시로 돌아가기" : "잠긴 문 — 캡슐을 모두 안정화하세요",
      open: () => { if (!this.allRestored()) return; this.host.leaveDive() },
    })
  }

  /** One large glass capsule on a pedestal standing on its own upper floor, with the damaged memory inside. */
  private addPod(index: number, title: string) {
    const { x, level } = FLOORS[Math.min(index, FLOORS.length - 1)]
    const s = POD_SCALE
    const top = GROUND_TOP - level
    const midY = top - 96 * s
    glowAt(this, x, top + 3, 0xa070ff, 3.4 * s, 0.45, 0.35, 2.5) // glowing floor pad
    const liquid = this.add.rectangle(x, midY, 64 * s, 112 * s, ALARM, 0.2).setBlendMode(Phaser.BlendModes.ADD).setDepth(3)
    const halo = glowAt(this, x, midY, ALARM, 2.2 * s, 2.6 * s, 0.3, 2)
    const bubbles = this.add.particles(x - 26 * s, top - 34 * s, "nc-bubble", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, 52 * s, 1) },
      speedY: { min: -70, max: -36 }, lifespan: 2300, alpha: { start: 0.75, end: 0 }, scale: { start: 0.7, end: 1.4 },
      frequency: this.calm ? 420 : 170, blendMode: "ADD",
    }).setDepth(3)
    const helix = this.add.tileSprite(x, midY, 28, 52, "nc-helix").setScale(2.2 * s).setDepth(4)
    const glass = this.add.image(x, midY, "nc-pod-glass").setScale(s).setDepth(5)
    this.add.image(x, top, "nc-pod-base").setOrigin(0.5, 1).setScale(s).setDepth(5)
    this.add.image(x, top - 162 * s, "nc-pod-cap").setOrigin(0.5, 1).setScale(s).setDepth(5)
    const lamp = glowAt(this, x, top - 168 * s, ALARM, 0.5 * s, 0.5 * s, 0.9, 6)
    const status = this.add.text(x, top - 6 * s, "", textStyle(12, "#e6edff")).setOrigin(0.5, 1).setDepth(6).setStroke(INK, 3)
    const label = neonText(this, x, top - POD_HEIGHT - 8, truncateTitle(title, 26), 15, "#ff7ac8").setDepth(6).setStroke(INK, 4)
    this.pods.push({ baseX: x, midY, helix, liquid, halo, glass, lamp, status, label, bubbles })
    this.spots.push({
      x, promptY: top - POD_HEIGHT - 32, range: INTERACT_RANGE + 24, stand: top - 33,
      label: () => this.view.shards[index]?.restored ? "안정화된 기억" : "기억 안정화 시작",
      open: () => { if (!this.view.shards[index]?.restored) this.host.interactShard(index) },
    })
  }

  /** The reward for stabilising a memory: a burst of gold balls and a jackpot banner over the capsule. */
  private jackpot(pod: Pod) {
    if (this.calm) return
    const burst = this.add.particles(pod.baseX, pod.midY - 40, "nc-dot", {
      speed: { min: 160, max: 380 }, angle: { min: 200, max: 340 }, gravityY: 720, lifespan: 1400,
      scale: { start: 2.2, end: 1 }, tint: [0xffd35a, 0xffffff, 0xff7ad9, 0x22e8ff], emitting: false,
    }).setDepth(30)
    burst.explode(40)
    this.time.delayedCall(1700, () => burst.destroy())
    const banner = neonText(this, pod.baseX, pod.midY - 150, "大当たり!  JACKPOT", 26, "#ffd35a").setDepth(31).setStroke(INK, 5)
    this.tweens.add({ targets: banner, y: banner.y - 34, alpha: 0, duration: 1700, ease: "Cubic.easeOut", onComplete: () => banner.destroy() })
  }

  /** Re-skins capsules and the exit gate from the latest dive state: soft red and churning, or calm cyan. */
  private refresh() {
    this.view.shards.forEach((state, index) => {
      const pod = this.pods[index]
      if (!pod) return
      for (const target of [pod.helix, pod.halo, pod.lamp]) this.tweens.killTweensOf(target)
      pod.helix.setPosition(pod.baseX, pod.midY).setAlpha(0.95)
      const justStabilised = state.restored && this.wasRestored[index] === false
      this.wasRestored[index] = state.restored
      if (justStabilised) this.jackpot(pod)
      if (state.restored) {
        pod.helix.setTint(HELIX_STABLE)
        pod.liquid.setFillStyle(LIQUID_STABLE, 0.26)
        pod.halo.setTint(LIQUID_STABLE).setAlpha(0.4)
        pod.glass.setTint(0xbff6ff)
        pod.lamp.setTint(0x6aff9a).setAlpha(0.9)
        pod.label.setColor("#ffd35a").setText(`✓ ${truncateTitle(state.title, 24)}`)
        pod.status.setColor("#6aff9a").setText("STABLE · 안정")
        pod.bubbles.setFrequency(this.calm ? 900 : 520)
        if (!this.calm) this.tweens.add({ targets: pod.helix, y: pod.midY - 6, duration: 2000, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
        pulse(this, pod.halo, 0.25, 2200, this.calm)
      } else {
        pod.helix.setTint(HELIX_DAMAGED)
        pod.liquid.setFillStyle(ALARM, 0.2)
        pod.halo.setTint(ALARM).setAlpha(0.3)
        pod.glass.setTint(0xff9ab0)
        pod.lamp.setTint(ALARM).setAlpha(0.9)
        pod.label.setColor("#ff7ac8").setText(`◇ ${truncateTitle(state.title, 24)}`)
        pod.status.setColor("#ff7a90").setText("DAMAGED · 손상")
        pod.bubbles.setFrequency(this.calm ? 420 : 170)
        pulse(this, pod.lamp, 0.45, 1400, this.calm)
      }
    })
    const done = this.allRestored()
    this.gateGlow.setAlpha(done ? 0.7 : 0.12)
    this.far.setTint(done ? WALL_STABLE : WALL_DAMAGED)
    this.mid.setTint(done ? WALL_STABLE : WALL_DAMAGED)
    this.refreshHud()
  }

  private allRestored(): boolean {
    return this.view.shards.length > 0 && this.view.shards.every(shard => shard.restored)
  }

  private refreshHud() {
    const done = this.view.shards.filter(shard => shard.restored).length
    this.hud.setText(`MEMORY INCUBATOR  //  ${this.view.topic}\n안정화 ${done}/${this.view.shards.length}  ·  경과 ${formatElapsed(Date.now() - this.view.startedAt)} / 권장 15분`)
  }
}

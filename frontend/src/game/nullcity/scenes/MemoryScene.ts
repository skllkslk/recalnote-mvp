import Phaser from "phaser"
import { COLOR, FONT, GAME_H, GAME_W, GROUND_H, GROUND_TOP, INTERACT_RANGE } from "../config"
import { DiveView, NullCityHost, REGISTRY } from "../bridge"
import { formatElapsed } from "../dive"
import { addScreenFx, glowAt, lowEffects, neonText, pulse } from "../fx"
import { nearestInteractable, truncateTitle } from "../logic"
import { bindPause } from "../pause"
import { Hero } from "../player"

const MEMORY_W = 3000
const GATE_OUT_X = 150
const GATE_DONE_X = MEMORY_W - 250
const SKY_CALM = 0x2a1a6a
const textStyle = (size: number, color = "#e6edff"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

type Spot = { x: number; promptY: number; range: number; label: () => string; open: () => void }
type ShardView = { sprite: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; baseX: number; baseY: number }

/**
 * Inside a memory: a corrupted, glitching corridor of floating windows. Each shard is one record the player
 * chose to recall. Interacting with a shard hands over to the React recall form; restoring it turns it gold.
 */
export class MemoryScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Hero
  private calm = false
  private sky!: Phaser.GameObjects.Image
  private shards: ShardView[] = []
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
    this.shards = []
    this.spots = []
    this.physics.world.setBounds(0, 0, MEMORY_W, GAME_H)

    this.sky = this.add.image(0, 0, "nc-sky").setOrigin(0).setDisplaySize(GAME_W, GAME_H).setScrollFactor(0).setDepth(-30).setTint(SKY_CALM)
    this.addPanes()
    this.addMotes()

    const ground = this.add.tileSprite(MEMORY_W / 2, GAME_H - GROUND_H / 2, MEMORY_W, GROUND_H, "nc-ground").setTint(0x7a5cff)
    this.physics.add.existing(ground, true)
    this.hero = new Hero(this, 260, GROUND_TOP - 70)
    this.physics.add.collider(this.hero.sprite, ground)

    const camera = this.cameras.main
    camera.setBounds(0, 0, MEMORY_W, GAME_H)
    camera.startFollow(this.hero.sprite, true, 0.1, 0.1)

    this.addGates()
    this.view.shards.forEach((shard, index) => this.addShard(index, shard.title))

    this.prompt = this.add.text(0, 0, "", textStyle(14, "#d9ff57")).setOrigin(0.5, 1).setDepth(20).setVisible(false)
    this.hud = this.add.text(16, 12, "", textStyle(14, "#d9ff57")).setScrollFactor(0).setDepth(50)
    this.add.text(16, GAME_H - 28, "손상된 기억 조각(◇)에 다가가 E · 모두 복구하면 오른쪽 문이 열립니다", textStyle(12, "#a6b2ca")).setScrollFactor(0).setDepth(50)
    this.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshHud() })
    this.time.addEvent({ delay: 3600, loop: true, callback: () => this.glitch() })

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
    this.hero.update(time, false)

    // Corrupted shards tremble; restored ones hold still and bob (see refresh()).
    this.shards.forEach((shard, index) => {
      if (this.view.shards[index]?.restored) return
      shard.sprite.x = shard.baseX + (Math.random() < 0.2 ? Phaser.Math.Between(-3, 3) : 0)
    })

    const spot = nearestInteractable(this.hero.x, this.spots)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label()}`).setPosition(spot.x, spot.promptY)
      if (this.hero.pressedUse()) spot.open()
    }
  }

  private addPanes() {
    const layers: [number, number, number][] = [[0.08, 0.14, 2.4], [0.2, 0.22, 1.7], [0.4, 0.32, 1.1]]
    let seed = 11
    const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0x100000000 }
    for (const [factor, alpha, scale] of layers) {
      for (let i = 0; i < 12; i++) {
        const image = this.add.image(random() * 2400 + 100, 40 + random() * 300, "nc-pane")
          .setScale(scale * (0.7 + random() * 0.6)).setAlpha(alpha).setTint(random() > 0.5 ? COLOR.cyan : 0xb28cff)
          .setScrollFactor(factor).setDepth(-25 + factor * 10)
        if (!this.calm) this.tweens.add({ targets: image, y: image.y + 14 + random() * 16, duration: 2600 + random() * 2600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
      }
    }
  }

  private addMotes() {
    this.add.particles(0, GAME_H, "nc-dot", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, GAME_W, 1) },
      speedY: { min: -60, max: -25 }, speedX: { min: -8, max: 8 }, lifespan: 6500,
      alpha: { start: 0.7, end: 0 }, scale: { start: 1.4, end: 0.4 },
      frequency: this.calm ? 400 : 140, blendMode: "ADD",
    }).setScrollFactor(0).setDepth(30)
  }

  private addGates() {
    this.add.image(GATE_OUT_X, GROUND_TOP, "nc-gate").setOrigin(0.5, 1).setTint(0x6b7aa8).setDepth(3)
    glowAt(this, GATE_OUT_X, GROUND_TOP - 40, 0x6b7aa8, 1.2, 1.6, 0.3, 2)
    this.spots.push({ x: GATE_OUT_X, promptY: GROUND_TOP - 90, range: INTERACT_RANGE, label: () => "다이브 중단 · 도시로", open: () => this.host.leaveDive() })

    this.add.image(GATE_DONE_X, GROUND_TOP, "nc-gate").setOrigin(0.5, 1).setTint(0xffd35a).setDepth(3)
    this.gateGlow = glowAt(this, GATE_DONE_X, GROUND_TOP - 40, 0xffd35a, 1.6, 2, 0.12, 2)
    this.spots.push({
      x: GATE_DONE_X, promptY: GROUND_TOP - 90, range: INTERACT_RANGE,
      label: () => this.allRestored() ? "복원 완료 · 도시로 돌아가기" : "잠긴 문 — 조각을 모두 복구하세요",
      open: () => { if (this.allRestored()) this.host.leaveDive() },
    })
  }

  private addShard(index: number, title: string) {
    const count = this.view.shards.length
    const x = Math.round(Phaser.Math.Linear(850, MEMORY_W - 900, count <= 1 ? 0 : index / (count - 1)))
    const y = GROUND_TOP - 96
    const glow = glowAt(this, x, y, COLOR.magenta, 1.8, 1.8, 0.5, 3)
    const sprite = this.add.image(x, y, "nc-shard").setScale(2).setDepth(4)
    const label = neonText(this, x, y - 62, truncateTitle(title, 26), 14, "#ff7ac8").setDepth(4)
    this.shards.push({ sprite, glow, label, baseX: x, baseY: y })
    this.spots.push({
      x, promptY: y - 76, range: INTERACT_RANGE + 16,
      label: () => this.view.shards[index]?.restored ? "복구된 기억" : "기억 복구 시작",
      open: () => { if (!this.view.shards[index]?.restored) this.host.interactShard(index) },
    })
  }

  /** Re-skins shards and the exit gate from the latest dive state. */
  private refresh() {
    this.view.shards.forEach((state, index) => {
      const shard = this.shards[index]
      if (!shard) return
      this.tweens.killTweensOf(shard.sprite)
      this.tweens.killTweensOf(shard.glow)
      shard.sprite.setPosition(shard.baseX, shard.baseY)
      if (state.restored) {
        shard.sprite.setTint(0xffd35a)
        shard.glow.setTint(0xffd35a).setAlpha(0.65)
        shard.label.setColor("#ffd35a").setText(`✓ ${truncateTitle(state.title, 24)}`)
        if (!this.calm) this.tweens.add({ targets: shard.sprite, y: shard.baseY - 8, duration: 1500, yoyo: true, repeat: -1, ease: "Sine.easeInOut" })
        pulse(this, shard.glow, 0.35, 1300, this.calm)
      } else {
        shard.sprite.setTint(COLOR.magenta)
        shard.glow.setTint(COLOR.magenta).setAlpha(0.5)
        shard.label.setColor("#ff7ac8").setText(`◇ ${truncateTitle(state.title, 24)}`)
      }
    })
    this.gateGlow.setAlpha(this.allRestored() ? 0.7 : 0.12)
    this.sky.setTint(this.allRestored() ? 0x5a3a9a : SKY_CALM)
    this.refreshHud()
  }

  private allRestored(): boolean {
    return this.view.shards.length > 0 && this.view.shards.every(shard => shard.restored)
  }

  private refreshHud() {
    const done = this.view.shards.filter(shard => shard.restored).length
    this.hud.setText(`MEMORY DIVE  //  ${this.view.topic}\n복구 ${done}/${this.view.shards.length}  ·  경과 ${formatElapsed(Date.now() - this.view.startedAt)} / 권장 15분`)
  }

  private glitch() {
    if (this.calm) return
    const camera = this.cameras.main
    camera.shake(140, 0.003)
    const restoredAll = this.allRestored()
    this.sky.setTint(0xff2a8a)
    this.time.delayedCall(90, () => this.sky.setTint(restoredAll ? 0x5a3a9a : SKY_CALM))
  }
}

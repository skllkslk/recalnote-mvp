import Phaser from "phaser"
import { COLOR, FONT, GAME_H, GAME_W, GROUND_H, GROUND_TOP, INTERACT_RANGE, MAX_TERMINALS, PAGE_SIZE, TERMINALS_END, WORLD_W } from "../config"
import { DiveView, GameRecord, NullCityHost, REGISTRY } from "../bridge"
import { Backdrop } from "../backdrop"
import { addRain, addScreenFx, glowAt, lowEffects, pulse } from "../fx"
import { clamp, climbPath, groupRecordsForTerminals, litLevel, nearestInteractable, pageCount, pickShards, terminalX, truncateTitle } from "../logic"
import { bindPause } from "../pause"
import { addStreetBuildings } from "../buildings"
import { addPcCafe, oneWay } from "../pccafe"
import { Hero } from "../player"

const DIVE_SHARDS = 3

/** `top` is the y of the floor the spot stands on; terminals on upper floors can only be used from up there. */
type Spot = { x: number; range: number; label: string; open: () => void; objects: Phaser.GameObjects.GameObject[]; kind: "npc" | "terminal" | "bar" | "clinic"; top?: number }
type PanelItem = { label: string; sub?: string; onSelect: () => void }
type PanelModel = { title: string; subtitle?: string; body?: string; items?: PanelItem[]; emptyText?: string; index?: number }
type Panel = { model: PanelModel; index: number; container: Phaser.GameObjects.Container; rows: Phaser.GameObjects.Rectangle[] }

const BAR_LABEL = "VOID BAR 입장"
const CLINIC_LABEL = "사이버 진료실 입장"
const NOVA_LINES = "안녕, 나는 노바야!\n거리 한가운데 VOID BAR에 가면 마스터가 면접 연습을 도와줘.\n네 기록에서 질문을 골라서, 한 잔 하듯이 편하게 물어봐 줄 거야.\n\n간판에 'BAR'라고 적힌 나무 문 앞에서 E를 눌러 봐."

/** Terminal floors cycle through these heights above the street, so the archive is climbed rather than walked. */
const TERMINAL_LEVELS = [130, 200, 160, 240, 190, 250]
const NPC_LINES = "여기는 Null City.\n네가 남긴 기록들이 도시 곳곳, 높은 발판 위의 터미널에 잠들어 있어.\n점프해서 올라가 트랙별 터미널에 접속해 봐.\n\n← → / A D 이동 · ↑ / W / Space 점프 · E 상호작용 · Esc 닫기"
const textStyle = (size: number, color = "#e6edff"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

export class CityScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Hero
  private backdrop!: Backdrop
  private calm = false
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private hud!: Phaser.GameObjects.Text
  private panel: Panel | null = null
  private climb!: Phaser.Physics.Arcade.StaticGroup

  constructor() { super("City") }

  private get keys() { return this.hero.keys }
  private get cursors() { return this.hero.cursors }

  create() {
    this.spots = []
    this.panel = null
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    this.physics.world.setBounds(0, 0, WORLD_W, GAME_H)

    this.calm = lowEffects()
    this.backdrop = new Backdrop(this, this.calm)
    const { barDoorX, clinicDoorX } = addStreetBuildings(this, this.calm)

    const ground = this.add.tileSprite(WORLD_W / 2, GAME_H - GROUND_H / 2, WORLD_W, GROUND_H, "nc-ground")
    this.physics.add.existing(ground, true)
    // Wet-street sheen: neon light pooled along the kerb, additive so it brightens the ground below.
    this.add.tileSprite(WORLD_W / 2, GROUND_TOP + 5, WORLD_W, 10, "nc-wet").setBlendMode(Phaser.BlendModes.ADD).setDepth(2)
    const platforms = this.physics.add.staticGroup()
    addPcCafe(this, platforms, this.calm)
    this.climb = this.physics.add.staticGroup()

    this.addDecor()
    this.addNpc()
    if (barDoorX !== null) this.addBarSpot(barDoorX)
    if (clinicDoorX !== null) this.addClinicSpot(clinicDoorX)

    // coming back from the bar, stand at its door rather than at the start of the street
    const returnX = this.registry.get(REGISTRY.cityReturnX) as number | null | undefined
    this.registry.set(REGISTRY.cityReturnX, null)
    this.hero = new Hero(this, returnX ?? 140, GROUND_TOP - 70)
    this.physics.add.collider(this.hero.sprite, ground)
    this.physics.add.collider(this.hero.sprite, platforms)
    this.physics.add.collider(this.hero.sprite, this.climb)

    const camera = this.cameras.main
    camera.setBounds(0, 0, WORLD_W, GAME_H)
    camera.startFollow(this.hero.sprite, true, 0.1, 0.1)

    this.prompt = this.add.text(0, 0, "", textStyle(14, "#d9ff57")).setOrigin(0.5, 1).setDepth(20).setVisible(false)
    this.hud = this.add.text(16, 12, "", textStyle(14, "#5eead4")).setScrollFactor(0).setDepth(50)
    this.add.text(16, GAME_H - 28, "← → 이동 · ↑ / Space 점프 · E 상호작용", textStyle(12, "#8e9bb6")).setScrollFactor(0).setDepth(50)

    addRain(this, this.calm)
    addScreenFx(this, this.calm)

    this.layoutTerminals()
    for (const key of [REGISTRY.records, REGISTRY.restored]) this.registry.events.on(`changedata-${key}`, this.layoutTerminals, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const key of [REGISTRY.records, REGISTRY.restored]) this.registry.events.off(`changedata-${key}`, this.layoutTerminals, this)
    })
    bindPause(this)
  }

  update(time: number) {
    this.backdrop.update(this.cameras.main.scrollX)
    this.hero.update(time, !!this.panel)

    if (this.panel) {
      this.updatePanel()
      return
    }

    const heroY = this.hero.sprite.y
    const reachable = this.spots.filter(item => Math.abs(heroY - ((item.top ?? GROUND_TOP) - 33)) < 56)
    const spot = nearestInteractable(this.hero.x, reachable)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label}`).setPosition(spot.x, (spot.top ?? GROUND_TOP) - 112)
      if (this.hero.pressedUse()) spot.open()
    }
  }

  private addDecor() {
    const sign = this.add.text(300, GROUND_TOP - 180, "NULL CITY", { ...textStyle(44, "#ff2a8a"), fontStyle: "bold" }).setOrigin(0.5).setDepth(-5)
    this.tweens.add({ targets: sign, alpha: 0.55, duration: 900, yoyo: true, repeat: -1, ease: "Stepped" })
    glowAt(this, 300, GROUND_TOP - 180, COLOR.magenta, 4.5, 1.4, 0.5, -6)
    for (let x = 900; x < WORLD_W; x += 640) {
      this.add.rectangle(x, GROUND_TOP - 70, 6, 140, 0x1a2145).setDepth(-4)
      const color = x % 1280 ? COLOR.cyan : COLOR.magenta
      const lamp = this.add.rectangle(x, GROUND_TOP - 144, 36, 6, color).setDepth(-4)
      pulse(this, lamp, 0.6, 1400 + (x % 5) * 200, this.calm)
      glowAt(this, x, GROUND_TOP - 140, color, 1.6, 1.6, 0.35, -5)
      glowAt(this, x, GROUND_TOP + 2, color, 3, 0.5, 0.4, 3) // light pool on the street
    }
  }

  private addNpc() {
    const npc = this.add.image(380, GROUND_TOP, "nc-npc").setOrigin(0.5, 1).setDepth(4)
    glowAt(this, 380, GROUND_TOP - 4, COLOR.amber, 1.4, 0.4, 0.4, 3)
    this.spots.push({
      kind: "npc", x: npc.x, range: INTERACT_RANGE, label: "ECHO와 대화", objects: [npc],
      open: () => this.openPanel({ title: "ECHO", subtitle: "도시 안내 AI", body: NPC_LINES }),
    })

    // NOVA stands beside ECHO, facing him, and points visitors to the bar.
    const nova = this.add.sprite(452, GROUND_TOP, "nc-woman-0").setOrigin(0.5, 1).setDepth(4).setFlipX(true)
    nova.anims.play("nc-woman-idle", true)
    glowAt(this, 452, GROUND_TOP - 4, COLOR.magenta, 1.2, 0.4, 0.3, 3)
    this.spots.push({
      kind: "npc", x: nova.x, range: 56, label: "NOVA와 대화", objects: [nova],
      open: () => this.openPanel({ title: "NOVA", subtitle: "거리 안내원", body: NOVA_LINES }),
    })
  }

  /** Rebuilds the archive terminals from the records React pushed into the registry. */
  private layoutTerminals() {
    this.spots = this.spots.filter(spot => {
      if (spot.kind !== "terminal") return true
      spot.objects.forEach(object => object.destroy())
      return false
    })
    const records = (this.registry.get(REGISTRY.records) ?? []) as GameRecord[]
    const restored = new Set((this.registry.get(REGISTRY.restored) ?? []) as string[])
    const groups = groupRecordsForTerminals(records, MAX_TERMINALS)

    // Each terminal stands on its own floor; stepping platforms lead up to it from the street.
    this.climb.clear(true, true)
    const floors = groups.map((_, index) => ({ x: terminalX(index, groups.length, 760, TERMINALS_END), level: TERMINAL_LEVELS[index % TERMINAL_LEVELS.length] }))
    for (const step of climbPath(floors, 500)) {
      const y = GROUND_TOP - step.level + 7
      if (step.floor) for (const dx of [-48, 48]) oneWay(this.climb, step.x + dx, y, "nc-platform").setDepth(3)
      else oneWay(this.climb, step.x, y, "nc-platform").setDepth(3)
    }

    groups.forEach((group, index) => {
      const x = floors[index].x
      const top = GROUND_TOP - floors[index].level
      // Terminals start dormant (cool, dim) and warm to gold as the player restores their memories.
      const lit = litLevel(group.records, restored)
      const color = lit >= 1 ? 0xffd35a : lit > 0 ? 0x9ad8c0 : COLOR.cyan
      const terminal = this.add.image(x, top, "nc-terminal").setOrigin(0.5, 1).setScale(1.5).setDepth(4)
      if (lit > 0) terminal.setTint(color)
      const status = !group.records.length ? "" : lit >= 1 ? "  ✓ 복구됨" : lit > 0 ? "  · 복구 중" : "  · 잠든 기억"
      const tag = this.add.text(x, top - 70, `${group.label} · ${group.records.length}${status}`, textStyle(13, lit >= 1 ? "#ffd35a" : lit > 0 ? "#9ad8c0" : "#5eead4")).setOrigin(0.5, 1).setDepth(4)
      const halo = glowAt(this, x, top - 34, color, 1.3 + lit * 0.5, 1.3 + lit * 0.5, 0.18 + lit * 0.5, 3)
      const pool = glowAt(this, x, top + 2, color, 2.2, 0.45, 0.2 + lit * 0.35, 3)
      if (lit < 1) { pulse(this, tag, 0.65, 1100, this.calm); pulse(this, halo, 0.1, 1500, this.calm) }
      const diveItem: PanelItem[] = group.records.length ? [{
        label: "◈ 기억 배양실 — 이 주제의 기억 조각 3개를 안정화",
        sub: "FOCUS",
        onSelect: () => this.previewDive(group.label, group.records, 0),
      }] : []
      this.spots.push({
        kind: "terminal", x, top, range: INTERACT_RANGE, label: `${group.label} 접속`, objects: [terminal, tag, halo, pool],
        open: () => this.openPanel({
          title: `ARCHIVE // ${group.label}`,
          subtitle: `${group.records.length}개의 기록 · 복구한 기억 ${group.records.filter(record => restored.has(record.id)).length}개`,
          emptyText: "저장된 기록이 없습니다.\n'내 경험'에서 기록을 추가하거나 가져와 보세요.",
          items: [...diveItem, ...group.records.map(record => ({
            label: `${restored.has(record.id) ? "✓ " : ""}${truncateTitle(record.title, 38)}`,
            sub: record.tracks?.slice(1).join(" · "),
            onSelect: () => this.host.openRecord(record.id),
          }))],
        }),
      })
    })
    this.hud.setText(`NULL CITY  //  기록 ${records.length}건  ·  복구한 기억 ${restored.size}건`)
  }

  /** Shows the shards a dive on this topic would restore. The player can re-roll before committing. */
  private previewDive(topic: string, records: GameRecord[], seed: number) {
    const restored = new Set((this.registry.get(REGISTRY.restored) ?? []) as string[])
    const shards = pickShards(records, DIVE_SHARDS, seed, restored)
    this.openPanel({
      title: `INCUBATOR // ${topic}`,
      subtitle: "원본은 배양실 안에서 기억을 먼저 떠올린 뒤에 열 수 있어요",
      index: 0,
      items: [
        { label: "▶ 배양실 입장", sub: `${shards.length}개 조각 · 약 15분`, onSelect: () => this.startDive(topic, shards) },
        { label: "↻ 다른 조각 뽑기", onSelect: () => this.previewDive(topic, records, seed + 1) },
        ...shards.map(record => ({ label: `◇ ${truncateTitle(record.title, 36)}`, sub: record.createdAt.slice(0, 7), onSelect: () => undefined })),
      ],
    })
  }

  private addClinicSpot(x: number) {
    this.spots.push({
      kind: "clinic", x, range: INTERACT_RANGE, label: CLINIC_LABEL, objects: [],
      open: () => {
        this.registry.set(REGISTRY.cityReturnX, x)
        this.host.enterClinic()
        this.scene.start("Clinic")
      },
    })
  }

  private addBarSpot(x: number) {
    this.spots.push({
      kind: "bar", x, range: INTERACT_RANGE, label: BAR_LABEL, objects: [],
      open: () => {
        this.registry.set(REGISTRY.cityReturnX, x)
        this.host.enterBar()
        this.scene.start("Bar")
      },
    })
  }

  private startDive(topic: string, shards: GameRecord[]) {
    const view: DiveView = { topic, startedAt: Date.now(), shards: shards.map(record => ({ id: record.id, title: record.title, restored: false })) }
    this.registry.set(REGISTRY.dive, view)
    this.closePanel()
    this.host.beginDive(topic, shards.map(record => record.id))
    this.scene.start("Memory")
  }

  private openPanel(model: PanelModel) {
    this.closePanel()
    this.prompt.setVisible(false)
    const x = (GAME_W - 700) / 2
    const y = (GAME_H - 380) / 2
    const container = this.add.container(0, 0).setScrollFactor(0).setDepth(100)
    container.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0))
    container.add(this.add.rectangle(x, y, 700, 380, COLOR.panel, 0.97).setOrigin(0).setStrokeStyle(2, COLOR.cyan))
    container.add(this.add.text(x + 24, y + 16, model.title, { ...textStyle(20, "#d9ff57"), fontStyle: "bold" }))
    container.add(this.add.text(x + 24, y + 44, model.subtitle ?? "", textStyle(13, "#8e9bb6")))
    const close = this.add.text(x + 676, y + 16, "✕", textStyle(20, "#ff7ac8")).setOrigin(1, 0).setInteractive({ useHandCursor: true })
    close.on("pointerdown", () => this.closePanel())
    container.add(close)
    this.panel = { model, index: model.index ?? 0, container, rows: [] }
    this.renderPanelBody()
  }

  private renderPanelBody() {
    const panel = this.panel
    if (!panel) return
    const { model, container } = panel
    container.getAll().slice(5).forEach(object => object.destroy()) // keep backdrop, frame, title, subtitle, close
    panel.rows = []
    const x = (GAME_W - 700) / 2
    const y = (GAME_H - 380) / 2
    const items = model.items
    if (!items) {
      container.add(this.add.text(x + 24, y + 84, model.body ?? "", { ...textStyle(16), wordWrap: { width: 650 }, lineSpacing: 8 }))
      container.add(this.add.text(x + 24, y + 350, "Esc / E 닫기", textStyle(12, "#8e9bb6")))
      return
    }
    if (!items.length) {
      container.add(this.add.text(x + 24, y + 100, model.emptyText ?? "", { ...textStyle(16, "#a6b2ca"), lineSpacing: 8 }))
      container.add(this.add.text(x + 24, y + 350, "Esc 닫기", textStyle(12, "#8e9bb6")))
      return
    }
    const page = Math.floor(panel.index / PAGE_SIZE)
    items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).forEach((item, offset) => {
      const itemIndex = page * PAGE_SIZE + offset
      const rowY = y + 84 + offset * 42
      const row = this.add.rectangle(x + 24, rowY, 652, 36, 0x0f1630).setOrigin(0).setInteractive({ useHandCursor: true })
      row.on("pointerover", () => { panel.index = itemIndex; this.paintRows() })
      row.on("pointerdown", () => { panel.index = itemIndex; item.onSelect() })
      panel.rows.push(row)
      container.add(row)
      container.add(this.add.text(x + 38, rowY + 8, item.label, textStyle(15)))
      if (item.sub) container.add(this.add.text(x + 664, rowY + 10, item.sub, textStyle(12, "#8e9bb6")).setOrigin(1, 0))
    })
    const total = pageCount(items.length, PAGE_SIZE)
    container.add(this.add.text(x + 24, y + 350, `↑↓ 선택 · ←→ 페이지 · E/Enter 선택 · Esc 닫기     ${page + 1} / ${total}`, textStyle(12, "#8e9bb6")))
    this.paintRows()
  }

  private paintRows() {
    const panel = this.panel
    if (!panel) return
    const first = Math.floor(panel.index / PAGE_SIZE) * PAGE_SIZE
    panel.rows.forEach((row, offset) => {
      const selected = first + offset === panel.index
      row.setFillStyle(selected ? 0x143a4a : 0x0f1630).setStrokeStyle(selected ? 2 : 0, COLOR.cyan)
    })
  }

  private updatePanel() {
    const panel = this.panel!
    const JustDown = Phaser.Input.Keyboard.JustDown
    if (JustDown(this.keys.esc) || JustDown(this.keys.q)) { this.closePanel(); return }
    const items = panel.model.items
    if (!items) {
      if (JustDown(this.keys.use) || JustDown(this.keys.enter)) this.closePanel()
      return
    }
    if (!items.length) return
    const before = panel.index
    if (JustDown(this.cursors.up) || JustDown(this.keys.up)) panel.index = clamp(panel.index - 1, 0, items.length - 1)
    if (JustDown(this.cursors.down) || JustDown(this.keys.down)) panel.index = clamp(panel.index + 1, 0, items.length - 1)
    if (JustDown(this.cursors.left) || JustDown(this.keys.left)) panel.index = clamp(panel.index - PAGE_SIZE, 0, items.length - 1)
    if (JustDown(this.cursors.right) || JustDown(this.keys.right)) panel.index = clamp(panel.index + PAGE_SIZE, 0, items.length - 1)
    if (panel.index !== before) {
      if (Math.floor(before / PAGE_SIZE) !== Math.floor(panel.index / PAGE_SIZE)) this.renderPanelBody()
      else this.paintRows()
    }
    if (JustDown(this.keys.use) || JustDown(this.keys.enter)) items[panel.index].onSelect()
  }

  private closePanel() {
    this.panel?.container.destroy()
    this.panel = null
  }
}

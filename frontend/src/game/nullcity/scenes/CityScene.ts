import Phaser from "phaser"
import { COLOR, FONT, GAME_H, GAME_W, RES, MAX_TERMINALS, PAGE_SIZE } from "../config"
import { DiveView, GameRecord, NullCityHost, REGISTRY } from "../bridge"
import { addScreenFx, glowAt, lowEffects, pulse } from "../fx"
import { clamp, groupRecordsForTerminals, litLevel, nearestInteractable2D, pageCount, pickShards, truncateTitle } from "../logic"
import { bindPause } from "../pause"
import { CITY_H, CITY_W, PLAZA, City, addSolid, buildCity } from "../city"
import { FEET, Walker } from "../walker"

const DIVE_SHARDS = 3
/** Half zoom puts the 1920 x 1080 city on the 960 x 540 screen. */
const ZOOM = 0.5
/** Everything on the city map is sorted by its feet (up to CITY_H); screen-fixed UI sits above all of it. */
const UI_DEPTH = CITY_H + 1000

/** `y` is where the spot's object stands (its feet); the player must come within `range` of that point. */
type Spot = { x: number; y: number; range: number; label: string; open: () => void; objects: Phaser.GameObjects.GameObject[]; kind: "npc" | "terminal" | "bar" | "clinic" | "incubator" | "cinema" }
type PanelItem = { label: string; sub?: string; onSelect: () => void }
type PanelModel = { portrait?: string; title: string; subtitle?: string; body?: string; items?: PanelItem[]; emptyText?: string; index?: number }
type Panel = { model: PanelModel; index: number; container: Phaser.GameObjects.Container; rows: Phaser.GameObjects.Rectangle[] }

const BAR_LABEL = "VOID BAR 입장"
const CLINIC_LABEL = "사이버 의원 입장"
const NOVA_LINES = "안녕, 나는 노바야!\n길 건너 영화관에는 DJ 스님 MC 천라가 있어. 네 기록들을 별처럼 이어서 지식 그래프로 보여준대.\n\nVOID BAR 마스터는 면접 연습을, 의원의 미라 선생님은 고민 상담을 도와줘.\n\n궁금한 곳의 문 앞에서 E를 눌러 봐."

const SPOT_RANGE = 90
/** The walker and the NPCs are drawn this much larger on the wide street map. */
const HERO_SCALE = 1.5
const INCUBATOR_LABEL = "오락실 입장"
const CINEMA_LABEL = "영화관 입장"
const NPC_LINES = "여기는 Null City.\n네가 남긴 기록들이 도시 곳곳에 잠들어 있어.\n\n· 오락실: 클로 머신 속 기억 조각을 떠올려 안정화\n· VOID BAR: 면접 연습 · 사이버 의원: 상담\n· 영화관: MC 천라와 지식 그래프\n\n← → ↑ ↓ / WASD 이동 · E 상호작용 · Esc 닫기"
const textStyle = (size: number, color = "#e6edff"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

export class CityScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Walker
  private city!: City
  private calm = false
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private hud!: Phaser.GameObjects.Text
  private panel: Panel | null = null

  constructor() { super("City") }

  private get keys() { return this.hero.keys }
  private get cursors() { return this.hero.cursors }

  create() {
    this.spots = []
    this.panel = null
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    this.physics.world.setBounds(0, 0, CITY_W, CITY_H)
    this.calm = lowEffects()

    this.city = buildCity(this, this.calm)
    this.addNpcs()
    this.addDoorSpot("bar", this.city.barDoor, BAR_LABEL, () => { this.host.enterBar(); this.scene.start("Bar") })
    this.addIncubatorSpot()
    this.addDoorSpot("cinema", this.city.cinemaDoor, CINEMA_LABEL, () => { this.host.enterCinema(); this.scene.start("Cinema") })
    this.addDoorSpot("clinic", this.city.clinicDoor, CLINIC_LABEL, () => { this.host.enterClinic(); this.scene.start("Clinic") })

    // clicking (or tapping) a shop building walks in just like using its door
    for (const [id, kind] of [["bar", "bar"], ["clinic", "clinic"], ["incubator", "incubator"], ["cinema", "cinema"]] as const) {
      const spot = this.spots.find(item => item.kind === kind)
      const image = this.city.buildings[id]
      if (!spot || !image) continue
      image.setInteractive({ useHandCursor: true })
      image.on("pointerover", () => image.setTint(0xe8f0ff))
      image.on("pointerout", () => image.clearTint())
      image.on("pointerdown", () => { if (!this.panel) spot.open() })
    }

    // coming back from a building, stand at its door rather than in the plaza
    const returnX = this.registry.get(REGISTRY.cityReturnX) as number | null | undefined
    const returnY = this.registry.get(REGISTRY.cityReturnY) as number | null | undefined
    this.registry.set(REGISTRY.cityReturnX, null)
    this.registry.set(REGISTRY.cityReturnY, null)
    this.hero = new Walker(this, returnX ?? PLAZA.x, (returnY ?? PLAZA.y + 70) - FEET * HERO_SCALE, HERO_SCALE)
    this.physics.add.collider(this.hero.sprite, this.city.solids)

    // The whole district fits one screen at half zoom, so the camera stays put and the player sees everything.
    // Screen-fixed UI therefore lives in world space at double size, which lands back at its normal size.
    this.cameras.main.setZoom(ZOOM * RES).centerOn(CITY_W / 2, CITY_H / 2)

    this.prompt = this.add.text(0, 0, "", { ...textStyle(14, "#d9ff57"), stroke: "#0a0612", strokeThickness: 4 }).setOrigin(0.5, 1).setScale(1 / ZOOM).setDepth(UI_DEPTH).setVisible(false)
    this.hud = this.add.text(16 / ZOOM, 12 / ZOOM, "", { ...textStyle(14, "#bff6ff"), backgroundColor: "#0a0f24d0", padding: { x: 8, y: 5 } }).setScale(1 / ZOOM).setDepth(UI_DEPTH + 50)
    this.add.text(16 / ZOOM, (GAME_H - 30) / ZOOM, "← → ↑ ↓ / WASD 이동 · E 상호작용", { ...textStyle(12, "#bff6ff"), backgroundColor: "#0a0f24d0", padding: { x: 8, y: 4 } }).setScale(1 / ZOOM).setDepth(UI_DEPTH + 50)

    this.addRain()
    addScreenFx(this, this.calm, 0.12)

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    })
    bindPause(this)
  }

  update() {
    this.hero.update(!!this.panel)
    for (const walker of this.city.walkers) walker.setDepth(walker.y)

    if (this.panel) {
      this.updatePanel()
      return
    }

    const spot = nearestInteractable2D(this.hero.x, this.hero.feetY, this.spots)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label}`).setPosition(this.hero.x, this.hero.feetY - 125)
      if (this.hero.pressedUse()) spot.open()
    }
  }

  /** An invisible footprint so nobody walks through a stationary NPC or a booth. */
  private blockAt(x: number, y: number, w: number, h: number) {
    return addSolid(this, this.city.solids, x, y, w, h)
  }

  /** ECHO and NOVA stand in the plaza and face each other. MC Cheonra DJs inside the cinema. */
  private addNpcs() {
    const echoX = 640, echoY = 510 // on the pavement beside the bar
    const echo = this.add.image(echoX, echoY, "nc-npc").setOrigin(0.5, 1).setScale(HERO_SCALE).setDepth(echoY)
    this.spots.push({
      kind: "npc", x: echoX, y: echoY, range: SPOT_RANGE, label: "ECHO와 대화", objects: [echo, this.blockAt(echoX, echoY - 6, 36, 14)],
      open: () => this.openPanel({ portrait: "nc-npc", title: "ECHO", subtitle: "도시 안내 AI", body: NPC_LINES }),
    })

    const novaX = PLAZA.x - 50, novaY = PLAZA.y + 36
    const nova = this.add.sprite(novaX, novaY, "nc-woman-0").setOrigin(0.5, 1).setScale(HERO_SCALE).setDepth(novaY).setFlipX(true)
    nova.anims.play("nc-woman-idle", true)
    this.spots.push({
      kind: "npc", x: novaX, y: novaY, range: SPOT_RANGE - 22, label: "NOVA와 대화", objects: [nova, this.blockAt(novaX, novaY - 6, 36, 14)],
      open: () => this.openPanel({ portrait: "nc-woman-0", title: "NOVA", subtitle: "거리 안내원", body: NOVA_LINES }),
    })
  }

  /** Shows the shards a dive on this topic would restore. The player can re-roll before committing. */
  private previewDive(topic: string, records: GameRecord[], seed: number) {
    const restored = new Set((this.registry.get(REGISTRY.restored) ?? []) as string[])
    const shards = pickShards(records, DIVE_SHARDS, seed, restored)
    this.openPanel({
      title: `ARCADE // ${topic}`,
      subtitle: "원본은 오락실에서 기억을 먼저 떠올린 뒤에 열 수 있어요",
      index: 0,
      items: [
        { label: "▶ 오락실 입장", sub: `${shards.length}개 조각 · 약 15분`, onSelect: () => this.startDive(topic, shards) },
        { label: "↻ 다른 조각 뽑기", onSelect: () => this.previewDive(topic, records, seed + 1) },
        ...shards.map(record => ({ label: `◇ ${truncateTitle(record.title, 36)}`, sub: record.createdAt.slice(0, 7), onSelect: () => undefined })),
      ],
    })
  }

  /** Remembers where to put the player back when they return from a building or a dive. */
  private rememberPlace(x: number, y: number) {
    this.registry.set(REGISTRY.cityReturnX, x)
    this.registry.set(REGISTRY.cityReturnY, y)
  }

  private addDoorSpot(kind: "bar" | "clinic" | "cinema", door: { x: number; y: number }, label: string, enter: () => void) {
    this.spots.push({
      kind, x: door.x, y: door.y, range: SPOT_RANGE, label, objects: [],
      open: () => { this.rememberPlace(door.x, door.y); enter() },
    })
  }

  /** The incubator's door: pick which topic's memories to dive into, the same choice the archive kiosks offer. */
  private addIncubatorSpot() {
    const door = this.city.incubatorDoor
    this.spots.push({
      kind: "incubator", x: door.x, y: door.y, range: SPOT_RANGE, label: INCUBATOR_LABEL, objects: [],
      open: () => {
        const records = (this.registry.get(REGISTRY.records) ?? []) as GameRecord[]
        const groups = groupRecordsForTerminals(records, MAX_TERMINALS).filter(group => group.records.length)
        this.openPanel({
          title: "오락실 // ARCADE",
          subtitle: "기억 조각을 안정화할 주제를 고르세요",
          emptyText: "플레이할 기록이 없습니다.\n'내 경험'에서 기록을 추가하거나 가져와 보세요.",
          items: groups.map(group => ({ label: `◈ ${group.label}`, sub: `${group.records.length}개 기록`, onSelect: () => this.previewDive(group.label, group.records, 0) })),
        })
      },
    })
  }

  /** Rain over the whole city, drawn in world space so it survives the camera zoom. */
  private addRain() {
    this.add.particles(0, -30, "nc-drop", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, CITY_W + 200, 1) },
      angle: { min: 99, max: 103 }, speed: { min: 900, max: 1100 }, lifespan: 1400, rotate: 11, scale: 2,
      alpha: { start: 0.35, end: 0.1 }, frequency: this.calm ? 40 : 14, blendMode: "ADD",
    }).setDepth(UI_DEPTH - 20)
  }

  private startDive(topic: string, shards: GameRecord[]) {
    const view: DiveView = { topic, startedAt: Date.now(), shards: shards.map(record => ({ id: record.id, title: record.title, restored: false })) }
    this.registry.set(REGISTRY.dive, view)
    this.closePanel()
    this.rememberPlace(this.hero.x, this.hero.feetY)
    this.host.beginDive(topic, shards.map(record => record.id))
    this.scene.start("Memory")
  }

  private openPanel(model: PanelModel) {
    this.closePanel()
    this.prompt.setVisible(false)
    const x = (GAME_W - 700) / 2
    const y = (GAME_H - 380) / 2
    const container = this.add.container(0, 0).setScale(1 / ZOOM).setDepth(UI_DEPTH + 100)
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
      const hasPortrait = !!model.portrait && this.textures.exists(model.portrait)
      if (hasPortrait) { // head and shoulders of the speaker in a frame beside the text
        container.add(this.add.rectangle(x + 24, y + 84, 156, 150, 0x16203c).setOrigin(0).setStrokeStyle(3, COLOR.cyan))
        const face = this.add.image(x + 102, y + 90, model.portrait!).setOrigin(0.5, 0).setScale(3.1)
        const source = this.textures.get(model.portrait!).getSourceImage()
        face.setCrop(0, 0, source.width, 46)
        container.add(face)
      }
      container.add(this.add.text(x + (hasPortrait ? 204 : 24), y + 84, model.body ?? "", { ...textStyle(16), wordWrap: { width: hasPortrait ? 470 : 650 }, lineSpacing: 8 }))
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

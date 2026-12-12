import Phaser from "phaser"
import { COLOR, FONT, GAME_H, GAME_W, GROUND_H, GROUND_TOP, INTERACT_RANGE, MAX_TERMINALS, PAGE_SIZE, PLAYER, WORLD_W } from "../config"
import { GameRecord, NullCityHost, REGISTRY } from "../bridge"
import { clamp, groupRecordsForTerminals, nearestInteractable, pageCount, terminalX, truncateTitle } from "../logic"

type Spot = { x: number; range: number; label: string; open: () => void; objects: Phaser.GameObjects.GameObject[]; kind: "npc" | "terminal" }
type PanelItem = { label: string; sub?: string; onSelect: () => void }
type PanelModel = { title: string; subtitle?: string; body?: string; items?: PanelItem[]; emptyText?: string }
type Panel = { model: PanelModel; index: number; container: Phaser.GameObjects.Container; rows: Phaser.GameObjects.Rectangle[] }
type Keys = Record<"left" | "right" | "up" | "down" | "use" | "enter" | "esc" | "q", Phaser.Input.Keyboard.Key>

const PLATFORMS: [number, number][] = [
  [520, 410], [700, 340], [1500, 410], [1700, 330], [1900, 410], [2600, 400], [2800, 320], [3400, 410], [3600, 340],
]
const NPC_LINES = "여기는 Null City.\n네가 남긴 기록들이 도시 곳곳의 터미널에 잠들어 있어.\n트랙별 터미널에 다가가 접속해 원본을 열어봐.\n\n← → / A D 이동 · ↑ / W / Space 점프 · E 상호작용 · Esc 닫기"
const textStyle = (size: number, color = "#e6edff"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

export class CityScene extends Phaser.Scene {
  private host!: NullCityHost
  private player!: Phaser.Physics.Arcade.Sprite
  private far!: Phaser.GameObjects.TileSprite
  private mid!: Phaser.GameObjects.TileSprite
  private keys!: Keys
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private hud!: Phaser.GameObjects.Text
  private panel: Panel | null = null
  private lastGrounded = 0
  private lastJumpPress = -Infinity

  constructor() { super("City") }

  create() {
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    this.physics.world.setBounds(0, 0, WORLD_W, GAME_H)

    this.add.image(0, 0, "nc-sky").setOrigin(0).setDisplaySize(GAME_W, GAME_H).setScrollFactor(0).setDepth(-30)
    this.far = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-far").setOrigin(0).setScrollFactor(0).setDepth(-20)
    this.mid = this.add.tileSprite(0, 0, GAME_W, GAME_H, "nc-mid").setOrigin(0).setScrollFactor(0).setDepth(-10)

    const ground = this.add.tileSprite(WORLD_W / 2, GAME_H - GROUND_H / 2, WORLD_W, GROUND_H, "nc-ground")
    this.physics.add.existing(ground, true)
    const platforms = this.physics.add.staticGroup()
    for (const [x, y] of PLATFORMS) {
      const platform = platforms.create(x, y, "nc-platform") as Phaser.Physics.Arcade.Image
      const body = platform.body as Phaser.Physics.Arcade.StaticBody
      body.checkCollision.down = false // one-way: land on top, jump up through
      body.checkCollision.left = false
      body.checkCollision.right = false
    }

    this.addDecor()
    this.addNpc()

    this.player = this.physics.add.sprite(140, GROUND_TOP - 40, "nc-player").setDepth(5)
    this.player.setCollideWorldBounds(true)
    this.player.body!.setSize(18, 32).setOffset(3, 4)
    this.physics.add.collider(this.player, ground)
    this.physics.add.collider(this.player, platforms)

    const camera = this.cameras.main
    camera.setBounds(0, 0, WORLD_W, GAME_H)
    camera.startFollow(this.player, true, 0.1, 0.1)

    const keyboard = this.input.keyboard!
    this.cursors = keyboard.createCursorKeys()
    this.keys = keyboard.addKeys({ left: "A", right: "D", up: "W", down: "S", use: "E", enter: "ENTER", esc: "ESC", q: "Q" }) as Keys

    this.prompt = this.add.text(0, 0, "", textStyle(14, "#d9ff57")).setOrigin(0.5, 1).setDepth(20).setVisible(false)
    this.hud = this.add.text(16, 12, "", textStyle(14, "#5eead4")).setScrollFactor(0).setDepth(50)
    this.add.text(16, GAME_H - 28, "← → 이동 · ↑ / Space 점프 · E 상호작용", textStyle(12, "#8e9bb6")).setScrollFactor(0).setDepth(50)

    this.layoutTerminals()
    this.registry.events.on(`changedata-${REGISTRY.records}`, this.layoutTerminals, this)
    this.registry.events.on(`changedata-${REGISTRY.paused}`, this.applyPaused, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.registry.events.off(`changedata-${REGISTRY.records}`, this.layoutTerminals, this)
      this.registry.events.off(`changedata-${REGISTRY.paused}`, this.applyPaused, this)
    })
    if (this.registry.get(REGISTRY.paused)) this.applyPaused(this.registry, true)
  }

  update(time: number) {
    const camera = this.cameras.main
    this.far.tilePositionX = camera.scrollX * 0.12
    this.mid.tilePositionX = camera.scrollX * 0.35

    if (this.panel) {
      this.player.setVelocityX(0)
      this.updatePanel()
      return
    }

    const { left, right, up, space } = this.cursors
    const goLeft = left.isDown || this.keys.left.isDown
    const goRight = right.isDown || this.keys.right.isDown
    const direction = Number(goRight) - Number(goLeft)
    this.player.setVelocityX(direction * PLAYER.speed)
    if (direction) this.player.setFlipX(direction < 0)

    const body = this.player.body as Phaser.Physics.Arcade.Body
    if (body.blocked.down) this.lastGrounded = time
    const JustDown = Phaser.Input.Keyboard.JustDown
    if (JustDown(up) || JustDown(space) || JustDown(this.keys.up)) this.lastJumpPress = time
    if (time - this.lastJumpPress <= PLAYER.bufferMs && time - this.lastGrounded <= PLAYER.coyoteMs) {
      this.player.setVelocityY(-PLAYER.jump)
      this.lastJumpPress = -Infinity
      this.lastGrounded = -Infinity
    }
    const jumpHeld = up.isDown || space.isDown || this.keys.up.isDown
    if (!jumpHeld && body.velocity.y < -PLAYER.jumpCut) this.player.setVelocityY(-PLAYER.jumpCut)

    const spot = nearestInteractable(this.player.x, this.spots)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label}`).setPosition(spot.x, GROUND_TOP - 66)
      if (JustDown(this.keys.use) || JustDown(this.keys.enter)) spot.open()
    }
  }

  private addDecor() {
    const sign = this.add.text(300, GROUND_TOP - 180, "NULL CITY", { ...textStyle(44, "#ff2a8a"), fontStyle: "bold" }).setOrigin(0.5).setDepth(-5)
    this.tweens.add({ targets: sign, alpha: 0.55, duration: 900, yoyo: true, repeat: -1, ease: "Stepped" })
    for (let x = 900; x < WORLD_W; x += 640) {
      this.add.rectangle(x, GROUND_TOP - 70, 6, 140, 0x1a2145).setDepth(-4)
      const lamp = this.add.rectangle(x, GROUND_TOP - 144, 36, 6, x % 1280 ? COLOR.cyan : COLOR.magenta).setDepth(-4)
      this.tweens.add({ targets: lamp, alpha: 0.6, duration: 1400 + (x % 5) * 200, yoyo: true, repeat: -1 })
    }
  }

  private addNpc() {
    const npc = this.add.image(380, GROUND_TOP, "nc-npc").setOrigin(0.5, 1).setDepth(4)
    this.spots.push({
      kind: "npc", x: npc.x, range: INTERACT_RANGE, label: "ECHO와 대화", objects: [npc],
      open: () => this.openPanel({ title: "ECHO", subtitle: "도시 안내 AI", body: NPC_LINES }),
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
    const groups = groupRecordsForTerminals(records, MAX_TERMINALS)
    groups.forEach((group, index) => {
      const x = terminalX(index, groups.length, 760, WORLD_W - 360)
      const terminal = this.add.image(x, GROUND_TOP, "nc-terminal").setOrigin(0.5, 1).setDepth(4)
      const tag = this.add.text(x, GROUND_TOP - 58, `${group.label} · ${group.records.length}`, textStyle(13, "#5eead4")).setOrigin(0.5, 1).setDepth(4)
      this.tweens.add({ targets: tag, alpha: 0.65, duration: 1100, yoyo: true, repeat: -1 })
      this.spots.push({
        kind: "terminal", x, range: INTERACT_RANGE, label: `${group.label} 접속`, objects: [terminal, tag],
        open: () => this.openPanel({
          title: `ARCHIVE // ${group.label}`,
          subtitle: `${group.records.length}개의 기록`,
          emptyText: "저장된 기록이 없습니다.\n'내 경험'에서 기록을 추가하거나 가져와 보세요.",
          items: group.records.map(record => ({
            label: truncateTitle(record.title, 40),
            sub: record.tracks?.slice(1).join(" · "),
            onSelect: () => this.host.openRecord(record.id),
          })),
        }),
      })
    })
    this.hud.setText(`NULL CITY  //  기록 ${records.length}건`)
  }

  /** React asks the scene to freeze while an overlay (record drawer) is open. */
  private applyPaused(_parent: unknown, paused: boolean) {
    const keyboard = this.input.keyboard!
    if (paused) {
      keyboard.enabled = false
      keyboard.disableGlobalCapture() // let the page's inputs receive Space and arrows again
      this.scene.pause()
    } else {
      this.scene.resume()
      keyboard.resetKeys()
      keyboard.enableGlobalCapture()
      keyboard.enabled = true
    }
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
    this.panel = { model, index: 0, container, rows: [] }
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
    container.add(this.add.text(x + 24, y + 350, `↑↓ 선택 · ←→ 페이지 · E/Enter 원본 열기 · Esc 닫기     ${page + 1} / ${total}`, textStyle(12, "#8e9bb6")))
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

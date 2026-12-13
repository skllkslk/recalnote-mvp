import Phaser from "phaser"
import { COLOR, FONT, GAME_H, GAME_W, INTERACT_RANGE, RES } from "../config"
import { NullCityHost, REGISTRY } from "../bridge"
import { addSolid } from "../city"
import { glowAt, lowEffects, neonText, pulse } from "../fx"
import { nearestInteractable2D } from "../logic"
import { bindPause } from "../pause"
import { Walker } from "../walker"
import { Dialogue } from "../dialogue"

const DOOR = { x: GAME_W / 2, y: GAME_H - 34 }
const DJ = { x: GAME_W / 2, y: 214 }
const textStyle = (size: number, color = "#fbeaff"): Phaser.Types.GameObjects.Text.TextStyle => ({ fontFamily: FONT, fontSize: `${size}px`, color, resolution: 2 })

type Spot = { x: number; y: number; range: number; label: string; open: () => void }

const LINES = ["너의 지식은 무엇과 이어지는가?", "별과 별을 이어 한 곡을 만들어 보세. 어떤 노드부터 믹싱해볼까?"]

/**
 * The cinema's main hall, seen from above: a screen on the back wall plays a slow loop of a glowing knowledge
 * graph, MC Cheonra spins at a booth on the stage in front of it, and rows of velvet seats fill the floor. Going
 * up to him opens the real graph, where the player talks it through with him and draws connections.
 */
export class CinemaScene extends Phaser.Scene {
  private host!: NullCityHost
  private hero!: Walker
  private calm = false
  private spots: Spot[] = []
  private prompt!: Phaser.GameObjects.Text
  private talk!: Dialogue

  constructor() { super("Cinema") }

  create() {
    this.cameras.main.setZoom(RES).centerOn(GAME_W / 2, GAME_H / 2)
    this.host = this.registry.get(REGISTRY.host) as NullCityHost
    this.calm = lowEffects()
    this.spots = []
    this.physics.world.setBounds(0, 0, GAME_W, GAME_H)
    const solids = this.physics.add.staticGroup()

    this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x14060e).setDepth(-100)
    this.add.tileSprite(GAME_W / 2, 150 + (GAME_H - 150) / 2, GAME_W, GAME_H - 150, "nc-carpet").setDepth(-90)
    this.addWall()
    this.addScreen()
    this.addStage(solids)
    this.addSeats(solids)
    this.addLobby(solids)
    this.addDoor()

    this.hero = new Walker(this, DOOR.x, DOOR.y - 34)
    this.physics.add.collider(this.hero.sprite, solids)

    this.prompt = this.add.text(0, 0, "", { ...textStyle(14, "#d9ff57"), stroke: "#0a0612", strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(2000).setVisible(false)
    this.add.text(16, 12, "CYBER CINEMA  //  지식 노드 상영관", { ...textStyle(14), backgroundColor: "#0a0f24d0", padding: { x: 8, y: 5 } }).setDepth(2100)
    this.add.text(16, GAME_H - 30, "← → ↑ ↓ 이동 · MC 천라 앞에서 E: 지식 그래프 · 아래쪽 문에서 E: 거리로", { ...textStyle(12), backgroundColor: "#0a0f24d0", padding: { x: 8, y: 4 } }).setDepth(2100)

    this.addAmbient()
    bindPause(this)
    this.talk = new Dialogue(this)
    this.time.delayedCall(450, () => this.talk.open("MC 천라", 0xff2a8a, LINES, () => this.host.openGraph(), "nc-monk-0"))
  }

  update() {
    if (this.talk.active) { this.hero.update(true); this.talk.update(); return }
    this.hero.update(false)
    const spot = nearestInteractable2D(this.hero.x, this.hero.feetY, this.spots)
    this.prompt.setVisible(!!spot)
    if (spot) {
      this.prompt.setText(`[E] ${spot.label}`).setPosition(this.hero.x, this.hero.feetY - 84)
      if (this.hero.pressedUse()) spot.open()
    }
  }

  private addWall() {
    this.add.rectangle(GAME_W / 2, 75, GAME_W, 150, 0x1a0a14).setDepth(-80)
    for (let x = 0; x < GAME_W; x += 60) this.add.rectangle(x, 75, 3, 150, 0x2a1020).setDepth(-79)
    this.add.rectangle(GAME_W / 2, 150, GAME_W, 6, 0xd9a050).setDepth(-78)
    this.add.rectangle(GAME_W / 2, 156, GAME_W, 3, 0xff2a8a).setDepth(-78)
    for (const x of [70, GAME_W - 70]) this.add.image(x, 150, "nc-curtain").setOrigin(0.5, 1).setDepth(-70)
    for (const x of [200, 760]) { // film posters on the wall
      this.add.rectangle(x, 60, 56, 80, 0xffd070).setDepth(-77)
      this.add.rectangle(x, 60, 48, 72, x < 480 ? 0x1a4a7a : 0x7a1a4a).setDepth(-76)
      this.add.circle(x, 52, 13, x < 480 ? 0x7ae8ff : 0xff7a9a).setDepth(-75)
      this.add.rectangle(x, 84, 36, 5, 0xffffff, 0.8).setDepth(-75)
    }
  }

  /** The screen plays a slow loop of a glowing knowledge graph: nodes twinkle and their lines pulse. */
  private addScreen() {
    const x = GAME_W / 2, y = 78, w = 380, h = 116
    this.add.rectangle(x, y, w + 20, h + 20, 0x0a0612).setStrokeStyle(3, COLOR.magenta).setDepth(-60)
    this.add.rectangle(x, y, w, h, 0x120a2a).setDepth(-59)
    const nodes = [[-150, -20], [-90, 24], [-40, -30], [20, 10], [70, -36], [130, 18], [150, -26], [-10, 38], [-120, 36]].map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
    const edges = [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [3, 7], [1, 8], [2, 4], [7, 5]]
    const lines = this.add.graphics().setDepth(-58)
    lines.lineStyle(2, COLOR.cyan, 0.7)
    for (const [a, b] of edges) lines.lineBetween(nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y)
    nodes.forEach((node, i) => {
      const dot = this.add.circle(node.x, node.y, 7, [COLOR.cyan, COLOR.magenta, 0xd9ff57, COLOR.amber][i % 4]).setDepth(-57)
      pulse(this, dot, 0.35, 700 + i * 140, this.calm)
    })
    pulse(this, lines, 0.45, 1800, this.calm)
    neonText(this, x, 18, "NOW SHOWING  ·  나의 지식 그래프", 13, "#ffb02e").setDepth(-56)
    glowAt(this, x, y, COLOR.magenta, 6, 2, 0.22, -55)
    glowAt(this, x, 240, 0x7a5aff, 9, 3, 0.1, -85)
  }

  /** The DJ stage under the screen with MC Cheonra behind his booth. */
  private addStage(solids: Phaser.Physics.Arcade.StaticGroup) {
    this.add.rectangle(DJ.x, 190, 340, 64, 0x6a4424).setStrokeStyle(2, 0xd9a050).setDepth(-40)
    this.add.rectangle(DJ.x, 214, 340, 6, COLOR.magenta).setDepth(-39)
    const monk = this.add.sprite(DJ.x, DJ.y - 6, "nc-monk-0").setOrigin(0.5, 1).setDepth(DJ.y - 6)
    monk.anims.play("nc-monk-idle", true)
    this.add.image(DJ.x + 4, DJ.y + 12, "nc-dj-booth").setOrigin(0.5, 1).setDepth(DJ.y + 12)
    glowAt(this, DJ.x, DJ.y - 26, COLOR.magenta, 2.8, 1.2, 0.28, DJ.y + 13)
    const note = this.add.text(DJ.x + 52, DJ.y - 76, "♪", textStyle(20, "#22e8ff")).setDepth(DJ.y + 14)
    if (!this.calm) this.tweens.add({ targets: note, y: note.y - 26, alpha: 0, duration: 1500, repeat: -1, ease: "Sine.easeOut" })
    addSolid(this, solids, DJ.x + 4, DJ.y - 4, 150, 24)
    this.spots.push({ x: DJ.x, y: DJ.y + 26, range: 96, label: "MC 천라와 지식 그래프", open: () => this.host.openGraph() })
  }

  /** Two blocks of seats with an aisle between them; the seats block, the aisle does not. */
  private addSeats(solids: Phaser.Physics.Arcade.StaticGroup) {
    for (const [index, y] of [300, 352, 404].entries()) {
      for (const x0 of [96, 600]) {
        for (let i = 0; i < 6; i++) {
          const x = x0 + i * 44
          this.add.image(x, y, "nc-seat").setOrigin(0.5, 1).setDepth(y)
          void index
        }
        addSolid(this, solids, x0 + 110, y - 8, 264, 14)
      }
    }
    for (const x of [GAME_W / 2 - 50, GAME_W / 2 + 50]) this.add.rectangle(x, 400, 3, 240, 0xffd070, 0.35).setDepth(-85) // aisle lights
  }

  /** The lobby along the bottom wall: ticket booth, candy rack, drink fridge, snack bar and the popcorn machine. */
  private addLobby(solids: Phaser.Physics.Arcade.StaticGroup) {
    const stand = (key: string, x: number, feet: number, footW: number, label: string, color: string, scale = 1) => {
      this.add.image(x, feet, key).setOrigin(0.5, 1).setScale(scale).setDepth(feet)
      addSolid(this, solids, x, feet - 12, footW, 22)
      neonText(this, x, feet - 100 * scale - 14, label, 12, color).setDepth(feet + 1)
      glowAt(this, x, feet - 50 * scale, Phaser.Display.Color.HexStringToColor(color).color, 1.6 * scale, 1.2, 0.18, feet + 1)
    }
    stand("nc-ticket-booth", 150, 505, 150, "TICKET  매표소", "#ff7ac8")
    stand("nc-candy-rack", 290, 505, 56, "CANDY  사탕·젤리", "#ffd35a")
    stand("nc-drink-fridge", 650, 505, 54, "DRINKS  음료", "#7ae8ff")
    stand("nc-snack-bar", 790, 508, 180, "SNACK  핫도그·나쵸", "#ffb02e")
    stand("nc-popcorn", 905, 505, 60, "POPCORN", "#ffd070")
  }

  private addDoor() {
    this.add.image(DOOR.x, GAME_H, "nc-cinema-door").setOrigin(0.5, 1).setDepth(-20)
    neonText(this, DOOR.x, GAME_H - 56, "EXIT", 13, "#6aff9a").setDepth(-19)
    glowAt(this, DOOR.x, GAME_H - 30, 0x7ae8ff, 2.4, 0.9, 0.22, -18)
    this.spots.push({ x: DOOR.x, y: DOOR.y, range: INTERACT_RANGE + 20, label: "출입문 · 거리로 나가기", open: () => { this.host.leaveCinema(); this.scene.start("City") } })
  }

  private addAmbient() {
    this.add.particles(0, GAME_H, "nc-dot", {
      emitZone: { type: "random", source: new Phaser.Geom.Rectangle(0, 0, GAME_W, 1) },
      speedY: { min: -16, max: -6 }, speedX: { min: -4, max: 4 }, lifespan: 9000,
      alpha: { start: 0.35, end: 0 }, scale: { start: 1, end: 1.6 }, tint: 0xffb0e0, frequency: this.calm ? 900 : 380,
    }).setDepth(1500)
  }
}

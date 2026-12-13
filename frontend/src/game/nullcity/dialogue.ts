import Phaser from "phaser"
import { FONT, GAME_H, GAME_W } from "./config"

const DEPTH = 5000
const BOX = { x: 40, y: GAME_H - 150, w: GAME_W - 80, h: 124 }

/**
 * An RPG dialogue window along the bottom of the screen. The NPC speaks line by line; E / Enter / Space or a
 * click moves on, and after the last line `onDone` runs (the scenes use it to open the real window straight away).
 */
export class Dialogue {
  active = false
  private readonly items: Phaser.GameObjects.GameObject[] = []
  private readonly body: Phaser.GameObjects.Text
  private readonly name: Phaser.GameObjects.Text
  private readonly hint: Phaser.GameObjects.Text
  private readonly portrait: Phaser.GameObjects.Image
  private readonly portraitFrame: Phaser.GameObjects.Rectangle
  private readonly frame: Phaser.GameObjects.Rectangle
  private readonly keys: Phaser.Input.Keyboard.Key[]
  private lines: string[] = []
  private index = 0
  private shown = 0
  private onDone: () => void = () => {}
  private timer?: Phaser.Time.TimerEvent

  constructor(private readonly scene: Phaser.Scene) {
    const add = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Depth & Phaser.GameObjects.Components.Visible>(item: T): T => { item.setDepth(DEPTH).setVisible(false); this.items.push(item); return item }
    const cx = BOX.x + BOX.w / 2, cy = BOX.y + BOX.h / 2
    this.frame = add(scene.add.rectangle(cx, cy, BOX.w, BOX.h, 0x0a0f24, 0.95).setStrokeStyle(3, 0x22e8ff))
    this.portraitFrame = add(scene.add.rectangle(BOX.x + 84, BOX.y + BOX.h / 2, 128, 108, 0x16203c, 1).setStrokeStyle(3, 0x22e8ff))
    this.portrait = add(scene.add.image(BOX.x + 84, BOX.y + BOX.h / 2 - 54 + 4, "nc-dot").setOrigin(0.5, 0)) as Phaser.GameObjects.Image
    this.name = add(scene.add.text(BOX.x + 18, BOX.y - 14, "", { fontFamily: FONT, fontSize: "15px", color: "#0a0f24", backgroundColor: "#22e8ff", padding: { x: 12, y: 5 }, resolution: 2 }))
    this.body = add(scene.add.text(BOX.x + 172, BOX.y + 24, "", { fontFamily: FONT, fontSize: "19px", color: "#f4f8ff", lineSpacing: 6, wordWrap: { width: BOX.w - 200 }, resolution: 2 }))
    this.hint = add(scene.add.text(BOX.x + BOX.w - 18, BOX.y + BOX.h - 12, "", { fontFamily: FONT, fontSize: "13px", color: "#d9ff57", resolution: 2 }).setOrigin(1, 1))
    this.frame.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.advance())
    const keyboard = scene.input.keyboard!
    this.keys = [keyboard.addKey("E"), keyboard.addKey("ENTER"), keyboard.addKey("SPACE")]
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.timer?.remove(false); this.active = false })
  }

  /** `portraitKey` is a character texture; its head and shoulders are shown in the frame beside the text. */
  open(speaker: string, color: number, lines: string[], onDone: () => void, portraitKey?: string) {
    for (const key of this.keys) Phaser.Input.Keyboard.JustDown(key) // drop presses made before the window opened
    this.lines = lines
    this.index = 0
    this.onDone = onDone
    this.active = true
    this.frame.setStrokeStyle(3, color)
    this.portraitFrame.setStrokeStyle(3, color)
    const hasPortrait = !!portraitKey && this.scene.textures.exists(portraitKey)
    if (hasPortrait) {
      const texture = this.scene.textures.get(portraitKey!).getSourceImage()
      const scale = 2.5
      this.portrait.setTexture(portraitKey!).setScale(scale).setCrop(0, 0, texture.width, 40).setPosition(BOX.x + 84, BOX.y + BOX.h / 2 - 50)
    }
    this.name.setText(speaker).setBackgroundColor(`#${color.toString(16).padStart(6, "0")}`)
    for (const item of this.items) (item as Phaser.GameObjects.Components.Visible & Phaser.GameObjects.GameObject).setVisible(true)
    this.portrait.setVisible(hasPortrait); this.portraitFrame.setVisible(hasPortrait)
    this.start()
  }

  /** Call once per frame while `active`. */
  update() {
    if (this.keys.some(key => Phaser.Input.Keyboard.JustDown(key))) this.advance()
  }

  private start() {
    this.timer?.remove(false)
    this.shown = 0
    const text = this.lines[this.index]
    this.body.setText("")
    this.hint.setText("")
    this.timer = this.scene.time.addEvent({
      delay: 28, loop: true,
      callback: () => {
        this.shown++
        this.body.setText(text.slice(0, this.shown))
        if (this.shown >= text.length) this.finishLine()
      },
    })
  }

  private finishLine() {
    this.timer?.remove(false)
    this.timer = undefined
    this.body.setText(this.lines[this.index])
    this.hint.setText(this.index >= this.lines.length - 1 ? "▶ 시작  [E / Enter / Space]" : "▶ 다음  [E / Enter / Space]")
  }

  private advance() {
    if (!this.active) return
    if (this.timer) { this.finishLine(); return }
    if (this.index < this.lines.length - 1) { this.index++; this.start(); return }
    this.close()
    this.onDone()
  }

  close() {
    this.active = false
    this.timer?.remove(false)
    for (const item of this.items) (item as Phaser.GameObjects.Components.Visible & Phaser.GameObjects.GameObject).setVisible(false)
  }
}

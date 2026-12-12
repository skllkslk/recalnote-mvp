import Phaser from "phaser"

type Draw = (g: Phaser.GameObjects.Graphics) => void

function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: Draw) {
  const g = scene.make.graphics()
  draw(g)
  g.generateTexture(key, width, height)
  g.destroy()
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST)
}

/** Neon colours for the cabinets: magenta, cyan, amber, green. */
export const CABINET_NEON = [0xff2a8a, 0x22e8ff, 0xffb02e, 0x4aff9a]

/**
 * Where the hoop sits inside the basketball machine texture, so the scene can aim shots at it, and where the
 * balls wait on the ramp.
 */
export const HOOP = { x: 45, y: 40, rampX: 74, rampY: 82 }

/**
 * Textures for an arcade: four upright game cabinets (shooter, maze chase, racer, fighter), a basketball
 * machine with a hoop and ramp, a dance machine, an air-hockey table and a sticker-photo booth. All drawn in code.
 */
export function bakeGameMachineTextures(scene: Phaser.Scene) {
  // upright cabinets: dark body, neon side art, a marquee, a CRT showing a tiny game, a joystick panel, a coin door
  CABINET_NEON.forEach((neon, n) => {
    bake(scene, `nc-arcade-${n}`, 64, 104, g => {
      g.fillStyle(0x14182c, 1); g.fillRect(0, 0, 64, 104)
      g.fillStyle(neon, 0.9); g.fillRect(0, 0, 3, 104); g.fillRect(61, 0, 3, 104); g.fillRect(0, 0, 64, 2)
      g.fillStyle(0x0b0f1e, 1); g.fillRect(4, 4, 56, 16)
      g.fillStyle(neon, 0.8); g.fillRect(8, 8, 40, 3); g.fillRect(8, 14, 24, 3)
      g.fillStyle(0x05070f, 1); g.fillRect(6, 24, 52, 40)
      if (n === 0) { // shooter: rows of invaders and a ship
        g.fillStyle(0x6aff9a, 1)
        for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) g.fillRect(10 + c * 9, 28 + r * 8, 6, 4)
        g.fillStyle(0x22e8ff, 1); g.fillRect(28, 58, 8, 3); g.fillRect(31, 55, 2, 3)
        g.fillStyle(0xffffff, 1); g.fillRect(32, 46, 1, 5)
      } else if (n === 1) { // maze chase: walls, dots, a chomper and a ghost
        g.lineStyle(2, 0x2a4aff, 1); g.strokeRect(10, 28, 44, 32); g.strokeRect(18, 36, 28, 16)
        g.fillStyle(0xffe070, 1); for (let x = 14; x < 52; x += 6) g.fillRect(x, 32, 2, 2)
        g.fillCircle(24, 44, 4)
        g.fillStyle(0xff5aa0, 1); g.fillCircle(40, 44, 4); g.fillRect(36, 44, 8, 4)
      } else if (n === 2) { // racer: a road running to the horizon and a car
        g.fillStyle(0x3a3a50, 1); g.fillTriangle(32, 28, 12, 62, 52, 62)
        g.fillStyle(0xffd23a, 1); g.fillRect(31, 34, 2, 4); g.fillRect(31, 42, 2, 5); g.fillRect(31, 51, 2, 6)
        g.fillStyle(0xff3a5a, 1); g.fillRect(28, 54, 8, 5)
      } else { // fighter: two health bars and two fighters
        g.fillStyle(0x4aff9a, 1); g.fillRect(8, 26, 22, 3)
        g.fillStyle(0xff3a5a, 1); g.fillRect(34, 26, 22, 3)
        g.fillStyle(0x22e8ff, 1); g.fillRect(14, 40, 8, 20)
        g.fillStyle(0xff2a8a, 1); g.fillRect(42, 40, 8, 20)
      }
      g.fillStyle(0x2a3052, 1); g.fillRect(2, 66, 60, 14)
      g.fillStyle(0xe0405a, 1); g.fillCircle(16, 72, 4)
      g.fillStyle(0x9aa4b8, 1); g.fillRect(15, 74, 2, 5)
      g.fillStyle(0xffd23a, 1); g.fillRect(34, 70, 6, 6)
      g.fillStyle(0x22e8ff, 1); g.fillRect(43, 70, 6, 6)
      g.fillStyle(0xff2a8a, 1); g.fillRect(52, 70, 6, 6)
      g.fillStyle(0x0b0f1e, 1); g.fillRect(22, 84, 20, 14)
      g.fillStyle(neon, 0.9); g.fillRect(30, 88, 4, 6)
      g.fillStyle(0x0b0f1e, 1); g.fillRect(0, 98, 64, 6)
    })
  })

  // a basketball machine: backboard, hoop with a net, a score display, a ramp of balls, neon sides
  bake(scene, "nc-basketball", 90, 120, g => {
    g.fillStyle(0x14182c, 1); g.fillRect(0, 56, 90, 64)
    g.fillStyle(0xff7a2a, 0.9); g.fillRect(0, 56, 3, 64); g.fillRect(87, 56, 3, 64)
    g.fillStyle(0x24294a, 1); g.fillRect(0, 0, 4, 60); g.fillRect(86, 0, 4, 60)
    g.fillStyle(0xe8ecf4, 1); g.fillRect(18, 2, 54, 34)
    g.fillStyle(0xff3a3a, 1); g.fillRect(34, 12, 22, 16)
    g.fillStyle(0xe8ecf4, 1); g.fillRect(37, 15, 16, 10)
    g.fillStyle(0xff7a2a, 1); g.fillRect(31, 36, 28, 3)
    g.fillStyle(0xffffff, 0.7); for (let i = 0; i < 5; i++) g.fillRect(33 + i * 6, 39, 1, 14)
    g.fillStyle(0xffffff, 0.45); g.fillRect(33, 46, 24, 1); g.fillRect(35, 52, 20, 1)
    g.fillStyle(0x070a12, 1); g.fillRect(26, 58, 38, 14)
    g.fillStyle(0xff3a3a, 1); g.fillRect(30, 61, 6, 8); g.fillRect(40, 61, 6, 8); g.fillRect(52, 61, 8, 8)
    g.fillStyle(0x070a12, 1); g.fillRect(30, 63, 3, 4); g.fillRect(43, 63, 1, 4)
    g.fillStyle(0x24294a, 1); g.fillTriangle(4, 78, 86, 78, 86, 92); g.fillRect(4, 78, 82, 6)
    g.fillStyle(0xff7a2a, 1); for (const x of [14, 30, 46, 62, 76]) { g.fillCircle(x, 80, 5) }
    g.fillStyle(0x3a1a08, 1); for (const x of [14, 30, 46, 62, 76]) { g.fillRect(x - 5, 80, 10, 1) }
    g.fillStyle(0x070b16, 1); g.fillRect(8, 98, 26, 14)
    g.fillStyle(0xff7a2a, 0.9); g.fillRect(14, 102, 6, 6)
    g.fillStyle(0x0e1224, 1); g.fillRect(0, 112, 90, 8)
    g.fillStyle(0xff7a2a, 0.9); g.fillRect(0, 118, 90, 2)
  })
  bake(scene, "nc-ball", 10, 10, g => {
    g.fillStyle(0xff7a2a, 1); g.fillCircle(5, 5, 5)
    g.fillStyle(0x5a2a08, 1); g.fillRect(0, 5, 10, 1); g.fillRect(5, 0, 1, 10)
  })

  // a dance machine: a screen of falling arrows over a pad with four lit arrow panels
  bake(scene, "nc-dance", 96, 112, g => {
    g.fillStyle(0x14182c, 1); g.fillRect(6, 0, 84, 52)
    g.fillStyle(0xb060ff, 0.9); g.fillRect(6, 0, 84, 2); g.fillRect(6, 0, 3, 52); g.fillRect(87, 0, 3, 52)
    g.fillStyle(0x05070f, 1); g.fillRect(12, 6, 72, 40)
    const arrows: [number, number, number][] = [[20, 12, 0xff2a8a], [36, 22, 0x22e8ff], [52, 10, 0xffb02e], [68, 26, 0x4aff9a]]
    for (const [x, y, color] of arrows) { g.fillStyle(color, 1); g.fillTriangle(x + 6, y, x, y + 10, x + 12, y + 10); g.fillRect(x + 4, y + 10, 4, 6) }
    g.fillStyle(0x0e1224, 1); g.fillRect(0, 52, 96, 10)
    g.fillStyle(0xb060ff, 0.9); g.fillRect(0, 52, 96, 2)
    g.fillStyle(0x1a2034, 1); g.fillRect(0, 62, 96, 50)
    const panels: [number, number, number, number][] = [[34, 64, 0xff2a8a, 0], [10, 84, 0x22e8ff, 1], [58, 84, 0xffb02e, 2], [34, 84, 0x4aff9a, 3]]
    for (const [px, py, color, dir] of panels) {
      g.fillStyle(0x0b0f1e, 1); g.fillRect(px, py, 22, 22)
      g.lineStyle(2, color, 1); g.strokeRect(px + 1, py + 1, 20, 20)
      g.fillStyle(color, 0.9)
      if (dir === 0) g.fillTriangle(px + 11, py + 4, px + 4, py + 16, px + 18, py + 16)
      else if (dir === 3) g.fillTriangle(px + 11, py + 18, px + 4, py + 6, px + 18, py + 6)
      else if (dir === 1) g.fillTriangle(px + 4, py + 11, px + 16, py + 4, px + 16, py + 18)
      else g.fillTriangle(px + 18, py + 11, px + 6, py + 4, px + 6, py + 18)
    }
  })

  // an air-hockey table with neon rims
  bake(scene, "nc-airhockey", 140, 56, g => {
    g.fillStyle(0x0e1224, 1); g.fillRect(0, 14, 140, 8)
    g.fillStyle(0x22e8ff, 0.9); g.fillRect(0, 14, 140, 2); g.fillStyle(0xff2a8a, 0.9); g.fillRect(0, 20, 140, 2)
    g.fillStyle(0x0b2a3a, 1); g.fillRect(4, 22, 132, 14)
    g.fillStyle(0xffffff, 0.35); g.fillRect(69, 22, 2, 14)
    g.lineStyle(1, 0xffffff, 0.35); g.strokeCircle(70, 29, 8)
    g.fillStyle(0x070a12, 1); g.fillRect(4, 22, 12, 14); g.fillRect(124, 22, 12, 14)
    g.fillStyle(0xff3a3a, 1); g.fillRect(7, 26, 6, 6); g.fillRect(127, 26, 6, 6)
    g.fillStyle(0x24294a, 1); g.fillRect(0, 36, 140, 5)
    g.fillStyle(0x14182c, 1); g.fillRect(10, 41, 6, 15); g.fillRect(124, 41, 6, 15)
  })
  bake(scene, "nc-puck", 9, 9, g => {
    g.fillStyle(0xdffbff, 1); g.fillCircle(4, 4, 4)
    g.fillStyle(0x22e8ff, 1); g.fillCircle(4, 4, 2)
  })

  // a sticker-photo booth: a neon-framed cabin with a curtain, a lit sign box and a step
  bake(scene, "nc-photobooth", 64, 112, g => {
    g.fillStyle(0x14182c, 1); g.fillRect(0, 0, 64, 112)
    g.fillStyle(0xff2a8a, 0.9); g.fillRect(0, 0, 3, 112); g.fillRect(61, 0, 3, 112); g.fillRect(0, 0, 64, 2)
    g.fillStyle(0x0b0f1e, 1); g.fillRect(6, 6, 52, 20)
    g.fillStyle(0xff2a8a, 0.85); g.fillRect(10, 10, 44, 3); g.fillRect(10, 18, 30, 3)
    g.fillStyle(0xd04a8a, 1); g.fillRect(6, 30, 52, 62)
    g.fillStyle(0xa83070, 1); for (let x = 12; x < 58; x += 10) g.fillRect(x, 30, 3, 62)
    g.fillStyle(0xe880b8, 1); g.fillRect(6, 30, 52, 4)
    g.fillStyle(0x0b0f1e, 1); g.fillRect(0, 96, 64, 16)
    g.fillStyle(0xffd23a, 1); g.fillRect(24, 100, 16, 4)
  })
}

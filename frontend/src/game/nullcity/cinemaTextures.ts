import Phaser from "phaser"

function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: (g: Phaser.GameObjects.Graphics) => void) {
  const g = scene.make.graphics()
  draw(g)
  g.generateTexture(key, width, height)
  g.destroy()
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST)
}

/** The cinema interior: patterned carpet, velvet seats, curtains and the lobby door. */
export function bakeCinemaTextures(scene: Phaser.Scene) {
  bake(scene, "nc-carpet", 64, 64, g => {
    g.fillStyle(0x3a0e1c, 1); g.fillRect(0, 0, 64, 64)
    g.fillStyle(0x4e1428, 1); g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32)
    g.fillStyle(0x7a2a44, 1); g.fillRect(14, 14, 4, 4); g.fillRect(46, 46, 4, 4)
    g.fillStyle(0xd9a050, 0.55); g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64)
    g.fillStyle(0x24060e, 1); g.fillRect(30, 30, 4, 4)
  })
  // a velvet seat seen from the front: tall back, armrests, a cushion
  bake(scene, "nc-seat", 38, 42, g => {
    g.fillStyle(0x6a0f2a, 1); g.fillRect(4, 0, 30, 26); g.fillStyle(0x8a1a3a, 1); g.fillRect(4, 0, 30, 5)
    g.fillStyle(0x4a0a1e, 1); g.fillRect(0, 12, 6, 24); g.fillRect(32, 12, 6, 24)
    g.fillStyle(0x7a1432, 1); g.fillRect(6, 24, 26, 14); g.fillStyle(0x4a0a1e, 1); g.fillRect(6, 36, 26, 4)
    g.fillStyle(0xd9a050, 1); g.fillRect(17, 10, 4, 3)
  })
  bake(scene, "nc-curtain", 96, 190, g => {
    g.fillStyle(0x7a0f26, 1); g.fillRect(0, 0, 96, 190)
    for (let x = 0; x < 96; x += 16) { g.fillStyle(x % 32 ? 0x5a0a1c : 0x9a1a38, 1); g.fillRect(x, 0, 8, 190) }
    g.fillStyle(0xd9a050, 1); g.fillRect(0, 0, 96, 8); g.fillRect(0, 150, 96, 4)
    g.fillStyle(0x000000, 0.35); g.fillRect(0, 154, 96, 36)
  })
  bake(scene, "nc-cinema-door", 110, 46, g => {
    g.fillStyle(0x1a0a10, 1); g.fillRect(0, 0, 110, 46)
    g.fillStyle(0xd9a050, 1); g.fillRect(0, 0, 110, 4)
    g.fillStyle(0x24141e, 1); g.fillRect(8, 8, 94, 38)
    g.fillStyle(0x7ae8ff, 0.45); g.fillRect(12, 12, 40, 34); g.fillRect(58, 12, 40, 34)
    g.fillStyle(0xffffff, 0.2); g.fillTriangle(12, 12, 40, 12, 12, 40)
    g.fillStyle(0xc8ccd4, 1); g.fillRect(50, 24, 3, 12); g.fillRect(57, 24, 3, 12)
  })
  bake(scene, "nc-popcorn", 70, 66, g => {
    g.fillStyle(0xe8e0c0, 1); g.fillRect(4, 30, 62, 36); g.fillStyle(0xc03a3a, 1); for (let x = 4; x < 66; x += 14) g.fillRect(x, 30, 7, 36)
    g.fillStyle(0xfff0a0, 1); for (const [x, y] of [[10, 16], [22, 10], [36, 14], [48, 8], [58, 18], [30, 22]]) g.fillCircle(x, y, 7)
    g.fillStyle(0xffd070, 1); g.fillCircle(24, 12, 3); g.fillCircle(50, 11, 3)
  })

  // ---- lobby: ticket booth, snack bar, drink fridge and a candy rack
  bake(scene, "nc-ticket-booth", 170, 100, g => {
    g.fillStyle(0x3a0e1c, 1); g.fillRect(0, 20, 170, 80); g.fillStyle(0x6a1a34, 1); g.fillRect(4, 24, 162, 72)
    g.fillStyle(0xd9a050, 1); g.fillRect(0, 18, 170, 5); g.fillRect(0, 94, 170, 6)
    g.fillStyle(0x7ae8ff, 0.5); g.fillRect(14, 34, 142, 34)           // glass window
    g.fillStyle(0xffffff, 0.25); g.fillTriangle(14, 34, 60, 34, 14, 66)
    g.fillStyle(0x1a0a10, 1); g.fillRect(14, 68, 142, 8)               // slot shelf
    g.fillStyle(0xfff0c8, 1); g.fillRect(40, 70, 24, 5); g.fillRect(70, 70, 24, 5)  // tickets
    g.fillStyle(0xff2a8a, 1); g.fillRect(20, 0, 130, 20); g.fillStyle(0xfff0c8, 1); g.fillRect(24, 4, 122, 12)
    g.fillStyle(0xc02a3a, 1); for (let x = 30; x < 140; x += 22) g.fillRect(x, 7, 12, 6)
  })
  bake(scene, "nc-snack-bar", 200, 104, g => {
    g.fillStyle(0xc8c8dc, 1); g.fillRect(0, 44, 200, 60); g.fillStyle(0x9a9ab4, 1); g.fillRect(0, 44, 200, 7)
    g.fillStyle(0x22223a, 1); g.fillRect(6, 56, 188, 40)
    g.fillStyle(0xff5ad0, 1); g.fillRect(0, 98, 200, 4)
    // candy jars along the back
    for (let i = 0; i < 6; i++) { g.fillStyle(0xdff6ff, 0.85); g.fillRect(8 + i * 24, 10, 18, 32); g.fillStyle([0xff5a7a, 0xffd35a, 0x7aff9a, 0x7ae8ff, 0xd9a0ff, 0xff9a3a][i], 1); g.fillRect(10 + i * 24, 20, 14, 20); g.fillStyle(0xb8c0d0, 1); g.fillRect(8 + i * 24, 6, 18, 5) }
    // hot-dog roller, nachos tray and soda taps on the counter
    g.fillStyle(0x8a909c, 1); g.fillRect(150, 36, 40, 8); g.fillStyle(0xc0603a, 1); for (let i = 0; i < 4; i++) g.fillRect(153 + i * 9, 32, 7, 6)
    g.fillStyle(0xffc030, 1); g.fillTriangle(110, 44, 140, 44, 125, 28); g.fillStyle(0xe8a020, 1); g.fillTriangle(118, 44, 134, 44, 126, 34)
    g.fillStyle(0x6a6e78, 1); for (const x of [78, 90, 102]) { g.fillRect(x, 24, 5, 20); g.fillStyle(0xff5a7a, 1); g.fillRect(x, 22, 5, 3); g.fillStyle(0x6a6e78, 1) }
    g.fillStyle(0xfff0c8, 1); g.fillRect(14, 62, 60, 20); g.fillStyle(0x2a0a10, 1); g.fillRect(18, 66, 52, 4); g.fillRect(18, 74, 36, 3)
  })
  bake(scene, "nc-drink-fridge", 64, 112, g => {
    g.fillStyle(0x24242e, 1); g.fillRect(0, 0, 64, 112); g.fillStyle(0xcfeaff, 0.9); g.fillRect(5, 12, 54, 90)
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { g.fillStyle([0xff5a5a, 0x5ab8ff, 0xffd35a, 0x7aff9a, 0xff9ad0][(r + c) % 5], 1); g.fillRect(9 + c * 17, 18 + r * 21, 12, 17); g.fillStyle(0xffffff, 0.5); g.fillRect(10 + c * 17, 19 + r * 21, 3, 5) }
    g.fillStyle(0x5ee8ff, 1); g.fillRect(0, 0, 64, 8); g.fillStyle(0x0a0a14, 1); g.fillRect(8, 2, 48, 4)
  })
  bake(scene, "nc-candy-rack", 70, 96, g => {
    g.fillStyle(0x8a909c, 1); g.fillRect(4, 8, 4, 88); g.fillRect(62, 8, 4, 88)
    for (let r = 0; r < 4; r++) {
      g.fillStyle(0x5a606e, 1); g.fillRect(4, 20 + r * 22, 62, 4)
      for (let c = 0; c < 4; c++) { g.fillStyle([0xff5a7a, 0xffd35a, 0x5ae8ff, 0x7aff9a, 0xd9a0ff][(r * 2 + c) % 5], 1); g.fillRect(10 + c * 14, 8 + r * 22, 10, 12); g.fillStyle(0xffffff, 0.6); g.fillRect(12 + c * 14, 10 + r * 22, 3, 4) }
    }
    g.fillStyle(0xff2a8a, 1); g.fillRect(0, 0, 70, 8)
  })
}

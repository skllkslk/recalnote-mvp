import Phaser from "phaser"

function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: (g: Phaser.GameObjects.Graphics) => void) {
  const g = scene.make.graphics()
  draw(g)
  g.generateTexture(key, width, height)
  g.destroy()
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST)
}

/** Floor, wall and small props for the top-down arcade (the machines themselves reuse the gaming-hall sprites). */
export function bakeArcadeInterior(scene: Phaser.Scene) {
  // a bold two-tone checkerboard, so the hall reads like a puzzle board
  bake(scene, "nc-ar-floor", 128, 128, g => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const dark = (x + y) % 2 === 0
      g.fillStyle(dark ? 0xb4acea : 0xf6f2ff, 1); g.fillRect(x * 64, y * 64, 64, 64)
      g.fillStyle(dark ? 0xa098e0 : 0xe4def8, 1); g.fillRect(x * 64, y * 64 + 60, 64, 4); g.fillRect(x * 64 + 60, y * 64, 4, 64)
      g.fillStyle(dark ? 0xc8c2f4 : 0xffffff, 1); g.fillRect(x * 64 + 4, y * 64 + 4, 20, 3)
    }
  })
  bake(scene, "nc-ar-wall", 64, 130, g => {
    g.fillStyle(0x6a5ab0, 1); g.fillRect(0, 0, 64, 130)
    g.fillStyle(0x8a7ad0, 1); g.fillRect(0, 0, 64, 112)
    g.fillStyle(0x6a5ab0, 1); g.fillRect(0, 0, 2, 112); g.fillRect(31, 0, 2, 112)
    g.fillStyle(0xa898e8, 1); for (let y = 12; y < 112; y += 24) g.fillRect(6, y, 22, 2)
    g.fillStyle(0x4a3c88, 1); g.fillRect(0, 112, 64, 18)
    g.fillStyle(0xff7ad0, 1); g.fillRect(0, 108, 64, 3); g.fillStyle(0x7af0ff, 1); g.fillRect(0, 111, 64, 2)
  })
  bake(scene, "nc-ar-stool", 20, 24, g => {
    g.fillStyle(0x14141c, 1); g.fillRect(9, 10, 3, 12); g.fillRect(3, 21, 15, 3)
    g.fillStyle(0xff5ad0, 1); g.fillEllipse(10, 8, 18, 10); g.fillStyle(0xffa0e8, 1); g.fillEllipse(10, 6, 12, 5)
  })
  bake(scene, "nc-ar-plant", 30, 44, g => {
    g.fillStyle(0xf0f0f8, 1); g.fillRect(5, 28, 20, 16); g.fillStyle(0x8a8aa0, 1); g.fillRect(5, 28, 20, 3)
    g.fillStyle(0x2ea04a, 1); for (const [x, y, r] of [[15, 16, 9], [8, 20, 7], [22, 20, 7], [15, 8, 6]]) g.fillCircle(x, y, r)
    g.fillStyle(0x58e07a, 1); g.fillCircle(12, 12, 4); g.fillCircle(20, 17, 3)
  })
  bake(scene, "nc-ar-counter", 220, 70, g => {
    g.fillStyle(0xc8c8dc, 1); g.fillRect(0, 26, 220, 44); g.fillStyle(0x9a9ab4, 1); g.fillRect(0, 26, 220, 6)
    g.fillStyle(0x22223a, 1); g.fillRect(6, 38, 208, 26)
    g.fillStyle(0xff5ad0, 1); g.fillRect(0, 66, 220, 3)
    for (let i = 0; i < 8; i++) { g.fillStyle([0xff5ad0, 0x5ee8ff, 0xffd35a, 0x6aff9a][i % 4], 1); g.fillRect(12 + i * 25, 6 + (i % 2) * 4, 16, 20); g.fillStyle(0xffffff, 0.5); g.fillRect(14 + i * 25, 8 + (i % 2) * 4, 4, 6) }
    g.fillStyle(0x2a2a40, 1); g.fillRect(100, 18, 24, 14); g.fillStyle(0x5ee8ff, 1); g.fillRect(103, 20, 18, 9)
  })
  // ---- VOID BAR: dark wood planks, a panelled wall with a bottle shelf
  bake(scene, "nc-bar-tfloor", 64, 64, g => {
    g.fillStyle(0x5a3622, 1); g.fillRect(0, 0, 64, 64)
    for (let i = 0; i < 4; i++) { g.fillStyle(i % 2 ? 0x6a4228 : 0x62392a, 1); g.fillRect(0, i * 16 + 1, 64, 14); g.fillStyle(0x3a2216, 1); g.fillRect(0, i * 16, 64, 1) }
    g.fillStyle(0x3a2216, 1); g.fillRect(20, 0, 1, 16); g.fillRect(44, 32, 1, 16)
    g.fillStyle(0x7a5232, 1); g.fillRect(6, 4, 16, 1); g.fillRect(30, 36, 20, 1)
  })
  bake(scene, "nc-bar-twall", 64, 130, g => {
    g.fillStyle(0x3a2216, 1); g.fillRect(0, 0, 64, 130)
    g.fillStyle(0x4a2c1c, 1); g.fillRect(0, 0, 64, 112)
    g.fillStyle(0x2a160c, 1); g.fillRect(0, 36, 64, 4); g.fillRect(0, 76, 64, 4)
    g.fillStyle(0xd0a040, 1); g.fillRect(0, 36, 64, 1); g.fillRect(0, 76, 64, 1)
    const cols = [0xffb060, 0x7ae8ff, 0xff7ac8, 0x9aff7a]
    for (const y of [4, 44]) for (let i = 0; i < 5; i++) { g.fillStyle(cols[(i + y) % 4], 0.9); g.fillRect(4 + i * 12, y + 8, 6, 22); g.fillRect(6 + i * 12, y + 2, 2, 7) }
    g.fillStyle(0x2a160c, 1); g.fillRect(0, 112, 64, 18)
    g.fillStyle(0xd0a040, 1); g.fillRect(0, 112, 64, 2)
  })
  // ---- CYBER·DOC: pale clinical tile and a white wall with a cyan stripe
  bake(scene, "nc-cl-tfloor", 64, 64, g => {
    g.fillStyle(0xdfe9f0, 1); g.fillRect(0, 0, 64, 64)
    g.fillStyle(0xeef6fa, 1); g.fillRect(2, 2, 60, 60)
    g.fillStyle(0xb8cad6, 1); g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64)
    g.fillStyle(0xffffff, 1); g.fillRect(6, 6, 22, 3)
  })
  bake(scene, "nc-cl-twall", 64, 130, g => {
    g.fillStyle(0xcfdce6, 1); g.fillRect(0, 0, 64, 130)
    g.fillStyle(0xf4fafd, 1); g.fillRect(0, 0, 64, 108)
    g.fillStyle(0xdce8f0, 1); g.fillRect(0, 0, 2, 108); g.fillRect(31, 0, 2, 108)
    g.fillStyle(0x22b8d8, 1); g.fillRect(0, 84, 64, 6)
    g.fillStyle(0xa0b4c2, 1); g.fillRect(0, 108, 64, 22)
    g.fillStyle(0xe02a3a, 1); g.fillRect(28, 28, 8, 24); g.fillRect(20, 36, 24, 8)
  })
}

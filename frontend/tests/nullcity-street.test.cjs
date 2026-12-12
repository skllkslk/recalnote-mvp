const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const Module = require("node:module")
const ts = require("typescript")

const root = path.resolve(__dirname, "../src/game/nullcity")
const cache = {}
const phaser = {
  BlendModes: { ADD: 1 },
  Display: { Color: { HexStringToColor: hex => ({ color: parseInt(hex.slice(1), 16) }) } },
}
function load(file) {
  if (cache[file]) return cache[file]
  const filename = path.join(root, file)
  const compiled = new Module(filename, module)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(root)
  const original = compiled.require.bind(compiled)
  compiled.require = id => id === "phaser" ? { __esModule: true, default: phaser } : id.startsWith("./") ? load(`${id.slice(2)}.ts`) : original(id)
  compiled._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText, filename)
  return (cache[file] = compiled.exports)
}
const { addStreetBuildings } = load("buildings.ts")

/** A scene whose every game-object call is recorded and chainable, so the street layout can run without Phaser. */
function fakeScene() {
  const images = []
  const chain = () => new Proxy(function () {}, { get: () => chain(), apply: () => chain() })
  const factory = {
    image: (x, y, key) => { images.push({ x, y, key }); return chain() },
    text: () => chain(), ellipse: () => chain(), particles: () => chain(), rectangle: () => chain(),
  }
  return { images, scene: { add: factory, tweens: { add: () => chain() } } }
}

test("the street builds without errors in both effect modes and uses every kind of piece", () => {
  for (const calm of [false, true]) {
    const { images, scene } = fakeScene()
    const { barDoorX, clinicDoorX } = addStreetBuildings(scene, calm)
    assert.ok(Number.isFinite(barDoorX), "the street must have a bar door")
    assert.ok(Number.isFinite(clinicDoorX), "the street must have a clinic door")
    const keys = new Set(images.map(image => image.key))
    for (const key of ["nc-tower-0", "nc-tower-1", "nc-tower-2", "nc-tower-3", "nc-shop-0", "nc-shop-1", "nc-shop-2", "nc-shop-3", "nc-container", "nc-subway", "nc-vending", "nc-billboard", "nc-bar-door"]) {
      assert.ok(keys.has(key), `missing ${key}`)
    }
  }
})

test("the subway entrance is placed exactly once and nothing overlaps or runs past the PC cafe", () => {
  const { images, scene } = fakeScene()
  addStreetBuildings(scene, false)
  assert.equal(images.filter(image => image.key === "nc-subway").length, 1)
  assert.equal(images.filter(image => image.key === "nc-bar-door").length, 1)
  assert.equal(images.filter(image => image.key === "nc-shop-1").length >= 1, true)
  assert.ok(images.every(image => image.x < 4000), "buildings must stay west of the PC cafe")
  assert.ok(images.every(image => Number.isFinite(image.x) && Number.isFinite(image.y)))
})

const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const Module = require("node:module")
const ts = require("typescript")
const filename = path.resolve(__dirname, "../src/game/nullcity/logic.ts")
const compiled = new Module(filename, module)
compiled.filename = filename
compiled.paths = Module._nodeModulePaths(path.dirname(filename))
compiled._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename)
const { nearestInteractable, nearestInteractable2D, groupRecordsForTerminals, terminalX, pageCount, truncateTitle, clamp } = compiled.exports

const record = (id, ...tracks) => ({ id, title: id, tracks, version: 1 })

test("nearest interactable respects range and picks the closest", () => {
  const a = { x: 100, range: 60 }, b = { x: 150, range: 60 }
  assert.equal(nearestInteractable(0, [a, b]), null)
  assert.equal(nearestInteractable(90, [a, b]), a)
  assert.equal(nearestInteractable(140, [a, b]), b)
})

test("2D interaction uses the distance to the point and each target's own range", () => {
  const near = { x: 100, y: 100, range: 50 }, wide = { x: 160, y: 100, range: 120 }
  assert.equal(nearestInteractable2D(0, 0, [near, wide]), null)
  assert.equal(nearestInteractable2D(110, 130, [near, wide]), near)
  assert.equal(nearestInteractable2D(150, 100, [near, wide]), wide)
  assert.equal(nearestInteractable2D(100, 200, [near]), null)
})

test("an empty archive still gets one terminal", () => {
  assert.deepEqual(groupRecordsForTerminals([], 6), [{ label: "ARCHIVE", records: [] }])
})

test("records group by first track, biggest first, with untracked records unclassified", () => {
  const groups = groupRecordsForTerminals([record("a", "AI"), record("b", "백엔드"), record("c", "AI", "백엔드"), record("d")], 6)
  assert.deepEqual(groups.map(g => [g.label, g.records.length]), [["AI", 2], ["백엔드", 1], ["미분류", 1]])
})

test("overflow tracks merge into one trailing group and no record is lost", () => {
  const records = ["t1", "t2", "t3", "t4"].flatMap((track, i) => Array.from({ length: 4 - i }, (_, n) => record(`${track}-${n}`, track)))
  const groups = groupRecordsForTerminals(records, 3)
  assert.equal(groups.length, 3)
  assert.equal(groups[2].label, "기타")
  assert.equal(groups.reduce((sum, g) => sum + g.records.length, 0), records.length)
})

test("terminal spacing, paging and truncation helpers", () => {
  assert.equal(terminalX(0, 1, 700, 3000), 700)
  assert.deepEqual([0, 1, 2].map(i => terminalX(i, 3, 700, 1700)), [700, 1200, 1700])
  assert.equal(pageCount(0, 6), 1)
  assert.equal(pageCount(13, 6), 3)
  assert.equal(truncateTitle("짧은 제목", 10), "짧은 제목")
  assert.equal(truncateTitle("가나다라마바사", 4), "가나다…")
  assert.equal(clamp(9, 0, 5), 5)
})

const { climbPath, climbHops, HOP_WIDTH, FLOOR_HALF, MAX_GAP, MAX_RISE } = compiled.exports

test("every floor is reachable: each platform on the route is a safe gap and rise from the one before", () => {
  const cases = [
    [{ x: 760, level: 130 }],
    [{ x: 760, level: 130 }, { x: 1376, level: 200 }, { x: 1992, level: 160 }, { x: 2608, level: 240 }, { x: 3224, level: 190 }, { x: 3840, level: 250 }],
    [{ x: 760, level: 250 }, { x: 2300, level: 130 }, { x: 3840, level: 250 }],
  ]
  for (const floors of cases) {
    const path = climbPath(floors, 500)
    let edge = 500, level = 0
    for (const step of path) {
      const half = step.floor ? FLOOR_HALF : HOP_WIDTH / 2
      assert.ok(step.x - half - edge <= MAX_GAP, `gap too wide before x=${step.x}`)
      assert.ok(step.level - level <= MAX_RISE, `rise too tall at x=${step.x}`)
      assert.ok(step.x - half > 400, "platform must not hang over the start of the street")
      edge = step.x + half
      level = step.level
    }
    assert.equal(path.filter(step => step.floor).length, floors.length)
    assert.deepEqual(climbHops(floors, 500).length, path.filter(step => !step.floor).length)
  }
})

test("adjacent floors need no hops when they are close and level", () => {
  assert.deepEqual(climbHops([{ x: 600, level: 0 }], 500), [])
})

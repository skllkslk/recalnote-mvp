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
const { nearestInteractable, groupRecordsForTerminals, terminalX, pageCount, truncateTitle, clamp } = compiled.exports

const record = (id, ...tracks) => ({ id, title: id, tracks, version: 1 })

test("nearest interactable respects range and picks the closest", () => {
  const a = { x: 100, range: 60 }, b = { x: 150, range: 60 }
  assert.equal(nearestInteractable(0, [a, b]), null)
  assert.equal(nearestInteractable(90, [a, b]), a)
  assert.equal(nearestInteractable(140, [a, b]), b)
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

const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const Module = require("node:module")
const ts = require("typescript")

function load(file) {
  const filename = path.resolve(__dirname, "../src/game/nullcity", file)
  const compiled = new Module(filename, module)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(path.dirname(filename))
  compiled._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, filename)
  return compiled.exports
}
const { pickShards, litLevel } = load("logic.ts")
const { newSession, buildRecallEntry, restoredRecordIds, isRecallRecord, formatElapsed, RECALL_TAG } = load("dive.ts")

const long = "내용 ".repeat(40)
const rec = (id, createdAt, projectId, content = long) => ({ id, title: `t-${id}`, version: 2, contentMarkdown: content, createdAt, projectId })
const records = [
  rec("a", "2024-01-01T00:00:00Z", "p1"), rec("b", "2024-02-01T00:00:00Z", "p1"), rec("c", "2024-03-01T00:00:00Z", "p2"),
  rec("d", "2024-04-01T00:00:00Z", "p3"), rec("e", "2024-05-01T00:00:00Z", "p3"), rec("short", "2023-01-01T00:00:00Z", "p9", "짧음"),
]

test("shards are deterministic per seed, skip trivial records and spread across projects", () => {
  const first = pickShards(records, 3, 0, new Set())
  assert.deepEqual(first.map(r => r.id), pickShards(records, 3, 0, new Set()).map(r => r.id))
  assert.equal(first.length, 3)
  assert.ok(!first.some(r => r.id === "short"))
  assert.equal(new Set(first.map(r => r.projectId)).size, 3)
})

test("re-rolling changes the draw and restored records are avoided while others remain", () => {
  const draws = new Set([0, 1, 2, 3, 4, 5].map(seed => pickShards(records, 3, seed, new Set()).map(r => r.id).sort().join()))
  assert.ok(draws.size > 1)
  const some = pickShards(records, 3, 0, new Set(["a"])).map(r => r.id)
  assert.ok(!some.includes("a"))
  // Only two unrestored records exist, so both are drawn and one restored record fills the last slot.
  const scarce = pickShards(records, 3, 0, new Set(["a", "b", "c"])).map(r => r.id)
  assert.ok(scarce.includes("d") && scarce.includes("e"))
  assert.equal(scarce.length, 3)
})

test("fewer records than shards returns what exists", () => {
  assert.equal(pickShards(records.slice(0, 2), 3, 0, new Set()).length, 2)
  assert.deepEqual(pickShards([], 3, 0, new Set()), [])
})

test("lit level reaches 1 after three restored records or all of a small group", () => {
  assert.equal(litLevel([], new Set()), 0)
  assert.equal(litLevel(records, new Set()), 0)
  assert.equal(litLevel(records, new Set(["a"])), 1 / 3)
  assert.equal(litLevel(records, new Set(["a", "b", "c", "d"])), 1)
  assert.equal(litLevel(records.slice(0, 1), new Set(["a"])), 1)
})

test("a finished dive becomes a tagged record that round-trips to restored ids", () => {
  const session = { ...newSession("인증·보안", ["a", "c"], Date.UTC(2026, 11, 12, 10, 0)), recalls: ["JWT를 썼다", ""], understandings: ["만료 처리를 놓쳤다", "세션과 토큰 차이"] }
  const entry = buildRecallEntry(session, records, Date.UTC(2026, 11, 12, 10, 17))
  assert.equal(entry.title, "[기억 복구] 인증·보안 · 2026-12-12")
  assert.ok(entry.contentMarkdown.includes("소요 시간: 약 17분"))
  assert.ok(entry.contentMarkdown.includes("JWT를 썼다"))
  assert.ok(entry.contentMarkdown.includes("(기억나지 않음)"))
  assert.ok(entry.contentMarkdown.includes("원본 기록: t-a (v2)"))
  assert.ok(isRecallRecord({ tags: entry.tags }))
  assert.deepEqual(restoredRecordIds([{ tags: entry.tags }, { tags: ["x"] }]).sort(), ["a", "c"])
  assert.equal(entry.tags[0], RECALL_TAG)
})

test("elapsed time formatting", () => {
  assert.equal(formatElapsed(0), "00:00")
  assert.equal(formatElapsed(754000), "12:34")
  assert.equal(formatElapsed(-5), "00:00")
})

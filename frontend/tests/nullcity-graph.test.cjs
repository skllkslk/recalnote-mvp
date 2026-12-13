const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const Module = require("node:module")
const ts = require("typescript")

const filename = path.resolve(__dirname, "../src/game/nullcity/graph.ts")
const compiled = new Module(filename, module)
compiled.filename = filename
compiled.paths = Module._nodeModulePaths(path.dirname(filename))
compiled._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename)
const G = compiled.exports

const rec = (id, title, tracks, createdAt = "2025-01-01T00:00:00Z") => ({ id, title, tracks, version: 1, contentMarkdown: "x", createdAt })
const records = [
  rec("a", "EISS 인증 모듈 개발", ["백엔드", "인증"]),
  rec("b", "인증 토큰 만료 설계", ["백엔드"]),
  rec("c", "면접 준비 노트", ["커리어"]),
  rec("d", "프론트 상태 관리", ["프론트"]),
]

test("a link has one key whichever end is named first", () => {
  assert.equal(G.linkKey("a", "b"), G.linkKey("b", "a"))
})

test("layout places every node once, inside the frame, and is stable", () => {
  const first = G.layoutNodes(records, 720, 420)
  assert.deepEqual(first.map(node => node.id).sort(), ["a", "b", "c", "d"])
  assert.ok(first.every(node => node.x > 0 && node.x < 720 && node.y > 0 && node.y < 420))
  assert.deepEqual(G.layoutNodes(records, 720, 420), first)
  assert.equal(G.layoutNodes([], 720, 420).length, 0)
})

test("auto links join records that share a track, and untracked records stay unlinked", () => {
  const links = G.autoLinks([...records, rec("e", "메모")])
  assert.deepEqual(links.map(link => G.linkKey(link.a, link.b)), ["a|b"])
  assert.ok(links[0].note.includes("백엔드"))
})

test("a big topic does not become a hairball", () => {
  const many = Array.from({ length: 12 }, (_, i) => rec(`r${String(i).padStart(2, "0")}`, `기록 ${i}`, ["백엔드"]))
  const links = G.autoLinks(many)
  const degree = {}
  for (const link of links) { degree[link.a] = (degree[link.a] ?? 0) + 1; degree[link.b] = (degree[link.b] ?? 0) + 1 }
  assert.ok(Math.max(...Object.values(degree)) <= 3)
})

test("suggestions prefer shared tracks, then shared title words, and skip existing links", () => {
  const empty = new Set()
  const s = G.suggestLinks(records, "a", empty)
  assert.equal(s[0].record.id, "b")
  assert.ok(s[0].reason.includes("백엔드"))
  assert.ok(!s.some(item => item.record.id === "c"))
  assert.deepEqual(G.suggestLinks(records, "a", new Set([G.linkKey("a", "b")])).map(item => item.record.id), [])
  assert.deepEqual(G.suggestLinks(records, "missing", empty), [])
  const byWord = G.suggestLinks([rec("x", "카프카 설계 메모", ["A"]), rec("y", "카프카 운영 회고", ["B"])], "x", empty)
  assert.equal(byWord[0].record.id, "y")
  assert.ok(byWord[0].reason.includes("카프카"))
})

test("adding a link is idempotent and ignores self-links; removing works from either end", () => {
  let links = G.addLink([], "a", "c", "  면접에서 쓸 사례  ")
  assert.equal(links.length, 1)
  assert.equal(links[0].note, "면접에서 쓸 사례")
  assert.equal(G.addLink(links, "c", "a", "again"), links)
  assert.equal(G.addLink(links, "a", "a", "").length, 1)
  assert.deepEqual(G.removeLink(links, "c", "a"), [])
})

test("links to deleted records are dropped, and bad stored data is ignored", () => {
  const links = [{ a: "a", b: "b", note: "" }, { a: "a", b: "gone", note: "" }]
  assert.deepEqual(G.pruneLinks(links, records).map(link => link.b), ["b"])
  assert.deepEqual(G.parseLinks(null), [])
  assert.deepEqual(G.parseLinks("not json"), [])
  assert.deepEqual(G.parseLinks('{"a":1}'), [])
  assert.deepEqual(G.parseLinks('[{"a":"a","b":"b","note":"n"},{"a":1}]'), [{ a: "a", b: "b", note: "n" }])
})

test("only the newest records become nodes, capped", () => {
  const many = Array.from({ length: 50 }, (_, i) => rec(`r${i}`, `기록 ${i}`, ["T"], `2025-01-${String(i % 28 + 1).padStart(2, "0")}T00:00:00Z`))
  assert.equal(G.graphRecords(many).length, G.MAX_NODES)
})

test("Cheonra's lines name the records and the reason, and the saved note lists each link", () => {
  assert.ok(G.CHEONRA.intro(0).includes("기록"))
  assert.ok(G.CHEONRA.connected("EISS", "토큰", "같은 인증 흐름").includes("같은 인증 흐름"))
  assert.ok(G.CHEONRA.pick("EISS", [], 0, []).includes("직접"))
  const entry = G.buildGraphEntry([{ a: "a", b: "b", note: "토큰 설계로 이어짐" }, { a: "a", b: "gone", note: "" }], records, Date.UTC(2025, 5, 1))
  assert.ok(entry.title.includes("2025-06-01") && entry.title.includes("연결 1개"))
  assert.ok(entry.contentMarkdown.includes("「EISS 인증 모듈 개발」 ↔ 「인증 토큰 만료 설계」 — 토큰 설계로 이어짐"))
  assert.ok(!entry.contentMarkdown.includes("gone"))
  assert.deepEqual(entry.tags, [G.GRAPH_TAG])
  assert.equal(G.isGraphRecord({ tags: entry.tags }), true)
  assert.equal(G.isGraphRecord({}), false)
})

const { test } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const Module = require("node:module")
const ts = require("typescript")

const root = path.resolve(__dirname, "../src/game/nullcity")
const cache = {}
function load(file) {
  if (cache[file]) return cache[file]
  const filename = path.join(root, file)
  const compiled = new Module(filename, module)
  compiled.filename = filename
  compiled.paths = Module._nodeModulePaths(root)
  const original = compiled.require.bind(compiled)
  compiled.require = id => id.startsWith("./") ? load(`${id.slice(2)}.ts`) : original(id)
  compiled._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText, filename)
  return (cache[file] = compiled.exports)
}
const I = load("interview.ts")

const profile = { displayName: "민수", occupation: "백엔드 개발자", currentGoal: "인증 시스템 설계 리드", interests: ["보안", "API"] }
const rec = (id, title, content, tracks = [], createdAt = "2025-01-01T00:00:00Z") => ({ id, title, contentMarkdown: content, tracks, createdAt, version: 3 })
const records = [
  rec("a", "EISS 인증 모듈 개발", "# 인증\nJWT 기반 인증 모듈을 설계하고 로그인 응답 시간을 320ms에서 120ms로 줄였다. 세션 만료 처리 버그를 해결했다.", ["인증·보안"], "2025-03-01T00:00:00Z"),
  rec("b", "프론트엔드 디자인 시스템", "버튼과 입력 컴포넌트를 정리했다. 색상 토큰을 도입했다.", ["프론트엔드·UI"], "2025-04-01T00:00:00Z"),
  rec("c", "결제 API 장애 대응", "결제 API 타임아웃 원인을 분석하고 재시도 로직을 적용했다. 장애 건수가 절반으로 감소했다.", ["백엔드·API"], "2025-02-01T00:00:00Z"),
  rec("d", "팀 회식 메모", "회식 장소를 정했다.", [], "2025-05-01T00:00:00Z"),
]

test("records are ranked by fit with the profile's goal, role and interests", () => {
  const ranked = I.rankRecords(records, profile).map(item => item.record.id)
  assert.equal(ranked[0], "a")
  assert.ok(ranked.indexOf("c") < ranked.indexOf("d"))
  assert.equal(I.rankRecords(records, { displayName: "", occupation: "", currentGoal: "", interests: [] })[0].record.id, "d") // no profile: newest first
})

test("search narrows by text and still ranks by fit; a blank query lists the best fits", () => {
  assert.deepEqual(I.searchRecords(records, "api", profile).map(item => item.record.id), ["c"])
  assert.equal(I.searchRecords(records, "   ", profile)[0].record.id, "a")
  assert.deepEqual(I.searchRecords(records, "없는단어", profile), [])
})

test("random pick is deterministic per seed, skips picked records and prefers substantial ones", () => {
  const first = I.randomRecord(records, new Set(), 7)
  assert.equal(first.id, I.randomRecord(records, new Set(), 7).id)
  assert.notEqual(first.id, "d")
  assert.equal(I.randomRecord(records, new Set(["a", "b", "c", "d"]), 1), null)
  assert.ok(!["a"].includes(I.randomRecord(records, new Set(["a"]), 3).id))
})

test("four questions follow role, challenge, result, goal and quote the records", () => {
  const questions = I.buildQuestions([records[0], records[2]], profile, 0)
  assert.deepEqual(questions.map(q => q.stage), ["role", "challenge", "result", "goal"])
  assert.ok(questions[0].text.includes("EISS 인증 모듈 개발") && questions[0].text.includes("민수님"))
  assert.equal(questions[1].recordId, "c")
  assert.ok(questions[3].text.includes("인증 시스템 설계 리드"))
  assert.deepEqual(I.buildQuestions([], profile, 0), [])
  assert.ok(I.buildQuestions([records[0]], { ...profile, displayName: "" }, 0)[0].text.includes("손님"))
})

test("a concrete, grounded answer scores well; a vague one is nudged once", () => {
  const good = I.evaluateAnswer("제가 JWT 인증 모듈을 직접 설계하고 구현했습니다. 로그인 응답 시간을 320ms에서 120ms로 줄여서 인증 성능을 개선했어요.", records[0], "result", profile)
  assert.ok(good.score >= 70, `good score ${good.score}`)
  assert.ok(good.flags.number && good.flags.result)
  const vague = I.evaluateAnswer("그냥 좀 했어요", records[0], "role", profile)
  assert.ok(vague.flags.short && vague.score <= 25)
  assert.ok(I.shouldNudge(vague, false))
  assert.ok(!I.shouldNudge(vague, true))
  const skipped = I.evaluateAnswer(I.SKIPPED, records[0], "role", profile)
  assert.equal(skipped.score, 0)
  assert.ok(!I.shouldNudge(skipped, false))
})

test("an answer unrelated to the record is called out, and results without numbers are asked for one", () => {
  const offTopic = I.evaluateAnswer("점심에 김치찌개를 먹고 산책을 해서 기분이 정말 좋았습니다 그리고 날씨도 맑았어요", records[0], "challenge", profile)
  assert.ok(!offTopic.flags.grounded)
  assert.ok(offTopic.reaction.includes("기록"))
  const noNumber = I.evaluateAnswer("결제 API 타임아웃 원인을 분석해서 재시도 로직을 적용했고 장애가 줄어들어 성공적으로 마무리했습니다", records[2], "result", profile)
  assert.ok(!noNumber.flags.number)
  assert.ok(noNumber.tips.some(tip => tip.includes("숫자")))
})

test("the summary averages the scores, grades them and reports the most common tips", () => {
  const strong = I.summarize([{ score: 90, flags: {}, reaction: "", tips: [] }, { score: 85, flags: {}, reaction: "", tips: [] }])
  assert.equal(strong.average, 88)
  assert.equal(strong.title, "단골 합격!")
  const weak = I.summarize([
    { score: 20, flags: {}, reaction: "", tips: ["a", "b"] }, { score: 30, flags: {}, reaction: "", tips: ["a"] }, { score: 25, flags: {}, reaction: "", tips: ["a", "c"] },
  ])
  assert.equal(weak.title, "한 잔 더 하고 다시!")
  assert.equal(weak.tips[0], "a")
  assert.equal(I.summarize([]).average, 0)
})

test("a finished interview becomes a tagged record that keeps every answer", () => {
  const questions = I.buildQuestions([records[0]], profile, 0)
  const answers = ["제가 인증 모듈을 직접 설계하고 개발했어요, 로그인 흐름 전체를 맡았습니다.", "", "응답 시간을 320ms에서 120ms로 줄였습니다.", "인증 시스템 설계 리드에 직접 도움이 됩니다."]
  const state = {
    ...I.newInterview(Date.UTC(2026, 11, 13, 10, 0)), selected: ["a"], questions, answers,
    evaluations: answers.map((answer, i) => I.evaluateAnswer(answer || I.SKIPPED, records[0], questions[i].stage, profile)),
  }
  const entry = I.buildInterviewEntry(state, records, profile, Date.UTC(2026, 11, 13, 10, 12))
  assert.ok(entry.title.startsWith("[면접 연습] 2026-12-13"))
  assert.ok(entry.contentMarkdown.includes("소요 시간: 약 12분"))
  assert.ok(entry.contentMarkdown.includes("응답 시간을 320ms에서 120ms로 줄였습니다."))
  assert.ok(entry.contentMarkdown.includes(I.SKIPPED))
  assert.deepEqual(entry.tags, [I.INTERVIEW_TAG, "interview-from:a"])
  assert.ok(I.isInterviewRecord({ tags: entry.tags }))
  assert.ok(!I.isInterviewRecord({ tags: ["x"] }))
})

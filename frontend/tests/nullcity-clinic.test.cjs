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
const C = load("clinic.ts")

const profile = { displayName: "민수", occupation: "백엔드 개발자", currentGoal: "인증 시스템 설계 리드", interests: [] }
const record = { id: "r1", title: "EISS 인증 모듈 개발", version: 2, contentMarkdown: "x", createdAt: "2025-01-01T00:00:00Z" }

test("four questions cover symptom, cause, suggestion and prescription and mention the chosen areas and record", () => {
  const questions = C.buildClinicQuestions(["skill", "time"], record, profile)
  assert.deepEqual(questions.map(q => q.id), ["gap", "cause", "idea", "action"])
  assert.ok(questions[0].text.includes("기술 역량·시간·집중") && questions[0].text.includes("민수님") && questions[0].text.includes("EISS 인증 모듈 개발"))
  const bare = C.buildClinicQuestions([], undefined, { ...profile, displayName: "" })
  assert.ok(bare[0].text.includes("환자분") && !bare[0].text.includes("「"))
})

test("vague answers are asked for a concrete scene; concrete ones are acknowledged", () => {
  assert.ok(C.reactToAnswer("잘 모르겠어요", "gap").vague)
  assert.ok(C.reactToAnswer("짧음", "action").text.includes("언제 무엇을"))
  const gap = C.reactToAnswer("코드 리뷰할 때 설계 의견을 근거 있게 말하지 못해서 아쉬워요", "gap")
  assert.ok(!gap.vague)
  assert.ok(C.reactToAnswer("이번 주에 리뷰 코멘트를 하나씩 정리해서 공유해보려고 해요", "action").text.includes("기한"))
  assert.ok(C.reactToAnswer("정리해서 공유해보려고 해요 천천히 꾸준히", "action").text.includes("언제까지"))
  assert.ok(C.reactToAnswer("회의 때 이렇게 해보자고 제안해볼 생각이에요 한번 해보겠습니다", "idea").text.includes("처방"))
})

test("the diagnosis follows the chosen area, otherwise the most used keywords, otherwise a mild default", () => {
  assert.equal(C.diagnose(["communication", "skill"], []).name, "설명 피로 증후군")
  assert.equal(C.diagnose([], ["마감과 일정이 너무 바빠서 우선순위를 못 정해요"]).name, "시간 과부하 증후군")
  assert.equal(C.diagnose(["other"], ["디버깅할 때 원인을 못 찾고 계속 막혔어요"]).name, "막힘 반복 증후군")
  assert.equal(C.diagnose([], ["그냥 그래요"]).name, "성장통 (경미)")
})

test("the chart keeps every answer, the due date and the diagnosis, and tags the record", () => {
  const questions = C.buildClinicQuestions(["problem"], record, profile)
  const state = {
    ...C.newClinic(Date.UTC(2026, 11, 13, 9, 0)), areas: ["problem"], recordId: "r1", questions, due: "today",
    answers: ["장애 원인을 늦게 찾아요", "경험이 부족해서요", "로그 보는 순서를 정리하자고 팀에 제안", "오늘 점심 전에 체크리스트 한 장 작성"],
  }
  const entry = C.buildChart(state, record, profile, Date.UTC(2026, 11, 13, 9, 9))
  assert.ok(entry.title.startsWith("[사이버 진료] 2026-12-13 · 막힘 반복 증후군"))
  for (const answer of state.answers) assert.ok(entry.contentMarkdown.includes(answer))
  assert.ok(entry.contentMarkdown.includes("복용 기한: 오늘 안에"))
  assert.ok(entry.contentMarkdown.includes("소요 시간: 약 9분"))
  assert.deepEqual(entry.tags, [C.CLINIC_TAG, "clinic-from:r1"])
  assert.ok(C.isClinicRecord({ tags: entry.tags }))
  assert.ok(!C.isClinicRecord({ tags: ["x"] }))
  const noRecord = C.buildChart({ ...state, recordId: undefined }, undefined, profile, Date.UTC(2026, 11, 13, 9, 9))
  assert.deepEqual(noRecord.tags, [C.CLINIC_TAG])
  assert.ok(noRecord.contentMarkdown.includes("진료한 기록: (없음)"))
})

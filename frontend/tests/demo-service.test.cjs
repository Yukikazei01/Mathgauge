/* eslint-disable @typescript-eslint/no-require-imports -- Load TypeScript fixtures in the built-in Node test runner. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const test = require("node:test");
const ts = require("typescript");

const src = path.resolve(__dirname, "../src");
const load = Module._load;
Module._load = function (request, ...rest) {
  if (request === "server-only") return {};
  return load.call(this, request.startsWith("@/") ? path.join(src, request.slice(2)) : request, ...rest);
};
require.extensions[".ts"] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  module._compile(outputText, filename);
};

const { createDemoAssessmentService } = require("../src/features/demo/assessment-service");
const { createCustomTestStore } = require("../src/features/demo/custom-test-store");
const { testAnswers } = require("../src/features/demo/custom-test-answers");
const { syntheticBank } = require("../src/features/teacher/item-bank-fixtures");
const { reasoningCases, misconceptionCases, scriptedReasoning } = require("../src/features/demo/reasoning-fixtures");
const { getReviewSnapshot, saveReview, originalReviewReasons } = require("../src/features/teacher/review-state");
const { buildResearchReport } = require("../src/features/teacher/research-report");

function open(topic, grade = "5") {
  const service = createDemoAssessmentService(() => Date.parse("2026-04-20T09:00:00Z"), () => "test-session");
  const started = service.start({ participantCode: "MG-DEMO", grade, topic, facilitatorConfirmed: true });
  assert.equal(started.status, "started");
  const id = started.sessionId;
  let counter = 0;
  const state = () => service.getSession(id);
  const submit = (answer, explanation = "A synthetic explanation.", withoutExplanation = false) => {
    const active = state();
    assert.equal(active.status, "active");
    const payload = { submissionId: `attempt-${++counter}`, itemId: active.item.id, answer, explanation, withoutExplanation };
    return { result: service.submit(id, payload), payload };
  };
  return { service, id, state, submit, record: () => service.publishedSessions()[0] };
}

test("canonical fixture scores, labels, confidence thresholds and provenance are coherent", () => {
  for (const [key, { label, model }] of Object.entries(reasoningCases)) {
    const p = model.calibratedProbabilities;
    assert.equal(Math.round(Object.values(p).reduce((sum, v) => sum + v, 0) * 10000), 10000, key);
    const rounded = Math.round((100 * p.Correct + 50 * p.Neither) * 100) / 100;
    assert.equal(model.score, rounded, key);
    assert.equal(model.confidence, Math.max(...Object.values(p)), key);
    assert.equal(p[model.highestProbabilityClass], model.confidence, key);
    assert.equal(label, rounded < 40 ? "Misunderstanding" : rounded <= 60 ? "Neither" : "Correct", key);
  }
  const evaluation = (key) => ({
    answer: { verdict: "Correct" }, reasoning: scriptedReasoning("model", key, true), misconception: { state: "not-eligible" },
  });
  assert.match(originalReviewReasons(evaluation("score-60.01")).join(), /below 0.60/);
  assert.equal(evaluation("score-60.01").reasoning.label, "Correct");
  assert.match(originalReviewReasons(evaluation("confidence-0.5999")).join(), /below 0.60/);
  assert.equal(originalReviewReasons(evaluation("score-40")).length, 0);
  assert.deepEqual(reasoningCases["score-60.01"].model.calibratedProbabilities, { Misunderstanding: 0.20, Neither: 0.3998, Correct: 0.4002 });
  assert.deepEqual(scriptedReasoning("heuristic", "score-80", true).model, { state: "unavailable", reason: "heuristic" });
});

test("misconception fixtures distinguish weak, competing, and proposed matches", () => {
  const { weak, competing, proposed } = misconceptionCases;
  assert.equal(weak.state, "no-proposal");
  assert.ok(weak.candidates[0].similarity < 0.50);
  assert.equal(competing.state, "uncertain");
  assert.ok(competing.candidates[0].similarity - competing.candidates[1].similarity <= 0.05);
  assert.equal(proposed.state, "proposed");
  assert.ok(proposed.candidates[0].similarity - proposed.candidates[1].similarity > 0.05);
  assert.notEqual(proposed.candidates[0].similarity, scriptedReasoning("model", "score-15", true).expectedReasoningSimilarity);
});

test("confirming and rejecting a proposal preserve the same original match evidence", () => {
  const run = open("Fractions");
  run.submit("2/6");
  run.service.end(run.id);
  const session = run.record();
  const item = session.items[0];
  const store = new Map();
  const draft = {
    kind: "review", action: "confirm", reasoningLabel: "", note: "Check the original candidate against a fresh sample.",
    reviewer: "TM", revision: 0, misconceptionVerdict: "confirmed",
    mutationId: "00000000-0000-0000-0000-000000000003",
  };
  const confirmed = saveReview(store, item.id, item, session.topic, undefined, draft);
  assert.equal(confirmed.snapshot.suggestion.basis, "Confirmed misconception");
  const rejected = saveReview(store, item.id, item, session.topic, undefined, {
    ...draft, misconceptionVerdict: "rejected", revision: 1, mutationId: "00000000-0000-0000-0000-000000000004",
  });
  assert.equal(rejected.snapshot.review.misconceptionVerdict, "rejected");
  assert.equal(rejected.snapshot.suggestion.basis, "Weak reasoning");
  assert.equal(item.original.misconception.state, "proposed");
});

test("promotion and Developing-as-failure demotion respect exact fixtures and duplicate boundaries", () => {
  const run = open("Fractions", "6");
  assert.deepEqual(Object.keys(run.state().item).sort(), ["answerFormat", "id", "itemGrade", "prompt"]);
  assert.equal(run.state().item.itemGrade, 5);
  assert.equal(run.submit("1/0").result.status, "rejected");
  assert.equal(run.state().position, 1);
  const first = run.submit("6 / 8");
  assert.equal(first.result.session.position, 2);
  assert.equal(first.result.session.placement, "Beginning");
  assert.deepEqual(run.service.submit(run.id, first.payload), first.result);
  assert.equal(run.service.submit(run.id, { ...first.payload, answer: "0.76" }).status, "current");
  assert.equal(run.submit("0.5").result.session.placement, "Developing");
  assert.equal(run.submit("3.76").result.session.placement, "Developing");
  assert.equal(run.submit("1/5").result.session.placement, "Beginning");
  run.service.end(run.id);
  const record = run.record();
  assert.deepEqual(record.items.map(({ original }) => original.responseTier), [
    "proficient-response", "proficient-response", "developing-response", "beginning-response",
  ]);
  assert.deepEqual(record.placementHistory.map((entry) => entry.placement), ["Beginning", "Beginning", "Developing", "Developing", "Beginning"]);
  assert.equal(record.endReason, "early-exit");
});

test("opposite streak resets and beginning boundary hold", () => {
  const run = open("Whole Numbers and Operations");
  for (const answer of ["385", "445", "615"]) run.submit(answer);
  assert.equal(run.state().status, "complete");
  assert.equal(run.record().endReason, "tier-exhausted");
  assert.deepEqual(run.record().placementHistory.map(({ placement }) => placement), Array(4).fill("Beginning"));
  const floor = open("Whole Numbers and Operations");
  for (const answer of ["384", "445", "615"]) floor.submit(answer);
  assert.deepEqual(floor.record().placementHistory.map(({ placement }) => placement), Array(4).fill("Beginning"));
});

test("the cap and current-tier exhaustion complete separate runs", () => {
  const cap = open("Whole Numbers and Operations");
  for (const answer of ["385", "446", "864", "63", "210", "36", "432", "77", "17", "4,480"]) cap.submit(answer);
  assert.equal(cap.state().status, "complete");
  assert.equal(cap.record().endReason, "item-cap");
  assert.equal(cap.record().placementHistory.length, 11);
  assert.equal(cap.record().placementHistory.at(-1).placement, "Proficient");
  assert.equal(cap.service.submit(cap.id, { submissionId: "after-end", itemId: "wn-extra", answer: "960", explanation: "sample" }).status, "current");
  assert.equal(cap.record().items.length, 10);
  const short = open("Geometry");
  short.submit("pentagon");
  short.submit("rectangle");
  assert.equal(short.record().endReason, "tier-exhausted");
  assert.equal(short.record().items.length, 2);
  assert.equal(short.record().items[0].original.answer.kind, "reviewed-text");
  assert.match(originalReviewReasons(short.record().items[0].original).join(), /Heuristic/);
});

test("unclear and missing-explanation evidence remain distinct from unreadable and resolved attempts", () => {
  const run = open("Decimals");
  run.submit(".95");
  run.submit("2.03");
  const { result, payload } = run.submit("36 hundredths");
  assert.equal(result.status, "rejected");
  assert.deepEqual(run.service.submit(run.id, payload), result);
  assert.equal(run.state().position, 3);
  assert.equal(run.state().placement, "Developing");
  assert.equal(run.submit("1/0").result.status, "rejected");
  run.submit("0.36", "", true);
  run.service.end(run.id);
  const record = run.record();
  assert.equal(record.items.length, 4);
  assert.equal(record.placementHistory.length, 4);
  assert.equal(record.items[2].original.answer.verdict, "Unclear");
  assert.equal(record.items[2].original.responseTier, null);
  assert.equal(record.items[3].position, record.items[2].position);
  assert.equal(record.items[3].original.reasoning.model.state, "unavailable");
  assert.equal(record.items[3].original.reasoning.label, "Misunderstanding");
  assert.equal(record.items[3].original.responseTier, "developing-response");
});

test("measurement fixtures use tolerance only for explicitly approximate items", () => {
  const run = open("Measurement");
  run.submit("250.01 cm");
  run.submit("1,200 g");
  run.submit("2.49 m");
  const mixed = open("Fractions");
  mixed.submit("3/4");
  mixed.submit("1/2");
  mixed.submit("3 3/4");
  mixed.service.end(mixed.id);
  run.service.end(run.id);
  assert.equal(mixed.record().items[2].original.answer.verdict, "Correct");
  assert.deepEqual(run.record().items.map(({ original }) => original.answer.verdict), ["Incorrect", "Correct", "Correct"]);
  assert.deepEqual(run.record().items.map(({ original }) => original.acceptedAnswerFormat.comparison), ["exact", "exact", "approximate"]);
  const outside = open("Measurement");
  for (const answer of ["250.01 cm", "1,200 g", "2.52 m"]) outside.submit(answer);
  assert.equal(outside.record().items.at(-1).original.answer.verdict, "Incorrect");
});

test("teacher correction, recommendation and export retain original model evidence and placement", () => {
  const run = open("Fractions");
  run.submit("3/4");
  run.service.end(run.id);
  const session = run.record();
  const item = session.items[0];
  const store = new Map();
  const original = JSON.stringify(item.original);
  assert.equal(getReviewSnapshot(store, item.id, item, session.topic).status, "Pending review");
  const correction = saveReview(store, item.id, item, session.topic, undefined, {
    kind: "review", action: "correct", reasoningLabel: "Neither", misconceptionVerdict: "no-proposal",
    note: "Ask for a clearer explanation of the common denominator.", revision: 0,
    mutationId: "00000000-0000-0000-0000-000000000001", reviewer: "TM",
  });
  assert.equal(correction.status, "saved");
  assert.equal(correction.snapshot.suggestion.basis, "Weak reasoning");
  const recommendation = saveReview(store, item.id, item, session.topic, undefined, {
    kind: "recommendation", action: "approve", text: "", revision: 1,
    mutationId: "00000000-0000-0000-0000-000000000002", reviewer: "TM",
  });
  assert.equal(recommendation.snapshot.recommendation.action, "approve");
  assert.equal(JSON.stringify(item.original), original);
  const review = recommendation.snapshot.review;
  const report = buildResearchReport([{
    ...session, items: [{ ...item, review: "Reviewed", teacherReview: review }],
  }], { table: "teacher-reviews" }, () => [review]);
  const exported = Object.fromEntries(report.columns.map((key, index) => [key, report.rows[0][index]]));
  assert.equal(exported.original_reasoning_label, "Correct");
  assert.equal(exported.reviewed_reasoning_label, "Neither");
  assert.equal(exported.original_reasoning_score_0_to_100, 60.01);
  assert.equal(exported.original_placement, "Beginning");
});

test("published tests lock one topic and question order and enforce attempts across workspaces", () => {
  let time = 100;
  let nextId = 0;
  const now = () => time;
  const workspace = (id) => ({
    id, expiresAt: 9000, learnerSessions: new Map(),
    assessment: createDemoAssessmentService(now, () => `test-attempt-${++nextId}`),
  });
  const owner = workspace("teacher");
  const first = workspace("learner");
  const second = workspace("other");
  const catalog = syntheticBank.map((item) => ({ ...item, outcomes: testAnswers[item.id] }));
  assert.ok(catalog.every((item) => item.outcomes?.length));
  let nextCode = 0;
  const tests = createCustomTestStore(now, () => `MT-SAMPLE${++nextCode}`);
  const input = { title: "Fraction check", topic: "Fractions", attemptLimit: "", itemIds: ["mixed-fraction-sum", "add-unlike-fractions"] };
  assert.equal(tests.create(owner, { ...input, itemIds: ["mixed-fraction-sum", "compare-decimals"] }, catalog).status, "invalid");
  assert.equal(tests.create(owner, { ...input, itemIds: ["mixed-fraction-sum", "mixed-fraction-sum"] }, catalog).status, "invalid");
  assert.equal(tests.create(owner, { ...input, attemptLimit: "0" }, catalog).status, "invalid");
  const { test: published } = tests.create(owner, input, catalog);
  assert.equal(published.attemptLimit, 1);
  assert.equal(tests.list(second).length, 0);
  assert.equal(tests.list(owner).length, 1);
  const join = { participantCode: " p-101 ", testCode: published.code.toLowerCase(), grade: "5", topic: "", facilitatorConfirmed: true };
  assert.equal(tests.join(first, { ...join, testCode: "bad" }).status, "invalid");
  assert.equal(tests.join(first, { ...join, facilitatorConfirmed: false }).status, "invalid");
  const started = tests.join(first, join);
  const id = started.sessionId;
  assert.equal(tests.join(first, join).sessionId, id);
  assert.match(tests.join(second, join).errors.participantCode, /already open/);
  const assessment = first.learnerSessions.get(id);
  assert.equal(assessment.getSession(id).item.id, "mixed-fraction-sum");
  assert.equal(Object.hasOwn(assessment.getSession(id).item, "answerKey"), false);
  const respond = (itemId, answer) => assessment.submit(id, { itemId, answer, explanation: "Sample steps", withoutExplanation: false, submissionId: itemId });
  assert.equal(respond("mixed-fraction-sum", "3 1/2").session.item.id, "add-unlike-fractions");
  assert.equal(respond("add-unlike-fractions", "3/4").session.status, "complete");
  assert.match(tests.join(second, { ...join, participantCode: "P-101" }).errors.participantCode, /all attempts/);
  const other = tests.join(second, { ...join, participantCode: "P-102" });
  assert.equal(owner.assessment.getSession(other.sessionId).item.id, "mixed-fraction-sum");
  const completed = owner.assessment.publishedSessions()[0];
  assert.equal(completed.endReason, "test-complete");
  assert.equal(completed.items[0].original.placementAfter, null);
  const report = buildResearchReport([{ ...completed, items: completed.items.map((item) => ({ ...item, review: "No flag" })) }],
    { table: "sessions" }, () => []);
  assert.equal(report.rows[0][report.columns.indexOf("assessment_format")], "fixed");
  assert.equal(report.rows[0][report.columns.indexOf("original_final_placement")], null);
  assert.ok(!report.rows[0].includes(published.code));

  const { test: twoAttempts } = tests.create(owner, { ...input, attemptLimit: "2" }, catalog);
  const retry = { ...join, testCode: twoAttempts.code };
  const attemptOne = tests.join(first, retry);
  owner.assessment.end(attemptOne.sessionId);
  const attemptTwo = tests.join(second, retry);
  assert.equal(attemptTwo.status, "started");
  owner.assessment.end(attemptTwo.sessionId);
  assert.match(tests.join(first, retry).errors.participantCode, /all attempts/);
  time = owner.expiresAt;
  assert.equal(tests.join(first, retry).status, "invalid");
});

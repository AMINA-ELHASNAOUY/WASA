const test = require("node:test");
const assert = require("node:assert/strict");
const { CHARACTERS, scriptedReply } = require("../lib/characters");
const { QUESTIONS, publicQuestions, gradeQuiz } = require("../lib/quiz");
const { gradeExplanation, PASS_SCORE } = require("../lib/rubric");

test("teacher is marked as an AI model, all three characters exist", () => {
  assert.match(CHARACTERS.teacher.name, /AI/);
  assert.ok(CHARACTERS.topStudent.systemPrompt && CHARACTERS.classmate.systemPrompt);
  assert.equal(scriptedReply("classmate", "teach").includes("?"), true);
  assert.throws(() => scriptedReply("nobody", "plan"), /Unknown character/);
});

test("public questions never leak answers", () => {
  for (const q of publicQuestions()) {
    assert.equal(q.answer, undefined);
    assert.equal(q.explanation, undefined);
  }
});

test("quiz grading counts correct answers", () => {
  const result = gradeQuiz({ q1: "Chloroplast", q2: "Oxygen", q3: "Oxygen", q4: "Chlorophyll" });
  assert.equal(result.total, QUESTIONS.length);
  assert.equal(result.correct, 3);
});

test("a complete explanation passes the Feynman rubric", () => {
  const text = "Plants use chloroplasts. They take in sunlight, water and carbon dioxide to make glucose, releasing oxygen. This gives them energy.";
  const r = gradeExplanation(text);
  assert.equal(r.score, 100);
  assert.equal(r.passed, true);
  assert.deepEqual(r.followUps, []);
});

test("a vague explanation lists follow-up questions instead of passing", () => {
  const r = gradeExplanation("Plants do something with light.");
  assert.ok(r.score < PASS_SCORE);
  assert.equal(r.passed, false);
  assert.ok(r.followUps.length >= 3);
});

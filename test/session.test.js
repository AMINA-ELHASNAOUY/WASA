const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../lib/session");

const day = (d) => new Date(2026, 10, d, 12, 0); // 2026-11-d at noon, local time

test("the study loop follows plan -> focus -> quiz -> teach -> break -> focus", () => {
  let s = S.createSession();
  s = S.transition(s, "START", {}, day(28)); assert.equal(s.stage, "focus");
  s = S.transition(s, "FOCUS_DONE", {}, day(28)); assert.equal(s.stage, "quiz");
  s = S.transition(s, "QUIZ_DONE", { correct: 4, total: 5 }, day(28)); assert.equal(s.stage, "teach");
  s = S.transition(s, "TEACH_DONE", { score: 80 }, day(28)); assert.equal(s.stage, "break");
  s = S.transition(s, "BREAK_DONE", {}, day(28)); assert.equal(s.stage, "focus");
  assert.equal(s.cycles, 1);
});

test("illegal events are rejected", () => {
  const s = S.createSession();
  assert.throws(() => S.transition(s, "QUIZ_DONE", {}), /not allowed/);
});

test("finishing focus gives water, correct answers give sun, a good explanation grows the plant", () => {
  let s = S.createSession();
  s = S.transition(s, "START", {}, day(28));
  s = S.transition(s, "FOCUS_DONE", {}, day(28));
  assert.equal(s.plant.water, 1);
  s = S.transition(s, "QUIZ_DONE", { correct: 3, total: 5 }, day(28));
  assert.equal(s.plant.sun, 3);
  s = S.transition(s, "TEACH_DONE", { score: 100 }, day(28));
  assert.equal(s.plant.points, 10);
  assert.equal(s.plant.stage, 1);
});

test("streak grows on consecutive days and every 3rd day gives a water bonus", () => {
  let p = S.createPlant();
  p = S.checkIn(p, day(28)); assert.equal(p.streak, 1);
  p = S.checkIn(p, day(29)); assert.equal(p.streak, 2);
  p = S.checkIn(p, day(30)); assert.equal(p.streak, 3);
  assert.equal(p.bonuses, 1);
  assert.equal(p.water, 2);
});

test("a missed day resets the streak and costs health", () => {
  let p = S.checkIn(S.createPlant(), day(28));
  p = S.checkIn(p, day(30));
  assert.equal(p.streak, 1);
  assert.equal(p.health, 40);
});

test("care needs a resource, and it raises health", () => {
  let p = { ...S.createPlant(), water: 1, health: 50 };
  p = S.careForPlant(p, "water");
  assert.equal(p.health, 60);
  assert.equal(p.water, 0);
  assert.throws(() => S.careForPlant(p, "sun"), /sun/);
});

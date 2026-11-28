const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../timer.js");

const TIMETABLE = [
  { period: "第一节", type: "class", topic: "Trees", minutes: 1 },
  { period: "课间", type: "break", topic: "", minutes: 1 },
  { period: "第二节", type: "class", topic: "Stacks", minutes: 1 },
  { period: "考前复习", type: "review", topic: "Weak points", minutes: 1 },
];

test("a class ends after its minutes and fires end and start events", () => {
  let run = T.startRun(TIMETABLE);
  assert.equal(T.phaseOf(run), "class");
  const r = T.tick(run, 60);
  assert.deepEqual(r.events.map((e) => e.type), ["end", "start"]);
  assert.equal(r.events[1].item.period, "课间");
  assert.equal(T.phaseOf(r.run), "break");
});

test("finishing a class grows the lily", () => {
  let run = T.startRun(TIMETABLE);
  run = T.tick(run, 60).run; // class 1 done
  assert.equal(run.completedClasses, 1);
  assert.equal(T.lilyStage(run.completedClasses), 1);
  assert.equal(T.lilyStage(9), 4);
});

test("paused runs do not move", () => {
  let run = { ...T.startRun(TIMETABLE), paused: true };
  const r = T.tick(run, 30);
  assert.equal(r.run.remaining, 60);
  assert.equal(r.events.length, 0);
});

test("the run finishes after the review and reports finished", () => {
  let run = T.startRun(TIMETABLE);
  const r = T.tick(run, 60 * 4);
  assert.equal(T.phaseOf(r.run), "finished");
  assert.ok(r.events.some((e) => e.type === "finished"));
});

test("skip break jumps to the next class, and adding minutes extends the current item", () => {
  let run = T.tick(T.startRun(TIMETABLE), 60).run;
  const skipped = T.skipBreak(run).run;
  assert.equal(T.current(skipped).period, "第二节");
  const more = T.addMinutes(T.startRun(TIMETABLE), 5);
  assert.equal(more.remaining, 360);
});

test("clock format is mm:ss", () => {
  assert.equal(T.formatClock(125), "02:05");
  assert.equal(T.formatClock(-3), "00:00");
});

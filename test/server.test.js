const test = require("node:test");
const assert = require("node:assert/strict");
const server = require("../server");

test("full study loop works over the API", async (t) => {
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}`;
  const call = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  };

  await call("POST", "/api/reset");
  assert.equal((await call("POST", "/api/event", { event: "START" })).body.stage, "focus");
  assert.equal((await call("POST", "/api/event", { event: "FOCUS_DONE" })).body.stage, "quiz");

  const quiz = await call("GET", "/api/quiz");
  assert.equal(quiz.body.questions.length, 5);
  assert.equal(quiz.body.questions[0].answer, undefined);

  const submitted = await call("POST", "/api/quiz/submit", { answers: { q1: "Chloroplast", q2: "Carbon dioxide" } });
  assert.equal(submitted.body.correct, 2);
  assert.equal(submitted.body.session.stage, "teach");

  const vague = await call("POST", "/api/teach", { text: "Plants do something with light." });
  assert.equal(vague.body.passed, false);
  assert.equal(vague.body.session.stage, "teach");

  const clear = await call("POST", "/api/teach", {
    text: "Chloroplasts take in sunlight, water and carbon dioxide, then make glucose and release oxygen for energy.",
  });
  assert.equal(clear.body.passed, true);
  assert.equal(clear.body.session.stage, "break");

  const care = await call("POST", "/api/care", { action: "sun" });
  assert.equal(care.body.stage, "break");
  assert.equal(care.body.plant.sun, 1);

  const chat = await call("POST", "/api/chat", { characterId: "classmate", message: "hi" });
  assert.equal(chat.status, 200);
  assert.ok(chat.body.text.length > 0);

  const bad = await call("POST", "/api/event", { event: "QUIZ_DONE" });
  assert.equal(bad.status, 400);
});

// Runs the whole study loop against a running server, for the live demo.
// Usage: FAST_TIMER=1 npm start   (in one terminal), then: npm run demo   (in another)
const base = process.env.BASE_URL || "http://localhost:3000";

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

(async () => {
  await call("POST", "/api/reset");
  let s = await call("POST", "/api/event", { event: "START" });
  console.log(`1. Plan done, focus started (${s.stage})`);
  s = await call("POST", "/api/event", { event: "FOCUS_DONE" });
  console.log(`2. Focus finished: +1 water. Plant has ${s.plant.water} water, streak ${s.plant.streak}`);
  const quiz = await call("GET", "/api/quiz");
  const answers = { q1: "Chloroplast", q2: "Carbon dioxide", q3: "Oxygen", q4: "Chlorophyll", q5: "Glucose" };
  const graded = await call("POST", "/api/quiz/submit", { answers });
  console.log(`3. Top student quiz: ${graded.correct}/${graded.total} correct, +${graded.correct} sun (${quiz.questions.length} questions)`);
  const teach = await call("POST", "/api/teach", {
    text: "Chloroplasts use sunlight, water and carbon dioxide to make glucose, release oxygen, and give the plant energy.",
  });
  console.log(`4. Classmate asks you to teach: score ${teach.score}, passed=${teach.passed}`);
  s = await call("POST", "/api/care", { action: "water" });
  console.log(`5. Break: watered the plant, health ${s.plant.health}, stage ${s.plant.stage}`);
  s = await call("POST", "/api/event", { event: "BREAK_DONE" });
  console.log(`6. Back to focus (${s.stage}), cycles completed: ${s.cycles}`);
})().catch((err) => {
  console.error("Demo failed:", err.message);
  process.exit(1);
});

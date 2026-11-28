const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const S = require("./lib/session");
const { getCharacter, scriptedReply } = require("./lib/characters");
const { publicQuestions, gradeQuiz } = require("./lib/quiz");
const { gradeExplanation, PASS_SCORE } = require("./lib/rubric");

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const API_URL = "https://api.anthropic.com/v1/messages";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };

// One study room for one student (in memory). Fast timers when FAST_TIMER=1, for the live demo.
let session = S.createSession({ fast: process.env.FAST_TIMER === "1" });
let lastQuizAnswers = null;

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => {
      data += c;
      if (data.length > 20_000) {
        reject(new Error("Request too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error("Invalid JSON."));
      }
    });
  });
}

// Real reply from Claude when a key is set, otherwise the scripted line for this stage.
async function characterReply(characterId, stage, message) {
  const character = getCharacter(characterId);
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { text: scriptedReply(characterId, stage), mode: "demo" };
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
      max_tokens: 400,
      system: `${character.systemPrompt} Current stage: ${stage}.`,
      messages: [{ role: "user", content: message || "Start the session." }],
    }),
  });
  if (!res.ok) throw new Error(`AI request failed (${res.status}).`);
  const data = await res.json();
  return { text: data.content?.[0]?.text ?? "", mode: "ai" };
}

function state() {
  return { ...session, passScore: PASS_SCORE, maxStage: S.MAX_STAGE };
}

async function route(req, res) {
  const url = req.url.split("?")[0];
  if (req.method === "GET" && url === "/api/session") return sendJson(res, 200, state());
  if (req.method === "POST" && url === "/api/reset") {
    session = S.createSession({ fast: process.env.FAST_TIMER === "1" });
    lastQuizAnswers = null;
    return sendJson(res, 200, state());
  }
  if (req.method === "POST" && url === "/api/event") {
    const body = await readJson(req);
    session = S.transition(session, body.event, body.payload || {});
    return sendJson(res, 200, state());
  }
  if (req.method === "POST" && url === "/api/chat") {
    const body = await readJson(req);
    const reply = await characterReply(body.characterId, session.stage, body.message);
    return sendJson(res, 200, { ...reply, characterId: body.characterId, stage: session.stage });
  }
  if (req.method === "GET" && url === "/api/quiz") {
    if (session.stage !== "quiz") throw new Error("The quiz starts after focus time.");
    return sendJson(res, 200, { questions: publicQuestions() });
  }
  if (req.method === "POST" && url === "/api/quiz/submit") {
    if (session.stage !== "quiz") throw new Error("No quiz is open right now.");
    const body = await readJson(req);
    const result = gradeQuiz(body.answers || {});
    lastQuizAnswers = result;
    session = S.transition(session, "QUIZ_DONE", { correct: result.correct, total: result.total });
    return sendJson(res, 200, { ...result, session: state() });
  }
  if (req.method === "POST" && url === "/api/teach") {
    if (session.stage !== "teach") throw new Error("Teaching starts after the quiz.");
    const body = await readJson(req);
    const grade = gradeExplanation(body.text || "");
    if (!grade.passed) return sendJson(res, 200, { ...grade, session: state() }); // stay in teach until it's clear
    session = S.transition(session, "TEACH_DONE", { score: grade.score });
    return sendJson(res, 200, { ...grade, session: state() });
  }
  if (req.method === "POST" && url === "/api/care") {
    const body = await readJson(req);
    if (session.stage !== "break") throw new Error("You can care for the plant during the break.");
    session = { ...session, plant: S.careForPlant(session.plant, body.action) };
    return sendJson(res, 200, state());
  }
  if (req.method === "GET" && url === "/api/quiz/last") return sendJson(res, 200, lastQuizAnswers || {});
  if (req.method === "GET") return serveStatic(req, res, url);
  res.writeHead(405).end("Method not allowed");
}

function serveStatic(req, res, url) {
  const file = url === "/" ? "/index.html" : url;
  const filePath = path.normalize(path.join(PUBLIC_DIR, file));
  if (!filePath.startsWith(PUBLIC_DIR)) return res.writeHead(403).end("Forbidden");
  fs.readFile(filePath, (err, content) => {
    if (err) return res.writeHead(404).end("Not found");
    res.writeHead(200, { "content-type": TYPES[path.extname(filePath)] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    await route(req, res);
  } catch (err) {
    sendJson(res, 400, { error: err.message || "Bad request." });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    const mode = process.env.ANTHROPIC_API_KEY ? "AI mode" : "demo mode (no API key)";
    console.log(`AI Study Room at http://localhost:${PORT} — ${mode}${process.env.FAST_TIMER === "1" ? ", fast timers" : ""}`);
  });
}

module.exports = server;

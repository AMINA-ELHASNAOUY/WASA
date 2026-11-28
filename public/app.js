const $ = (id) => document.getElementById(id);
const PLANT_STAGES = ["🌰", "🌱", "🪴", "🌳", "🌸"];
const CHARACTERS = [
  { id: "teacher", name: "Teacher (AI)", avatar: "👩‍🏫" },
  { id: "topStudent", name: "Top student (AI)", avatar: "🤓" },
  { id: "classmate", name: "Struggling classmate (AI)", avatar: "😵" },
];
const STAGE_NAMES = { plan: "Plan", focus: "Focus (25 min)", quiz: "Quiz", teach: "Teach the classmate", break: "Break (5 min)" };

let session = null;
let activeCharacter = "teacher";
let timer = null;

const api = async (method, path, body) => {
  const res = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
};

function addMessage(who, text) {
  const div = document.createElement("div");
  div.className = "msg " + (who === "You" ? "me" : "them");
  const label = document.createElement("strong");
  label.textContent = who;
  const body = document.createElement("p");
  body.textContent = text;
  div.append(label, body);
  $("log").append(div);
  $("log").scrollTop = $("log").scrollHeight;
}

async function speak(characterId, message) {
  const reply = await api("POST", "/api/chat", { characterId, message });
  const who = CHARACTERS.find((c) => c.id === characterId).name;
  addMessage(who, reply.text);
}

function renderCharacters() {
  $("chars").replaceChildren(
    ...CHARACTERS.map((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "char" + (c.id === activeCharacter ? " active" : "");
      b.textContent = `${c.avatar} ${c.name}`;
      b.onclick = () => {
        activeCharacter = c.id;
        renderCharacters();
      };
      return b;
    })
  );
}

function renderPlant() {
  const p = session.plant;
  $("plant-emoji").textContent = PLANT_STAGES[p.stage] || "🌸";
  $("plant-name").textContent = `${p.name} · stage ${p.stage + 1} of ${PLANT_STAGES.length}`;
  $("water").textContent = p.water;
  $("sun").textContent = p.sun;
  $("streak").textContent = p.streak;
  $("health-bar").style.width = `${p.health}%`;
  $("bonus-note").textContent = p.bonuses ? `Streak bonus earned ×${p.bonuses}: +2 water each time` : "Keep a 3-day streak for a water bonus.";
}

function startTimer(seconds, label, onDone) {
  clearInterval(timer);
  let left = seconds;
  const show = () => {
    const m = String(Math.floor(left / 60)).padStart(2, "0");
    const s = String(left % 60).padStart(2, "0");
    return `${label}: ${m}:${s}`;
  };
  const tick = () => {
    if (left <= 0) {
      clearInterval(timer);
      onDone();
      return;
    }
    $("stage-timer") && ($("stage-timer").textContent = show());
    left -= 1;
  };
  $("stage-panel").dataset.timer = show();
  timer = setInterval(tick, 1000);
  tick();
}

function panelButton(text, onClick, disabled = false) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = text;
  b.disabled = disabled;
  b.onclick = onClick;
  return b;
}

async function render() {
  $("stage-label").textContent = STAGE_NAMES[session.stage];
  renderPlant();
  renderCharacters();
  const panel = $("stage-panel");
  clearInterval(timer);
  panel.replaceChildren();

  if (session.stage === "plan") {
    panel.append(
      Object.assign(document.createElement("p"), { textContent: "Plan your session, then start 25 minutes of focus." }),
      panelButton("Start focus", () => run(() => api("POST", "/api/event", { event: "START" })).then(() => speak("teacher", "Plan the session"))),
    );
  }

  if (session.stage === "focus") {
    const t = document.createElement("p");
    t.id = "stage-timer";
    t.className = "big";
    panel.append(t);
    const done = panelButton("Focus done", () => run(() => api("POST", "/api/event", { event: "FOCUS_DONE" })), true);
    panel.append(done);
    startTimer(session.durations.focusSeconds, "Focus", () => {
      done.disabled = false;
      speak("teacher", "Focus time is over.");
    });
  }

  if (session.stage === "quiz") {
    const { questions } = await api("GET", "/api/quiz");
    const form = document.createElement("form");
    form.id = "quiz-form";
    questions.forEach((q, i) => {
      const fs = document.createElement("fieldset");
      const lg = document.createElement("legend");
      lg.textContent = `${i + 1}. ${q.question}`;
      fs.append(lg);
      q.options.forEach((opt) => {
        const label = document.createElement("label");
        const input = Object.assign(document.createElement("input"), { type: "radio", name: q.id, value: opt });
        label.append(input, ` ${opt}`);
        fs.append(label);
      });
      form.append(fs);
    });
    const submit = panelButton("Submit answers", async () => {
      const answers = Object.fromEntries(new FormData(form));
      const result = await api("POST", "/api/quiz/submit", { answers });
      addMessage("Top student (AI)", `${result.correct} of ${result.total} correct.`);
      session = result.session;
      render();
    });
    form.append(submit);
    panel.append(form);
    speak("topStudent", "Quiz time. Answer the five questions.");
  }

  if (session.stage === "teach") {
    const ta = document.createElement("textarea");
    ta.id = "teach-text";
    ta.rows = 5;
    ta.placeholder = "Explain photosynthesis to your classmate in your own words…";
    const feedback = document.createElement("p");
    feedback.id = "teach-feedback";
    feedback.className = "muted";
    panel.append(ta, panelButton("Explain to classmate", async () => {
      const result = await api("POST", "/api/teach", { text: ta.value });
      feedback.textContent = result.feedback + (result.followUps?.length ? " Questions: " + result.followUps.join(" ") : "");
      session = result.session;
      if (result.passed) render();
    }), feedback);
    speak("classmate", "I'm lost. Why do plants need light at all? Can you explain it to me?");
  }

  if (session.stage === "break") {
    const t = document.createElement("p");
    t.id = "stage-timer";
    t.className = "big";
    panel.append(t);
    panel.append(
      panelButton("Water plant (💧)", () => run(() => api("POST", "/api/care", { action: "water" }))),
      panelButton("Give sun (☀️)", () => run(() => api("POST", "/api/care", { action: "sun" }))),
      panelButton("Back to focus", () => run(() => api("POST", "/api/event", { event: "BREAK_DONE" })), true),
    );
    const back = panel.lastChild;
    startTimer(session.durations.breakSeconds, "Break", () => {
      back.disabled = false;
      speak("teacher", "Break is over. Ready for another round?");
    });
  }
}

async function run(action) {
  try {
    session = await action();
    await render();
  } catch (err) {
    addMessage("System", err.message);
  }
}

$("chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("chat-text").value.trim();
  if (!text) return;
  $("chat-text").value = "";
  addMessage("You", text);
  try {
    await speak(activeCharacter, text);
  } catch (err) {
    addMessage("System", err.message);
  }
});

(async () => {
  session = await api("GET", "/api/session");
  await render();
  speak("teacher", "Welcome to the study room. Press Start focus when you're ready.");
})();

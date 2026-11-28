/* Classroom: runs the timetable like a real school day (bells, classes, breaks),
   with a group chat of 陈老师, 小卷 and 小迷. */
buildScene({ board: true });
const player = store.get("player");
const plan = store.get("plan");
if (!player || !plan) location.replace("index.html");

/* ---------- state (survives a refresh) ---------- */
const TT = plan.timetable;
const room = store.get("room") || { index: 0, remaining: TT[0].minutes * 60, running: false, messages: [], weakPoints: [], done: [], started: false, finished: false };
let speed = 1;
const save = () => store.set("room", room);

/* ---------- static UI ---------- */
$("#meAvatar").innerHTML = AVATARS[player.char]();
$("#meName").textContent = player.name;
$("#meSubject").textContent = player.subject;
$("#cast").innerHTML = ["teacher", "top", "classmate"].map((k) => `<div class="avatar">${AVATARS[k]()}</div>`).join("");
$("#dots").innerHTML = TT.filter((p) => p.type === "class" || p.type === "review").map(() => "<i></i>").join("");

const cur = () => TT[room.index];
const phaseOf = (p) => (p.type === "class" ? "class" : p.type === "review" ? "review" : "break");

/* ---------- rendering ---------- */
function fmt(sec) { sec = Math.max(0, Math.ceil(sec)); return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`; }

function renderPeriod() {
  const p = cur(); if (!p) return;
  const ph = phaseOf(p);
  document.body.classList.toggle("is-break", ph === "break");
  document.body.classList.toggle("is-review", ph === "review");
  $("#phaseTag").textContent = ph === "class" ? "Class" : ph === "review" ? "Review" : "Break";
  $("#periodLabel").textContent = p.period;
  const topic = ph === "class" ? p.topic : ph === "review" ? "Weak points only" : p.type === "longBreak" ? "Long break — eat something" : "Stretch · water · window";
  $("#boardPeriod").textContent = ph === "break" ? (p.type === "longBreak" ? "大课间 · 休息一下" : "课间 · 休息一下") : p.period;
  $("#boardTopic").textContent = topic;
  $("#mPeriod").textContent = p.period; $("#mTopic").textContent = topic;
  // progress dots over class + review periods
  const learn = TT.map((x, i) => [x, i]).filter(([x]) => x.type === "class" || x.type === "review");
  $$("#dots i").forEach((d, k) => {
    const i = learn[k][1];
    d.className = i < room.index ? "done" : i === room.index ? "now" : "";
  });
  renderChips();
}
function renderTime() {
  const p = cur(); if (!p) return;
  const t = fmt(room.remaining);
  $("#boardTime").textContent = t; $("#mTime").textContent = t;
  $("#boardTime").classList.toggle("pulse", room.running && room.remaining <= 10);
  $("#bar").style.width = `${100 - (room.remaining / (p.minutes * 60)) * 100}%`;
  $("#playLabel").textContent = room.finished ? "Finished" : room.running ? "Pause" : room.started ? "Resume" : "Start";
  $("#playBtn").disabled = !!room.finished;
}
function renderWeak() {
  const w = room.weakPoints;
  $("#boardSide").innerHTML = `<b>${bi("Review", "要复习")}</b>${w.length ? w.slice(-5).map((x) => `<span>· ${esc(x)}</span>`).join("") : `<span>${bi("nothing yet", "还没有")}</span>`}`;
  $("#weakList").innerHTML = w.length ? w.map((x) => `<li>${esc(x)}</li>`).join("") : `<li style="background:none;color:var(--ink-faint);padding:0">${bi("No weak points yet.", "还没有薄弱点。")}</li>`;
}

/* ---------- chat ---------- */
function addMsg(m, animate = true) {
  const box = $("#messages");
  const el = document.createElement("div");
  if (m.from === "system") {
    el.className = "msg system"; el.innerHTML = `<div class="msg-body">${esc(m.text)}</div>`;
  } else if (m.from === "player") {
    el.className = "msg me";
    el.innerHTML = `<div class="avatar">${AVATARS[player.char]()}</div><div class="msg-body"><div class="name">${esc(player.name)}</div><p>${esc(m.text)}</p></div>`;
  } else {
    const info = CHAR_INFO[m.from] || CHAR_INFO["陈老师"];
    el.className = `msg ${info.key}${m.weak ? " weak" : ""}`;
    el.innerHTML = `<div class="avatar">${AVATARS[info.key]()}</div><div class="msg-body"><div class="name">${esc(m.from)} <em>${info.role}</em></div><p></p></div>`;
    const p = el.querySelector("p");
    if (animate) { let i = 0; const t = setInterval(() => { p.textContent = m.text.slice(0, (i += 2)); box.scrollTop = box.scrollHeight; if (i >= m.text.length) clearInterval(t); }, 14); }
    else p.textContent = m.text;
  }
  if (!animate) el.style.animation = "none";
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}
function typing(who) { $("#typing").innerHTML = who ? `<span class="dots"><i></i><i></i><i></i></span> ${esc(who)} is typing…` : ""; }

let busy = false;
async function talk(text, { system = false } = {}) {
  if (!system) { const m = { from: "player", text }; room.messages.push(m); addMsg(m); save(); }
  const p = cur(); if (!p) return;
  busy = true;
  const guess = ["陈老师", "小卷", "小迷"][Math.floor(Math.random() * 3)];
  typing(guess);
  try {
    const res = await sendChat({
      phase: phaseOf(p), topic: p.topic || player.subject, playerName: player.name,
      messages: room.messages.filter((m) => m.from !== "system").slice(-12).concat(system ? [{ from: "player", text }] : []),
      weakPoints: room.weakPoints,
    });
    for (const [i, r] of res.replies.entries()) {
      if (i > 0) { typing(r.character); await sleep(700); }
      const m = { from: r.character, text: r.text, weak: !!res.newWeakPoint && r.character === "陈老师" };
      room.messages.push(m); addMsg(m); Sound.blip();
      await sleep(Math.min(1400, 300 + r.text.length * 12));
    }
    if (res.newWeakPoint && !room.weakPoints.includes(res.newWeakPoint)) {
      room.weakPoints.push(res.newWeakPoint); renderWeak();
      const s = { from: "system", text: `Added to weak points: ${res.newWeakPoint}` }; room.messages.push(s); addMsg(s);
    }
  } catch {
    const m = { from: "陈老师", text: "Hmm, the connection dropped. Try sending that again?" }; room.messages.push(m); addMsg(m);
  } finally { typing(""); busy = false; save(); }
}

const CHIPS = {
  class: ["Explain it again", "Quiz me", "Let me explain to 小迷", "I'm tired"],
  review: ["Quiz me", "Explain it again", "I'm tired"],
  break: ["Talk about anything", "I'm stressed", "Ready for the next class"],
};
function renderChips() {
  const ph = cur() ? phaseOf(cur()) : "class";
  $("#chips").innerHTML = CHIPS[ph].map((c) => `<button class="chip" type="button">${esc(c)}</button>`).join("");
}
$("#chips").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (b && !busy) talk(b.textContent); });
$("#composer").addEventListener("submit", (e) => { e.preventDefault(); const v = $("#msg").value.trim(); if (!v || busy) return; $("#msg").value = ""; talk(v); });

/* ---------- bells + transitions ---------- */
function banner(title, sub) {
  $("#bannerTitle").textContent = title; $("#bannerSub").textContent = sub;
  const b = $("#banner"); b.classList.remove("show"); void b.offsetWidth; b.classList.add("show");
  clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove("show"), 3200);
}
function enterPeriod(first = false) {
  const p = cur(); renderPeriod(); renderTime();
  const ph = phaseOf(p);
  if (ph === "class") { Sound.bellStart(); banner(p.period, `${bi("Class", "上课")} · ${p.topic}`); talk(`[CLASS_START topic=${p.topic}]`, { system: true }); }
  else if (ph === "review") { Sound.bellStart(); banner(bi("Final review", "考前复习"), bi("Weak points only", "只练薄弱点")); talk("[REVIEW_START]", { system: true }); }
  else { if (!first) Sound.bellEnd(); banner(p.type === "longBreak" ? bi("Long break", "大课间") : bi("Break", "课间"), bi("Break time · stand up and stretch", "课间时间，站起来伸个懒腰")); talk("[BREAK_START]", { system: true }); }
  const s = { from: "system", text: `${p.period} · ${p.minutes} min` }; room.messages.push(s); addMsg(s);
  save();
}
function nextPeriod() {
  const p = cur();
  if (p && p.type === "class" && !room.done.includes(p.topic)) room.done.push(p.topic);
  room.index++;
  if (room.index >= TT.length) return finish();
  room.remaining = cur().minutes * 60;
  enterPeriod();
}

/* ---------- the clock ---------- */
let last = performance.now();
function loop(now) {
  const dt = (now - last) / 1000; last = now;
  if (room.running && !room.finished) {
    room.remaining -= dt * speed;
    if (room.remaining <= 0) nextPeriod();
    renderTime();
  }
  requestAnimationFrame(loop);
}
setInterval(save, 5000);

$("#playBtn").onclick = () => {
  if (room.finished) return;
  Sound.ensure();
  if (!room.started) { room.started = true; room.running = true; enterPeriod(true); }
  else room.running = !room.running;
  renderTime(); save();
};
$("#moreBtn").onclick = () => { room.remaining += 300; renderTime(); save(); };
$("#skipBtn").onclick = () => { if (!room.started) { room.started = true; room.running = true; } nextPeriod(); };
function toggleSpeed() {
  speed = speed === 1 ? 60 : 1;
  $("#speedBtn").classList.toggle("on", speed > 1);
  const s = { from: "system", text: speed > 1 ? "Demo speed ×60" : "Normal speed" }; addMsg(s);
}
$("#speedBtn").onclick = toggleSpeed;
addEventListener("keydown", (e) => { if ((e.key === "d" || e.key === "D") && document.activeElement !== $("#msg")) toggleSpeed(); });
const setMuteIcon = () => ($("#muteBtn .wave").style.opacity = Sound.muted ? 0.15 : 1);
$("#muteBtn").onclick = () => { Sound.toggle(); setMuteIcon(); };
setMuteIcon();
$("#weakBtn").onclick = () => { const c = $("#weakCard"); c.style.display = c.style.display === "block" ? "none" : "block"; };

/* ---------- end of the day: report card ---------- */
async function finish() {
  room.running = false; room.finished = true; room.index = TT.length - 1; save();
  Sound.bellEnd();
  banner(bi("School's out", "放学了"), bi("That's the last bell", "最后一声铃响了"));
  const r = await getReport({ playerName: player.name, subject: player.subject, topicsDone: room.done, weakPoints: room.weakPoints });
  $("#stamp").innerHTML = `${esc(r.grade)}<small>DONE</small>`;
  $("#reportTitle").textContent = `${player.name} · ${player.subject}`;
  $("#reportSummary").textContent = r.summary;
  $("#reportTopics").textContent = room.done.length ? room.done.join(" · ") : "—";
  $("#reportTips").innerHTML = r.tips.map((t) => `<li>${esc(t)}</li>`).join("");
  $("#reportMsg").textContent = r.teacherMessage;
  $("#reportTeacher").innerHTML = AVATARS.teacher();
  $("#reportModal").classList.add("show");
}
$("#againBtn").onclick = () => { store.del("room"); location.reload(); };

/* ---------- boot ---------- */
renderWeak(); renderPeriod(); renderTime();
if (room.messages.length) room.messages.forEach((m) => addMsg(m, false));
else {
  const hello = [
    { from: "陈老师", text: bi(`Welcome, ${player.name}. We have ${TT.filter((p) => p.type === "class").length} classes today, starting with ${TT[0].topic}. Press Start when you're ready — the bell will ring.`, `欢迎，${player.name}。今天有 ${TT.filter((p) => p.type === "class").length} 节课，从 ${TT[0].topic} 开始。准备好就按开始，铃声会响。`) },
    { from: "小迷", text: bi("I saved you the seat by the window. The light is nice today.", "我给你留了窗边的座位，今天光线很好。") },
  ];
  hello.forEach((m, i) => setTimeout(() => { room.messages.push(m); addMsg(m); Sound.blip(); save(); }, 600 + i * 1600));
}
if (room.finished) finish();
requestAnimationFrame(loop);

/* Plan page: priorities + school timetable */
buildScene();
const player = store.get("player");
const plan = store.get("plan");
if (!player || !plan) location.replace("index.html");

$("#meAvatar").innerHTML = AVATARS[player.char]();
$("#teacherAvatar").innerHTML = AVATARS.teacher();
$("#meName").textContent = player.name;
$("#meSubject").textContent = `${player.subject} · ${player.topics.length} topics`;

/* countdown to the exam */
function tickCountdown() {
  const ms = Math.max(0, player.examAt - Date.now());
  const h = Math.floor(ms / 3600e3), m = Math.floor(ms / 60e3) % 60, s = Math.floor(ms / 1e3) % 60;
  $("#countdown").textContent = [h, m, s].map((x) => String(x).padStart(2, "0")).join(":");
}
tickCountdown(); setInterval(tickCountdown, 1000);

/* teacher note, typed */
(function type(el, text) {
  let i = 0; el.classList.add("typing-caret");
  const t = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) { clearInterval(t); el.classList.remove("typing-caret"); } }, 18);
})($("#teacherNote"), plan.teacherNote);

/* priorities */
const list = (arr) => arr.length ? arr.map((t) => `<li>${esc(t)}</li>`).join("") : `<li class="empty" style="background:none;box-shadow:none">Nothing here</li>`;
$("#must").innerHTML = list(plan.mustStudy);
$("#quick").innerHTML = list(plan.quickReview);
$("#skip").innerHTML = list(plan.skip);

/* timetable with real clock times from now */
const LABEL = { class: "Class", break: "Short break", longBreak: "Long break", review: "Final review" };
let t = new Date();
const fmt = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
$("#tt").innerHTML = plan.timetable.map((p) => {
  const start = fmt(t); t = new Date(t.getTime() + p.minutes * 60e3);
  const sub = p.type === "class" ? esc(p.topic) : p.type === "review" ? "Only your weak points" : p.type === "longBreak" ? "Eat something, walk around" : "Stand up, drink water";
  return `<div class="tt-row ${p.type}">
      <span class="tt-time">${start}</span>
      <span class="tt-main"><b>${esc(p.period)}</b><small>${sub}</small></span>
      <span class="tt-len">${p.minutes} min</span>
    </div>`;
}).join("");

$("#enter").onclick = () => { store.del("room"); go("room.html"); };

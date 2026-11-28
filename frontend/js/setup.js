/* Setup page: character → name → exam → plan */
buildScene();
$$("[data-avatar]").forEach((el) => (el.innerHTML = AVATARS[el.dataset.avatar]()));

const state = { char: store.get("player", {}).char || null, topics: [] };

function showStep(n) {
  $$(".step").forEach((s) => s.classList.toggle("show", s.dataset.step == n));
  $$(".step-dot").forEach((d) => {
    const k = +d.dataset.dot;
    d.classList.toggle("active", k === n);
    d.classList.toggle("done", k < n);
  });
  if (n === 2) { typeWelcome(); setTimeout(() => $("#name").focus(), 300); }
}

/* step 1 */
$$(".choice").forEach((c) => {
  c.addEventListener("click", () => {
    $$(".choice").forEach((x) => x.classList.remove("selected"));
    c.classList.add("selected");
    state.char = c.dataset.char;
    $("#next1").disabled = false;
    Sound.soft();
  });
  if (c.dataset.char === state.char) { c.classList.add("selected"); $("#next1").disabled = false; }
});
$("#next1").onclick = () => showStep(2);
$$("[data-back]").forEach((b) => (b.onclick = () => showStep(+b.dataset.back)));

/* step 2 */
let typed = false;
function typeWelcome() {
  if (typed) return; typed = true;
  const text = "Welcome to the study room. The bell rings soon — what should we call you?";
  const el = $("#welcome"); let i = 0;
  const t = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) { clearInterval(t); el.classList.remove("typing-caret"); } }, 24);
}
const nameIn = $("#name");
nameIn.value = store.get("player", {}).name || "";
const checkName = () => ($("#next2").disabled = !nameIn.value.trim());
nameIn.addEventListener("input", checkName); checkName();
nameIn.addEventListener("keydown", (e) => { if (e.key === "Enter" && nameIn.value.trim()) showStep(3); });
$("#next2").onclick = () => showStep(3);

/* step 3 */
const LEVELS = [["bad", "Lost"], ["ok", "Shaky"], ["good", "Solid"]];
function readTopics() {
  const names = $("#topics").value.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 12);
  const old = Object.fromEntries(state.topics.map((t) => [t.name, t.level]));
  state.topics = names.map((n) => ({ name: n, level: old[n] || "ok" }));
  renderTopics();
}
function renderTopics() {
  $("#topicList").innerHTML = state.topics.map((t, i) => `
    <div class="topic-row">
      <span class="name">${esc(t.name)}</span>
      <div class="rate" role="radiogroup" aria-label="How well do you know ${esc(t.name)}?">
        ${LEVELS.map(([lv, label]) => `<button type="button" data-i="${i}" data-level="${lv}" class="${t.level === lv ? "on" : ""}" aria-pressed="${t.level === lv}">${label}</button>`).join("")}
      </div>
    </div>`).join("");
  validate();
}
$("#topicList").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-level]"); if (!b) return;
  state.topics[+b.dataset.i].level = b.dataset.level; renderTopics(); Sound.blip();
});
$("#topics").addEventListener("input", readTopics);
$("#subject").addEventListener("input", validate);
function validate() { $("#save").disabled = !($("#subject").value.trim() && state.topics.length); }

$("#example").onclick = () => {
  $("#subject").value = "Data Structures";
  $("#hours").value = 6; $("#unit").value = "h";
  $("#topics").value = ["Linked lists", "Stacks & queues", "Trees", "Sorting algorithms", "Hash tables", "Graphs"].join("\n");
  state.topics = [];
  readTopics();
  const levels = ["good", "ok", "bad", "ok", "bad", "bad"];
  state.topics.forEach((t, i) => (t.level = levels[i]));
  renderTopics();
};

$("#save").onclick = async () => {
  const hours = Math.max(1, +$("#hours").value || 1) * ($("#unit").value === "d" ? 24 : 1);
  const player = { char: state.char || "girl", name: nameIn.value.trim() || "Student", subject: $("#subject").value.trim(), hoursLeft: Math.min(hours, 72), topics: state.topics, examAt: Date.now() + hours * 3600e3 };
  store.set("player", player);
  store.del("room");
  $("#loading").classList.add("show");
  const lines = [bi("陈老师 is deciding what matters most.", "陈老师在决定什么最重要。"), bi("小卷 is preparing quiz questions.", "小卷在准备测验题。"), bi("小迷 is looking for a seat next to you.", "小迷在找你旁边的座位。")];
  let k = 0; const rot = setInterval(() => ($("#loadingLine").textContent = lines[++k % lines.length]), 700);
  try {
    const plan = await getPlan({ subject: player.subject, hoursLeft: player.hoursLeft, topics: player.topics });
    store.set("plan", plan);
    clearInterval(rot);
    go("plan.html");
  } catch (err) {
    clearInterval(rot);
    $("#loadingLine").textContent = "陈老师: The connection dropped. Let's try again.";
    setTimeout(() => $("#loading").classList.remove("show"), 1800);
  }
};

/* restore previous inputs */
const prev = store.get("player");
if (prev) {
  $("#subject").value = prev.subject || "";
  $("#topics").value = (prev.topics || []).map((t) => t.name).join("\n");
  state.topics = prev.topics || [];
  renderTopics();
}

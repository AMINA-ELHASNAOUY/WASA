const EXAMPLE = {
  subject: "Data Structures",
  hours: 6,
  topics: [["Data Structures basics", "ok"], ["Linked lists", "ok"], ["Stacks & queues", "ok"], ["Trees", "bad"], ["Sorting", "bad"], ["Hash tables", "ok"], ["Graphs", "good"]],
};
let form = { char: null, name: "" };
const show = (step) => {
  ["step1", "step2", "step3"].forEach((id, i) => (document.getElementById(id).hidden = i !== step - 1));
  document.getElementById("steps").textContent = ["1 CHARACTER", "2 NAME", "3 EXAM"].map((s, i) => (i === step - 1 ? `▸ ${s} ◂` : s)).join(" ");
};

document.querySelectorAll(".char-card").forEach((card) => {
  card.onclick = () => {
    form.char = card.dataset.char;
    document.querySelectorAll(".char-card").forEach((c) => c.classList.toggle("selected", c === card));
    document.getElementById("selected").textContent = "✦ SELECTED ✦";
    document.getElementById("next1").disabled = false;
  };
});
document.getElementById("next1").onclick = () => show(2);
document.getElementById("back2").onclick = () => show(1);
document.getElementById("name").oninput = (e) => {
  form.name = e.target.value.trim();
  document.getElementById("next2").disabled = !form.name;
};
document.getElementById("next2").onclick = () => show(3);

function buildRatings(names, levels = {}) {
  const box = document.getElementById("ratings");
  box.replaceChildren(...names.map((name) => {
    let level = levels[name] || "ok";
    const row = el("div", { className: "rating-row" }, [el("span", { textContent: name })]);
    [["bad", "😰"], ["ok", "🙂"], ["good", "😎"]].forEach(([value, face]) => {
      const b = el("button", { type: "button", className: "btn rate" + (level === value ? " on" : ""), textContent: face, title: value });
      b.onclick = () => {
        level = value;
        row.querySelectorAll(".rate").forEach((x) => x.classList.toggle("on", x === b));
        row.dataset.level = value;
      };
      row.dataset.level = level;
      row.append(b);
    });
    row.dataset.name = name;
    return row;
  }));
}

document.getElementById("build").onclick = () => {
  const names = document.getElementById("topics").value.split("\n").map((s) => s.trim()).filter(Boolean);
  buildRatings([...new Set(names)]);
};

document.getElementById("example").onclick = () => {
  document.getElementById("subject").value = EXAMPLE.subject;
  document.getElementById("hours").value = EXAMPLE.hours;
  document.getElementById("topics").value = EXAMPLE.topics.map((t) => t[0]).join("\n");
  buildRatings(EXAMPLE.topics.map((t) => t[0]), Object.fromEntries(EXAMPLE.topics));
};

document.getElementById("rescue").onclick = async () => {
  const errorBox = document.getElementById("error");
  errorBox.hidden = true;
  const subject = document.getElementById("subject").value.trim();
  const hoursLeft = Number(document.getElementById("hours").value);
  const topics = [...document.querySelectorAll("#ratings .rating-row")].map((r) => ({ name: r.dataset.name, level: r.dataset.level }));
  if (!(hoursLeft > 0) || topics.length === 0) {
    errorBox.textContent = "陈老师: Add your hours left and at least one topic first.";
    errorBox.hidden = false;
    return;
  }
  document.getElementById("loading").hidden = false;
  try {
    const plan = await getPlan({ subject, hoursLeft, topics });
    save(KEYS.player, { char: form.char, name: form.name, subject, hoursLeft, examAt: Date.now() + hoursLeft * 3600000 });
    save(KEYS.plan, plan);
    save(KEYS.run, null);
    save(KEYS.weak, []);
    save(KEYS.chat, []);
    save(KEYS.done, []);
    window.location.href = "plan.html";
  } catch (err) {
    document.getElementById("loading").hidden = true;
    errorBox.textContent = `陈老师: The connection dropped (${err.message}). Try again?`;
    errorBox.hidden = false;
  }
};
show(1);

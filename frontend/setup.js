// Welcome → who you are → course and daily plan. Saves the player, then builds the plan with the AI.
const COURSES = {
  ds: {
    name: "Data Structures (example course)",
    hours: 6,
    topics: [
      ["Linked lists", "ok"], ["Stacks & queues", "ok"], ["Trees", "bad"],
      ["Sorting", "bad"], ["Hash tables", "ok"], ["Graphs", "good"],
    ],
  },
  custom: { name: "Other course…", hours: 4, topics: [] },
};

const form = { gender: null, name: "" };
const $ = (id) => document.getElementById(id);

function showStep(id) {
  ["welcome", "who", "course"].forEach((s) => ($(s).hidden = s !== id));
  window.scrollTo(0, 0);
}

function buildRatings(topics) {
  const box = $("ratings");
  box.replaceChildren(...topics.map(([name, level]) => {
    let current = level;
    const row = el("div", { className: "rating-row" }, [el("span", { textContent: name })]);
    row.dataset.name = name;
    [["bad", "Not yet"], ["ok", "Some"], ["good", "Confident"]].forEach(([value, label]) => {
      const b = el("button", { type: "button", className: "btn rate" + (current === value ? " on" : ""), textContent: label });
      b.onclick = () => {
        current = value;
        row.dataset.level = value;
        row.querySelectorAll(".rate").forEach((x) => x.classList.toggle("on", x === b));
      };
      row.append(b);
    });
    row.dataset.level = current;
    return row;
  }));
}

function fillCourse(key) {
  const c = COURSES[key];
  $("course-custom").hidden = key !== "custom";
  $("hours").value = c.hours;
  buildRatings(c.topics);
}

// Populate the course list
$("course-select").replaceChildren(...Object.entries(COURSES).map(([key, c]) => el("option", { value: key, textContent: c.name })));
$("course-select").onchange = (e) => fillCourse(e.target.value);
fillCourse("ds");

$("start").onclick = () => showStep("who");

document.querySelectorAll(".card-pick").forEach((card) => {
  card.onclick = () => {
    form.gender = card.dataset.gender;
    document.querySelectorAll(".card-pick").forEach((c) => c.classList.toggle("selected", c === card));
    updateNext1();
  };
});
function updateNext1() {
  $("next1").disabled = !(form.gender && $("name").value.trim());
}
$("name").oninput = () => {
  form.name = $("name").value.trim();
  updateNext1();
};
$("back1").onclick = () => showStep("welcome");
$("next1").onclick = () => showStep("course");
$("back2").onclick = () => showStep("who");

$("build").onclick = async () => {
  $("error").hidden = true;
  const key = $("course-select").value;
  const subject = key === "custom" ? $("course-custom").value.trim() : COURSES[key].name;
  const hoursLeft = Number($("hours").value);
  const topics = [...document.querySelectorAll("#ratings .rating-row")].map((r) => ({ name: r.dataset.name, level: r.dataset.level }));
  if (!subject) return showError("Type your course name first.");
  if (!(hoursLeft > 0)) return showError("Hours left must be more than 0.");
  if (topics.length === 0) return showError("Add at least one topic.");

  const criteria = {
    course: subject,
    examType: $("exam-type").value,
    goal: $("goal").value,
    style: $("style").value,
  };
  $("loading").hidden = false;
  $("build").disabled = true;
  try {
    const plan = await getPlan({ subject, hoursLeft, topics, criteria });
    save(KEYS.player, {
      gender: form.gender,
      name: form.name || $("name").value.trim(),
      subject,
      criteria,
      hoursLeft,
      examAt: Date.now() + hoursLeft * 3600000,
    });
    save(KEYS.plan, plan);
    save(KEYS.run, null);
    save(KEYS.weak, []);
    save(KEYS.chat, []);
    save(KEYS.done, []);
    window.location.href = "plan.html";
  } catch (err) {
    showError(`陈老师: The connection dropped (${err.message}). Try again?`);
  } finally {
    $("loading").hidden = true;
    $("build").disabled = false;
  }
};

function showError(message) {
  $("error").textContent = message;
  $("error").hidden = false;
}

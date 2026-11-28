if (requireState([KEYS.player, KEYS.plan])) {
  const player = load(KEYS.player);
  const plan = load(KEYS.plan);
  const avatar = player.char === "boy" ? "images/avatar-male.svg" : "images/avatar-female.svg";
  document.getElementById("hud-avatar").replaceChildren(el("img", { src: avatar, alt: "", className: "pixel hud-img" }));
  document.getElementById("hud-name").textContent = player.name;
  document.getElementById("hud-subject").textContent = player.subject || "";

  const tickCountdown = () => {
    const left = Math.max(0, Math.floor((player.examAt - Date.now()) / 1000));
    const h = String(Math.floor(left / 3600)).padStart(2, "0");
    const m = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
    const s = String(left % 60).padStart(2, "0");
    document.getElementById("hud-countdown").textContent = `EXAM IN ${h}:${m}:${s}`;
  };
  tickCountdown();
  setInterval(tickCountdown, 1000);

  const fill = (id, items) => {
    document.getElementById(id).replaceChildren(...(items.length ? items : ["—"]).map((t) => el("li", { textContent: t })));
  };
  fill("must", plan.mustStudy);
  fill("quick", plan.quickReview);
  fill("skip", plan.skip);

  const ICON = { class: "📖", break: "☕", longBreak: "🍜", review: "⭐" };
  document.getElementById("timetable").replaceChildren(...plan.timetable.map((item) =>
    el("li", { className: `slot ${item.type}` }, [
      el("span", { className: "period", textContent: item.period }),
      el("span", { className: "icon", textContent: ICON[item.type] || "•" }),
      el("span", { className: "topic", textContent: item.topic || (item.type === "class" ? "" : "") }),
      el("span", { className: "mins", textContent: `${item.minutes} min` }),
    ])
  ));
  document.getElementById("teacher-note").textContent = plan.teacherNote;
  document.getElementById("enter").onclick = () => (window.location.href = "classroom.html");
}

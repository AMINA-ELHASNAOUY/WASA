if (requireState([KEYS.player])) {
  const player = load(KEYS.player);
  const done = load(KEYS.done, []);
  const weak = load(KEYS.weak, []);
  getReport({ playerName: player.name, subject: player.subject, topicsDone: done, weakPoints: weak })
    .then((r) => {
      document.getElementById("loading").hidden = true;
      document.getElementById("grade").textContent = r.grade;
      document.getElementById("summary").textContent = r.summary;
      document.getElementById("teacher").textContent = r.teacherMessage;
      document.getElementById("done").replaceChildren(...(done.length ? done : ["—"]).map((t) => el("li", { textContent: t })));
      document.getElementById("weak").replaceChildren(...(weak.length ? weak : ["none. Nice!"]).map((t) => el("li", { textContent: t })));
      document.getElementById("tips").replaceChildren(...r.tips.map((t) => el("li", { textContent: t })));
    })
    .catch(() => {
      document.getElementById("loading").hidden = true;
      document.getElementById("teacher").textContent = "The connection dropped. Refresh to try again.";
    });
  document.getElementById("again").onclick = () => (window.location.href = "plan.html");
  document.getElementById("home").onclick = () => (window.location.href = "index.html");
}

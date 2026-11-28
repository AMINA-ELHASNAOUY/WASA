if (requireState([KEYS.player, KEYS.plan])) {
  const player = load(KEYS.player);
  const plan = load(KEYS.plan);
  let run = load(KEYS.run) || startRun(plan.timetable);
  let weak = load(KEYS.weak, []);
  let chat = load(KEYS.chat, []);
  let done = load(KEYS.done, []);
  let demo = false;
  let busy = false;
  const phaseNames = { class: "CLASS 上课", break: "BREAK 课间", review: "REVIEW 考前复习", finished: "FINISHED" };
  const chips = {
    class: ["Explain again", "Quiz me", "I'm tired", "Let me explain to 小迷"],
    break: ["I'm tired", "Snack ideas?", "Stretch with me"],
    review: ["Quiz me", "Explain again"],
  };

  document.getElementById("me").src = player.char === "boy" ? "images/avatar-male.svg" : "images/avatar-female.svg";

  const save_all = () => {
    save(KEYS.run, run);
    save(KEYS.weak, weak);
    save(KEYS.chat, chat);
    save(KEYS.done, done);
  };

  function banner(text) {
    const b = document.getElementById("banner");
    b.textContent = text;
    b.hidden = false;
    clearTimeout(banner.t);
    banner.t = setTimeout(() => (b.hidden = true), 3500);
  }

  function addBubble(from, text) {
    const who = { "陈老师": "denim", "小卷": "terracotta", "小迷": "sage", player: "mustard" }[from] || "ink";
    const div = el("div", { className: `dialog bubble ${who}` }, [
      el("span", { className: "name-tag", textContent: from === "player" ? player.name : from }),
      el("p", { textContent: text }),
    ]);
    document.getElementById("log").append(div);
    document.getElementById("log").scrollTop = 1e9;
  }

  function renderChat() {
    document.getElementById("log").replaceChildren();
    chat.filter((m) => !m.hidden).forEach((m) => addBubble(m.from, m.text));
  }

  function renderChips() {
    const phase = phaseOf(run);
    document.getElementById("chips").replaceChildren(...(chips[phase] || []).map((label) => {
      const b = el("button", { type: "button", className: "btn chip", textContent: label });
      b.onclick = () => say(label);
      return b;
    }));
  }

  function renderWeak() {
    const slots = [0, 1, 2, 3, 4, 5].map((i) => weak[i]);
    document.getElementById("weak").replaceChildren(...slots.map((w) =>
      el("div", { className: "slot-item", textContent: w ? `📌 ${w}` : "· empty ·" })
    ));
  }

  let lastScene = "";
  function renderHud() {
    const item = current(run);
    const scene = sceneFor(item);
    if (scene !== lastScene) {
      lastScene = scene;
      document.getElementById("backdrop").style.backgroundImage = `url("${scene}")`;
    }
    const total = item ? item.minutes * 60 : 1;
    const pct = item ? Math.max(0, Math.min(100, (run.remaining / total) * 100)) : 0;
    document.getElementById("bar").style.width = `${pct}%`;
    document.getElementById("timer").textContent = formatClock(run.remaining);
    document.getElementById("clock").textContent = formatClock(run.remaining);
    document.getElementById("phase-label").textContent = phaseNames[phaseOf(run)];
    document.getElementById("period").textContent = item ? `${item.period} · ${item.minutes} min` : "";
    document.getElementById("topic").textContent = item && item.topic ? item.topic : (phaseOf(run) === "break" ? "Stretch! Drink water!" : "");
    document.getElementById("lily").innerHTML = lilySvg(lilyStage(run.completedClasses));
    document.getElementById("progress").textContent = `Periods ${run.completedClasses}/${plan.timetable.filter((i) => i.type === "class").length} · ${"★".repeat(run.completedClasses)}`;
    document.getElementById("pause").textContent = run.paused ? "Start" : "Pause";
    document.getElementById("demo").hidden = !demo;
    document.body.classList.toggle("on-break", phaseOf(run) === "break");
  }

  function setPaused(value) {
    run = { ...run, paused: value };
    renderHud();
    save_all();
  }

  async function reply(message, hiddenPrompt = false) {
    busy = true;
    if (message && !hiddenPrompt) chat.push({ from: "player", text: message });
    if (message && hiddenPrompt) chat.push({ from: "system", text: message, hidden: true });
    const phase = phaseOf(run);
    const item = current(run);
    const payload = {
      phase: phase === "finished" ? "review" : phase,
      topic: item ? item.topic : "",
      playerName: player.name,
      messages: chat.slice(-12).map((m) => ({ from: m.from, text: m.text })),
      weakPoints: weak,
    };
    document.getElementById("typing").hidden = false;
    document.getElementById("typing").textContent = "… 小卷 is typing";
    try {
      const data = await sendChat(payload);
      for (const r of data.replies) {
        await new Promise((res) => setTimeout(res, 600));
        chat.push({ from: r.character, text: r.text });
        addBubble(r.character, r.text);
      }
      if (data.newWeakPoint && !weak.includes(data.newWeakPoint) && weak.length < 6) {
        weak.push(data.newWeakPoint);
        banner(`+1 ITEM: ${data.newWeakPoint}`);
        renderWeak();
      }
    } catch (err) {
      addBubble("陈老师", "The connection dropped. Try again?");
    } finally {
      document.getElementById("typing").hidden = true;
      busy = false;
      save_all();
      renderHud();
    }
  }

  function say(text) {
    if (busy) return;
    addBubble("player", text);
    reply(text);
  }

  document.getElementById("form").onsubmit = (e) => {
    e.preventDefault();
    const input = document.getElementById("text");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    say(text);
  };
  document.getElementById("pause").onclick = () => setPaused(!run.paused);
  document.getElementById("skip").onclick = () => {
    const r = skipBreak(run);
    run = r.run;
    handleEvents(r.events);
  };
  document.getElementById("more").onclick = () => {
    run = addMinutes(run, 5);
    renderHud();
    save_all();
  };
  document.addEventListener("keydown", (e) => {
    const typing = e.target && e.target.matches && e.target.matches("input, textarea");
    if (e.key.toLowerCase() === "d" && !typing) {
      demo = !demo;
      renderHud();
    }
  });

  function handleEvents(events) {
    for (const ev of events) {
      if (ev.type === "end" && ev.item.type === "class") {
        bell("down");
        done.push(ev.item.topic);
        banner("LEVEL CLEAR ✦");
      }
      if (ev.type === "start") {
        if (ev.item.type === "class") {
          bell("up");
          banner(`🔔 ${ev.item.period} · ${ev.item.topic}`);
          reply(`[CLASS_START topic=${ev.item.topic}]`, true);
        } else if (ev.item.type === "break" || ev.item.type === "longBreak") {
          banner(`课间休息 ☕ Stretch! Drink water!`);
          reply(`[BREAK_START]`, true);
        } else if (ev.item.type === "review") {
          banner("考前复习 ⭐ Weak points round");
          reply(`[REVIEW_START]`, true);
        }
      }
      if (ev.type === "finished") {
        save(KEYS.done, done);
        save(KEYS.weak, weak);
        setTimeout(() => (window.location.href = "report.html"), 2500);
      }
    }
    renderChips();
    renderHud();
    renderWeak();
    save_all();
  }

  setInterval(() => {
    if (run.paused || phaseOf(run) === "finished") return;
    const step = demo ? 60 : 1;
    const r = tick(run, step);
    run = r.run;
    if (r.events.length) handleEvents(r.events);
    else {
      renderHud();
      save(KEYS.run, run); // keep the countdown across refreshes
    }
  }, 1000);

  renderChat();
  renderChips();
  renderWeak();
  renderHud();
  if (chat.length === 0) reply("[CLASS_START topic=" + (current(run) ? current(run).topic : "") + "]", true);
}

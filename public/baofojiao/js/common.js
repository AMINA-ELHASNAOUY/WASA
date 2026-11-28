/* Shared helpers: storage, the living classroom scene, sounds, page transitions. */
const store = {
  get(k, d = null) { try { const v = localStorage.getItem("bfj_" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("bfj_" + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem("bfj_" + k); } catch {} },
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- the classroom scene ----------
   .scene-inner keeps the image's 16:9 coordinates while covering the screen,
   so things can sit exactly on the chalkboard and the wall clock. */
function buildScene({ board = false } = {}) {
  const scene = document.createElement("div");
  scene.className = "scene";
  scene.setAttribute("aria-hidden", "true");
  scene.innerHTML = `
    <div class="scene-inner">
      <div class="scene-img"></div>
      <div class="sun-rays"><span></span><span></span><span></span></div>
      <svg class="wall-clock" viewBox="0 0 100 100">
        <line class="h" x1="50" y1="50" x2="50" y2="28"/>
        <line class="m" x1="50" y1="50" x2="50" y2="16"/>
        <line class="s" x1="50" y1="56" x2="50" y2="12"/>
        <circle cx="50" cy="50" r="3.5"/>
      </svg>
      ${board ? `<div class="board" id="board">
          <div class="board-period" id="boardPeriod"></div>
          <div class="board-time" id="boardTime">25:00</div>
          <div class="board-topic" id="boardTopic"></div>
        </div>
        <div class="board-side" id="boardSide"></div>` : ""}
      <canvas class="dust"></canvas>
    </div>
    <div class="scene-tint"></div>
    <div class="grain"></div>`;
  document.body.prepend(scene);
  startClock(scene.querySelector(".wall-clock"));
  startDust(scene.querySelector(".dust"));
  startParallax(scene.querySelector(".scene-inner"));
  return scene;
}

function startClock(svg) {
  const h = svg.querySelector(".h"), m = svg.querySelector(".m"), s = svg.querySelector(".s");
  const tick = () => {
    const d = new Date();
    const sec = d.getSeconds(), min = d.getMinutes() + sec / 60, hr = (d.getHours() % 12) + min / 60;
    s.setAttribute("transform", `rotate(${sec * 6} 50 50)`);
    m.setAttribute("transform", `rotate(${min * 6} 50 50)`);
    h.setAttribute("transform", `rotate(${hr * 30} 50 50)`);
  };
  tick(); setInterval(tick, 1000);
}

/* floating dust in the sunlight from the windows */
function startDust(canvas) {
  const ctx = canvas.getContext("2d");
  let w, h, motes = [];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function resize() {
    const r = canvas.getBoundingClientRect();
    w = canvas.width = Math.round(r.width * devicePixelRatio * 0.5);
    h = canvas.height = Math.round(r.height * devicePixelRatio * 0.5);
    motes = Array.from({ length: 70 }, () => spawn(true));
  }
  function spawn(anywhere) {
    // mostly inside the window light (left 45% of the room)
    return {
      x: Math.random() * w * 0.5,
      y: anywhere ? Math.random() * h * 0.9 : h * (0.25 + Math.random() * 0.6),
      r: (0.4 + Math.random() * 1.1) * (w / 900),
      vx: (Math.random() * 0.25 + 0.05) * (w / 900),
      vy: (Math.random() - 0.6) * 0.15 * (w / 900),
      a: Math.random() * Math.PI * 2,
      life: 0, max: 600 + Math.random() * 900,
    };
  }
  function frame() {
    ctx.clearRect(0, 0, w, h);
    for (const p of motes) {
      p.life++; p.a += 0.01;
      p.x += p.vx + Math.sin(p.a) * 0.08; p.y += p.vy + Math.cos(p.a * 0.7) * 0.06;
      const fade = Math.sin(Math.min(1, p.life / p.max) * Math.PI);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3);
      g.addColorStop(0, `rgba(255,226,165,${0.6 * fade})`);
      g.addColorStop(1, "rgba(255,228,170,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2); ctx.fill();
      if (p.life > p.max || p.x > w * 0.55) Object.assign(p, spawn(false));
    }
    if (!reduce) requestAnimationFrame(frame);
  }
  addEventListener("resize", resize);
  resize(); frame();
}

/* the room moves a tiny bit with the mouse: feels alive, not like a flat picture */
function startParallax(el) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  addEventListener("pointermove", (e) => {
    const x = (e.clientX / innerWidth - 0.5) * -10;
    const y = (e.clientY / innerHeight - 0.5) * -6;
    el.style.setProperty("--px", x + "px");
    el.style.setProperty("--py", y + "px");
  });
}

/* ---------- sound (Web Audio, no files) ---------- */
const Sound = {
  ctx: null,
  muted: store.get("muted", false),
  ensure() { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); return this.ctx; },
  note(freq, start, dur, vol = 0.12, type = "sine") {
    const c = this.ensure();
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, c.currentTime + start);
    g.gain.linearRampToValueAtTime(vol, c.currentTime + start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
    o.connect(g).connect(c.destination);
    o.start(c.currentTime + start); o.stop(c.currentTime + start + dur + 0.05);
  },
  // Westminster-style school chime
  bellStart() { if (this.muted) return; [[659, 0], [523, .55], [587, 1.1], [392, 1.65]].forEach(([f, t]) => { this.note(f, t, 1.4, .12); this.note(f * 2, t, .8, .03); }); },
  bellEnd() { if (this.muted) return; [[392, 0], [587, .55], [659, 1.1], [523, 1.65]].forEach(([f, t]) => { this.note(f, t, 1.4, .12); this.note(f * 2, t, .8, .03); }); },
  blip() { if (this.muted) return; this.note(880, 0, .12, .04, "triangle"); },
  soft() { if (this.muted) return; this.note(660, 0, .18, .05); this.note(990, .06, .2, .03); },
  toggle() { this.muted = !this.muted; store.set("muted", this.muted); return this.muted; },
};

/* ---------- page transitions ---------- */
function go(url) {
  document.body.classList.add("leaving");
  setTimeout(() => (location.href = url), 380);
}
addEventListener("pageshow", () => document.body.classList.remove("leaving"));

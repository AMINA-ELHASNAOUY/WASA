/* Shared helpers: storage, the living classroom scene, sounds, page transitions. */
const store = {
  get(k, d = null) { try { const v = localStorage.getItem("bfj_" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("bfj_" + k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem("bfj_" + k); } catch {} },
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- the pixel classroom ----------
   .scene-inner keeps the picture's 16:9 grid while covering the screen,
   so the timer sits exactly on the chalkboard and the clock hands on the clock. */
function buildScene({ board = false } = {}) {
  const scene = document.createElement("div");
  scene.className = "scene";
  scene.setAttribute("aria-hidden", "true");
  scene.innerHTML = `
    <div class="scene-inner">
      <div class="scene-img"></div>
      <div class="sky-window"><i class="cloud c1"></i><i class="cloud c2"></i><i class="cloud c3"></i></div>
      <div class="sunbeam"></div>
      <svg class="wall-clock" viewBox="0 0 22 22" shape-rendering="crispEdges">
        <g class="m"><rect x="10" y="4" width="2" height="7"/></g>
        <g class="h"><rect x="10" y="6" width="2" height="5"/></g>
        <g class="s"><rect x="10.5" y="3" width="1" height="8"/></g>
        <rect x="9" y="9" width="4" height="4"/>
      </svg>
      ${board ? `<div class="board" id="board">
          <div class="board-period" id="boardPeriod"></div>
          <div class="board-time" id="boardTime">25:00</div>
          <div class="board-topic" id="boardTopic"></div>
        </div>
        <div class="board-side" id="boardSide"></div>` : ""}
      <canvas class="petals"></canvas>
    </div>
    <div class="scene-tint"></div>`;
  document.body.prepend(scene);
  startClock(scene.querySelector(".wall-clock"));
  startPetals(scene.querySelector(".petals"));
  return scene;
}

function startClock(svg) {
  const h = svg.querySelector(".h"), m = svg.querySelector(".m"), s = svg.querySelector(".s");
  const tick = () => {
    const d = new Date();
    const sec = d.getSeconds(), min = d.getMinutes() + sec / 60, hr = (d.getHours() % 12) + min / 60;
    // snap to 30-degree steps for a chunky pixel feel
    s.setAttribute("transform", `rotate(${Math.round(sec / 5) * 30} 11 11)`);
    m.setAttribute("transform", `rotate(${Math.round(min / 5) * 30} 11 11)`);
    h.setAttribute("transform", `rotate(${Math.round(hr) * 30} 11 11)`);
  };
  tick(); setInterval(tick, 1000);
}

/* sakura petals drifting in from the window, drawn as tiny pixel squares */
function startPetals(canvas) {
  const ctx = canvas.getContext("2d");
  const W = 192 * 2, H = 108 * 2;           // low-res canvas, scaled up crisp by CSS
  canvas.width = W; canvas.height = H;
  ctx.imageSmoothingEnabled = false;
  const colors = ["#FFB7C9", "#FF94B0", "#FFD6E0"];
  const spawn = (any) => ({
    x: any ? Math.random() * W : W * (0.6 + Math.random() * 0.4),
    y: any ? Math.random() * H : Math.random() * H * 0.3,
    vx: -(0.15 + Math.random() * 0.35), vy: 0.12 + Math.random() * 0.25,
    s: Math.random() < 0.3 ? 3 : 2, c: colors[(Math.random() * 3) | 0], t: Math.random() * 6,
  });
  const ps = Array.from({ length: 26 }, () => spawn(true));
  const sparkles = Array.from({ length: 6 }, () => ({ x: W * (0.6 + Math.random() * 0.38), y: H * (0.12 + Math.random() * 0.3), t: Math.random() * 100 }));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let f = 0;
  (function frame() {
    f++;
    if (f % 2 === 0) {
      ctx.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.t += 0.05; p.x += p.vx + Math.sin(p.t) * 0.25; p.y += p.vy;
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s - (Math.sin(p.t) > 0 ? 1 : 0));
        if (p.y > H || p.x < -4) Object.assign(p, spawn(false));
      }
      for (const s of sparkles) {
        s.t++;
        const k = s.t % 90;
        if (k < 18) {
          const r = k < 6 || k > 12 ? 1 : 2;
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(s.x, s.y - r, 1, r * 2 + 1); ctx.fillRect(s.x - r, s.y, r * 2 + 1, 1);
        } else if (k === 18) { s.x = W * (0.6 + Math.random() * 0.38); s.y = H * (0.12 + Math.random() * 0.3); }
      }
    }
    if (!reduce) requestAnimationFrame(frame);
  })();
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

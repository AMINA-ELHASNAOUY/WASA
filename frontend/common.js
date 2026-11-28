// Shared helpers for every page: saved state, DOM helper, bells and the lily plant.
const KEYS = { player: "bf-player", plan: "bf-plan", run: "bf-run", weak: "bf-weak", chat: "bf-chat", done: "bf-done", report: "bf-report" };

function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage blocked: the page still works */ }
}
function load(key, fallback = null) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch (e) {
    return fallback;
  }
}
function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const c of children) node.append(c);
  return node;
}

// School bells with Web Audio: rising chime for 上课铃, falling for 下课铃. Quiet by design.
function bell(direction) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = direction === "up" ? [523, 659, 784] : [784, 659, 523];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.25);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + i * 0.25 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.25 + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.25);
      osc.stop(ctx.currentTime + i * 0.25 + 0.55);
    });
  } catch (e) { /* no audio: silent */ }
}

// Lily plant as pixel art. Stage 0 = bud, 4 = full bloom.
function lilySvg(stage) {
  const green = "#7FA888", dark = "#2B1F1E";
  const stem = `<rect x="7" y="9" width="2" height="6" fill="${green}"/>`;
  const leaves = `<rect x="4" y="11" width="3" height="2" fill="${green}"/><rect x="9" y="12" width="3" height="2" fill="${green}"/>`;
  const bud = `<rect x="6" y="5" width="4" height="4" fill="#EFA59C"/><rect x="7" y="3" width="2" height="2" fill="#EFA59C"/>`;
  const bloom = `<rect x="5" y="2" width="6" height="2" fill="#FFFDF8"/><rect x="3" y="4" width="10" height="4" fill="#FFFDF8"/><rect x="6" y="6" width="4" height="2" fill="#FFFDF8"/><rect x="7" y="4" width="2" height="2" fill="#E6BE68"/>`;
  const full = `<rect x="1" y="3" width="14" height="6" fill="#FFFDF8"/><rect x="4" y="1" width="8" height="2" fill="#FFFDF8"/><rect x="6" y="5" width="4" height="3" fill="#E6BE68"/>`;
  const parts = [stem];
  if (stage >= 1) parts.push(leaves);
  if (stage === 0 || stage === 2) parts.push(bud);
  if (stage === 2) parts.push(`<rect x="6" y="3" width="4" height="2" fill="#EFA59C"/>`);
  if (stage === 3) parts.push(bloom);
  if (stage >= 4) parts.push(full);
  return `<svg viewBox="0 0 16 16" width="160" height="160" shape-rendering="crispEdges" class="pixel" role="img" aria-label="Lily stage ${stage + 1} of 5">${parts.join("")}<rect x="0" y="15" width="16" height="1" fill="${dark}" opacity="0.4"/></svg>`;
}

function requireState(keys) {
  const missing = keys.filter((k) => load(k) === null);
  if (missing.length) {
    window.location.href = "index.html";
    return false;
  }
  return true;
}

// Background picture for the classroom, matched to the real time of day.
// Classes use the classroom, short breaks use the hallway, the 大课间 uses the cafeteria.
function timeOfDay(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 6 && h < 15) return "day";
  if (h >= 15 && h < 17) return "dusk";
  if (h >= 17 && h < 19) return "sunset";
  return "night";
}
function sceneFor(item, date = new Date()) {
  const t = timeOfDay(date);
  if (item && item.type === "longBreak") return `images/bg/cafe-${t === "day" ? "day" : "night"}.jpg`;
  if (item && item.type === "break") return `images/bg/hall-${t}.jpg`;
  return `images/bg/classroom-${t}.jpg`;
}

// Avatar picture for the player (gender chosen in the welcome flow).
function avatarFor(player) {
  if (player && player.gender === "male") return "images/avatar-male.svg";
  if (player && player.gender === "other") return "images/avatar-neutral.svg";
  return "images/avatar-female.svg";
}

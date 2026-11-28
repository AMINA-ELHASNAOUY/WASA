/* Background music. Add tracks to PLAYLIST later: { title, src }.
   The button in the bottom-left corner plays and pauses; the choice is remembered on this browser.
   Browsers only start audio after a click, so the first play always comes from the button. */
const PLAYLIST = [
  { title: "Study loop (generated placeholder)", src: "music/study-loop.mp3" },
];
const MUSIC_STORE = "bfj_music";

const musicAudio = new Audio();
musicAudio.volume = 0.35;
let musicIndex = 0;

function loadTrack(i) {
  musicIndex = i;
  musicAudio.src = PLAYLIST[i].src;
  musicAudio.loop = PLAYLIST.length === 1; // a single track loops; several tracks play in order
}

function musicIsOn() {
  try { return localStorage.getItem(MUSIC_STORE) === "on"; } catch (e) { return false; }
}

function setMusicState(on) {
  try { localStorage.setItem(MUSIC_STORE, on ? "on" : "off"); } catch (e) { /* storage blocked */ }
  const state = document.getElementById("musicState");
  const btn = document.getElementById("musicToggle");
  if (state) state.textContent = on ? "on" : "off";
  if (btn) btn.setAttribute("aria-pressed", String(on));
}

function toggleMusic() {
  if (musicAudio.paused) {
    musicAudio.play().then(() => setMusicState(true)).catch(() => setMusicState(false));
  } else {
    musicAudio.pause();
    setMusicState(false);
  }
}

function addMusicButton() {
  if (!PLAYLIST.length || document.getElementById("musicToggle")) return;
  const btn = document.createElement("button");
  btn.id = "musicToggle";
  btn.type = "button";
  btn.className = "music-toggle";
  btn.title = PLAYLIST[musicIndex].title;
  btn.innerHTML = '<span aria-hidden="true">♪</span> <span>Music</span> <span id="musicState">off</span>';
  btn.onclick = toggleMusic;
  document.body.append(btn);
  setMusicState(!musicAudio.paused);
}

loadTrack(0);
musicAudio.addEventListener("ended", () => {
  if (PLAYLIST.length > 1) { loadTrack((musicIndex + 1) % PLAYLIST.length); musicAudio.play().catch(() => {}); }
});
musicAudio.addEventListener("pause", () => setMusicState(false));
musicAudio.addEventListener("play", () => setMusicState(true));

document.addEventListener("DOMContentLoaded", () => {
  addMusicButton();
  // Resume if it was on last time. Browsers may refuse without a click; then the button stays off.
  if (musicIsOn()) musicAudio.play().catch(() => setMusicState(false));
});

// Timer engine for the classroom: runs the timetable like a school day.
// Pure functions, so it can be tested with `node --test`. Used by the browser as a plain script.

function startRun(timetable, now = 0) {
  const items = Array.isArray(timetable) ? timetable : [];
  return {
    items,
    index: 0,
    remaining: items.length ? items[0].minutes * 60 : 0, // seconds left in the current item
    completedClasses: 0,
    paused: false,
    now,
  };
}

function current(run) {
  return run.items[run.index] || null;
}

function phaseOf(run) {
  const item = current(run);
  if (!item) return "finished";
  if (item.type === "class") return "class";
  if (item.type === "break" || item.type === "longBreak") return "break";
  if (item.type === "review") return "review";
  return "class";
}

// Advance the run by `seconds`. Returns the new run and the events that happened:
// { type: "start" | "end", item } so the classroom can ring bells and update the chat.
function tick(run, seconds = 1) {
  let state = { ...run };
  const events = [];
  if (state.paused || !current(state)) return { run: state, events };
  state.remaining -= seconds;
  while (state.remaining <= 0 && current(state)) {
    const ended = current(state);
    if (ended.type === "class") state.completedClasses += 1;
    events.push({ type: "end", item: ended });
    state.index += 1;
    if (!current(state)) {
      state.remaining = 0;
      events.push({ type: "finished" });
      break;
    }
    const next = current(state);
    state.remaining += next.minutes * 60;
    events.push({ type: "start", item: next });
  }
  return { run: state, events };
}

function addMinutes(run, minutes) {
  if (!current(run)) return run;
  return { ...run, remaining: run.remaining + minutes * 60 };
}

function skipBreak(run) {
  if (phaseOf(run) !== "break") return { run, events: [] };
  return tick(run, run.remaining);
}

// Lily stage 0 (bud) to 4 (full bloom), grows with each finished class.
function lilyStage(completedClasses) {
  return Math.min(4, completedClasses);
}

function formatClock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

if (typeof module !== "undefined") {
  module.exports = { startRun, current, phaseOf, tick, addMinutes, skipBreak, lilyStage, formatClock };
}

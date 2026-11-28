// Study session state machine, pomodoro timing and the streak plant.
// Pure functions: they take a session and return a new one, so they are easy to test.

const DURATIONS = { focusSeconds: 25 * 60, breakSeconds: 5 * 60 };
const FAST_DURATIONS = { focusSeconds: 10, breakSeconds: 5 }; // for the live demo (FAST_TIMER=1)
const MAX_STAGE = 4; // seed -> sprout -> young -> tree -> bloom
const TRANSITIONS = {
  plan: { START: "focus" },
  focus: { FOCUS_DONE: "quiz" },
  quiz: { QUIZ_DONE: "teach" },
  teach: { TEACH_DONE: "break" },
  break: { BREAK_DONE: "focus" },
};

function todayKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function dayDiff(fromKey, toKey) {
  const a = new Date(`${fromKey}T00:00:00`);
  const b = new Date(`${toKey}T00:00:00`);
  return Math.round((b - a) / 86_400_000);
}

function createPlant(name = "Mochi") {
  return { name, stage: 0, points: 0, water: 0, sun: 0, health: 60, streak: 0, bonuses: 0, lastStudyDay: null };
}

function createSession(options = {}) {
  return {
    stage: "plan",
    cycles: 0,
    durations: options.fast ? FAST_DURATIONS : DURATIONS,
    plant: createPlant(options.plantName),
    lastQuiz: null,
    lastTeach: null,
  };
}

// Streak rules: a new day extends the streak, a missed day resets it and costs health,
// and every 3rd day in a row gives a bonus of 2 water.
function checkIn(plant, now = new Date()) {
  const today = todayKey(now);
  if (plant.lastStudyDay === today) return plant;
  let { streak, health, bonuses, water } = plant;
  if (plant.lastStudyDay && dayDiff(plant.lastStudyDay, today) === 1) {
    streak += 1;
  } else {
    if (plant.lastStudyDay) health = Math.max(0, health - 20); // missed days wilt the plant
    streak = 1;
  }
  if (streak % 3 === 0) {
    water += 2;
    bonuses += 1;
  }
  return { ...plant, streak, health, bonuses, water, lastStudyDay: today };
}

function careForPlant(plant, action) {
  if (action === "water" && plant.water > 0) {
    return { ...plant, water: plant.water - 1, health: Math.min(100, plant.health + 10) };
  }
  if (action === "sun" && plant.sun > 0) {
    return { ...plant, sun: plant.sun - 1, health: Math.min(100, plant.health + 10) };
  }
  throw new Error(`Cannot ${action} the plant right now. Earn ${action === "water" ? "water by finishing focus time" : "sun by answering quiz questions"} first.`);
}

function growPlant(plant, points) {
  const total = plant.points + points;
  return { ...plant, points: total, stage: Math.min(MAX_STAGE, Math.floor(total / 10)) };
}

// Moves the session to the next stage and applies the rewards for that step.
function transition(session, event, payload = {}, now = new Date()) {
  const next = TRANSITIONS[session.stage] && TRANSITIONS[session.stage][event];
  if (!next) throw new Error(`Event ${event} is not allowed during ${session.stage}.`);
  let s = { ...session, stage: next };
  let plant = session.plant;

  if (event === "START" || event === "FOCUS_DONE") plant = checkIn(plant, now);
  if (event === "FOCUS_DONE") {
    plant = { ...plant, water: plant.water + 1 }; // finished a focus session: 1 water
    s.cycles = session.cycles + 1;
  }
  if (event === "QUIZ_DONE") {
    plant = { ...plant, sun: plant.sun + (payload.correct || 0) }; // each correct answer: 1 sun
    s.lastQuiz = { correct: payload.correct || 0, total: payload.total || 0 };
  }
  if (event === "TEACH_DONE") {
    const score = payload.score || 0;
    plant = growPlant(plant, Math.round(score / 10));
    s.lastTeach = { score };
  }

  s.plant = plant;
  return s;
}

module.exports = {
  DURATIONS,
  FAST_DURATIONS,
  MAX_STAGE,
  todayKey,
  createSession,
  createPlant,
  checkIn,
  careForPlant,
  transition,
};

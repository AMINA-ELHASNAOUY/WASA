// Feynman rubric: the student teaches the classmate, and we check the explanation covers the key points.
// Each point needs every group matched; a group matches if any of its synonyms appears in the text.

const POINTS = [
  {
    id: "where",
    label: "Where it happens (chloroplasts in leaf cells)",
    groups: [["chloroplast", "叶绿体"]],
    prompt: "Where in the plant cell does this happen?",
  },
  {
    id: "inputs",
    label: "What goes in (light, water, carbon dioxide)",
    groups: [["light", "sunlight", "光"], ["water", "h2o", "水"], ["carbon dioxide", "co2", "二氧化碳"]],
    prompt: "What does the plant need as input?",
  },
  {
    id: "outputs",
    label: "What comes out (glucose and oxygen)",
    groups: [["glucose", "sugar", "葡萄糖", "糖"], ["oxygen", "o2", "氧"]],
    prompt: "What does the plant make, and what gas does it release?",
  },
  {
    id: "why",
    label: "Why it matters (energy for the plant)",
    groups: [["energy", "food", "能量", "养分"]],
    prompt: "Why does the plant need to do this?",
  },
];

const PASS_SCORE = 70;

function gradeExplanation(text = "") {
  const lower = String(text).toLowerCase();
  const covered = [];
  const missing = [];
  for (const point of POINTS) {
    const ok = point.groups.every((group) => group.some((term) => lower.includes(term.toLowerCase())));
    (ok ? covered : missing).push(point);
  }
  const score = Math.round((covered.length / POINTS.length) * 100);
  return {
    score,
    passed: score >= PASS_SCORE,
    covered: covered.map((p) => p.label),
    // Ask the student for what is missing; the classmate asks, the student answers.
    followUps: missing.map((p) => p.prompt),
    feedback: score >= PASS_SCORE
      ? "Clear explanation. Your classmate says: 'Oh, now I get it!'"
      : `Your classmate is still confused. Explain: ${missing.map((p) => p.label).join("; ")}.`,
  };
}

module.exports = { POINTS, PASS_SCORE, gradeExplanation };

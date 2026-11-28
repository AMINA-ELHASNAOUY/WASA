// Quiz bank for the demo subject: photosynthesis.
// Answers are kept here; use publicQuestions() when sending questions to the browser.

const QUESTIONS = [
  {
    id: "q1",
    question: "Where does photosynthesis take place in a plant cell?",
    options: ["Chloroplast", "Mitochondria", "Nucleus", "Ribosome"],
    answer: "Chloroplast",
    explanation: "Chloroplasts contain chlorophyll, which captures light energy.",
  },
  {
    id: "q2",
    question: "Which gas does the plant take in for photosynthesis?",
    options: ["Carbon dioxide", "Oxygen", "Nitrogen", "Hydrogen"],
    answer: "Carbon dioxide",
    explanation: "Carbon dioxide is the carbon source for making sugar.",
  },
  {
    id: "q3",
    question: "Which gas does the plant release during photosynthesis?",
    options: ["Oxygen", "Carbon dioxide", "Methane", "Nitrogen"],
    answer: "Oxygen",
    explanation: "Water is split, and the oxygen from it is released.",
  },
  {
    id: "q4",
    question: "Which pigment absorbs the light used in photosynthesis?",
    options: ["Chlorophyll", "Haemoglobin", "Melanin", "Keratin"],
    answer: "Chlorophyll",
    explanation: "Chlorophyll is green because it reflects green light and absorbs red and blue.",
  },
  {
    id: "q5",
    question: "What is the main sugar that photosynthesis produces?",
    options: ["Glucose", "Cellulose", "Starch alone", "Lactose"],
    answer: "Glucose",
    explanation: "Glucose stores chemical energy that the plant can use or store.",
  },
];

function publicQuestions() {
  return QUESTIONS.map(({ answer, explanation, ...rest }) => rest);
}

// answers: { q1: "Chloroplast", ... } -> { total, correct, results: [{ id, correct, answer, explanation }] }
function gradeQuiz(answers = {}) {
  const results = QUESTIONS.map((q) => ({
    id: q.id,
    correct: answers[q.id] === q.answer,
    answer: q.answer,
    explanation: q.explanation,
  }));
  return { total: QUESTIONS.length, correct: results.filter((r) => r.correct).length, results };
}

module.exports = { QUESTIONS, publicQuestions, gradeQuiz };

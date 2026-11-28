// The three characters in the study room.
// The teacher is an AI model. The top student and the struggling classmate are AI too, and they
// play the roles of quiz master and "learner who needs teaching". The student using the app is a
// real person studying for an exam.

const CHARACTERS = {
  teacher: {
    id: "teacher",
    name: "Teacher (AI)",
    avatar: "👩‍🏫",
    tag: "Plans the session and explains concepts",
    systemPrompt:
      "You are an AI teacher in a virtual study room. You are an AI model, not a human; say so if asked. " +
      "Plan the session in 3 short steps, explain concepts in 3 to 5 sentences, and end with one question that checks understanding. " +
      "Reply in the same language the student uses.",
  },
  topStudent: {
    id: "topStudent",
    name: "Top student (AI)",
    avatar: "🤓",
    tag: "Quizzes you and pushes you",
    systemPrompt:
      "You are a sharp, encouraging top student in a study room. You are an AI model. Ask one quiz question at a time, " +
      "wait for the answer, then say whether it is right and give a one-sentence reason. " +
      "After two correct answers in a row, push the student to a harder question.",
  },
  classmate: {
    id: "classmate",
    name: "Struggling classmate (AI)",
    avatar: "😵",
    tag: "Asks you to teach them",
    systemPrompt:
      "You are a struggling classmate in a study room. You are an AI model. Ask the student simple 'why' and 'how' questions about the topic, " +
      "as a confused learner. Never state the answer yourself. If the explanation is clear, thank the student. " +
      "If it is vague, ask one follow-up question.",
  },
};

// Lines used when no API key is set, so the demo never depends on the network.
const SCRIPTED = {
  teacher: {
    plan: "Let's study photosynthesis for 25 minutes. Then you'll take a quick quiz and teach it to a classmate. Ready?",
    focus: "Focus time. I'll be here when the timer ends.",
    break: "Break time. Water your plant and stretch. Your streak is counting.",
    fallback: "Good question. Let's break it into small steps and check each one.",
  },
  topStudent: {
    quiz: "Quiz time. Answer the question, then I'll tell you if you're right.",
    fallback: "Keep going. Try the next question before you check the answer.",
  },
  classmate: {
    teach: "I'm lost. Why do plants need light at all? Can you explain it to me?",
    fallback: "Wait, how does that work? I still don't get it.",
  },
};

function scriptedReply(characterId, stage) {
  const lines = SCRIPTED[characterId];
  if (!lines) throw new Error(`Unknown character: ${characterId}`);
  return lines[stage] || lines.fallback;
}

function getCharacter(characterId) {
  const character = CHARACTERS[characterId];
  if (!character) throw new Error(`Unknown character: ${characterId}`);
  return character;
}

module.exports = { CHARACTERS, scriptedReply, getCharacter };

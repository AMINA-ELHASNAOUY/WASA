// API client for 抱佛脚自习室. Set MOCK_MODE to false once the backend is running (F7).
const API_BASE = "http://localhost:8000";
const MOCK_MODE = false;

async function postJson(path, body) {
  const res = await fetch(API_BASE + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

// Mock plan with the same rule as the backend fallback: bad -> must, ok -> quick, good -> skip.
function mockPlan({ subject, hoursLeft, topics }) {
  const must = topics.filter((t) => t.level === "bad").map((t) => t.name);
  const quick = topics.filter((t) => t.level === "ok").map((t) => t.name);
  const skip = topics.filter((t) => t.level === "good").map((t) => t.name);
  const classMin = hoursLeft <= 4 ? 25 : 45;
  const timetable = [];
  let period = 0;
  for (const name of [...must, ...quick].slice(0, 4)) {
    period += 1;
    timetable.push({ period: `第${["一", "二", "三", "四", "五"][period - 1] || period}节`, type: "class", topic: name, minutes: classMin });
    timetable.push({ period: "课间", type: "break", topic: "", minutes: classMin === 25 ? 5 : 10 });
  }
  timetable.pop();
  timetable.push({ period: "考前复习", type: "review", topic: "Weak points", minutes: 15 });
  return {
    mustStudy: must,
    quickReview: quick,
    skip,
    timetable,
    teacherNote: `${subject || "This subject"}: focus on what you're weakest at. It's okay not to learn everything.`,
  };
}

function mockChat({ phase, topic }) {
  const lines = {
    class: [{ character: "陈老师", text: `Today's topic is ${topic || "this one"}. Let's start with the basics.` }],
    break: [{ character: "小迷", text: "Stretch! Drink some water. Five minutes is plenty." }],
    review: [{ character: "小卷", text: "Weak points round. Ready for question one?" }],
  };
  return { replies: lines[phase] || lines.class, newWeakPoint: null };
}

function mockReport({ playerName }) {
  return {
    grade: "B+",
    summary: `${playerName || "You"} covered the key topics and knows where to focus next.`,
    teacherMessage: "Rest well. You are more ready than you think.",
    tips: ["Review your weak points once more.", "Get some sleep before the exam.", "Do one quick practice question."],
  };
}

function getPlan(input) {
  return MOCK_MODE ? Promise.resolve(mockPlan(input)) : postJson("/api/plan", input);
}

function sendChat(payload) {
  return MOCK_MODE ? Promise.resolve(mockChat(payload)) : postJson("/api/chat", payload);
}

function getReport(payload) {
  return MOCK_MODE ? Promise.resolve(mockReport(payload)) : postJson("/api/report", payload);
}

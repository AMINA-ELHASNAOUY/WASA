/* API layer. MOCK_MODE = true → everything works offline for the demo.
   Set MOCK_MODE = false and API_BASE to the backend when it's ready
   (format: api-contract.md). */
const API_BASE = "http://localhost:8000";
const MOCK_MODE = false;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function postJSON(path, body) {
  const res = await fetch(API_BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lang: currentLang(), ...body }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(data.error || "Request failed");
  return data;
}

/* ---------- plan ---------- */
function buildTimetable(hoursLeft, mustStudy, quickReview) {
  const total = Math.max(30, Math.round(hoursLeft * 60)) - 15;
  const short = hoursLeft <= 4;
  const cls = short ? 25 : 45, brk = short ? 5 : 10, longBrk = 15;
  const names = ["第一节", "第二节", "第三节", "第四节", "第五节", "第六节", "第七节", "第八节", "第九节", "第十节", "第十一节", "第十二节"];
  const queue = [];
  mustStudy.forEach((t) => queue.push(t, t));          // must-study topics get 2 periods
  quickReview.forEach((t) => queue.push(t));
  const timetable = [];
  let used = 0, classes = 0;
  for (const topic of queue) {
    const nextBreak = classes > 0 ? (classes % 3 === 0 ? longBrk : brk) : 0;
    if (used + nextBreak + cls > total) break;
    if (classes > 0) {
      timetable.push(classes % 3 === 0
        ? { period: "大课间", type: "longBreak", topic: "", minutes: longBrk }
        : { period: "课间", type: "break", topic: "", minutes: brk });
      used += nextBreak;
    }
    timetable.push({ period: names[classes] || `第${classes + 1}节`, type: "class", topic, minutes: cls });
    used += cls; classes++;
  }
  if (classes > 0) timetable.push({ period: "课间", type: "break", topic: "", minutes: brk });
  timetable.push({ period: "考前复习", type: "review", topic: "Weak points", minutes: 15 });
  return timetable;
}

async function getPlan(input) {
  if (!MOCK_MODE) return postJSON("/api/plan", input);
  await sleep(1400);
  const must = [], quick = [], skip = [];
  input.topics.forEach((t) => (t.level === "bad" ? must : t.level === "ok" ? quick : skip).push(t.name));
  if (!must.length && quick.length) must.push(quick.shift());
  const focus = must.slice(0, 2).join(" and ") || quick[0] || "the basics";
  return {
    mustStudy: must, quickReview: quick, skip,
    timetable: buildTimetable(input.hoursLeft, must, quick),
    teacherNote: `You can't learn everything in ${input.hoursLeft} hours, and that's okay. Start with ${focus} — that's where your points are.`,
  };
}

/* ---------- chat ---------- */
const MOCK = {
  classStart: (t, n) => [
    { character: "陈老师", text: `Class is starting. This period is all about ${t}. I'll explain the core idea first, then 小卷 will test you.` },
    { character: "小卷", text: `Ready, ${n}? I already have three questions on ${t}. No pressure.` },
  ],
  breakStart: (n) => [
    { character: "陈老师", text: `Good work. Stand up, stretch your shoulders, drink some water. No studying for the next few minutes.` },
    { character: "小迷", text: `Finally... my brain is soup. ${n}, do you want to split a snack?` },
  ],
  reviewStart: (w) => [
    { character: "陈老师", text: w.length ? `Final review. We'll only go through what tripped you up: ${w.join(", ")}.` : `Final review. You had no weak points logged — let's do a quick mixed quiz.` },
    { character: "小卷", text: `Last round. Answer fast, think clearly.` },
  ],
  explain: (t) => [
    { character: "陈老师", text: `Here's ${t} in one sentence: find the one rule everything else follows from, then practise one example by hand. Want an example?` },
  ],
  quiz: (t) => [
    { character: "小卷", text: `Quick one on ${t}: what's the single most important property, and when would you use it? One or two sentences.` },
  ],
  teach: (t) => [
    { character: "小迷", text: `Wait, I still don't get ${t}... can you explain it to me like I'm five? Please?` },
  ],
  tired: (n) => [
    { character: "陈老师", text: `It's normal to feel tired, ${n}. Do just the next five minutes, then you can rest. Small steps still count.` },
    { character: "小迷", text: `Same. Let's survive this period together.` },
  ],
  thanks: [{ character: "小迷", text: `Ohhh, that actually makes sense now. You're a good teacher!` }, { character: "小卷", text: `Not bad. Next question will be harder.` }],
  wrong: (t, w) => [{ character: "陈老师", text: `Close, but not quite. The key point is the rule behind ${t}, not just the definition. I've added "${w}" to your weak points — we'll revisit it in the final review.` }],
  right: (t) => [{ character: "小卷", text: `Correct! Okay, you clearly know some ${t}. Next one won't be so easy.` }],
  breakChat: [{ character: "小迷", text: `Break rule: no textbooks. Look out the window for a minute, it helps your eyes.` }],
};
let mockAskedQuiz = false;

async function sendChat(p) {
  if (!MOCK_MODE) return postJSON("/api/chat", p);
  await sleep(900 + Math.random() * 600);
  const last = (p.messages[p.messages.length - 1] || {}).text || "";
  const t = p.topic || "this topic";
  const n = p.playerName || "friend";
  const lower = last.toLowerCase();
  if (last.startsWith("[CLASS_START")) { mockAskedQuiz = false; return { replies: MOCK.classStart(t, n), newWeakPoint: null }; }
  if (last.startsWith("[BREAK_START")) return { replies: MOCK.breakStart(n), newWeakPoint: null };
  if (last.startsWith("[REVIEW_START")) return { replies: MOCK.reviewStart(p.weakPoints || []), newWeakPoint: null };
  if (p.phase !== "class" && p.phase !== "review") return { replies: MOCK.breakChat, newWeakPoint: null };
  if (/tired|累|困|stress|panic/.test(lower)) return { replies: MOCK.tired(n), newWeakPoint: null };
  if (/quiz|test|考/.test(lower)) { mockAskedQuiz = true; return { replies: MOCK.quiz(t), newWeakPoint: null }; }
  if (/explain to|小迷/.test(lower)) return { replies: MOCK.teach(t), newWeakPoint: null };
  if (/again|explain|example|讲/.test(lower)) return { replies: MOCK.explain(t), newWeakPoint: null };
  if (mockAskedQuiz) {
    mockAskedQuiz = false;
    if (last.trim().length < 25) {
      const w = `${t} – core rule`;
      return { replies: MOCK.wrong(t, w), newWeakPoint: w };
    }
    return { replies: MOCK.right(t), newWeakPoint: null };
  }
  if (last.trim().length > 40) return { replies: MOCK.thanks, newWeakPoint: null };
  return { replies: MOCK.quiz(t).concat([]), newWeakPoint: null, _q: (mockAskedQuiz = true) };
}

/* ---------- report ---------- */
async function getReport(p) {
  if (!MOCK_MODE) return postJSON("/api/report", p);
  await sleep(1000);
  const w = p.weakPoints || [];
  return {
    grade: w.length === 0 ? "A" : w.length <= 2 ? "A-" : "B+",
    summary: `You covered ${p.topicsDone.length} topic${p.topicsDone.length === 1 ? "" : "s"} in ${p.subject}. ${w.length ? `You found ${w.length} weak point${w.length === 1 ? "" : "s"} — that's exactly what this session was for.` : "You stayed steady the whole way through."}`,
    teacherMessage: `${p.playerName}, you're more ready than you think. Close the books, eat something warm, and sleep. I'll see you after the exam.`,
    tips: w.length ? w.slice(0, 3).map((x) => `Read your notes on "${x}" once more tomorrow morning — five minutes is enough.`) : ["Skim your must-study topics once tomorrow morning.", "Sleep is part of studying. Go to bed on time."],
  };
}

/* Chinese / English for the whole app. Mode: "both" (default) | "en" | "zh".
   Static text is matched by its English or Chinese wording and re-rendered when the mode changes.
   bi(en, zh) gives a dynamic string in the current mode. */
const I18N_PAIRS = [
  ["Start", "开始"], ["Back", "返回"], ["Next", "下一步"], ["Boy", "男生"], ["Girl", "女生"],
  ["Character", "角色"], ["Class", "上课"], ["Edit", "编辑"], ["Name", "名字"], ["Subject", "科目"],
  ["Exam soon? Not ready? Come study with us.", "考试快到了还没准备好？来和我们一起学习吧。"],
  ["Last-minute tips", "考前小贴士"], ["Must study", "必须学"], ["Quick review", "快速复习"],
  ["Skip", "跳过"], ["Skip for now", "先跳过"], ["Sound", "声音"], ["Study again", "再学一次"],
  ["Time until the exam", "距离考试"], ["Topics covered", "已学内容"], ["Topics — one per line", "知识点（每行一个）"],
  ["Try example", "试试示例"], ["Weak points", "薄弱点"], ["Who's studying tonight?", "今晚谁来学习？"],
  ["Writing your timetable…", "正在写你的课程表…"], ["You can change this later.", "以后也可以改。"],
  ["Your exam", "你的考试"], ["Your name", "你的名字"], ["days", "天"], ["hours", "小时"], ["loading…", "加载中…"],
  ["Priorities", "优先级"], ["Timetable", "课程表"], ["Report card", "成绩单"], ["Study group", "自习小组"],
  ["Teacher", "老师"], ["Classmate", "同学"], ["Top student", "学霸"], ["Enter the classroom", "进入教室"],
  ["Pick the student who will sit at the desk.", "选一个坐在书桌前的同学。"],
  ["After-school study room", "放学后自习室"], ["Last-Minute Study Room", "抱佛脚自习室"],
  ["Pause", "暂停"], ["Resume", "继续"], ["Finished", "已结束"], ["Done", "完成"], ["DONE", "完成"],
  ["Review", "要复习"], ["nothing yet", "还没有"], ["No weak points yet.", "还没有薄弱点。"],
  ["Teacher 陈老师", "陈老师"], ["Top student 小卷", "小卷"], ["Classmate 小迷", "小迷"],
  ["Lost", "很陌生"], ["Shaky", "有点懂"], ["Solid", "很熟"],
  ["Period 1", "第一节"], ["Period 2", "第二节"], ["Period 3", "第三节"], ["Period 4", "第四节"], ["Period 5", "第五节"],
  ["Period 6", "第六节"], ["Period 7", "第七节"], ["Period 8", "第八节"], ["Period 9", "第九节"], ["Period 10", "第十节"],
  ["Music", "音乐"], ["on", "开"], ["off", "关"],
  ["Send", "发送"], ["Explain it again", "再讲一遍"], ["Quiz me", "考考我"],
  ["Let me explain to 小迷", "我来讲给小迷听"], ["I'm tired", "我累了"],
  ["Ask, answer, or explain…", "提问、回答或讲解…"], ["Study group chat", "自习小组聊天"],
  ["New exam", "新的一场考试"], ["Stand up and stretch", "站起来伸个懒腰"],
  ["Time left", "剩余时间"], ["EXAM IN", "距离考试"], ["Exam in", "距离考试"],
  ["Next period", "下一节"], ["Final review", "考前复习"], ["Break", "课间"], ["Long break", "大课间"],
  ["Score", "分数"], ["Grade", "等级"], ["Summary", "总结"], ["Tips", "小贴士"],
  ["Remaining", "剩余"], ["Minutes", "分钟"], ["min", "分钟"], ["Progress", "进度"], ["Stop", "停止"],
  ["More time", "再给五分钟"], ["+5 min", "+5 分钟"], ["Speed", "速度"], ["Notes", "笔记"],
  ["Plan", "计划"], ["Setup", "设置"], ["Welcome", "欢迎"], ["Continue", "继续"], ["Save", "保存"],
  ["Close", "关闭"], ["Yes", "是"], ["No", "否"],
];

const LANG_MODES = ["both", "en", "zh"];
const LANG_LABEL = { both: "中 · EN", en: "EN", zh: "中" };
const LANG_STORE = "bfj_lang";

function currentLang() {
  try {
    const v = localStorage.getItem(LANG_STORE);
    return LANG_MODES.includes(v) ? v : "both";
  } catch (e) {
    return "both";
  }
}

function render(en, zh, mode = currentLang()) {
  if (mode === "en") return en;
  if (mode === "zh") return zh;
  if (en === zh || en.includes(zh)) return en; // "Teacher 陈老师" already says both
  return `${en} · ${zh}`;
}

/* A dynamic string: bi("Welcome", "欢迎") shows in the current mode. */
function bi(en, zh) {
  return render(en, zh);
}

const PAIR_BY_TEXT = new Map();
for (const [en, zh] of I18N_PAIRS) {
  PAIR_BY_TEXT.set(en, [en, zh]);
  PAIR_BY_TEXT.set(zh, [en, zh]);
}

const NODE_PAIR = new WeakMap(); // text node -> [en, zh] once matched

function translateTextNode(node) {
  const raw = node.nodeValue;
  const core = raw.trim();
  if (!core) return;
  let pair = NODE_PAIR.get(node);
  if (!pair) {
    pair = PAIR_BY_TEXT.get(core);
    if (!pair) return;
    NODE_PAIR.set(node, pair);
  }
  const lead = raw.match(/^\s*/)[0];
  const trail = raw.match(/\s*$/)[0];
  const next = lead + render(pair[0], pair[1]) + trail;
  if (next !== raw) node.nodeValue = next;
}

function translateTree(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && n.parentElement.tagName.match(/^(SCRIPT|STYLE|TEXTAREA)$/) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(translateTextNode);
  // placeholders on inputs
  root.querySelectorAll && root.querySelectorAll("[placeholder]").forEach((el) => {
    const en = el.dataset.phEn || el.getAttribute("placeholder");
    const pair = PAIR_BY_TEXT.get(en);
    el.dataset.phEn = en;
    if (pair) el.setAttribute("placeholder", render(pair[0], pair[1]));
  });
}

function applyLang() {
  document.documentElement.lang = currentLang() === "zh" ? "zh" : "en";
  translateTree(document.body);
  const btn = document.getElementById("langSwitch");
  if (btn) btn.textContent = LANG_LABEL[currentLang()];
}

function setLang(mode) {
  try { localStorage.setItem(LANG_STORE, mode); } catch (e) { /* storage blocked */ }
  applyLang();
}

function addLangSwitch() {
  if (document.getElementById("langSwitch")) return;
  const btn = document.createElement("button");
  btn.id = "langSwitch";
  btn.type = "button";
  btn.className = "lang-switch";
  btn.title = "Language: 中文 / English";
  btn.onclick = () => {
    const i = LANG_MODES.indexOf(currentLang());
    setLang(LANG_MODES[(i + 1) % LANG_MODES.length]);
  };
  document.body.append(btn);
}

document.addEventListener("DOMContentLoaded", () => {
  addLangSwitch();
  applyLang();
  // Text that the pages add later (chat bubbles, timers, reports) is translated as it appears.
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData" && r.target.nodeType === Node.TEXT_NODE) translateTextNode(r.target);
      r.addedNodes.forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) translateTextNode(n);
        else if (n.nodeType === Node.ELEMENT_NODE) translateTree(n);
      });
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
});

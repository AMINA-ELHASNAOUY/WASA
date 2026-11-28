# Backend API — Testing Notes

For the frontend (Salma). Every response below is a **real capture** from our test runs against the
running server — not a mock-up. Copy these shapes straight into `api.js`.

## Running the server

```powershell
cd backend
..\.venv-baofojiao\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Base URL: `http://localhost:8000` (the LAN IP is printed on startup if you test from a phone).

**Curl tip (Windows):** PowerShell mangles inline JSON quotes, so put each body in a file and use
`--data-binary "@body.json"` instead of `-d "{...}"`.

---

## No API key? Everything still works.

`AI_API_KEY` is read from `backend/.env` (see `.env.example`). **Right now it is empty**, and all the
responses in this file were produced in that state. Behavior:

- If `AI_API_KEY` is missing **or** the AI call fails/returns garbage, the backend falls back to a
  built-in rule-based engine. The **JSON shape never changes** — same `replies`, `newWeakPoint`,
  `grade`, etc.
- The fallbacks keep the three voices distinct on purpose (陈老师 = calm teacher, 小卷 = competitive
  quizzer, 小迷 = confused classmate) and still detect common wrong answers offline, so
  `newWeakPoint` is populated even with no key.
- The frontend should treat online and offline responses **identically** — there is no "offline flag".
  Never assume a key is present.

---

## `GET /health`

Liveness check.

```bash
curl -s http://127.0.0.1:8000/health
```

Real capture:

```json
{"ok":true}
```

---

## `POST /api/plan`

Owned by Teammate 1 (branch `backend-plan`). **Not documented here** — see:

- Spec + example: [team/teammate1-backend-plan.md](../team/teammate1-backend-plan.md)
- Full contract: [api-contract.md](../api-contract.md) (`POST /api/plan`)

---

## `POST /api/chat`

One call per student turn.

### Request

```json
{
  "phase": "class",
  "topic": "Binary Trees",
  "playerName": "Akram",
  "messages": [
    { "from": "player", "text": "[CLASS_START topic=Binary Trees]" }
  ],
  "weakPoints": []
}
```

| Field | Type | Notes |
|---|---|---|
| `phase` | `"class" \| "break" \| "review"` | Anything else → `400`. |
| `topic` | string | Current topic, shown to the characters. |
| `playerName` | string | Used inside the replies. |
| `messages` | array | History. **Send the last 12 messages**, oldest first. Each item is `{from, text}` — `from` is the sender key (the reserved word is handled), value is `"player"` or a character name. |
| `weakPoints` | array of string | Weak points collected so far, sent back to the server each turn. |

System events are just player messages whose text starts with `[CLASS_START ...]`, `[BREAK_START]` or
`[REVIEW_START]` — the backend switches tone on them, so send them as ordinary `player` messages.

### Response

```json
{ "replies": [ { "character": "陈老师", "text": "..." } ], "newWeakPoint": null }
```

- `replies` — **1 or 2 items max**. `character` ∈ `"陈老师" | "小卷" | "小迷"`.
- `newWeakPoint` — a short string **only** when the student showed a clear misunderstanding in
  `class`; otherwise `null`. Append it to your `weakPoints` array for the next call.

### Real captures

**1. Class start** — student sends `[CLASS_START topic=Binary Trees]`

```bash
curl -s -X POST http://127.0.0.1:8000/api/chat \
  -H "Content-Type: application/json" --data-binary "@chat_class_start.json"
```

```json
{"replies":[{"character":"陈老师","text":"上课啦～ 这节课我们只搞定「Binary Trees」这一个点，别贪多，先抓重点。"},{"character":"小卷","text":"Akram，先热身：用一句话说说「Binary Trees」是什么？答对了下一题更难哦 😏"}],"newWeakPoint":null}
```

**2. Wrong quiz answer** — student says `inorder visits root first` (note `newWeakPoint` is set)

```json
{"replies":[{"character":"陈老师","text":"差一点点 🙂 中序（inorder）是 左 → 根 → 右，根在中间那一步，不是最先。把这句记住，后面就顺了。"},{"character":"小迷","text":"哦——原来是这样，我刚才也记反了 😵 那Akram，你再用一句话教教我？"}],"newWeakPoint":"Inorder traversal order"}
```

**3. Break** — `phase:"break"`, student sends `[BREAK_START]` (zero study content)

```json
{"replies":[{"character":"小迷","text":"下课啦～ 我要冲小卖部买瓶水，你要带一杯吗？"},{"character":"陈老师","text":"课间别看题了，站起来走两步，眼睛看看远处，回来效率反而更高。"}],"newWeakPoint":null}
```

**4. Review** — `phase:"review"`, `weakPoints:["Inorder traversal order"]`, student sends `[REVIEW_START]`

```json
{"replies":[{"character":"小卷","text":"考前复习开始～ 第一个弱点：「Inorder traversal order」。你先用自己的话讲一遍？"},{"character":"小迷","text":"这个我也老记混 😵 Akram 讲给我听听呗！"}],"newWeakPoint":null}
```

### Errors

| Status | When | Body |
|---|---|---|
| `400` | `phase` not one of the three | `{"error":"phase must be one of: class, break, review"}` |
| `422` | Body fails schema (e.g. `messages` is not an array) | FastAPI validation error |

---

## `POST /api/report`

End-of-session report card from 陈老师.

### Request

```json
{
  "playerName": "Akram",
  "subject": "Data Structures",
  "topicsDone": ["Trees", "Stacks & queues"],
  "weakPoints": ["Inorder traversal order"]
}
```

| Field | Type | Notes |
|---|---|---|
| `playerName` | string | |
| `subject` | string | Optional subject name. |
| `topicsDone` | array of string | Topics finished this session. |
| `weakPoints` | array of string | Remaining weak points; the tips target these. |

### Response

```json
{ "grade": "B+", "summary": "...", "teacherMessage": "...", "tips": ["...", "..."] }
```

- `grade` — short grade with a sign, never below `"B-"`.
- `summary` — 2 sentences about the session.
- `teacherMessage` — 1–2 warm sentences.
- `tips` — **2 or 3** short last-minute tips.

### Real capture

```bash
curl -s -X POST http://127.0.0.1:8000/api/report \
  -H "Content-Type: application/json" --data-binary "@report.json"
```

```json
{"grade":"B+","summary":"Akram今天稳扎稳打，把 2 个知识点都过了一遍，节奏很稳。","teacherMessage":"先去喝口水、眯一会儿吧，Akram，你比自己以为的准备得更充分 🌙 考前扫一眼弱点就够啦。","tips":["考前只看没底的地方，比如「Inorder traversal order」，用一句话把它讲给自己听，讲得出就是会了。","睡前把公式/规则快速过一遍，然后关灯睡觉，比熬夜刷题更有用。"]}
```

The offline fallback for `/api/report` is weak-point aware: the tips always name the first one or two
items in `weakPoints`.

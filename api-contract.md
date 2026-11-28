# API Contract: 抱佛脚自习室

Base URL: `http://localhost:8000` (the frontend keeps it in `frontend/api.js` as `API_BASE`).
Frontend and backend must follow this file exactly. Change it only with the whole team.

## GET /health
```json
{ "ok": true }
```

## POST /api/plan
Request:
```json
{
  "subject": "Data Structures",
  "hoursLeft": 6,
  "topics": [ { "name": "Trees", "level": "bad | ok | good" } ],
  "criteria": {
    "course": "Data Structures (optional)",
    "examType": "quiz | midterm | final | other (optional)",
    "goal": "pass | good | excellent (optional)",
    "style": "focused | steady (optional)"
  }
}
```
`criteria` is optional. Unknown values are dropped, not rejected. The AI uses it when it sorts topics.
Response:
```json
{
  "mustStudy": ["Trees"],
  "quickReview": ["Stacks"],
  "skip": ["Graphs"],
  "timetable": [
    { "period": "第一节", "type": "class", "topic": "Trees", "minutes": 25 },
    { "period": "课间", "type": "break", "topic": "", "minutes": 5 },
    { "period": "大课间", "type": "longBreak", "topic": "", "minutes": 15 },
    { "period": "考前复习", "type": "review", "topic": "Weak points", "minutes": 15 }
  ],
  "teacherNote": "One honest, kind sentence from 陈老师."
}
```

## POST /api/chat
Request:
```json
{
  "phase": "class | break | review",
  "topic": "Trees",
  "playerName": "Salma",
  "messages": [ { "from": "player | 陈老师 | 小卷 | 小迷", "text": "..." } ],
  "weakPoints": ["Tree traversal order"]
}
```
Response:
```json
{
  "replies": [ { "character": "陈老师 | 小卷 | 小迷", "text": "..." } ],
  "newWeakPoint": "string or null"
}
```

## POST /api/report
Request:
```json
{ "playerName": "", "subject": "", "topicsDone": [], "weakPoints": [] }
```
Response:
```json
{ "grade": "A-", "summary": "", "teacherMessage": "", "tips": ["", ""] }
```

## Errors
Always return JSON `{ "error": "message" }` with a proper HTTP status (400 for bad input).

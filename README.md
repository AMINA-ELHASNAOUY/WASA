# 抱佛脚自习室 · Last-Minute Study Room

TRAE on Campus @ SCU Hackathon · Track 1 学习搭子

An emergency study plan for students who have an exam in a few hours. It builds a
school-style timetable (classes, bells, breaks) from the topics you still need, and
an AI teacher (陈老师) and two AI classmates (小卷, 小迷) study with you.

> **No API key? No problem.** The whole app still runs on the built-in offline
> fallbacks — every endpoint works, the characters reply with scripted lines, and
> `/docs` still shows all four endpoints. 没有 key 也能完整跑起来（走离线兜底）。

## Quickstart (under 5 minutes)

### 1. Backend

```bash
cd backend

python -m venv .venv
# activate the venv:
#   Windows (PowerShell):  .venv\Scripts\Activate.ps1
#   macOS / Linux:         source .venv/bin/activate

pip install -r requirements.txt

# create your .env (optional — the app runs without it)
#   Windows:  copy .env.example .env
#   macOS/Linux:  cp .env.example .env
# then open backend/.env and paste your key:
#   AI_API_KEY=sk-...
#   AI_BASE_URL=https://api.deepseek.com
#   AI_MODEL=deepseek-chat
# (any OpenAI-compatible provider works)

python main.py
```

Open **http://localhost:8000/docs** — you must see **four endpoints**:
`/health`, `/api/plan`, `/api/chat`, `/api/report`.

### 2. Frontend

```bash
cd frontend
python -m http.server 3000
```

Open **http://localhost:3000** (the Setup page). The frontend calls the backend at
`http://localhost:8000` (`API_BASE` in `frontend/js/api.js`, `MOCK_MODE = false`),
so run both on the same laptop.

## API

| Method | Path | What it does |
|---|---|---|
| GET  | `/health`    | Health check → `{"ok": true}` |
| POST | `/api/plan`  | Sorts topics into mustStudy / quickReview / skip + builds the timetable |
| POST | `/api/chat`  | The three characters reply for the current phase |
| POST | `/api/report`| End-of-session report card from 陈老师 |

Full request/response shapes live in [`api-contract.md`](api-contract.md).

## Offline fallbacks

`backend/ai.py` only calls the model when `AI_API_KEY` is set. If the key is missing
or any AI call fails, each endpoint falls back to deterministic rules, so the server
never crashes and the demo always runs. Chat and report cards are bilingual (the
language is detected from the student's text).

## Project layout

```
backend/     FastAPI app (main.py) + plan.py, chat.py, report.py, ai.py
frontend/    static pages: index.html (Setup), plan.html, room.html + js/
docs/        team docs and pitch material
team/        per-teammate role specs
```

## Art credits

Classroom, hallway and cafeteria backgrounds: **Pandita Studio**, "Assets Pack Vol.1 —
VN Backgrounds" (free version). See `frontend/images/bg/CREDITS.md`. Check the license
before any public or commercial release.

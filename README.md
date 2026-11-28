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
#   Windows:      copy .env.example .env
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

> One-command alternative (macOS / Linux only): `cd backend && ./run.sh` creates the
> environment on the first run, copies `.env` from the example and starts the API on
> port 8000.

### 2. Frontend

```bash
cd frontend
python -m http.server 5500
```

Open **http://localhost:5500** (the Setup page). The frontend calls the backend at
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

## Languages

Everything works in Chinese and English. The **中 · EN** button (top-right) switches
the interface between English and Chinese, or shows both (the default). The same
choice is sent as `lang` (`en` | `zh` | `both`) with the plan, chat and report
requests, and the AI replies follow it. With no explicit `lang`, the language is
detected from the text.

## Offline fallbacks

`backend/ai.py` only calls the model when `AI_API_KEY` is set. If the key is missing
or any AI call fails, every endpoint falls back to deterministic rules, so the server
never crashes and the demo always runs.

## Run the tests

```bash
cd backend
python -m unittest discover tests
```

## Demo video

`demo/demo-video.mp4` (105 seconds, full walkthrough) and `demo/demo.mp4` (42 seconds, short version): setup, the AI plan, a classroom question, a break, the report card, and the English-only mode.

## Music

Background music is in `frontend/music/study-loop.mp3`: a 40-second loop generated for this project as a placeholder. Replace it with your own track by adding the file to `frontend/music/` and listing it in `frontend/js/music.js`. The ♪ button in the bottom-left corner plays and pauses it, and remembers the choice in the browser.

## Repo layout

```
frontend/        the app pages (index.html = Setup, plan.html, room.html) + js/, css/, images/
backend/         the API (main.py, plan.py, chat.py, report.py, lang.py, ai.py) + tests/, run.sh, .env.example
api-contract.md  the shared API shapes (frontend and backend follow it)
feature-map.md   the page and component names everyone uses
docs/            pitch script, demo script, test checklist, TRAE workflow, API test notes
team/            one task file per teammate
archive/         older versions kept for reference (not run)
```

- Press **D** in the classroom for demo speed (1 minute of study per second).
- Without an AI key, the characters use scripted lines that still follow the phase and the message.

## Music (later)

`frontend/js/music.js` holds an empty `PLAYLIST`. Add tracks there when the music is
ready. Nothing plays yet.

## Art credits

Classroom, hallway and cafeteria backgrounds: **Pandita Studio**, "Assets Pack Vol.1 —
VN Backgrounds" (free version). See `frontend/images/bg/CREDITS.md`. Check the license
before any public or commercial release.

# 抱佛脚自习室 · Last-Minute Study Room

TRAE on Campus @ SCU Hackathon · Track 1 学习搭子

An emergency study plan for students with an exam in a few hours. It builds a school-style timetable (classes, bells, breaks), and an AI teacher and two AI classmates study with you. The full team plan is in `docs/Baofojiao_Team_Prompts.docx`.

## Built with TRAE

We build this project with TRAE as our AI coding tool. See `docs/TRAE-WORKFLOW.md` for the rules: every change gets a browser screenshot, and every change is checked against the feature map and the API contract.

## Branches

| Branch | Owner | Contents |
|---|---|---|
| `main` | everyone | this README, `api-contract.md`, `feature-map.md`, backend skeleton, team files |
| `frontend` | Salma | `frontend/` pages, design system, `api.js` |
| `backend-plan` | Teammate 1 | `backend/plan.py` and its tests |
| `backend-chat` | Teammate 2 | `backend/chat.py`, `backend/report.py` and their tests |
| `pitch` | whoever is free | `docs/` pitch, demo script, test checklist |
| `archive/study-room-v1` | — | our earlier Study Room prototype (Node), kept for reference |

Each person works only on their own branch and their own files. Merge into `main` when the tests pass.

## Run the backend

```bash
cd backend
cp .env.example .env          # fill in AI_API_KEY, AI_BASE_URL, AI_MODEL (optional)
../.venv-baofojiao/bin/python main.py   # or: pip install -r requirements.txt, then python main.py
```
The server prints its Wi-Fi address, so teammates can use it. Without an AI key the app still works, using the fallback rules.

## Run the tests

```bash
cd backend
../.venv-baofojiao/bin/python -m unittest discover tests
```

## Repo layout

```
frontend/            the app pages (index, plan, room), js/, css/, images/  — run with any static server on port 5500
backend/             the API (main.py, plan.py, chat.py, report.py, lang.py, ai.py), tests/, run.sh, .env.example
api-contract.md      the shared API shapes (frontend and backend must follow it)
feature-map.md       the page and component names everyone uses
docs/                pitch script, demo script, test checklist, TRAE workflow, API test notes, team prompts (.docx)
team/                one task file per teammate
archive/             older versions kept for reference (not run)
```

## Run the backend (one command)

```bash
cd backend
./run.sh
```
It creates the Python environment on the first run and starts the API on port 8000. Check it at http://localhost:8000/health.

## Languages

Everything is in Chinese and English. The 中 · EN button in the corner switches between English and Chinese, or shows both (the default). The AI replies follow the same choice, sent as `lang` with the plan, chat and report requests (`en`, `zh` or `both`).

## Music (later)

`frontend/js/music.js` holds an empty `PLAYLIST`. Add tracks there when the music is ready. Nothing plays yet.

## Run the whole app

```bash
# terminal 1: backend
cd backend && ../../.venv-baofojiao/bin/python main.py      # or: python3 main.py after pip install -r requirements.txt

# terminal 2: frontend (any static server)
cd frontend && python3 -m http.server 5500                  # open http://localhost:5500
```
The frontend uses `API_BASE` from `frontend/api.js` (`http://localhost:8000`). For a second laptop on the same Wi-Fi, change it to the IP the backend prints.

- Press **D** in the classroom for demo speed (1 minute of study per second).
- Without an AI key, the characters use scripted lines that still follow the phase and the message.

## Art credits

Classroom, hallway and cafeteria backgrounds: **Pandita Studio**, "Assets Pack Vol.1 — VN Backgrounds" (free version). See `frontend/images/bg/CREDITS.md`. Check the license before any public or commercial release.

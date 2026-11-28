# 抱佛脚自习室 · Last-Minute Study Room

TRAE on Campus @ SCU Hackathon · Track 1 学习搭子

An emergency study plan for students with an exam in a few hours. It builds a school-style timetable (classes, bells, breaks), and an AI teacher and two AI classmates study with you. The full team plan is in `docs/Baofojiao_Team_Prompts.docx`.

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

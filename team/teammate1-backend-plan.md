# Backend setup + plan API: Teammate 1 (branch `backend-plan`)

**You own:** `backend/plan.py`, `backend/tests/test_plan.py`

**Tasks**
- B1: set up FastAPI with `backend/main.py`, `ai.py`, `.env.example` (already on `main`). Explain the plan first.
- B2: `POST /api/plan` in `plan.py`. The AI only triages topics (must / quick / skip). Python builds the timetable, so the times are always correct. Fallback rule if the AI fails: bad → must, ok → quick, good → skip.
- B3: make the server reachable on the Wi-Fi (`main.py` already prints the IP and logs requests). Test `/health` and `/api/plan` from the browser.

**Done when:** `cd backend && ../.venv-baofojiao/bin/python -m unittest tests.test_plan` passes, and curl with the Data Structures example returns a timetable.

# How we build with TRAE

We build 抱佛脚自习室 with **TRAE** as our AI coding tool. Everyone uses the same rules, so the code, the pages and the demo stay consistent.

## Before the first prompt
1. Read `feature-map.md` and `api-contract.md` in the project root.
2. Ask TRAE to explain the pages and the data flow back to you in about 10 sentences. Wait for your OK before it writes code.

## Every change
1. Make the change with TRAE, in your own branch.
2. Open the page in the browser (or run the test command).
3. Take a screenshot.
4. Tell TRAE what you clicked and what you saw, using the organizers' rule:
   > 别说改好了。开浏览器截图，告诉我点了啥、看到啥。
   ("Don't say it's fixed. Open the browser, take a screenshot, and tell me what you clicked and what you saw.")

A change is not done until there is a screenshot or a passing test to show it.

## Prompts we use
The full prompts for each person are in `docs/Baofojiao_Team_Prompts.docx`:
- **Frontend (Salma):** F1 explain back → F2 design system → F3 setup → F4 timetable → F5 classroom → F6 report card and polish → F7 connect to the backend.
- **Backend (Teammate 1):** B1 setup → B2 `/api/plan` → B3 reachable on Wi-Fi.
- **Backend (Teammate 2):** C1 `/api/chat` → C2 `/api/report` → C3 quality check.

## Checks before we merge
| Part | Command | Expected |
|---|---|---|
| Timer engine | `node --test frontend/test/timer.test.js` | `pass 6` |
| Backend | `cd backend && ../../.venv-baofojiao/bin/python -m unittest discover tests` | `OK` |
| Pages | open `frontend/index.html` through the preview, run setup → plan → classroom (press **D** for demo speed) → report | every step works, screenshot taken |

## Shared rules
- `api-contract.md` changes only with the whole team.
- Edit only the files you own (see `team/`).
- Merge into `main` after the tests pass and the screenshot is taken.

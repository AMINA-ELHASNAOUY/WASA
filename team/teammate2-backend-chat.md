# Chat AI + report: Teammate 2 (branch `backend-chat`)

**You own:** `backend/chat.py`, `backend/report.py`, `backend/tests/test_chat.py`

**Tasks**
- C1: `POST /api/chat`. Three characters (陈老师, 小卷, 小迷), 1–2 replies per message, `newWeakPoint` when a wrong answer shows a misunderstanding. Break phase has no studying.
- C2: `POST /api/report`. Grade, summary, teacher message, tips. Fallback grade B+.
- C3: run five realistic chats (class start → question → quiz → wrong answer → break) and check the replies are short and the characters sound different.

**Done when:** `cd backend && ../.venv-baofojiao/bin/python -m unittest tests.test_chat` passes, and the fallbacks work without an API key.

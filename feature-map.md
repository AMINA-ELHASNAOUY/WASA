# Feature map: 抱佛脚自习室

Use these exact names in code, in the UI and in prompts, so everyone means the same thing.

## Pages (frontend/)
- **SetupPage** (`index.html`): 3 steps on one page. 1 CHARACTER ▸ 2 NAME ▸ 3 EXAM. Ends with 救救我.
- **PlanPage** (`plan.html`): today's timetable with 必须学 / 快速复习 / 先跳过, and 陈老师's note.
- **ClassroomPage** (`classroom.html`): the classroom scene, group chat, timer with bells and breaks, weak points.
- **ReportPage** (`report.html`): the 成绩单 report card.

## Components
- `.panel`, `.dialog` (RPG text box with name tag), `.btn`, `.btn-primary`, `.btn-ghost`, `.tag`
- `.hp-bar` (8-bit segmented progress bar), `.polaroid` (character card), `.taped-note` (paper note)

## Characters
- 陈老师 (teacher): explains, corrects, remembers weak points
- 小卷 (top student): quizzes and pushes
- 小迷 (confused classmate): asks the student to explain

## Timer states (ClassroomPage)
`class` → `break` / `longBreak` → `review` → `finished`. Bells: 上课铃 at the start of a class, 下课铃 at the end.

## Backend modules (backend/)
- `main.py`: app, CORS, request log, `/health`, router registration
- `ai.py`: `call_ai_json(system_prompt, user_content)` shared helper
- `plan.py`: `POST /api/plan`, triage and timetable (Python builds the times, not the AI)
- `chat.py`: `POST /api/chat`, the three characters and weak points
- `report.py`: `POST /api/report`

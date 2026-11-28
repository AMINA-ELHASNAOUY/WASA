# Pitch: 抱佛脚自习室 (Last-Minute Study Room)

TRAE on Campus @ SCU · Track 1 学习搭子

**Pitch deck:** https://claude.ai/artifact/12XNyc4Kwg91B7pxnzNSEY (private: share it from the page's Share menu)

## 3-minute script

**0:00–0:20 Hook.** "It is midnight. The exam is tomorrow. You have 40 pages of notes. Cramming alone at midnight is the worst part of every exam."

**0:20–0:45 Problem.** Panic and no idea where to start. Focus breaks within ten minutes. Nobody asks you to explain anything back.

**0:45–1:10 Idea.** A plan, a structure and company, in one app. Four steps: set up, the AI plans, study the day, get a report card.

**1:10–1:30 The AI plan.** DeepSeek sorts your topics into must-study, quick review and skip, and writes a teacher note. Python builds the timetable, so the times never depend on the AI. If the AI is down, a simple rule still makes a plan.

**1:30–1:50 Company.** 陈老师 explains. 小卷 quizzes and pushes. 小迷 is lost and asks you to teach them. Explaining to someone else is how it sticks (the Feynman technique).

**1:50–2:10 Why it is different.** Planners assume weeks. Pomodoro apps are only timers. Chatbots answer once and leave.

**2:10–2:40 Live demo.** Run the steps in order: setup with the example course, the timetable, one class with a question to the classmates, the break, and the report card.

**2:40–3:00 Close and honest limits.** "We brought back school: a timetable, bells, breaks, and classmates who never go home." Say what is next: course criteria sent to the AI, real course files, study rooms with friends. Weak points only fill in when the AI key is set.

## What the deck says, and what we tested

- **6 real classes** in one generated timetable (checked on the GitHub `main` branch).
- **19 backend tests** passing.
- **1 full day** run in demo speed, from setup to report card, with DeepSeek.

## Backup plan

If the live demo fails, play the screen recording and say the same lines. Use the example course so the demo does not depend on typing.

## Questions judges may ask

- **Is the teacher a real person?** No. The teacher and both classmates are AI models.
- **What does the AI see?** Your subject, hours and topic ratings. Nothing is stored after the session.
- **Why not one AI chat?** The timetable, the bells and the classmates are the product, not the answers.

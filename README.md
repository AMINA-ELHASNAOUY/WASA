# AI Study Room

A virtual study room for exam season. Three AI characters help you study, and a plant grows with your streak.

## The loop

1. **Plan:** the AI teacher plans a 25-minute session.
2. **Focus:** a 25-minute pomodoro. Finishing it gives you 1 water.
3. **Quiz:** the top student (AI) asks 5 questions. Each correct answer gives 1 sun.
4. **Teach:** the struggling classmate (AI) asks you to explain photosynthesis. You need a clear explanation (score 70 or more) to continue. This is the Feynman technique: teaching is how you find what you don't understand.
5. **Break:** a 5-minute break. Water or give sun to your plant. Each care action restores health.

**Streaks:** study on consecutive days to build your streak. Every 3rd day in a row gives a water bonus. Missing a day costs the plant health.

## Run it on a Mac

1. Install Node 22.9 or newer (`node --version`). If it's missing: `brew install node`.
2. From the project folder:
   ```bash
   cd ~/Desktop/Hackathon/ai-study-room
   npm test          # should show pass 12
   npm start         # open http://localhost:3000
   ```
3. For the live demo, use short timers:
   ```bash
   FAST_TIMER=1 npm start
   ```
   Then in another terminal: `npm run demo`.

## AI mode (optional)

Add an Anthropic API key to `.env` (copy `.env.example`, never commit it). Without a key, the characters use scripted lines, so the demo always works.

## Project layout

```
lib/characters.js   the three AI characters and scripted fallback lines
lib/quiz.js         quiz bank for photosynthesis (answers stay on the server)
lib/rubric.js       Feynman rubric: checks the explanation covers the key points
lib/session.js      study loop, pomodoro durations, streak and plant rules
server.js           API and static page
public/             chat room page (index.html, app.js, style.css)
scripts/demo.js     runs the full loop for the live demo
test/               node:test suites
```

---

Original WASA repo README (from the first commit, kept for the team):

# WASA
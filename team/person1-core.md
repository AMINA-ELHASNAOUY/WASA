# Person 1: Core app (branch `core`)

**You own:** `lib/session.js`, `server.js`, `public/index.html`, `public/app.js`, `scripts/demo.js`, `test/session.test.js`, `test/server.test.js`

**Your tasks**
- Keep the study loop working: plan → focus → quiz → teach → break → focus.
- Keep the plant rules working: water from focus, sun from quiz, growth from teaching, streak bonus every 3rd day.
- Before the demo, run `FAST_TIMER=1 npm start` and walk through one full loop in the browser.
- Run `npm run demo` and check that every step prints.

**Done when:** `npm test` passes and the browser loop runs with `FAST_TIMER=1`.

# 06 · Buffer Stack
Buffer-as-Health Stack

## Run

Use Node 22.12+ and run `npm ci`, `npm test`, and `npm run dev`. For the installable offline version, run `npm run build` and `npm run preview`.

Plan a move on the board. The eye opens the full forecast. The arrow button resolves the move and saves it locally. The book opens the quick guide. The menu includes the full rules, session history, saved position and restart.

## Interface

The planner in `src/play.js` selects complete actions from `legalActions`. The interface uses `simulateAction` for previews and commits that same result. The existing save key, rules and offline update flow are preserved. The fonts and icons are bundled locally. See `public/NOTICE.txt` for licenses.

## In Good Order campaign study

[Read the second 10,000-campaign study](sim/REPORT.md) or [inspect the rules and reproduce the study](sim/README.md). The command-line simulator runs independently of the browser game. Use `npm run trials` to regenerate the paired campaigns and `node sim/replay.js 54004 5` to inspect an adaptive retreat.

# MyFElix

An interactive FE Civil exam prep app in the spirit of a question-bank trainer: practice with instant worked
solutions, timed exam blocks at the real pace (110 questions in 5 h 20 min ≈ 2:55 per question), and progress
tracking by subtopic.

## Features

- **Practice mode**: answer, check, and read the worked solution with an FE Reference Handbook pointer.
- **Timed exam mode**: countdown, question navigator, flags, review and score at the end.
- **Fresh numbers**: numeric questions are parameterized, so every attempt gets new values. You learn the method, not the answer.
- **Progress**: accuracy and average time per subtopic, daily activity, error log with "redo mistakes".
- **Smart sets**: all, unseen, weakest subtopics first, or only your open mistakes.
- Works on desktop and phone, light and dark mode. Keyboard: 1–4 to answer, Enter to check/continue, ← → to move, F to flag.

Progress is stored in the browser's localStorage, on the device you use.

## Content

419 original question templates covering all 14 NCEES FE Civil knowledge areas, written in FE style (not copied from NCEES or any prep provider). Most templates are parameterized, so every attempt can draw fresh numbers.

| Knowledge area | Questions |
| --- | --- |
| Mathematics and Statistics | 20 |
| Ethics and Professional Practice | 15 |
| Engineering Economics | 18 |
| Statics | 60 |
| Dynamics | 20 |
| Mechanics of Materials | 61 |
| Materials | 18 |
| Fluid Mechanics | 20 |
| Surveying | 24 |
| Water Resources and Environmental | 28 |
| Structural Engineering | 24 |
| Geotechnical Engineering | 67 |
| Transportation Engineering | 23 |
| Construction Engineering | 21 |

## Question format

Questions live in `src/data/questions/*.json`. Coverage was checked against the NCEES FE Civil subtopics and an analysis of problem types in free practice sets; all question text, numbers and figures are original. A numeric question looks like this:

```json
{
  "id": "ST04", "topic": "statics", "sub": "Equilibrium", "diff": 1,
  "params": { "P": [10, 40, 2], "L": [20, 40, 2], "a": [5, 15, 1] },
  "calc": { "RB": "P*a/L" },
  "stem": "... a load P = [[P]] kips acts [[a]] ft from A ...",
  "answer": "RB", "unit": "kips", "dec": 2,
  "wrong": ["P*(L-a)/L", "P/2", "P*a/(L-a)"],
  "solution": ["R_{B} = P·a/L = [[RB|2]] kips"],
  "ref": "Statics: equilibrium of rigid bodies"
}
```

- `params`: `[min, max, step]` ranges; `calc`: derived values; `where`: optional constraint.
- `[[expr|dec]]` inserts a computed value; `_{}` and `^{}` render subscripts and superscripts.
- `wrong`: distractors built from typical mistakes. Choices are sorted ascending, like on the exam.
- Conceptual questions use `choices` plus `correct` instead.
- Helpers: `sind`, `cosd`, `tand`, `atand`, `sqrt`, `log10`, `ln`, `exp`, `pi`, `round`, ...

Run `npm run validate` after editing questions: it renders 400 parameter sets per question and checks that
every instance has four distinct choices and exactly one correct answer.

## Develop

```bash
npm install
npm run dev       # local dev server
npm run validate  # check all questions
npm run build     # static build in dist/
```

## Install on iPad / iPhone

The app is deployed to GitHub Pages on every push to `main`
(`https://ifeelix95.github.io/MyFElix/`). Open that link in Safari, tap **Share → Add to Home Screen**,
and it runs full-screen like a native app, also offline.

## Android test build (.apk)

The `Build Android APK` workflow wraps the app with [Capacitor](https://capacitorjs.com/) and builds a
debug-signed APK on every push to `main` and attaches it to the GitHub release named after the version in `package.json`. Download it on the phone,
open it, and allow installing apps from that source when Android asks.

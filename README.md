# PyFarm

PyFarm is a browser game for learning beginner Python. Students write real Python in the editor and watch Pip follow their commands on a farm. Python runs locally through Pyodide.

The first topics are conversations with the Village Merchant. Students use `print()` to reply, store answers in variables, then join words with `+` to make full sentences. Later they move Pip one block at a time with `move(North)`, `move(East)`, `move(South)`, or `move(West)`, prepare soil with `plow()`, and collect wheat with `harvest()`.

## Learning path

Each topic has ten activities: three clickable tutorials, two guided coding tasks, and five independent challenges. Students complete them in order before moving on.

1. Chat with the Merchant: `print()`
2. Chat with Variables: choose an answer, store it, and print it
3. Make a Sentence Together: string concatenation with `+`
4. Move Like Turtle: `move()` and directions
5. Plow the Field: `plow()`
6. Harvest Wheat: `harvest()`
7. Words and Whole Numbers: `str` and `int`
8. Two Choices: `if` and `else`
9. Three Choices: `if`, `elif`, and `else`
10. Compare Values: `==`, `<`, `>`, `>=`, `!=`
11. Combine Questions: `and`, `or`, `not`
12. Repeat an Action: introduction to loops
13. Store a Row in a List: lists
14. Keep Going While Needed: `while`
15. Farm with For: `for`
16. Automate the Farm: combine the lessons to harvest a larger field

The initial farm is 5 × 5 blocks. Later activities expand it to 6 × 6, 7 × 7, and 8 × 8. The existing market and other farm APIs remain available for exploration, but the guided path stays with procedural Python.

## Development

```bash
npm install
npm test
npm run dev
npm run build
```

`npm test` runs engine checks and executes every activity solution through the Python bridge. `npm run dev` starts Vite at `http://127.0.0.1:5173`.

## GitHub Pages

The repo includes a GitHub Actions deployment workflow. In repository Settings → Pages, set the source to GitHub Actions. Pushing to `main` runs tests, builds the site, and deploys it.

## Classroom accounts

Teachers can import active Google Classroom courses, sync their rosters, and see each student's stage progress. Students sign in with their school Google account, choose a synced course, and resume their own farm. This needs a Firebase project; see [Classroom setup](CLASSROOM_SETUP.md). Without Firebase configuration, the existing guest game still works.

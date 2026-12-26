# PyFarm

PyFarm is a browser game for learning beginner Python. Students write real Python in the editor and watch Pip follow their commands on a farm. Python runs locally through Pyodide.

The first activity is a chat with the Village Merchant. Students reply to prompts about their name, age, and favorite crop using `print()`. Later they move Pip one block at a time with `move(North)`, `move(East)`, `move(South)`, or `move(West)`, prepare soil with `plow()`, collect wheat with `harvest()`, and count crops in a `basket` variable.

## Learning path

Each topic has five activities. Students complete them in order before moving on.

1. Chat with the Merchant: `print()`
2. Chat with Variables: choose an answer, store it, and print it
3. Move Like Turtle: `move()` and directions
4. Plow the Field: `plow()`
5. Harvest Wheat: `harvest()`
6. Words and Whole Numbers: `str` and `int`
7. Two Choices: `if` and `else`
8. Three Choices: `if`, `elif`, and `else`
9. Compare Values: `==`, `<`, `>`, `>=`, `!=`
10. Combine Questions: `and`, `or`, `not`
11. Repeat an Action: introduction to loops
12. Store a Row in a List: lists
13. Keep Going While Needed: `while`
14. Farm with For: `for`
15. Automate the Farm: combine the lessons to harvest a larger field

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

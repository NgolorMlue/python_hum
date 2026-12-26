# PyFarm — AI Farmer Python Simulator

**PyFarm** is a beginner-friendly, **Hour of Code / CodeMonkey–style** Three.js 3D farming game that teaches Python fundamentals stage by stage, powered by real **CPython 3.12 running locally via Pyodide WebAssembly** inside your browser.

Program **Pip**, a floating **AI Farmer Robot** wearing a woven straw sunhat, glowing cyan visor eyes, hover thruster ring, and floating crop basket, to run your own homestead:
- **Chat with the Village Merchant** at `(1, 0)` using `print()`
- **Pack crops into baskets** with variables and learn `str`, `int`, `float`, and `bool`
- **Buy seeds & sell crops** (`buy_seed()`, `sell()`, `sell_all()`, `num_seeds()`, `get_price()`) or browse the **Market** tab (including Homestead Upgrades)
- **Chop trees** in the NW Forest for **Wood** (stumps regrow!)
- **Fetch water** from the sparkling East River pier
- **Plow & farm crops** (Wheat, Carrots, Giant Mega-Pumpkins, Sunflowers) and upgrade Camp from Tent → Log Cabin → Stone Farmhouse → Grand Homestead
- **Free 3D Camera**: drag to pan across the land, right-drag (or switch to `Orbit`) to orbit 360°, scroll to zoom, `WASD`/Arrow keys (outside editor), rotating N/E/S/W compass, and `Reset`
- **Guided 4-Step Starting Tutorial**, clickable **stage command chips**, **auto-reset on every Run**, **sequential stage locking** so every student moves together, and a quiet **Teacher Mode** unlock toggle in `Levels`

## 12 Topics × 5 Stages (60 Progressive Stages)

### Tier 1 · Easy Start (Young Coders)
1. Chat with the Merchant (`print()` — pure Merchant conversation)
2. Pack Crops in Baskets (Variables & `harvest()`)
3. Data Types & Market Receipts (`str`, `int`, `float`, `bool`, `type()`, `buy_seed()`, `sell()`)
4. Farm Math (`+`, `-`, `*`, `+=`), Wood & River Water

### Tier 2 · Smart Decisions & Loops
5. Smart Decisions (`if` / `elif` / `else`, `till()`, `plant()`, `sell_all()`)
6. `while` Loops & Building a 3D Log Cabin (`upgrade_camp()`)
7. `for` Loops & Carrot Rows
8. Nested Loops & Full 2D Valley Sweep

### Tier 3 · Self-Sustaining AI Farmer
9. Functions (`def`, parameters, `return`) & AI Skills
10. Lists (`[]`) & Giant Mega-Pumpkins
11. Dictionaries (`{}`) & Sunflower `measure()` Power
12. Capstone: Self-Sustaining AI Farmer!

## Development

```bash
npm install
npm run dev      # Starts Vite dev server with COOP/COEP headers for SharedArrayBuffer
npm test         # Runs unit & 60/60 live CPython curriculum tests
npm run build    # Builds static production bundle into dist/
```

## Deploying to GitHub Pages

PyFarm is a 100% client-side static site configured for GitHub Pages (`base: './'` + `.github/workflows/deploy.yml` + `public/coi-serviceworker.js` for live `SharedArrayBuffer` mode, with automatic fallback to `WASM Compat` mode).

1. Push to `main` (the GitHub Actions workflow runs `npm test` and `npm run build`, then deploys `dist/`).
2. In your repository on GitHub, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
   - Note: On a free GitHub account, GitHub Pages requires the repository to be **Public**.

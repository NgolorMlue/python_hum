import { Entities, Items } from '../game/constants.js';
import {
  getMaxNumber,
  getTypes,
  stdoutMatches,
  usesPattern,
} from './helpers.js';

export const TIER1_TOPICS = [
  // ================= TOPIC 1: print() — Pure Merchant Chat =================
  {
    id: 'topic-1',
    number: 1,
    tier: 'foundations',
    conceptBadge: 'print("Hello Merchant!")',
    title: 'Chat with the Merchant (print)',
    topic: 'Topic 1 · print()',
    summary: 'Use print() to say hello, ask about seeds, and chat with the Village Merchant!',
    guideHtml: `
      <p>The friendly <strong>Village Merchant</strong> is waiting right beside Pip at the striped stall!</p>
      <h3>Say something with <code>print()</code></h3>
      <p>Put words inside quotes <code>"..."</code> and Python shows them in the Console — and the Merchant waves and answers back!</p>
      <pre><code>print("Hello Merchant!")
print("What seeds do you sell?")
print("My coins:", 10)   # comma joins words &amp; numbers</code></pre>
      <p>Lines starting with <code>#</code> are notes. Python skips them!</p>
    `,
    activities: [
      {
        id: 't1-a1',
        stage: 'Stage 1',
        title: 'Say Hello to the Merchant',
        prompt: 'Press Run to send your first greeting to the Merchant!',
        commands: ['print("Hello Merchant!")'],
        victoryText: 'You chatted with the Merchant using your first Python line!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
        },
        starterCode: `# Stage 1.1: Say hello to the Merchant!
print("Hello Merchant!")
`,
        objectives: [
          {
            id: 't1-a1-print',
            label: 'Send 1 greeting with print()',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Just press the orange <strong>Run</strong> button to watch the Merchant wave back!',
        ],
        solutionCode: `print("Hello Merchant!")
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't1-a2',
        stage: 'Stage 2',
        title: 'Ask About Seeds',
        prompt: 'Print a second line asking the Merchant about seeds or prices!',
        commands: ['print("Hello Merchant!")', 'print("What seeds do you sell?")'],
        victoryText: 'Great question! Now the Merchant knows you want seeds.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
        },
        starterCode: `# Stage 1.2: Ask the Merchant about seeds!
print("Hello Merchant!")

# Click the command chip below or type your 2nd print() line:
`,
        objectives: [
          {
            id: 't1-a2-two',
            label: 'Print 2 messages',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 2,
              current: Math.min(2, ctx.stdoutCount),
              target: 2,
            }),
          },
          {
            id: 't1-a2-seed',
            label: 'Ask about seeds, price, shop, buy, or sell',
            check: (ctx) => {
              const ok = stdoutMatches(ctx, /seed|price|shop|sell|buy/i);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
        ],
        hints: [
          'Click the <code>print("What seeds do you sell?")</code> chip above the editor, then press <strong>Run</strong>!',
        ],
        solutionCode: `print("Hello Merchant!")
print("What seeds do you sell?")
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't1-a3',
        stage: 'Stage 3',
        title: 'Print Words & Numbers',
        prompt: 'Use a comma inside print() to show words and numbers on the same line!',
        commands: ['print("Hello Merchant!")', 'print("My coins:", 10)'],
        victoryText: 'Commas let print() mix words and numbers cleanly on one line!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
        },
        starterCode: `# Stage 1.3: Put a comma inside print() to join words & a number!
print("Hello Merchant!")

# Example: print("My coins:", 10)
`,
        objectives: [
          {
            id: 't1-a3-comma',
            label: 'Use a comma inside print(..., ...)',
            check: (ctx) => {
              const ok = usesPattern(ctx, /print\s*\([^)]*,[^)]*\)/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't1-a3-two',
            label: 'Print 2 lines total',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 2,
              current: Math.min(2, ctx.stdoutCount),
              target: 2,
            }),
          },
        ],
        hints: [
          'Add <code>print("My coins:", 10)</code> below line 2, then press <strong>Run</strong>.',
        ],
        solutionCode: `print("Hello Merchant!")
print("My coins:", 10)
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't1-a4',
        stage: 'Stage 4',
        title: 'Wake Up the Hidden Line',
        prompt: 'Remove the # in front of the greeting print() line so both messages send!',
        commands: ['print("Hello Merchant!")', 'print("Can I buy seeds?")'],
        victoryText: 'Awesome bug fix! Lines starting with # are comments Python skips.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
        },
        starterCode: `# Stage 1.4: Keep this top note, but remove # on line 4!

# print("Hello Merchant!")
print("Can I buy seeds?")
`,
        objectives: [
          {
            id: 't1-a4-comment',
            label: 'Keep a friendly # note comment',
            check: (ctx) => {
              const ok = /#/.test(ctx.code || '');
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't1-a4-prints',
            label: 'Print 2 messages',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 2,
              current: Math.min(2, ctx.stdoutCount),
              target: 2,
            }),
          },
        ],
        hints: [
          'Delete the <code># </code> right before <code>print("Hello Merchant!")</code> on line 3.',
        ],
        solutionCode: `# Friendly note kept!
print("Hello Merchant!")
print("Can I buy seeds?")
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't1-a5',
        stage: 'Stage 5',
        title: 'Full 3-Line Merchant Chat',
        prompt: 'Greet the Merchant, ask about seeds or crops, and say thank you (3 lines total)!',
        commands: [
          'print("Hello Merchant!")',
          'print("What seeds do you have?")',
          'print("Thank you!")',
        ],
        victoryText: 'Topic 1 Mastered! You can chat with the Merchant like a pro.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
        },
        starterCode: `# Stage 1.5: Write a 3-line chat with the Merchant!
# 1. Say hello
# 2. Ask about seeds or crops
# 3. Say thank you!

print("Hello Merchant!")
`,
        objectives: [
          {
            id: 't1-a5-print',
            label: 'Print 3 lines',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 3,
              current: Math.min(3, ctx.stdoutCount),
              target: 3,
            }),
          },
          {
            id: 't1-a5-seed',
            label: 'Mention seeds, crops, or prices',
            check: (ctx) => {
              const ok = stdoutMatches(ctx, /seed|crop|price|shop|sell|buy/i);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't1-a5-bye',
            label: 'Say thank you, please, or bye',
            check: (ctx) => {
              const ok = stdoutMatches(ctx, /thank|bye|please|great|awesome/i);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
        ],
        hints: [
          'Add <code>print("What seeds do you have?")</code> and <code>print("Thank you!")</code> below your greeting!',
        ],
        solutionCode: `print("Hello Merchant!")
print("What seeds do you have?")
print("Thank you!")
`,
        rewards: { items: { [Items.Coins]: 6, [Items.Wood]: 2 } },
      },
    ],
  },

  // ================= TOPIC 2: Variables — Pure Crop Baskets =================
  {
    id: 'topic-2',
    number: 2,
    tier: 'foundations',
    conceptBadge: 'wheat_basket = 0',
    title: 'Pack Crops in Baskets (Variables)',
    topic: 'Topic 2 · Variables',
    summary: 'Create labeled basket variables to count harvested Wheat and Wood!',
    guideHtml: `
      <p>A <strong>variable</strong> is a labeled basket where Python remembers a number or name.</p>
      <pre><code>wheat_basket = 0
harvest()
wheat_basket = wheat_basket + 1
print("Wheat:", wheat_basket)</code></pre>
      <p>The <code>=</code> sign puts what is on the right into the basket name on the left!</p>
    `,
    activities: [
      {
        id: 't2-a1',
        stage: 'Stage 1',
        title: 'Your First Wheat Basket',
        prompt: 'Pip stands right on ripe Wheat! Run to harvest it into wheat_basket and print the basket.',
        commands: ['wheat_basket = 0', 'harvest()', 'wheat_basket = wheat_basket + 1', 'print(wheat_basket)'],
        victoryText: 'You stored your very first crop inside a Python variable!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 1;
        },
        starterCode: `# Stage 2.1: A variable is a labeled basket!
wheat_basket = 0

harvest()
wheat_basket = wheat_basket + 1
print("Wheat in basket:", wheat_basket)
`,
        objectives: [
          {
            id: 't2-a1-vars',
            label: 'Create at least 1 variable',
            check: (ctx) => {
              const cnt = ctx.userMeta?.varCount ?? 0;
              return { done: cnt >= 1, current: Math.min(1, cnt), target: 1 };
            },
          },
          {
            id: 't2-a1-wheat',
            label: 'Harvest 1 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 1,
              current: Math.min(1, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 1,
            }),
          },
          {
            id: 't2-a1-print',
            label: 'Print your basket count',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to watch Pip harvest Wheat right underneath and put <code>1</code> in <code>wheat_basket</code>!',
        ],
        solutionCode: `wheat_basket = 0
harvest()
wheat_basket = wheat_basket + 1
print("Wheat in basket:", wheat_basket)
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't2-a2',
        stage: 'Stage 2',
        title: 'Pack 2 Wheat',
        prompt: 'Move North to the next Wheat, harvest it, add 1 to wheat_basket, and print the total!',
        commands: ['move(North)', 'harvest()', 'wheat_basket = wheat_basket + 1', 'print("Wheat:", wheat_basket)'],
        victoryText: 'Your basket grew from 1 to 2 — nice variable update!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 1;
        },
        starterCode: `# Stage 2.2: Harvest a 2nd Wheat into wheat_basket!
wheat_basket = 0

harvest()
wheat_basket = wheat_basket + 1

# Add move(North), harvest(), and wheat_basket = wheat_basket + 1:

print("Wheat in basket:", wheat_basket)
`,
        objectives: [
          {
            id: 't2-a2-wheat',
            label: 'Harvest 2 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 2,
              current: Math.min(2, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 2,
            }),
          },
          {
            id: 't2-a2-val',
            label: 'Make wheat_basket reach 2',
            check: (ctx) => {
              const n = getMaxNumber(ctx) ?? 0;
              return { done: n >= 2, current: Math.min(2, Math.floor(n)), target: 2 };
            },
          },
          {
            id: 't2-a2-print',
            label: 'Print the final total',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Put <code>move(North)</code>, <code>harvest()</code>, and <code>wheat_basket = wheat_basket + 1</code> above the <code>print()</code> line.',
        ],
        solutionCode: `wheat_basket = 0
harvest()
wheat_basket = wheat_basket + 1
move(North)
harvest()
wheat_basket = wheat_basket + 1
print("Wheat in basket:", wheat_basket)
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't2-a3',
        stage: 'Stage 3',
        title: 'Name Your Farmer + Basket',
        prompt: 'Create a farmer_name variable ("Pip") and wheat_basket, harvest 2 Wheat, and print both!',
        commands: ['farmer_name = "Pip"', 'wheat_basket = 0', 'move(North)', 'print(farmer_name, "packed:", wheat_basket)'],
        victoryText: 'Variables can hold words AND numbers!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 1;
        },
        starterCode: `# Stage 2.3: Add a name label variable!
# Create farmer_name = "Pip" below:
wheat_basket = 0

harvest()
wheat_basket = wheat_basket + 1
move(North)
harvest()
wheat_basket = wheat_basket + 1

print("Wheat packed:", wheat_basket)
`,
        objectives: [
          {
            id: 't2-a3-types',
            label: 'Create a name (str) and basket number (int)',
            check: (ctx) => {
              const t = getTypes(ctx);
              const cur = (t.str >= 1 ? 1 : 0) + (t.int >= 1 ? 1 : 0);
              return { done: cur === 2, current: cur, target: 2 };
            },
          },
          {
            id: 't2-a3-wheat',
            label: 'Harvest 2 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 2,
              current: Math.min(2, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 2,
            }),
          },
          {
            id: 't2-a3-print',
            label: 'Print your result',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Click <code>farmer_name = "Pip"</code> to add your text variable, then print both variables!',
        ],
        solutionCode: `farmer_name = "Pip"
wheat_basket = 0
harvest()
wheat_basket = wheat_basket + 1
move(North)
harvest()
wheat_basket = wheat_basket + 1
print(farmer_name, "packed:", wheat_basket)
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't2-a4',
        stage: 'Stage 4',
        title: 'Fix the Stuck Counter',
        prompt: 'Pip harvests 3 Wheat, yet wheat_basket stays stuck at 1! Fix the buggy lines so it reaches 3.',
        commands: ['wheat_basket = wheat_basket + 1'],
        victoryText: 'Bug squashed! Always add to the old basket instead of replacing it with 1.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 1;
        },
        starterCode: `# Stage 2.4: Fix wheat_basket = 1 so it adds instead of replacing!
wheat_basket = 0

harvest()
wheat_basket = 1

move(North)
harvest()
wheat_basket = 1   # Bug! Change to wheat_basket + 1

move(North)
harvest()
wheat_basket = 1   # Bug! Change to wheat_basket + 1

print("Total wheat:", wheat_basket)
`,
        objectives: [
          {
            id: 't2-a4-wheat',
            label: 'Harvest 3 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 3,
              current: Math.min(3, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 3,
            }),
          },
          {
            id: 't2-a4-val',
            label: 'Make wheat_basket reach 3',
            check: (ctx) => {
              const n = getMaxNumber(ctx) ?? 0;
              return { done: n >= 3, current: Math.min(3, Math.floor(n)), target: 3 };
            },
          },
          {
            id: 't2-a4-print',
            label: 'Print the fixed total',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Replace each <code>wheat_basket = 1</code> with <code>wheat_basket = wheat_basket + 1</code>.',
        ],
        solutionCode: `wheat_basket = 0
harvest()
wheat_basket = wheat_basket + 1
move(North)
harvest()
wheat_basket = wheat_basket + 1
move(North)
harvest()
wheat_basket = wheat_basket + 1
print("Total wheat:", wheat_basket)
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't2-a5',
        stage: 'Stage 5',
        title: 'Two Baskets: Wheat & Wood',
        prompt: 'Harvest 2 Wheat into wheat_basket, move North to chop a Tree into wood_basket, and print both!',
        commands: ['move(North)', 'harvest()', 'chop()', 'wood_basket = wood_basket + 3'],
        victoryText: 'Topic 2 Mastered! You packed two separate baskets like a true coder.',
        setup(engine) {
          engine.worker.x = 0;
          engine.worker.y = 1;
        },
        starterCode: `# Stage 2.5: Keep TWO baskets — Wheat and Wood!
wheat_basket = 0
wood_basket = 0

harvest()
wheat_basket = wheat_basket + 1

# Move North to (0, 2) for 2nd Wheat, then North to (0, 3) to chop()!

print("Wheat:", wheat_basket, "Wood:", wood_basket)
`,
        objectives: [
          {
            id: 't2-a5-vars',
            label: 'Keep at least 2 basket variables',
            check: (ctx) => {
              const cnt = ctx.userMeta?.varCount ?? 0;
              return { done: cnt >= 2, current: Math.min(2, cnt), target: 2 };
            },
          },
          {
            id: 't2-a5-wheat',
            label: 'Harvest 2 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 2,
              current: Math.min(2, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 2,
            }),
          },
          {
            id: 't2-a5-chop',
            label: 'Chop 1 Forest Tree',
            check: (ctx) => ({
              done: ctx.engine.stats.choppedCount >= 1,
              current: Math.min(1, ctx.engine.stats.choppedCount),
              target: 1,
            }),
          },
          {
            id: 't2-a5-print',
            label: 'Print both baskets',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'At <code>(0, 2)</code> call <code>harvest()</code> and add 1 to <code>wheat_basket</code>. At <code>(0, 3)</code> call <code>chop()</code> and add 3 to <code>wood_basket</code>!',
        ],
        solutionCode: `wheat_basket = 0
wood_basket = 0
harvest()
wheat_basket = wheat_basket + 1
move(North)
harvest()
wheat_basket = wheat_basket + 1
move(North)
chop()
wood_basket = wood_basket + 3
print("Wheat:", wheat_basket, "Wood:", wood_basket)
`,
        rewards: { items: { [Items.Coins]: 6, [Items.Wheat]: 2 } },
      },
    ],
  },

  // ================= TOPIC 3: Data Types & Market =================
  {
    id: 'topic-3',
    number: 3,
    tier: 'foundations',
    conceptBadge: 'str · int · float · bool',
    title: 'Data Types & Market Receipts',
    topic: 'Topic 3 · Data Types',
    summary: 'Learn str, int, float, and bool while selling Wheat and buying Carrot seeds!',
    guideHtml: `
      <p>The Market receipt uses Python’s <strong>4 main data types</strong>:</p>
      <ul>
        <li><code>str</code> — text in quotes, e.g. <code>"Wheat"</code></li>
        <li><code>int</code> — whole number, e.g. <code>2</code></li>
        <li><code>float</code> — decimal number, e.g. <code>2.0</code></li>
        <li><code>bool</code> — <code>True</code> or <code>False</code> (no quotes!)</li>
      </ul>
      <pre><code>crop = "Carrot"      # str
qty = 2              # int
price = 2.0          # float
shop_open = True     # bool
print(type(price))</code></pre>
    `,
    activities: [
      {
        id: 't3-a1',
        stage: 'Stage 1',
        title: 'Words (str) & Whole Numbers (int)',
        prompt: 'Create crop = "Wheat" (str) and amount = 2 (int), then sell 2 Wheat to the Merchant!',
        commands: ['crop = "Wheat"', 'amount = 2', 'sell(Items.Wheat, amount)'],
        victoryText: 'First sale complete! Text is str and whole numbers are int.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
          engine.inventory[Items.Wheat] = Math.max(engine.inventory[Items.Wheat], 2);
        },
        starterCode: `# Stage 3.1: str (text) and int (whole number)!
crop = "Wheat"
amount = 2

earned = sell(Items.Wheat, amount)
print("Sold", amount, crop, "for", earned, "Coins!")
`,
        objectives: [
          {
            id: 't3-a1-types',
            label: 'Create a str and an int variable',
            check: (ctx) => {
              const t = getTypes(ctx);
              const cur = (t.str >= 1 ? 1 : 0) + (t.int >= 1 ? 1 : 0);
              return { done: cur === 2, current: cur, target: 2 };
            },
          },
          {
            id: 't3-a1-sell',
            label: 'Sell 2 Wheat',
            check: (ctx) => ({
              done: (ctx.engine.stats.soldByItem[Items.Wheat] ?? 0) >= 2,
              current: Math.min(2, ctx.engine.stats.soldByItem[Items.Wheat] ?? 0),
              target: 2,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to sell 2 Wheat and earn Coins!',
        ],
        solutionCode: `crop = "Wheat"
amount = 2
earned = sell(Items.Wheat, amount)
print("Sold", amount, crop, "for", earned, "Coins!")
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't3-a2',
        stage: 'Stage 2',
        title: 'Decimals (float) & Buy 1 Seed',
        prompt: 'Create a decimal price = 2.0 (float), print type(price), and buy 1 Carrot seed!',
        commands: ['price = 2.0', 'print(type(price))', 'buy_seed(Entities.Carrot, 1)'],
        victoryText: 'Decimal numbers with a dot are called float in Python!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 6);
        },
        starterCode: `# Stage 3.2: Decimal numbers are called float!
price = 2.0
print(type(price))

# Now buy 1 Carrot seed:
`,
        objectives: [
          {
            id: 't3-a2-float',
            label: 'Create a float variable (e.g. 2.0)',
            check: (ctx) => {
              const ok = getTypes(ctx).float >= 1;
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't3-a2-type',
            label: 'Check its type with type()',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\btype\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't3-a2-buy',
            label: 'Buy 1 Carrot seed',
            check: (ctx) => ({
              done: ctx.engine.stats.boughtBySeed[Entities.Carrot] >= 1,
              current: Math.min(1, ctx.engine.stats.boughtBySeed[Entities.Carrot]),
              target: 1,
            }),
          },
        ],
        hints: [
          'Click <code>buy_seed(Entities.Carrot, 1)</code> to stock your first Carrot seed!',
        ],
        solutionCode: `price = 2.0
print(type(price))
buy_seed(Entities.Carrot, 1)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't3-a3',
        stage: 'Stage 3',
        title: 'True/False (bool) & All 4 Types',
        prompt: 'Add shop_open = True (bool) to complete all 4 types, print type() of each, and buy 2 Carrot seeds!',
        commands: ['shop_open = True', 'print(type(shop_open))', 'buy_seed(Entities.Carrot, 2)'],
        victoryText: 'You now know all 4 core Python types: str, int, float, and bool!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 8);
        },
        starterCode: `# Stage 3.3: Add a True/False bool variable!
crop = "Carrot"      # str
qty = 2              # int
price = 2.0          # float
# Add: shop_open = True

print(type(crop), type(qty), type(price))
buy_seed(Entities.Carrot, qty)
`,
        objectives: [
          {
            id: 't3-a3-types',
            label: 'Create all 4 types (str, int, float, bool)',
            check: (ctx) => {
              const t = getTypes(ctx);
              const have = (t.str >= 1 ? 1 : 0) + (t.int >= 1 ? 1 : 0) + (t.float >= 1 ? 1 : 0) + (t.bool >= 1 ? 1 : 0);
              return { done: have === 4, current: have, target: 4 };
            },
          },
          {
            id: 't3-a3-buy',
            label: 'Buy 2 Carrot seeds',
            check: (ctx) => ({
              done: ctx.engine.stats.boughtBySeed[Entities.Carrot] >= 2,
              current: Math.min(2, ctx.engine.stats.boughtBySeed[Entities.Carrot]),
              target: 2,
            }),
          },
        ],
        hints: [
          'Capitalize <code>True</code> with NO quotes: <code>shop_open = True</code>.',
        ],
        solutionCode: `crop = "Carrot"
qty = 2
price = 2.0
shop_open = True
print(type(crop), type(qty), type(price), type(shop_open))
buy_seed(Entities.Carrot, qty)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't3-a4',
        stage: 'Stage 4',
        title: 'Fix the Quoted Receipt',
        prompt: 'Remove quotes around "2" and "True" and change 2 to 2.0 so all 4 types are right, then buy 2 Carrot seeds!',
        commands: ['qty = 2', 'price = 2.0', 'is_open = True'],
        victoryText: 'Spot-on debugging! Quotes always turn numbers and booleans into text.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 8);
        },
        starterCode: `# Stage 3.4: Fix the wrong types on this receipt!
label = "Carrot"
qty = "2"           # Bug! Should be int: 2
price = 2           # Bug! Should be float: 2.0
is_open = "True"    # Bug! Should be bool: True

print(type(label), type(qty), type(price), type(is_open))
buy_seed(Entities.Carrot, 2)
`,
        objectives: [
          {
            id: 't3-a4-types',
            label: 'Fix all 4 data types (str, int, float, bool)',
            check: (ctx) => {
              const t = getTypes(ctx);
              const have = (t.str >= 1 ? 1 : 0) + (t.int >= 1 ? 1 : 0) + (t.float >= 1 ? 1 : 0) + (t.bool >= 1 ? 1 : 0);
              return { done: have === 4, current: have, target: 4 };
            },
          },
          {
            id: 't3-a4-buy',
            label: 'Buy 2 Carrot seeds',
            check: (ctx) => ({
              done: ctx.engine.stats.boughtBySeed[Entities.Carrot] >= 2,
              current: Math.min(2, ctx.engine.stats.boughtBySeed[Entities.Carrot]),
              target: 2,
            }),
          },
        ],
        hints: [
          'Change <code>"2"</code> → <code>2</code>, <code>2</code> → <code>2.0</code>, and <code>"True"</code> → <code>True</code>.',
        ],
        solutionCode: `label = "Carrot"
qty = 2
price = 2.0
is_open = True
print(type(label), type(qty), type(price), type(is_open))
buy_seed(Entities.Carrot, qty)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't3-a5',
        stage: 'Stage 5',
        title: 'Harvest, Receipt & Seed Restock',
        prompt: 'Harvest 2 Wheat, keep all 4 receipt types, sell 2 Wheat, and buy 3 Carrot seeds!',
        commands: ['harvest()', 'move(North)', 'sell(Items.Wheat, 2)', 'buy_seed(Entities.Carrot, 3)'],
        victoryText: 'Topic 3 Mastered! You harvested, traded, and built a real shop receipt.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 1;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 6);
        },
        starterCode: `# Stage 3.5: Harvest 2 Wheat, sell them, and buy 3 Carrot seeds!
crop_name = "Carrot"
buy_qty = 3
unit_price = 2.0
deal_ready = True

harvest()
# Move North to harvest a 2nd Wheat, then sell 2 Wheat and buy 3 Carrot seeds!
`,
        objectives: [
          {
            id: 't3-a5-wheat',
            label: 'Harvest 2 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 2,
              current: Math.min(2, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 2,
            }),
          },
          {
            id: 't3-a5-types',
            label: 'Keep all 4 data types',
            check: (ctx) => {
              const t = getTypes(ctx);
              const have = (t.str >= 1 ? 1 : 0) + (t.int >= 1 ? 1 : 0) + (t.float >= 1 ? 1 : 0) + (t.bool >= 1 ? 1 : 0);
              return { done: have === 4, current: have, target: 4 };
            },
          },
          {
            id: 't3-a5-sell',
            label: 'Sell 2 Wheat',
            check: (ctx) => ({
              done: (ctx.engine.stats.soldByItem[Items.Wheat] ?? 0) >= 2,
              current: Math.min(2, ctx.engine.stats.soldByItem[Items.Wheat] ?? 0),
              target: 2,
            }),
          },
          {
            id: 't3-a5-buy',
            label: 'Buy 3 Carrot seeds',
            check: (ctx) => ({
              done: ctx.engine.stats.boughtBySeed[Entities.Carrot] >= 3,
              current: Math.min(3, ctx.engine.stats.boughtBySeed[Entities.Carrot]),
              target: 3,
            }),
          },
        ],
        hints: [
          'Call <code>move(North)</code>, <code>harvest()</code>, <code>sell(Items.Wheat, 2)</code>, then <code>buy_seed(Entities.Carrot, buy_qty)</code>.',
        ],
        solutionCode: `crop_name = "Carrot"
buy_qty = 3
unit_price = 2.0
deal_ready = True
harvest()
move(North)
harvest()
sell(Items.Wheat, 2)
buy_seed(Entities.Carrot, buy_qty)
print("Restocked Carrot seeds:", num_seeds(Entities.Carrot))
`,
        rewards: { items: { [Items.Coins]: 8, [Items.Water]: 3 }, seeds: { [Entities.Carrot]: 2 } },
      },
    ],
  },

  // ================= TOPIC 4: Math, Wood & Water =================
  {
    id: 'topic-4',
    number: 4,
    tier: 'foundations',
    conceptBadge: '+  -  *  +=',
    title: 'Farm Math, Wood & Water',
    topic: 'Topic 4 · Math & Gathering',
    summary: 'Use +, -, *, and += to plan profits, chop Forest trees, and scoop River water!',
    guideHtml: `
      <p>Python works like a fast calculator for your farm:</p>
      <pre><code>profit = get_price(Items.Carrot) - get_seed_price(Entities.Carrot)
bundle = get_seed_price(Entities.Carrot) * 3
water_bucket += 3   # quick shortcut for + 3!</code></pre>
      <p>Chop pine trees in the NW <strong>Forest</strong> for Wood, and scoop fresh Water at the blue <strong>East River</strong>!</p>
    `,
    activities: [
      {
        id: 't4-a1',
        stage: 'Stage 1',
        title: 'Add Wood (+) & Chop 1 Tree',
        prompt: 'Pip is right under a pine Tree! Run to chop it (+3 Wood) and add with +.',
        commands: ['wood_basket = 0 + 3', 'chop()', 'print(wood_basket)'],
        victoryText: 'Timber! Addition (+) tracks your Wood haul cleanly.',
        setup(engine) {
          engine.worker.x = 0;
          engine.worker.y = 3;
        },
        starterCode: `# Stage 4.1: Addition (+) and chopping your first Tree!
chop()
wood_basket = 0 + 3
print("Wood in basket:", wood_basket)
`,
        objectives: [
          {
            id: 't4-a1-add',
            label: 'Use addition (+)',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\+/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't4-a1-chop',
            label: 'Chop 1 Forest Tree',
            check: (ctx) => ({
              done: ctx.engine.stats.choppedCount >= 1,
              current: Math.min(1, ctx.engine.stats.choppedCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to watch Pip chop the pine tree at <code>(0, 3)</code>!',
        ],
        solutionCode: `chop()
wood_basket = 0 + 3
print("Wood in basket:", wood_basket)
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't4-a2',
        stage: 'Stage 2',
        title: 'Subtract Profit (-) & Chop 2 Trees',
        prompt: 'Subtract seed cost from sell price using -, print the profit, and chop 2 Forest trees!',
        commands: ['profit = sell_price - seed_cost', 'move(North)', 'chop()'],
        victoryText: 'Smart math! Every Carrot earns 4 Coins profit.',
        setup(engine) {
          engine.worker.x = 0;
          engine.worker.y = 3;
        },
        starterCode: `# Stage 4.2: Find profit with subtraction (-) and gather 6 Wood!
seed_cost = get_seed_price(Entities.Carrot)
sell_price = get_price(Items.Carrot)
profit = sell_price - seed_cost
print("Carrot profit:", profit)

chop()
# Move North to (0, 4) and chop() the 2nd Tree!
`,
        objectives: [
          {
            id: 't4-a2-sub',
            label: 'Use subtraction (-)',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\-/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't4-a2-wood',
            label: 'Gather 6 Wood from 2 Trees',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wood] >= 6,
              current: Math.min(6, ctx.engine.stats.harvestedByItem[Items.Wood]),
              target: 6,
            }),
          },
        ],
        hints: [
          'Add <code>move(North)</code> and <code>chop()</code> below line 7.',
        ],
        solutionCode: `seed_cost = get_seed_price(Entities.Carrot)
sell_price = get_price(Items.Carrot)
profit = sell_price - seed_cost
print("Carrot profit:", profit)
chop()
move(North)
chop()
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't4-a3',
        stage: 'Stage 3',
        title: 'Multiply (*) a Seed Bundle',
        prompt: 'Multiply the Carrot seed price by 3 using *, print total_cost, and buy 3 Carrot seeds!',
        commands: ['total_cost = get_seed_price(Entities.Carrot) * 3', 'buy_seed(Entities.Carrot, 3)'],
        victoryText: 'Multiplication (*) helps you budget before buying in bulk!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 8);
        },
        starterCode: `# Stage 4.3: Multiply cost by 3 using *!
seed_cost = get_seed_price(Entities.Carrot)
total_cost = seed_cost * 3
print("3 seeds cost:", total_cost)

# Now buy 3 Carrot seeds:
`,
        objectives: [
          {
            id: 't4-a3-mul',
            label: 'Use multiplication (*)',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\*/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't4-a3-buy',
            label: 'Buy 3 Carrot seeds',
            check: (ctx) => ({
              done: ctx.engine.stats.boughtBySeed[Entities.Carrot] >= 3,
              current: Math.min(3, ctx.engine.stats.boughtBySeed[Entities.Carrot]),
              target: 3,
            }),
          },
        ],
        hints: [
          'Click <code>buy_seed(Entities.Carrot, 3)</code> below the <code>print()</code> line!',
        ],
        solutionCode: `seed_cost = get_seed_price(Entities.Carrot)
total_cost = seed_cost * 3
print("3 seeds cost:", total_cost)
buy_seed(Entities.Carrot, 3)
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't4-a4',
        stage: 'Stage 4',
        title: 'Quick Add (+=) & River Water',
        prompt: 'Pip stands right beside the blue River! Fetch water twice and use += to tally water_bucket.',
        commands: ['fetch_water()', 'water_bucket += 3', 'print(water_bucket)'],
        victoryText: '+= is a clean shortcut that saves lots of typing!',
        setup(engine) {
          engine.worker.x = 3;
          engine.worker.y = 2;
        },
        starterCode: `# Stage 4.4: Use the += shortcut beside the East River!
water_bucket = 0

fetch_water()
water_bucket += 3

# Fetch water a 2nd time and add water_bucket += 3!

print("Water fetched:", water_bucket)
`,
        objectives: [
          {
            id: 't4-a4-peq',
            label: 'Use the += shortcut',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\+=/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't4-a4-water',
            label: 'Fetch River Water 2 times',
            check: (ctx) => ({
              done: ctx.engine.stats.waterFetchedCount >= 2,
              current: Math.min(2, ctx.engine.stats.waterFetchedCount),
              target: 2,
            }),
          },
        ],
        hints: [
          'Add <code>fetch_water()</code> and <code>water_bucket += 3</code> below line 5.',
        ],
        solutionCode: `water_bucket = 0
fetch_water()
water_bucket += 3
fetch_water()
water_bucket += 3
print("Water fetched:", water_bucket)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't4-a5',
        stage: 'Stage 5',
        title: 'Profit Math, Wood & River Run',
        prompt: 'Calculate total profit for 3 Carrots (- and *), chop 2 Trees (6 Wood), and fly East to fetch River Water!',
        commands: ['move(North)', 'move(East)', 'chop()', 'fetch_water()'],
        victoryText: 'Tier 1 Complete! Your AI Farmer knows print, variables, types, math, Wood, and Water!',
        setup(engine) {
          engine.worker.x = 0;
          engine.worker.y = 3;
        },
        starterCode: `# Stage 4.5: Math + Wood + River Water Run!
cost = get_seed_price(Entities.Carrot)
price = get_price(Items.Carrot)
profit_each = price - cost
total_profit = profit_each * 3
print("3 Carrots profit:", total_profit)

chop()
move(North)
chop()

# Fly East to the River and call fetch_water():
`,
        objectives: [
          {
            id: 't4-a5-math',
            label: 'Use both - and * math operators',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\-/) && usesPattern(ctx, /\*/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't4-a5-wood',
            label: 'Gather 6 Wood from 2 Trees',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wood] >= 6,
              current: Math.min(6, ctx.engine.stats.harvestedByItem[Items.Wood]),
              target: 6,
            }),
          },
          {
            id: 't4-a5-water',
            label: 'Fetch Water from the East River',
            check: (ctx) => ({
              done: ctx.engine.stats.waterFetchedCount >= 1,
              current: Math.min(1, ctx.engine.stats.waterFetchedCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Move <code>East</code> 4 times (or use <code>while get_pos_x() &lt; get_world_size() - 1: move(East)</code>) to reach the River, then call <code>fetch_water()</code>!',
        ],
        solutionCode: `cost = get_seed_price(Entities.Carrot)
price = get_price(Items.Carrot)
profit_each = price - cost
total_profit = profit_each * 3
print("3 Carrots profit:", total_profit)
chop()
move(North)
chop()
while get_pos_x() < get_world_size() - 1:
    move(East)
fetch_water()
`,
        rewards: { items: { [Items.Coins]: 8, [Items.Water]: 3 }, seeds: { [Entities.Carrot]: 2 } },
      },
    ],
  },
];

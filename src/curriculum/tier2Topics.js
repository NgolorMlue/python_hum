import { Entities, Items } from '../game/constants.js';
import { usesPattern } from './helpers.js';

export const TIER2_TOPICS = [
  // ================= TOPIC 5: Conditionals (if / elif / else) =================
  {
    id: 'topic-5',
    number: 5,
    tier: 'control',
    conceptBadge: 'if  ·  elif  ·  else',
    title: 'Smart Decisions (if / elif / else)',
    topic: 'Topic 5 · Conditionals',
    summary: 'Teach Pip to check each tile, protect Camp & Market, plow Soil, and plant Carrots!',
    guideHtml: `
      <p>Your AI Farmer can check what is under its feet and pick the best action with <code>if</code>, <code>elif</code>, and <code>else</code>:</p>
      <pre><code>if is_near_water():
    fetch_water()
elif get_entity_type() == Entities.Tree and can_harvest():
    chop()
elif can_harvest():
    harvest()
else:
    print("Growing or home base!")</code></pre>
      <p>Only call <code>till()</code> on <code>Grounds.Grassland</code> — never on Camp, Market, Forest, or River!</p>
    `,
    activities: [
      {
        id: 't5-a1',
        stage: 'Stage 1',
        title: 'Check Before Harvesting',
        prompt: 'Pip stands right on ripe Wheat! Use if can_harvest(): to harvest it.',
        commands: ['if can_harvest():', '    harvest()'],
        victoryText: 'Smart check! Pip only harvests when a crop is ready.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 1;
        },
        starterCode: `# Stage 5.1: Only harvest if the crop is ripe!
if can_harvest():
    harvest()
`,
        objectives: [
          {
            id: 't5-a1-if',
            label: 'Use an if check',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bif\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't5-a1-wheat',
            label: 'Harvest 1 ripe Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 1,
              current: Math.min(1, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 1,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to watch <code>if can_harvest():</code> harvest the golden Wheat!',
        ],
        solutionCode: `if can_harvest():
    harvest()
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't5-a2',
        stage: 'Stage 2',
        title: 'Guard Your Seed Pouch',
        prompt: 'Check num_seeds(Entities.Carrot) > 0 with if / else before planting 2 Carrots at (2, 0) and (2, 1)!',
        commands: ['if num_seeds(Entities.Carrot) > 0:', '    plant(Entities.Carrot)', 'else:', 'till()'],
        victoryText: 'Safe planting! Checking seeds first avoids wasted moves.',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
          engine.seeds[Entities.Carrot] = Math.max(engine.seeds[Entities.Carrot], 2);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 3);
        },
        starterCode: `# Stage 5.2: Check seeds with if / else before planting!
if can_harvest():
    harvest()
if get_ground_type() == Grounds.Grassland:
    till()
if num_seeds(Entities.Carrot) > 0:
    plant(Entities.Carrot)
    water()
else:
    print("Out of seeds!")

# Move North to (2, 1) and plant a 2nd Carrot the same way!
`,
        objectives: [
          {
            id: 't5-a2-cond',
            label: 'Use if and else',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bif\b/) && usesPattern(ctx, /\belse\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't5-a2-plant',
            label: 'Plow Soil and plant 2 Carrots',
            check: (ctx) => {
              const cur = Math.min(2, ctx.engine.stats.tilledCount) + Math.min(2, ctx.engine.stats.plantedByEntity[Entities.Carrot]);
              return { done: cur >= 4, current: cur, target: 4 };
            },
          },
        ],
        hints: [
          'After planting at <code>(2, 0)</code>, add <code>move(North)</code> and repeat the harvest → till → if/else seed check!',
        ],
        solutionCode: `for i in range(2):
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_seeds(Entities.Carrot) > 0:
        plant(Entities.Carrot)
        water()
    else:
        print("Out of seeds!")
    move(North)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't5-a3',
        stage: 'Stage 3',
        title: 'Protect the Market Tile!',
        prompt: 'Guard till() with if get_ground_type() == Grounds.Grassland: so Pip never plows the Market, and plant 2 Carrots!',
        commands: ['if get_ground_type() == Grounds.Grassland:', '    till()', '    plant(Entities.Carrot)'],
        victoryText: 'Market protected! Guarding tiles keeps your town safe.',
        setup(engine) {
          engine.seeds[Entities.Carrot] = Math.max(engine.seeds[Entities.Carrot], 2);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 3);
        },
        starterCode: `# Stage 5.3: Don't plow the Market stall at (1, 0)!
move(East)   # Market (1, 0) — protected!
till()       # Bug! Guard this with if get_ground_type() == Grounds.Grassland:
plant(Entities.Carrot)

move(East)   # Farmland (2, 0)
harvest()
till()
plant(Entities.Carrot)

move(North)  # Farmland (2, 1)
harvest()
till()
plant(Entities.Carrot)
`,
        objectives: [
          {
            id: 't5-a3-guard',
            label: 'Check get_ground_type() == Grounds.Grassland with if',
            check: (ctx) => {
              const ok = usesPattern(ctx, /if\s+get_ground_type\s*\(\s*\)\s*==\s*Grounds\.Grassland/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't5-a3-plant',
            label: 'Plant 2 Carrots on plowed farmland',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Carrot] >= 2,
              current: Math.min(2, ctx.engine.stats.plantedByEntity[Entities.Carrot]),
              target: 2,
            }),
          },
        ],
        hints: [
          'Only plow & plant when <code>if get_ground_type() == Grounds.Grassland:</code> is True!',
        ],
        solutionCode: `for step in range(3):
    if step == 0:
        move(East)
    elif step == 1:
        move(East)
    else:
        move(North)
    if get_ground_type() == Grounds.Grassland:
        if can_harvest():
            harvest()
        till()
        plant(Entities.Carrot)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't5-a4',
        stage: 'Stage 4',
        title: 'Choose: Harvest, Chop, or Wait',
        prompt: 'Walk North along (0, 1)–(0, 3) using if, elif, AND else to harvest 2 Wheat and chop 1 Tree!',
        commands: ['if get_entity_type() == Entities.Tree and can_harvest():', 'elif can_harvest():', 'else:'],
        victoryText: 'Nice decision chain! Pip handled Wheat and Trees effortlessly.',
        starterCode: `# Stage 5.4: Combine if, elif, and else on x = 0!
for step in range(3):
    move(North)
    # Use if (Tree -> chop), elif (can_harvest -> harvest), else (print)
`,
        objectives: [
          {
            id: 't5-a4-chain',
            label: 'Use if, elif, and else together',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bif\b/) && usesPattern(ctx, /\belif\b/) && usesPattern(ctx, /\belse\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't5-a4-wheat',
            label: 'Harvest 2 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 2,
              current: Math.min(2, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 2,
            }),
          },
          {
            id: 't5-a4-chop',
            label: 'Chop 1 Forest Tree',
            check: (ctx) => ({
              done: ctx.engine.stats.choppedCount >= 1,
              current: Math.min(1, ctx.engine.stats.choppedCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Check <code>Entities.Tree</code> first with <code>if</code> so trees get chopped instead of harvested with the Wheat branch!',
        ],
        solutionCode: `for step in range(3):
    move(North)
    if get_entity_type() == Entities.Tree and can_harvest():
        chop()
    elif can_harvest():
        harvest()
    else:
        print("Waiting!")
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't5-a5',
        stage: 'Stage 5',
        title: 'Smart Carrot Planter & Sale',
        prompt: 'Use if / elif / else to plow 2 Soil, plant & water 2 Carrots, and call sell_all()!',
        commands: ['sell_all()', 'buy_seed(Entities.Carrot, 1)', 'water()'],
        victoryText: 'Topic 5 Mastered! Pip can now make smart decisions on every tile.',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
          engine.seeds[Entities.Carrot] = Math.max(engine.seeds[Entities.Carrot], 2);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 3);
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 8);
        },
        starterCode: `# Stage 5.5: Smart planter using if / elif / else + sell_all()!
for step in range(2):
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_seeds(Entities.Carrot) > 0:
        plant(Entities.Carrot)
        water()
    elif num_items(Items.Coins) >= get_seed_price(Entities.Carrot):
        buy_seed(Entities.Carrot, 1)
    else:
        print("Need seeds or coins!")
    move(North)

# Call sell_all() at the end!
`,
        objectives: [
          {
            id: 't5-a5-cond',
            label: 'Use if, elif, and else',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bif\b/) && usesPattern(ctx, /\belif\b/) && usesPattern(ctx, /\belse\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't5-a5-plant',
            label: 'Plow Soil and plant 2 Carrots',
            check: (ctx) => {
              const cur = Math.min(2, ctx.engine.stats.tilledCount) + Math.min(2, ctx.engine.stats.plantedByEntity[Entities.Carrot]);
              return { done: cur >= 4, current: cur, target: 4 };
            },
          },
          {
            id: 't5-a5-sell',
            label: 'Sell harvested crops with sell() or sell_all()',
            check: (ctx) => ({
              done: ctx.engine.stats.cropsSold >= 1,
              current: Math.min(1, ctx.engine.stats.cropsSold),
              target: 1,
            }),
          },
        ],
        hints: [
          'Click <code>sell_all()</code> at the end to sell every Wheat in your basket!',
        ],
        solutionCode: `for step in range(2):
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_seeds(Entities.Carrot) > 0:
        plant(Entities.Carrot)
        water()
    elif num_items(Items.Coins) >= get_seed_price(Entities.Carrot):
        buy_seed(Entities.Carrot, 1)
    else:
        print("Out of seeds!")
    move(North)
sell_all()
`,
        rewards: { items: { [Items.Coins]: 10, [Items.Wood]: 4, [Items.Water]: 3 } },
      },
    ],
  },

  // ================= TOPIC 6: while Loops & Log Cabin =================
  {
    id: 'topic-6',
    number: 6,
    tier: 'control',
    conceptBadge: 'while steps < 3:',
    title: 'while Loops & Log Cabin',
    topic: 'Topic 6 · while Loops',
    summary: 'Repeat chores while a condition is True, stock up seeds, and build a 3D Log Cabin!',
    guideHtml: `
      <p>A <code>while</code> loop repeats an indented block as long as its condition stays <code>True</code>:</p>
      <pre><code>steps = 0
while steps < 3:
    harvest()
    move(North)
    steps += 1   # Always update your counter!</code></pre>
      <p>With <strong>6 Wood, 12 Coins, and 3 Water</strong>, call <code>upgrade_camp()</code> to build your cozy <strong>3D Log Cabin</strong>!</p>
    `,
    activities: [
      {
        id: 't6-a1',
        stage: 'Stage 1',
        title: 'Harvest a Row With while',
        prompt: 'Pip stands on ripe Wheat (1, 1)! Run the while loop to harvest 3 Wheat heading North.',
        commands: ['while steps < 3:', '    harvest()', '    move(North)', '    steps += 1'],
        victoryText: 'One short while loop harvested 3 tiles automatically!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 1;
        },
        starterCode: `# Stage 6.1: Repeat 3 times with a while loop!
steps = 0
while steps < 3:
    harvest()
    move(North)
    steps += 1
`,
        objectives: [
          {
            id: 't6-a1-while',
            label: 'Use a while loop',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bwhile\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't6-a1-wheat',
            label: 'Harvest 3 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 3,
              current: Math.min(3, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 3,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to watch <code>steps</code> count 0 → 1 → 2 and stop cleanly!',
        ],
        solutionCode: `steps = 0
while steps < 3:
    harvest()
    move(North)
    steps += 1
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't6-a2',
        stage: 'Stage 2',
        title: 'Fly Until You Reach the River',
        prompt: 'Use while not is_near_water(): to harvest Wheat heading East, then call fetch_water()!',
        commands: ['while not is_near_water():', '    harvest()', '    move(East)', 'fetch_water()'],
        victoryText: 'Sensor-powered looping! Pip stopped right beside the sparkling River.',
        setup(engine) {
          engine.worker.x = 0;
          engine.worker.y = 1;
        },
        starterCode: `# Stage 6.2: Loop until Pip reaches the blue River!
# Write while not is_near_water():
#   if can_harvest(): harvest()
#   move(East)
# Then call fetch_water()!
`,
        objectives: [
          {
            id: 't6-a2-while',
            label: 'Use while with is_near_water()',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bwhile\b/) && usesPattern(ctx, /is_near_water\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't6-a2-wheat',
            label: 'Harvest 2+ Wheat on the way East',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 2,
              current: Math.min(2, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 2,
            }),
          },
          {
            id: 't6-a2-water',
            label: 'Fetch River Water when you arrive',
            check: (ctx) => ({
              done: ctx.engine.stats.waterFetchedCount >= 1,
              current: Math.min(1, ctx.engine.stats.waterFetchedCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Put <code>fetch_water()</code> back at the left edge (not indented) so it runs after arriving at the River!',
        ],
        solutionCode: `while not is_near_water():
    if can_harvest():
        harvest()
    move(East)
fetch_water()
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't6-a3',
        stage: 'Stage 3',
        title: 'Fix the Too-Short Loop',
        prompt: 'The while loop stops after 1 Wheat instead of 3! Change count < 1 so Pip harvests all 3.',
        commands: ['while count < 3:'],
        victoryText: 'Easy fix! Loop conditions control exactly how long Pip works.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 1;
        },
        starterCode: `# Stage 6.3: Only 1 Wheat gets harvested!
count = 0
while count < 1:    # Bug! Change 1 to 3
    if can_harvest():
        harvest()
    move(North)
    count += 1
`,
        objectives: [
          {
            id: 't6-a3-while',
            label: 'Use a while loop',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bwhile\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't6-a3-wheat',
            label: 'Harvest 3 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 3,
              current: Math.min(3, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 3,
            }),
          },
        ],
        hints: [
          'Change <code>while count &lt; 1:</code> to <code>while count &lt; 3:</code>!',
        ],
        solutionCode: `count = 0
while count < 3:
    if can_harvest():
        harvest()
    move(North)
    count += 1
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't6-a4',
        stage: 'Stage 4',
        title: 'Auto-Restock 4 Carrot Seeds',
        prompt: 'Use while num_seeds(Entities.Carrot) < 4: to buy 1 Carrot seed each loop until you have 4!',
        commands: ['while num_seeds(Entities.Carrot) < 4:', '    buy_seed(Entities.Carrot, 1)', 'print(num_seeds(Entities.Carrot))'],
        victoryText: 'Your AI Farmer just learned automatic seed restocking!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 10);
          engine.seeds[Entities.Carrot] = 0;
        },
        starterCode: `# Stage 6.4: Restock Carrot seeds with a while loop!
# Loop while num_seeds(Entities.Carrot) < 4 and buy_seed(Entities.Carrot, 1)
# Then print how many Carrot seeds you own!
`,
        objectives: [
          {
            id: 't6-a4-while',
            label: 'Use a while loop',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bwhile\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't6-a4-buy',
            label: 'Buy 4 Carrot seeds',
            check: (ctx) => ({
              done: ctx.engine.stats.boughtBySeed[Entities.Carrot] >= 4,
              current: Math.min(4, ctx.engine.stats.boughtBySeed[Entities.Carrot]),
              target: 4,
            }),
          },
          {
            id: 't6-a4-print',
            label: 'Print your final seed count',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Buying 1 seed each loop brings <code>num_seeds(Entities.Carrot)</code> from 0 up to 4.',
        ],
        solutionCode: `while num_seeds(Entities.Carrot) < 4 and num_items(Items.Coins) >= get_seed_price(Entities.Carrot):
    buy_seed(Entities.Carrot, 1)
print("Carrot seeds ready:", num_seeds(Entities.Carrot))
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't6-a5',
        stage: 'Stage 5',
        title: 'Build Your 3D Log Cabin!',
        prompt: 'Use a while loop to gather Wood & Wheat, sell_all(), and call upgrade_camp() to build your Log Cabin!',
        commands: ['while steps < 4:', 'sell_all()', 'upgrade_camp()'],
        victoryText: 'Topic 6 Mastered! Look at your brand-new cozy 3D Log Cabin!',
        setup(engine) {
          engine.inventory[Items.Wood] = Math.max(engine.inventory[Items.Wood], 3);
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 8);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 3);
        },
        starterCode: `# Stage 6.5: Build your Log Cabin! (6 Wood, 12 Coins, 3 Water)
steps = 0
while steps < 4:
    if get_entity_type() == Entities.Tree and can_harvest():
        chop()
    elif can_harvest():
        harvest()
    move(North)
    steps += 1

move(East)
if can_harvest():
    harvest()
move(South)
if can_harvest():
    harvest()
sell_all()
upgrade_camp()
`,
        objectives: [
          {
            id: 't6-a5-while',
            label: 'Use a while loop',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bwhile\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't6-a5-chop',
            label: 'Chop at least 1 Tree for Wood',
            check: (ctx) => ({
              done: ctx.engine.stats.choppedCount >= 1,
              current: Math.min(1, ctx.engine.stats.choppedCount),
              target: 1,
            }),
          },
          {
            id: 't6-a5-cabin',
            label: 'Upgrade Camp to Log Cabin (Lv 2+)!',
            check: (ctx) => ({
              done: ctx.engine.getCampLevel() >= 2,
              current: Math.min(2, ctx.engine.getCampLevel()),
              target: 2,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to gather Wood, sell Wheat, and upgrade the 3D Tent into a Log Cabin!',
        ],
        solutionCode: `steps = 0
while steps < 4:
    if get_entity_type() == Entities.Tree and can_harvest():
        chop()
    elif can_harvest():
        harvest()
    move(North)
    steps += 1
move(East)
harvest()
move(South)
harvest()
sell_all()
upgrade_camp()
`,
        rewards: { items: { [Items.Coins]: 10, [Items.Wood]: 4 } },
      },
    ],
  },

  // ================= TOPIC 7: for Loops & Neat Rows =================
  {
    id: 'topic-7',
    number: 7,
    tier: 'control',
    conceptBadge: 'for i in range(4):',
    title: 'for Loops & Carrot Rows',
    topic: 'Topic 7 · for Loops',
    summary: 'Repeat actions an exact number of times with for i in range() and plant neat columns!',
    guideHtml: `
      <p>Use <code>for i in range(n):</code> when you know <strong>exactly</strong> how many times to repeat:</p>
      <pre><code>for i in range(4):
    if get_ground_type() == Grounds.Grassland:
        till()
    plant(Entities.Carrot)
    move(North)</code></pre>
      <p>You can also loop over a list of directions: <code>for d in [East, North]: move(d)</code>!</p>
    `,
    activities: [
      {
        id: 't7-a1',
        stage: 'Stage 1',
        title: 'Count With range(4)',
        prompt: 'Use for i in range(4): on column x = 2 to harvest 4 Wheat and print i each turn!',
        commands: ['for i in range(4):', '    harvest()', '    print("Tile:", i)', '    move(North)'],
        victoryText: 'range(4) neatly repeats 4 times (0, 1, 2, 3)!',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
        },
        starterCode: `# Stage 7.1: Repeat exactly 4 times with for + range()!
for i in range(4):
    harvest()
    print("Harvested tile index:", i)
    move(North)
`,
        objectives: [
          {
            id: 't7-a1-for',
            label: 'Use for ... in range()',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bfor\b.+\bin\b\s+range\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't7-a1-wheat',
            label: 'Harvest 4 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 4,
              current: Math.min(4, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 4,
            }),
          },
          {
            id: 't7-a1-print',
            label: 'Print 4 counter lines',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 4,
              current: Math.min(4, ctx.stdoutCount),
              target: 4,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> and notice <code>range(4)</code> counts <code>0, 1, 2, 3</code>!',
        ],
        solutionCode: `for i in range(4):
    harvest()
    print("Tile:", i)
    move(North)
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't7-a2',
        stage: 'Stage 2',
        title: 'Plant & Water a 4-Carrot Row',
        prompt: 'Buy 4 Carrot seeds and finish the for loop to plow, plant 4 Carrots, and water them!',
        commands: ['plant(Entities.Carrot)', 'if num_items(Items.Water) > 0:', '    water()'],
        victoryText: 'A whole column of Carrots planted and watered in seconds!',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 10);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 4);
        },
        starterCode: `# Stage 7.2: Plant a neat column of 4 Carrots!
buy_seed(Entities.Carrot, 4)

for i in range(4):
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    # Add plant(Entities.Carrot) and water() here:
    move(North)
`,
        objectives: [
          {
            id: 't7-a2-for',
            label: 'Use for ... in range()',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bfor\b.+\bin\b\s+range\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't7-a2-plant',
            label: 'Plant 4 Carrots',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Carrot] >= 4,
              current: Math.min(4, ctx.engine.stats.plantedByEntity[Entities.Carrot]),
              target: 4,
            }),
          },
          {
            id: 't7-a2-water',
            label: 'Water crops 3+ times',
            check: (ctx) => ({
              done: ctx.engine.stats.wateredCount >= 3,
              current: Math.min(3, ctx.engine.stats.wateredCount),
              target: 3,
            }),
          },
        ],
        hints: [
          'Click <code>plant(Entities.Carrot)</code> and add <code>water()</code> right before <code>move(North)</code>.',
        ],
        solutionCode: `buy_seed(Entities.Carrot, 4)
for i in range(4):
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    plant(Entities.Carrot)
    if num_items(Items.Water) > 0:
        water()
    move(North)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't7-a3',
        stage: 'Stage 3',
        title: 'Fix the Off-by-One Loop!',
        prompt: 'range(2) only planted 2 of your 4 Carrot seeds! Change it to range(4).',
        commands: ['for i in range(4):'],
        victoryText: 'Off-by-one bug fixed — all 4 Carrots are growing!',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 10);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 4);
        },
        starterCode: `# Stage 7.3: Off-by-one loop only plants 2 Carrots!
buy_seed(Entities.Carrot, 4)

for i in range(2):   # Bug! Change 2 to 4!
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    plant(Entities.Carrot)
    if num_items(Items.Water) > 0:
        water()
    move(North)
`,
        objectives: [
          {
            id: 't7-a3-for',
            label: 'Use for ... in range()',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bfor\b.+\bin\b\s+range\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't7-a3-plant',
            label: 'Plant 4 Carrots',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Carrot] >= 4,
              current: Math.min(4, ctx.engine.stats.plantedByEntity[Entities.Carrot]),
              target: 4,
            }),
          },
          {
            id: 't7-a3-water',
            label: 'Water crops 3+ times',
            check: (ctx) => ({
              done: ctx.engine.stats.wateredCount >= 3,
              current: Math.min(3, ctx.engine.stats.wateredCount),
              target: 3,
            }),
          },
        ],
        hints: [
          'Change <code>range(2)</code> to <code>range(4)</code>!',
        ],
        solutionCode: `buy_seed(Entities.Carrot, 4)
for i in range(4):
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    plant(Entities.Carrot)
    if num_items(Items.Water) > 0:
        water()
    move(North)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't7-a4',
        stage: 'Stage 4',
        title: 'Follow a Direction List',
        prompt: 'Loop over path with for d in path:, harvest Wheat on each tile, and call sell_all()!',
        commands: ['for d in path:', '    move(d)', 'sell_all()'],
        victoryText: 'for loops can walk directly over any list of directions!',
        starterCode: `# Stage 7.4: Loop directly over a list of directions!
path = [East, East, North, North, North]

# Loop for d in path:, move(d), harvest Grassland Wheat, then sell_all():
`,
        objectives: [
          {
            id: 't7-a4-for',
            label: 'Use a for ... in loop',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bfor\b.+\bin\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't7-a4-wheat',
            label: 'Harvest 3+ Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 3,
              current: Math.min(3, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 3,
            }),
          },
          {
            id: 't7-a4-coins',
            label: 'Earn 6+ Coins with sell_all()',
            check: (ctx) => ({
              done: ctx.engine.stats.coinsEarned >= 6,
              current: Math.min(6, ctx.engine.stats.coinsEarned),
              target: 6,
            }),
          },
        ],
        hints: [
          'Use <code>for d in path:</code> and call <code>move(d)</code> inside, then finish with <code>sell_all()</code>!',
        ],
        solutionCode: `path = [East, East, North, North, North]
for d in path:
    move(d)
    if get_ground_type() == Grounds.Grassland and can_harvest():
        harvest()
sell_all()
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't7-a5',
        stage: 'Stage 5',
        title: '5-Carrot Patch & River Refill',
        prompt: 'Buy 5 Carrot seeds, use for loops to plant 5 Carrots, and scoop River Water twice!',
        commands: ['buy_seed(Entities.Carrot, 5)', 'for i in range(4):', 'for w in range(2):', 'fetch_water()'],
        victoryText: 'Topic 7 Mastered! You automated planting and refilling with for loops.',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 12);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 3);
        },
        starterCode: `# Stage 7.5: Plant 5 Carrots & refill Water twice!
buy_seed(Entities.Carrot, 5)

# 1. Use for i in range(4): to harvest, till, and plant 4 Carrots up x = 2
# 2. Move East to (3, 4), harvest, till, plant 5th Carrot
# 3. Move South to (3, 3) beside the River and fetch_water() twice!
`,
        objectives: [
          {
            id: 't7-a5-for',
            label: 'Use for ... in range()',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bfor\b.+\bin\b\s+range\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't7-a5-plant',
            label: 'Plant 5 Carrots in plowed Soil',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Carrot] >= 5,
              current: Math.min(5, ctx.engine.stats.plantedByEntity[Entities.Carrot]),
              target: 5,
            }),
          },
          {
            id: 't7-a5-water',
            label: 'Fetch River Water 2 times',
            check: (ctx) => ({
              done: ctx.engine.stats.waterFetchedCount >= 2,
              current: Math.min(2, ctx.engine.stats.waterFetchedCount),
              target: 2,
            }),
          },
        ],
        hints: [
          'After <code>range(4)</code> moving North on <code>x = 2</code>, move <code>East</code> to <code>(3, 4)</code> for the 5th Carrot, then <code>South</code> to <code>(3, 3)</code> beside the River!',
        ],
        solutionCode: `buy_seed(Entities.Carrot, 5)
for i in range(4):
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    plant(Entities.Carrot)
    move(North)
move(East)
if can_harvest():
    harvest()
if get_ground_type() == Grounds.Grassland:
    till()
plant(Entities.Carrot)
move(South)
for w in range(2):
    fetch_water()
`,
        rewards: { items: { [Items.Coins]: 14, [Items.Wood]: 6, [Items.Water]: 4 } },
      },
    ],
  },

  // ================= TOPIC 8: Nested 2D Loops =================
  {
    id: 'topic-8',
    number: 8,
    tier: 'control',
    conceptBadge: 'for x ...  for y ...',
    title: 'Nested Loops & Valley Sweep',
    topic: 'Topic 8 · Nested 2D Loops',
    summary: 'Put one loop inside another to visit every tile in the 2D valley automatically!',
    guideHtml: `
      <p>Put a <code>for y</code> loop <strong>inside</strong> a <code>for x</code> loop to walk every tile:</p>
      <pre><code>size = get_world_size()
for x in range(size):
    for y in range(size):
        # act on (x, y)
        move(North)
    move(East)   # lined up with "for y"!</code></pre>
    `,
    activities: [
      {
        id: 't8-a1',
        stage: 'Stage 1',
        title: 'Visit Every Tile in the Valley',
        prompt: 'Run the nested 2D loop so Pip flies over every single tile!',
        commands: ['for x in range(size):', '    for y in range(size):', '        move(North)', '    move(East)'],
        victoryText: 'Two loops together cover the entire 2D valley!',
        starterCode: `# Stage 8.1: One loop inside another walks a 2D grid!
size = get_world_size()

for x in range(size):
    for y in range(size):
        move(North)
    move(East)

print("Patrolled all", size * size, "tiles!")
`,
        objectives: [
          {
            id: 't8-a1-nested',
            label: 'Use 2 for loops in your code',
            check: (ctx) => {
              const matches = (ctx.code || '').match(/\bfor\b.+\bin\b\s+range\s*\(/g) || [];
              return { done: matches.length >= 2, current: Math.min(2, matches.length), target: 2 };
            },
          },
          {
            id: 't8-a1-visit',
            label: 'Visit all tiles in the valley',
            check: (ctx) => {
              const total = ctx.engine.size * ctx.engine.size;
              const v = ctx.engine.stats.uniqueVisited.length;
              return { done: v >= total, current: Math.min(total, v), target: total };
            },
          },
        ],
        hints: [
          'Press <strong>Run</strong> (try <strong>Fast</strong> mode!) to watch Pip fly column by column.',
        ],
        solutionCode: `size = get_world_size()
for x in range(size):
    for y in range(size):
        move(North)
    move(East)
print("Done!")
`,
        rewards: { items: { [Items.Coins]: 1 } },
      },
      {
        id: 't8-a2',
        stage: 'Stage 2',
        title: 'Harvest 10+ Wheat',
        prompt: 'Add a harvest check inside the inner loop to harvest 10+ Wheat across the valley!',
        commands: ['if g == Grounds.Grassland and can_harvest():', '    harvest()'],
        victoryText: 'Huge harvest! Pip cleared the whole meadow in one script.',
        starterCode: `# Stage 8.2: Harvest Wheat on every Grassland tile!
size = get_world_size()

for x in range(size):
    for y in range(size):
        g = get_ground_type()
        # Add if g == Grounds.Grassland and can_harvest(): harvest()
        move(North)
    move(East)
`,
        objectives: [
          {
            id: 't8-a2-visit',
            label: 'Visit all tiles in the valley',
            check: (ctx) => {
              const total = ctx.engine.size * ctx.engine.size;
              const v = ctx.engine.stats.uniqueVisited.length;
              return { done: v >= total, current: Math.min(total, v), target: total };
            },
          },
          {
            id: 't8-a2-wheat',
            label: 'Harvest 10+ Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 10,
              current: Math.min(10, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 10,
            }),
          },
        ],
        hints: [
          'Indent <code>if g == Grounds.Grassland and can_harvest(): harvest()</code> right above <code>move(North)</code>.',
        ],
        solutionCode: `size = get_world_size()
for x in range(size):
    for y in range(size):
        g = get_ground_type()
        if g == Grounds.Grassland and can_harvest():
            harvest()
        move(North)
    move(East)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't8-a3',
        stage: 'Stage 3',
        title: 'Fix the Indented move(East)!',
        prompt: 'Un-indent move(East) by 4 spaces so it aligns with for y instead of walking diagonally!',
        commands: ['    move(East)'],
        victoryText: 'Indentation mastered! That one alignment unlocked the whole grid.',
        starterCode: `# Stage 8.3: Why does Pip only walk diagonally?!
size = get_world_size()

for x in range(size):
    for y in range(size):
        if get_ground_type() == Grounds.Grassland and can_harvest():
            harvest()
        move(North)
        move(East)   # Bug! Remove 4 spaces so it aligns with "for y"
`,
        objectives: [
          {
            id: 't8-a3-visit',
            label: 'Visit all tiles in the valley',
            check: (ctx) => {
              const total = ctx.engine.size * ctx.engine.size;
              const v = ctx.engine.stats.uniqueVisited.length;
              return { done: v >= total, current: Math.min(total, v), target: total };
            },
          },
          {
            id: 't8-a3-wheat',
            label: 'Harvest 10+ Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 10,
              current: Math.min(10, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 10,
            }),
          },
        ],
        hints: [
          'Delete 4 leading spaces before <code>move(East)</code>.',
        ],
        solutionCode: `size = get_world_size()
for x in range(size):
    for y in range(size):
        if get_ground_type() == Grounds.Grassland and can_harvest():
            harvest()
        move(North)
    move(East)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't8-a4',
        stage: 'Stage 4',
        title: 'Multi-Resource Patrol',
        prompt: 'Patrol the entire valley: scoop Water (2+), chop Forest Trees (3+), and harvest Wheat!',
        commands: ['if g == Grounds.Water: fetch_water()', 'elif g == Grounds.Forest and can_harvest(): chop()', 'elif g == Grounds.Grassland and can_harvest(): harvest()'],
        victoryText: 'One loop gathered Water, Wood, AND Wheat together!',
        starterCode: `# Stage 8.4: Gather Water, Wood, and Wheat in one sweep!
size = get_world_size()

for x in range(size):
    for y in range(size):
        g = get_ground_type()
        # Handle Water -> fetch_water(), Forest -> chop(), Grassland -> harvest()
        move(North)
    move(East)
`,
        objectives: [
          {
            id: 't8-a4-visit',
            label: 'Visit all tiles in the valley',
            check: (ctx) => {
              const total = ctx.engine.size * ctx.engine.size;
              const v = ctx.engine.stats.uniqueVisited.length;
              return { done: v >= total, current: Math.min(total, v), target: total };
            },
          },
          {
            id: 't8-a4-chop',
            label: 'Chop 3+ Forest Trees',
            check: (ctx) => ({
              done: ctx.engine.stats.choppedCount >= 3,
              current: Math.min(3, ctx.engine.stats.choppedCount),
              target: 3,
            }),
          },
          {
            id: 't8-a4-water',
            label: 'Fetch River Water 2+ times',
            check: (ctx) => ({
              done: ctx.engine.stats.waterFetchedCount >= 2,
              current: Math.min(2, ctx.engine.stats.waterFetchedCount),
              target: 2,
            }),
          },
        ],
        hints: [
          'Check <code>Grounds.Water</code> and <code>Grounds.Forest</code> before <code>Grounds.Grassland</code>.',
        ],
        solutionCode: `size = get_world_size()
for x in range(size):
    for y in range(size):
        g = get_ground_type()
        if g == Grounds.Water:
            fetch_water()
        elif g == Grounds.Forest and can_harvest():
            chop()
        elif g == Grounds.Grassland and can_harvest():
            harvest()
        move(North)
    move(East)
`,
        rewards: { items: { [Items.Coins]: 3 } },
      },
      {
        id: 't8-a5',
        stage: 'Stage 5',
        title: 'Full Valley Sweep (+Expand!)',
        prompt: 'Sweep every tile, chop 2+ Trees, fetch Water 2+ times, and sell_all() to earn 16+ Coins & expand to 6 × 6!',
        commands: ['sell_all()', 'fetch_water()', 'chop()'],
        victoryText: 'Topic 8 Mastered! Your valley just expanded to 6 × 6!',
        starterCode: `# Stage 8.5: Sweep the entire valley & cash in!
size = get_world_size()

for x in range(size):
    for y in range(size):
        g = get_ground_type()
        if g == Grounds.Water:
            fetch_water()
        elif g == Grounds.Forest and can_harvest():
            chop()
        elif g not in [Grounds.Camp, Grounds.Market] and can_harvest():
            harvest()
        move(North)
    move(East)

earned = sell_all()
print("Earned:", earned, "Coins!")
`,
        objectives: [
          {
            id: 't8-a5-visit',
            label: 'Visit all tiles in the valley',
            check: (ctx) => {
              const total = ctx.engine.size * ctx.engine.size;
              const v = ctx.engine.stats.uniqueVisited.length;
              return { done: v >= total, current: Math.min(total, v), target: total };
            },
          },
          {
            id: 't8-a5-pillars',
            label: 'Chop 2+ Trees and fetch Water 2+ times',
            check: (ctx) => {
              const c = Math.min(2, ctx.engine.stats.choppedCount);
              const w = Math.min(2, ctx.engine.stats.waterFetchedCount);
              return { done: c >= 2 && w >= 2, current: c + w, target: 4 };
            },
          },
          {
            id: 't8-a5-coins',
            label: 'Earn 16+ Coins selling crops',
            check: (ctx) => ({
              done: ctx.engine.stats.coinsEarned >= 16,
              current: Math.min(16, ctx.engine.stats.coinsEarned),
              target: 16,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> in <strong>Fast</strong> mode to watch the full valley sweep and expansion!',
        ],
        solutionCode: `clear()
size = get_world_size()
for x in range(size):
    for y in range(size):
        g = get_ground_type()
        if g == Grounds.Water:
            fetch_water()
        elif g == Grounds.Forest and can_harvest():
            chop()
        elif g not in [Grounds.Camp, Grounds.Market] and can_harvest():
            harvest()
        move(North)
    move(East)
sell_all()
`,
        rewards: { items: { [Items.Coins]: 20, [Items.Wood]: 8 }, expandTo: 6 },
      },
    ],
  },
];

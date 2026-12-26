import { Entities, Items } from '../game/constants.js';
import {
  getMaxDictLen,
  getMaxListLen,
  getTypes,
  usesPattern,
} from './helpers.js';

export const TIER3_TOPICS = [
  // ================= TOPIC 9: Functions (def & return) =================
  {
    id: 'topic-9',
    number: 9,
    tier: 'structures',
    conceptBadge: 'def name():  ·  return',
    title: 'Functions (def) & AI Skills',
    topic: 'Topic 9 · Functions',
    summary: 'Bundle smart robot habits into def functions with parameters and return values!',
    guideHtml: `
      <p>Functions let you name a reusable skill with <code>def</code> and hand back an answer with <code>return</code>:</p>
      <pre><code>def calc_cost(qty):
    return get_seed_price(Entities.Carrot) * qty

cost = calc_cost(3)</code></pre>
      <p>Clean functions keep big autonomous farms super easy to read!</p>
    `,
    activities: [
      {
        id: 't9-a1',
        stage: 'Stage 1',
        title: 'Your First def Skill',
        prompt: 'Define harvest_and_step() and call it 4 times in a loop on column x = 2!',
        commands: ['def harvest_and_step():', '    harvest()', '    move(North)'],
        victoryText: 'You taught Pip a custom reusable skill!',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
        },
        starterCode: `# Stage 9.1: Package repeated moves into a def function!
def harvest_and_step():
    if can_harvest():
        harvest()
    move(North)

for i in range(4):
    harvest_and_step()
`,
        objectives: [
          {
            id: 't9-a1-fn',
            label: 'Define at least 1 def function',
            check: (ctx) => {
              const cnt = ctx.userMeta?.funcCount ?? 0;
              return { done: cnt >= 1, current: Math.min(1, cnt), target: 1 };
            },
          },
          {
            id: 't9-a1-wheat',
            label: 'Harvest 4 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 4,
              current: Math.min(4, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 4,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to watch <code>harvest_and_step()</code> run 4 times cleanly!',
        ],
        solutionCode: `def harvest_and_step():
    if can_harvest():
        harvest()
    move(North)
for i in range(4):
    harvest_and_step()
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't9-a2',
        stage: 'Stage 2',
        title: 'Build a goto(tx, ty) Navigator',
        prompt: 'Call goto(0, 3) to chop a Tree, then goto(get_world_size() - 1, 2) to fetch River Water!',
        commands: ['goto(0, 3)', 'chop()', 'goto(get_world_size() - 1, 2)', 'fetch_water()'],
        victoryText: 'Your AI Farmer can now fly straight to any coordinate!',
        starterCode: `# Stage 9.2: Pass coordinates into a function!
def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)

# Call goto(0, 3) + chop(), then goto(get_world_size() - 1, 2) + fetch_water()!
`,
        objectives: [
          {
            id: 't9-a2-fn',
            label: 'Define goto() function',
            check: (ctx) => {
              const cnt = ctx.userMeta?.funcCount ?? 0;
              return { done: cnt >= 1, current: Math.min(1, cnt), target: 1 };
            },
          },
          {
            id: 't9-a2-chop',
            label: 'Chop 1 Forest Tree',
            check: (ctx) => ({
              done: ctx.engine.stats.choppedCount >= 1,
              current: Math.min(1, ctx.engine.stats.choppedCount),
              target: 1,
            }),
          },
          {
            id: 't9-a2-water',
            label: 'Fetch River Water',
            check: (ctx) => ({
              done: ctx.engine.stats.waterFetchedCount >= 1,
              current: Math.min(1, ctx.engine.stats.waterFetchedCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Click the command chips to add both <code>goto(...)</code> stops!',
        ],
        solutionCode: `def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)
goto(0, 3)
chop()
goto(get_world_size() - 1, 2)
fetch_water()
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't9-a3',
        stage: 'Stage 3',
        title: 'Add the Missing return!',
        prompt: 'Add return total inside calc_cost(qty) so it sends back 6 and buys 3 Carrot seeds!',
        commands: ['    return total'],
        victoryText: 'return lets functions hand answers back to your main script!',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 10);
        },
        starterCode: `# Stage 9.3: Forgot to return the calculated total!
def calc_cost(qty):
    total = get_seed_price(Entities.Carrot) * qty
    # Bug! Add: return total

cost = calc_cost(3)
print("Cost for 3 Carrots:", cost)
if cost is not None and num_items(Items.Coins) >= cost:
    buy_seed(Entities.Carrot, 3)
`,
        objectives: [
          {
            id: 't9-a3-ret',
            label: 'Use return inside your def function',
            check: (ctx) => {
              const ok = (ctx.userMeta?.funcCount ?? 0) >= 1 && usesPattern(ctx, /\breturn\b/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't9-a3-buy',
            label: 'Buy 3 Carrot seeds',
            check: (ctx) => ({
              done: ctx.engine.stats.boughtBySeed[Entities.Carrot] >= 3,
              current: Math.min(3, ctx.engine.stats.boughtBySeed[Entities.Carrot]),
              target: 3,
            }),
          },
          {
            id: 't9-a3-print',
            label: 'Print the returned cost',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Indent <code>return total</code> right underneath <code>total = ...</code>.',
        ],
        solutionCode: `def calc_cost(qty):
    total = get_seed_price(Entities.Carrot) * qty
    return total
cost = calc_cost(3)
print("Cost for 3 Carrots:", cost)
if num_items(Items.Coins) >= cost:
    buy_seed(Entities.Carrot, 3)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't9-a4',
        stage: 'Stage 4',
        title: 'Two Skills: Restock & Plant Row',
        prompt: 'Write plant_row(count) beside restock_seeds(target) to buy 3+ seeds and plant 3 Carrots!',
        commands: ['def plant_row(count):', 'restock_seeds(3)', 'plant_row(3)'],
        victoryText: 'Two clean skills working together like a real software engineer!',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 12);
          engine.seeds[Entities.Carrot] = 0;
        },
        starterCode: `# Stage 9.4: Combine two reusable skills!
def restock_seeds(target):
    while num_seeds(Entities.Carrot) < target:
        if num_items(Items.Coins) >= get_seed_price(Entities.Carrot):
            buy_seed(Entities.Carrot, 1)
        else:
            return False
    return True

# Write def plant_row(count): looping count times to harvest, till, plant Carrot, move(North)
# Then call restock_seeds(3) and plant_row(3)!
`,
        objectives: [
          {
            id: 't9-a4-fn',
            label: 'Define at least 2 def functions',
            check: (ctx) => {
              const cnt = ctx.userMeta?.funcCount ?? 0;
              return { done: cnt >= 2, current: Math.min(2, cnt), target: 2 };
            },
          },
          {
            id: 't9-a4-buy',
            label: 'Buy 3+ Carrot seeds',
            check: (ctx) => ({
              done: ctx.engine.stats.boughtBySeed[Entities.Carrot] >= 3,
              current: Math.min(3, ctx.engine.stats.boughtBySeed[Entities.Carrot]),
              target: 3,
            }),
          },
          {
            id: 't9-a4-plant',
            label: 'Plant 3 Carrots in plowed Soil',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Carrot] >= 3,
              current: Math.min(3, ctx.engine.stats.plantedByEntity[Entities.Carrot]),
              target: 3,
            }),
          },
        ],
        hints: [
          'Define <code>def plant_row(count):</code> with a <code>for i in range(count):</code> loop inside.',
        ],
        solutionCode: `def restock_seeds(target):
    while num_seeds(Entities.Carrot) < target:
        if num_items(Items.Coins) >= get_seed_price(Entities.Carrot):
            buy_seed(Entities.Carrot, 1)
        else:
            return False
    return True
def plant_row(count):
    for i in range(count):
        if can_harvest():
            harvest()
        if get_ground_type() == Grounds.Grassland:
            till()
        if num_seeds(Entities.Carrot) > 0:
            plant(Entities.Carrot)
        move(North)
restock_seeds(3)
plant_row(3)
`,
        rewards: { items: { [Items.Coins]: 3 } },
      },
      {
        id: 't9-a5',
        stage: 'Stage 5',
        title: 'AI Restock & Valley Tend',
        prompt: 'Use restock_carrots(3) and tend_tile() to restock seeds, sweep the valley, and sell_all() for 10+ Coins!',
        commands: ['restock_carrots(3)', 'tend_tile()', 'sell_all()'],
        victoryText: 'Topic 9 Mastered! Your code is clean, modular, and reusable.',
        setup(engine) {
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 12);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 4);
        },
        starterCode: `# Stage 9.5: Reusable AI Farmer skill module!
def restock_carrots(target):
    while num_seeds(Entities.Carrot) < target:
        if num_items(Items.Coins) >= get_seed_price(Entities.Carrot):
            buy_seed(Entities.Carrot, 1)
        else:
            return False
    return True

def tend_tile():
    g = get_ground_type()
    if g == Grounds.Water:
        fetch_water()
    elif g == Grounds.Forest and can_harvest():
        chop()
    elif g in [Grounds.Grassland, Grounds.Soil]:
        if can_harvest():
            harvest()
        if get_water() < 0.6 and num_items(Items.Water) > 0:
            water()

restock_carrots(3)
size = get_world_size()
for x in range(size):
    for y in range(size):
        tend_tile()
        move(North)
    move(East)
sell_all()
`,
        objectives: [
          {
            id: 't9-a5-funcs',
            label: 'Define 2+ custom def functions',
            check: (ctx) => {
              const cnt = ctx.userMeta?.funcCount ?? 0;
              return { done: cnt >= 2, current: Math.min(2, cnt), target: 2 };
            },
          },
          {
            id: 't9-a5-seeds',
            label: 'Buy 2+ seeds with your function',
            check: (ctx) => ({
              done: ctx.engine.stats.seedsBought >= 2,
              current: Math.min(2, ctx.engine.stats.seedsBought),
              target: 2,
            }),
          },
          {
            id: 't9-a5-sell',
            label: 'Earn 10+ Coins trading crops',
            check: (ctx) => ({
              done: ctx.engine.stats.coinsEarned >= 10,
              current: Math.min(10, ctx.engine.stats.coinsEarned),
              target: 10,
            }),
          },
        ],
        hints: [
          'Switch to <strong>Fast</strong> mode and press <strong>Run</strong> to watch your 2 clean functions automate the whole valley!',
        ],
        solutionCode: `def restock_carrots(target):
    while num_seeds(Entities.Carrot) < target:
        if num_items(Items.Coins) >= get_seed_price(Entities.Carrot):
            buy_seed(Entities.Carrot, 1)
        else:
            return False
    return True
def tend_tile():
    g = get_ground_type()
    if g == Grounds.Water:
        fetch_water()
    elif g == Grounds.Forest and can_harvest():
        chop()
    elif g in [Grounds.Grassland, Grounds.Soil]:
        if can_harvest():
            harvest()
        if get_water() < 0.6 and num_items(Items.Water) > 0:
            water()
restock_carrots(3)
size = get_world_size()
for x in range(size):
    for y in range(size):
        tend_tile()
        move(North)
    move(East)
sell_all()
`,
        rewards: { items: { [Items.Coins]: 25, [Items.Water]: 6 } },
      },
    ],
  },

  // ================= TOPIC 10: Lists ([]) & Giant Mega-Pumpkins =================
  {
    id: 'topic-10',
    number: 10,
    tier: 'structures',
    conceptBadge: 'patch = []  ·  .append()',
    title: 'Lists ([]) & Mega-Pumpkins',
    topic: 'Topic 10 · Lists',
    summary: 'Store coordinates in lists, log harvests with .append(), and grow a 2 × 2 Mega-Pumpkin!',
    guideHtml: `
      <p>A <strong>list</strong> stores an ordered collection inside square brackets <code>[]</code>:</p>
      <pre><code>patch = [(1, 1), (1, 2), (2, 1), (2, 2)]
waiting = []
waiting.append((1, 1))
print("Still growing:", len(waiting))</code></pre>
      <p>A healthy <code>2 × 2</code> Pumpkin patch merges into a glowing <strong>Giant Mega-Pumpkin</strong> worth <strong>8× Pumpkins!</strong></p>
    `,
    activities: [
      {
        id: 't10-a1',
        stage: 'Stage 1',
        title: 'Visit a List of Coordinates',
        prompt: 'Loop over the 4-tile spots list to harvest Wheat and print len(spots)!',
        commands: ['spots = [(1, 1), (1, 2), (2, 1), (2, 2)]', 'print(len(spots))'],
        victoryText: 'Lists keep groups of tile coordinates tidy and easy to loop!',
        starterCode: `# Stage 10.1: Store a group of tiles in a Python list!
spots = [(1, 1), (1, 2), (2, 1), (2, 2)]

def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)

for x, y in spots:
    goto(x, y)
    if can_harvest():
        harvest()

print("Harvested patch of size:", len(spots))
`,
        objectives: [
          {
            id: 't10-a1-list',
            label: 'Create a Python list variable',
            check: (ctx) => {
              const cnt = getTypes(ctx).list;
              return { done: cnt >= 1, current: Math.min(1, cnt), target: 1 };
            },
          },
          {
            id: 't10-a1-wheat',
            label: 'Harvest 4 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 4,
              current: Math.min(4, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 4,
            }),
          },
          {
            id: 't10-a1-print',
            label: 'Print the list size with len()',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to watch Pip unpack each <code>(x, y)</code> pair from <code>spots</code>!',
        ],
        solutionCode: `spots = [(1, 1), (1, 2), (2, 1), (2, 2)]
def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)
for x, y in spots:
    goto(x, y)
    if can_harvest():
        harvest()
print("Size:", len(spots))
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't10-a2',
        stage: 'Stage 2',
        title: 'Pack a Log With .append()',
        prompt: 'Harvest 4 Wheat on x = 2 and call bag.append("Wheat") so len(bag) reaches 4!',
        commands: ['bag = []', '        bag.append("Wheat")', 'len(bag)'],
        victoryText: '.append() lets your lists grow while your script runs!',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
        },
        starterCode: `# Stage 10.2: Grow a list dynamically with .append()!
bag = []

for i in range(4):
    if can_harvest():
        harvest()
        # Add: bag.append("Wheat")
    move(North)

print("Harvest log:", bag, "Count:", len(bag))
`,
        objectives: [
          {
            id: 't10-a2-app',
            label: 'Use .append() in your code',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\.append\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't10-a2-len',
            label: 'Fill a list with 4 items',
            check: (ctx) => {
              const n = getMaxListLen(ctx);
              return { done: n >= 4, current: Math.min(4, n), target: 4 };
            },
          },
          {
            id: 't10-a2-wheat',
            label: 'Harvest 4 Wheat',
            check: (ctx) => ({
              done: ctx.engine.stats.harvestedByItem[Items.Wheat] >= 4,
              current: Math.min(4, ctx.engine.stats.harvestedByItem[Items.Wheat]),
              target: 4,
            }),
          },
        ],
        hints: [
          'Put <code>bag.append("Wheat")</code> right under <code>harvest()</code> inside <code>if can_harvest():</code>.',
        ],
        solutionCode: `bag = []
for i in range(4):
    if can_harvest():
        harvest()
        bag.append("Wheat")
    move(North)
print("Harvest log:", bag, len(bag))
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't10-a3',
        stage: 'Stage 3',
        title: 'Buy Enough Pumpkin Seeds!',
        prompt: 'patch has 4 tiles, yet only 2 Pumpkin seeds are bought! Change 2 to len(patch) so all 4 plant.',
        commands: ['buy_seed(Entities.Pumpkin, len(patch))'],
        victoryText: 'Using len(patch) keeps your seed order matched to your list size!',
        setup(engine) {
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 35);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 8);
          engine.seeds[Entities.Pumpkin] = 0;
        },
        starterCode: `# Stage 10.3: Only 2 of 4 tiles get Pumpkin seeds!
patch = [(1, 1), (1, 2), (2, 1), (2, 2)]

def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)

buy_seed(Entities.Pumpkin, 2)   # Bug! Change 2 to len(patch)!

for x, y in patch:
    goto(x, y)
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_items(Items.Water) > 0:
        water()
    plant(Entities.Pumpkin)
`,
        objectives: [
          {
            id: 't10-a3-list',
            label: 'Keep the 4-tile patch list',
            check: (ctx) => {
              const n = getMaxListLen(ctx);
              return { done: n >= 4, current: Math.min(4, n), target: 4 };
            },
          },
          {
            id: 't10-a3-plant',
            label: 'Plant 4 Pumpkins in plowed Soil',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Pumpkin] >= 4,
              current: Math.min(4, ctx.engine.stats.plantedByEntity[Entities.Pumpkin]),
              target: 4,
            }),
          },
        ],
        hints: [
          'Change <code>buy_seed(Entities.Pumpkin, 2)</code> to <code>buy_seed(Entities.Pumpkin, len(patch))</code>!',
        ],
        solutionCode: `patch = [(1, 1), (1, 2), (2, 1), (2, 2)]
def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)
buy_seed(Entities.Pumpkin, len(patch))
for x, y in patch:
    goto(x, y)
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_items(Items.Water) > 0:
        water()
    plant(Entities.Pumpkin)
`,
        rewards: { items: { [Items.Coins]: 3 } },
      },
      {
        id: 't10-a4',
        stage: 'Stage 4',
        title: 'Track Carrots With waiting = []',
        prompt: 'Plant 4 Carrots on patch, track unripe ones with waiting.append((x, y)), harvest all 4, and sell_all() for 20+ Coins!',
        commands: ['waiting = []', 'waiting.append((x, y))', 'sell_all()'],
        victoryText: 'Smart waiting list! Every Carrot ripened and turned into Coins.',
        setup(engine) {
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 40);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 10);
        },
        starterCode: `# Stage 10.4: Wait for a 2x2 Carrot patch using waiting = []!
patch = [(1, 1), (1, 2), (2, 1), (2, 2)]

def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)

buy_seed(Entities.Carrot, len(patch))
for x, y in patch:
    goto(x, y)
    if get_ground_type() == Grounds.Grassland:
        till()
    water()
    plant(Entities.Carrot)

# Loop up to 25 times building waiting = []
# Append unripe Carrots with waiting.append((x, y)), harvest ripe ones, then sell_all()!
`,
        objectives: [
          {
            id: 't10-a4-app',
            label: 'Use .append() to track waiting tiles',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\.append\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't10-a4-plant',
            label: 'Plant 4 Carrots',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Carrot] >= 4,
              current: Math.min(4, ctx.engine.stats.plantedByEntity[Entities.Carrot]),
              target: 4,
            }),
          },
          {
            id: 't10-a4-earn',
            label: 'Harvest & sell for 20+ Coins',
            check: (ctx) => ({
              done: ctx.engine.stats.coinsEarned >= 20,
              current: Math.min(20, ctx.engine.stats.coinsEarned),
              target: 20,
            }),
          },
        ],
        hints: [
          'Patrolling <code>patch</code> while checking <code>can_harvest()</code> naturally gives Carrots time to ripen!',
        ],
        solutionCode: `patch = [(1, 1), (1, 2), (2, 1), (2, 2)]
def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)
buy_seed(Entities.Carrot, len(patch))
for x, y in patch:
    goto(x, y)
    if get_ground_type() == Grounds.Grassland:
        till()
    water()
    plant(Entities.Carrot)
for attempt in range(25):
    waiting = []
    for x, y in patch:
        goto(x, y)
        if can_harvest():
            harvest()
        elif get_entity_type() == Entities.Carrot:
            waiting.append((x, y))
    if len(waiting) == 0:
        break
earned = sell_all()
print("Earned:", earned)
`,
        rewards: { items: { [Items.Coins]: 4 } },
      },
      {
        id: 't10-a5',
        stage: 'Stage 5',
        title: 'Grow a Giant Mega-Pumpkin!',
        prompt: 'Plant 4 Pumpkins on patch, replant Dead_Pumpkin spots using waiting = [], and harvest the Giant Mega-Pumpkin!',
        commands: ['buy_seed(Entities.Pumpkin, 4)', 'plant(Entities.Pumpkin)', 'sell_all()'],
        victoryText: 'Topic 10 Mastered! You harvested a glowing 2 × 2 Giant Mega-Pumpkin!',
        setup(engine) {
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 45);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 10);
        },
        starterCode: `# Stage 10.5: Lists & Giant 2x2 Mega-Pumpkin!
patch = [(1, 1), (1, 2), (2, 1), (2, 2)]

def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)

buy_seed(Entities.Pumpkin, 4)
for x, y in patch:
    goto(x, y)
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_items(Items.Water) > 0:
        water()
    plant(Entities.Pumpkin)

for attempt in range(25):
    waiting = []
    for x, y in patch:
        goto(x, y)
        if get_entity_type() == Entities.Dead_Pumpkin:
            waiting.append((x, y))
            if num_seeds(Entities.Pumpkin) == 0:
                buy_seed(Entities.Pumpkin, 1)
            plant(Entities.Pumpkin)
        elif not can_harvest():
            waiting.append((x, y))
    if len(waiting) == 0:
        break

goto(1, 1)
harvest()
earned = sell_all()
print("Mega-Pumpkin sold! +", earned, "Coins!")
`,
        objectives: [
          {
            id: 't10-a5-list',
            label: 'Create a Python list variable ([])',
            check: (ctx) => {
              const cnt = getTypes(ctx).list;
              return { done: cnt >= 1, current: Math.min(1, cnt), target: 1 };
            },
          },
          {
            id: 't10-a5-plant',
            label: 'Buy seeds & plant 4 Pumpkins',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Pumpkin] >= 4,
              current: Math.min(4, ctx.engine.stats.plantedByEntity[Entities.Pumpkin]),
              target: 4,
            }),
          },
          {
            id: 't10-a5-giant',
            label: 'Harvest a Giant Mega-Pumpkin (2×2+)',
            check: (ctx) => ({
              done: ctx.engine.stats.giantPumpkinsHarvested >= 1,
              current: Math.min(1, ctx.engine.stats.giantPumpkinsHarvested),
              target: 1,
            }),
          },
        ],
        hints: [
          'Switch to <strong>Fast</strong> mode and press <strong>Run</strong> to watch all 4 Pumpkins merge into a Giant Mega-Pumpkin!',
        ],
        solutionCode: `patch = [(1, 1), (1, 2), (2, 1), (2, 2)]
def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)
buy_seed(Entities.Pumpkin, 4)
for x, y in patch:
    goto(x, y)
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_items(Items.Water) > 0:
        water()
    plant(Entities.Pumpkin)
for attempt in range(30):
    waiting = []
    for x, y in patch:
        goto(x, y)
        if get_entity_type() == Entities.Dead_Pumpkin:
            waiting.append((x, y))
            if num_seeds(Entities.Pumpkin) == 0:
                buy_seed(Entities.Pumpkin, 1)
            plant(Entities.Pumpkin)
        elif not can_harvest():
            waiting.append((x, y))
    if len(waiting) == 0:
        break
goto(1, 1)
harvest()
sell_all()
`,
        rewards: { items: { [Items.Coins]: 30, [Items.Wood]: 10 } },
      },
    ],
  },

  // ================= TOPIC 11: Dictionaries ({}) & Sunflower Power =================
  {
    id: 'topic-11',
    number: 11,
    tier: 'structures',
    conceptBadge: 'petals = {}  ·  measure()',
    title: 'Dictionaries ({}) & Sunflowers',
    topic: 'Topic 11 · Dictionaries',
    summary: 'Map keys to values with {}, count terrain types, and harvest the biggest Sunflower for 5× Power!',
    guideHtml: `
      <p>A <strong>dictionary</strong> stores <code>key: value</code> pairs inside curly braces <code>{}</code>:</p>
      <pre><code>petals = {}
petals[(1, 1)] = measure()
best = max(petals, key=petals.get)</code></pre>
      <p>With 4+ Sunflowers growing, harvesting the one with the <strong>most petals</strong> awards <strong>25 Power (5× bonus)!</strong></p>
    `,
    activities: [
      {
        id: 't11-a1',
        stage: 'Stage 1',
        title: 'Market Price Dictionary',
        prompt: 'Run to inspect how a dictionary maps crop names to their live sell prices!',
        commands: ['prices = {"Wheat": 2, "Carrot": 6, "Pumpkin": 14}', 'for crop, price in prices.items():'],
        victoryText: 'Dictionaries look up any value fast using its key!',
        setup(engine) {
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 10);
        },
        starterCode: `# Stage 11.1: A dictionary maps keys to values!
prices = {
    "Wheat": get_price(Items.Wheat),
    "Carrot": get_price(Items.Carrot),
    "Pumpkin": get_price(Items.Pumpkin),
}

for crop, price in prices.items():
    print(crop, "sells for", price, "Coins!")
`,
        objectives: [
          {
            id: 't11-a1-dict',
            label: 'Create a dict with 3+ entries',
            check: (ctx) => {
              const n = getMaxDictLen(ctx);
              return { done: n >= 3, current: Math.min(3, n), target: 3 };
            },
          },
          {
            id: 't11-a1-print',
            label: 'Print 3+ price lines',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 3,
              current: Math.min(3, ctx.stdoutCount),
              target: 3,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to see <code>.items()</code> print every key-value pair!',
        ],
        solutionCode: `prices = {
    "Wheat": get_price(Items.Wheat),
    "Carrot": get_price(Items.Carrot),
    "Pumpkin": get_price(Items.Pumpkin),
}
for crop, price in prices.items():
    print(crop, price)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't11-a2',
        stage: 'Stage 2',
        title: 'Count Ground Types in a Dict',
        prompt: 'Walk 5 tiles North on x = 0 and tally each ground type inside counts = {}!',
        commands: ['counts = {}', '    counts[g] = counts.get(g, 0) + 1'],
        victoryText: 'Dictionaries make counting categories super simple!',
        starterCode: `# Stage 11.2: Tally what your AI Farmer sees!
counts = {}

for step in range(5):
    g = get_ground_type()
    # Add: counts[g] = counts.get(g, 0) + 1
    move(North)

print("Ground tally:", counts)
`,
        objectives: [
          {
            id: 't11-a2-dict',
            label: 'Store 2+ ground types in counts',
            check: (ctx) => {
              const n = getMaxDictLen(ctx);
              return { done: n >= 2, current: Math.min(2, n), target: 2 };
            },
          },
          {
            id: 't11-a2-move',
            label: 'Walk 4+ tiles while scanning',
            check: (ctx) => ({
              done: ctx.engine.stats.movesCount >= 4,
              current: Math.min(4, ctx.engine.stats.movesCount),
              target: 4,
            }),
          },
          {
            id: 't11-a2-print',
            label: 'Print the tally dictionary',
            check: (ctx) => ({
              done: ctx.stdoutCount >= 1,
              current: Math.min(1, ctx.stdoutCount),
              target: 1,
            }),
          },
        ],
        hints: [
          'Click the <code>counts[g] = counts.get(g, 0) + 1</code> chip inside the loop!',
        ],
        solutionCode: `counts = {}
for step in range(5):
    g = get_ground_type()
    counts[g] = counts.get(g, 0) + 1
    move(North)
print("Ground tally:", counts)
`,
        rewards: { items: { [Items.Coins]: 2 } },
      },
      {
        id: 't11-a3',
        stage: 'Stage 3',
        title: 'Fix the Overwritten Dict Key!',
        prompt: 'Change petals["flower"] to petals[pos] so all 4 Sunflowers get their own entry!',
        commands: ['    petals[pos] = measure()'],
        victoryText: 'Unique keys keep every Sunflower measurement safe!',
        setup(engine) {
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 24);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 8);
        },
        starterCode: `# Stage 11.3: All 4 Sunflowers overwrite 1 key!
patch = [(1, 1), (1, 2), (2, 1), (2, 2)]
petals = {}

def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)

buy_seed(Entities.Sunflower, 4)
for pos in patch:
    goto(pos[0], pos[1])
    if get_ground_type() == Grounds.Grassland:
        till()
    water()
    plant(Entities.Sunflower)
    petals["flower"] = measure()   # Bug! Change "flower" to pos!

print("Recorded flowers:", len(petals), petals)
`,
        objectives: [
          {
            id: 't11-a3-dict',
            label: 'Record 4 distinct coordinates in petals',
            check: (ctx) => {
              const n = getMaxDictLen(ctx);
              return { done: n >= 4, current: Math.min(4, n), target: 4 };
            },
          },
          {
            id: 't11-a3-plant',
            label: 'Plant 4 Sunflowers',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Sunflower] >= 4,
              current: Math.min(4, ctx.engine.stats.plantedByEntity[Entities.Sunflower]),
              target: 4,
            }),
          },
        ],
        hints: [
          'Change <code>petals["flower"] = measure()</code> to <code>petals[pos] = measure()</code>!',
        ],
        solutionCode: `patch = [(1, 1), (1, 2), (2, 1), (2, 2)]
petals = {}
def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)
buy_seed(Entities.Sunflower, 4)
for pos in patch:
    goto(pos[0], pos[1])
    if get_ground_type() == Grounds.Grassland:
        till()
    water()
    plant(Entities.Sunflower)
    petals[pos] = measure()
print("Recorded:", len(petals))
`,
        rewards: { items: { [Items.Coins]: 3 } },
      },
      {
        id: 't11-a4',
        stage: 'Stage 4',
        title: 'Find the Best Profit Crop',
        prompt: 'Use max(profits, key=profits.get) to pick the winning crop, print it, and buy 1 seed!',
        commands: ['best = max(profits, key=profits.get)', 'print(best, profits[best])', 'buy_seed(best, 1)'],
        victoryText: 'Data-driven farming! Pip picked the highest-profit seed automatically.',
        setup(engine) {
          engine.worker.x = 1;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 10);
        },
        starterCode: `# Stage 11.4: Compare crop profits automatically!
profits = {
    Entities.Wheat: get_price(Items.Wheat) - get_seed_price(Entities.Wheat),
    Entities.Carrot: get_price(Items.Carrot) - get_seed_price(Entities.Carrot),
    Entities.Pumpkin: get_price(Items.Pumpkin) - get_seed_price(Entities.Pumpkin),
}

# Find best = max(profits, key=profits.get), print it, and buy_seed(best, 1)!
`,
        objectives: [
          {
            id: 't11-a4-dict',
            label: 'Create a 3-entry profits dictionary',
            check: (ctx) => {
              const n = getMaxDictLen(ctx);
              return { done: n >= 3, current: Math.min(3, n), target: 3 };
            },
          },
          {
            id: 't11-a4-max',
            label: 'Use max() to pick the best crop',
            check: (ctx) => {
              const ok = usesPattern(ctx, /\bmax\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't11-a4-buy',
            label: 'Buy 1 seed of your winning crop',
            check: (ctx) => ({
              done: ctx.engine.stats.seedsBought >= 1,
              current: Math.min(1, ctx.engine.stats.seedsBought),
              target: 1,
            }),
          },
        ],
        hints: [
          'Click all 3 command chips to find, print, and buy the highest-profit crop seed!',
        ],
        solutionCode: `profits = {
    Entities.Wheat: get_price(Items.Wheat) - get_seed_price(Entities.Wheat),
    Entities.Carrot: get_price(Items.Carrot) - get_seed_price(Entities.Carrot),
    Entities.Pumpkin: get_price(Items.Pumpkin) - get_seed_price(Entities.Pumpkin),
}
best = max(profits, key=profits.get)
print("Best crop:", best, "profit:", profits[best])
buy_seed(best, 1)
`,
        rewards: { items: { [Items.Coins]: 3 } },
      },
      {
        id: 't11-a5',
        stage: 'Stage 5',
        title: 'Max-Petal Sunflower (5× Power!)',
        prompt: 'Plant 4 Sunflowers, record petals[pos] = measure(), and harvest the biggest one for 25 Power!',
        commands: ['petals[pos] = measure()', 'best = max(petals, key=petals.get)'],
        victoryText: 'Topic 11 Mastered! You earned a massive 5× Sunflower Power bonus!',
        setup(engine) {
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 28);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 10);
        },
        starterCode: `# Stage 11.5: Dictionaries & 5x Sunflower Power!
patch = [(1, 1), (1, 2), (2, 1), (2, 2)]
petals = {}

def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)

buy_seed(Entities.Sunflower, 4)
for pos in patch:
    goto(pos[0], pos[1])
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_items(Items.Water) > 0:
        water()
    plant(Entities.Sunflower)
    petals[pos] = measure()

best = max(petals, key=petals.get)
print("Petal map:", petals, "Best:", best)
goto(best[0], best[1])
while not can_harvest():
    pass
harvest()
`,
        objectives: [
          {
            id: 't11-a5-dict',
            label: 'Create a Python dictionary variable ({})',
            check: (ctx) => {
              const cnt = getTypes(ctx).dict;
              return { done: cnt >= 1, current: Math.min(1, cnt), target: 1 };
            },
          },
          {
            id: 't11-a5-plant',
            label: 'Buy seeds & plant 4 Sunflowers',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Sunflower] >= 4,
              current: Math.min(4, ctx.engine.stats.plantedByEntity[Entities.Sunflower]),
              target: 4,
            }),
          },
          {
            id: 't11-a5-max',
            label: 'Harvest the max-petal Sunflower (5× Power!)',
            check: (ctx) => ({
              done: ctx.engine.stats.maxSunflowerHarvested >= 1,
              current: Math.min(1, ctx.engine.stats.maxSunflowerHarvested),
              target: 1,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> in <strong>Fast</strong> mode and watch Pip pick the highest-petal Sunflower!',
        ],
        solutionCode: `patch = [(1, 1), (1, 2), (2, 1), (2, 2)]
petals = {}
def goto(tx, ty):
    while get_pos_x() < tx:
        move(East)
    while get_pos_x() > tx:
        move(West)
    while get_pos_y() < ty:
        move(North)
    while get_pos_y() > ty:
        move(South)
buy_seed(Entities.Sunflower, 4)
for pos in patch:
    goto(pos[0], pos[1])
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_items(Items.Water) > 0:
        water()
    plant(Entities.Sunflower)
    petals[pos] = measure()
best = max(petals, key=petals.get)
goto(best[0], best[1])
while not can_harvest():
    pass
harvest()
`,
        rewards: { items: { [Items.Power]: 30, [Items.Coins]: 25 } },
      },
    ],
  },

  // ================= TOPIC 12: Capstone — Self-Sustaining AI Farmer =================
  {
    id: 'topic-12',
    number: 12,
    tier: 'structures',
    conceptBadge: 'buy_seed() · sell_all() · upgrade_camp()',
    title: 'Capstone: Self-Sustaining AI Farmer!',
    topic: 'Topic 12 · Full Autonomy',
    summary: 'Combine everything into an autonomous AI Farmer brain that earns, plants, gathers, and upgrades!',
    guideHtml: `
      <p>You climbed all the way from <code>print("Hello Merchant!")</code> to building a <strong>Self-Sustaining AI Farmer!</strong></p>
      <ul>
        <li>Harvest Wheat &amp; Carrots, then cash in with <code>sell_all()</code></li>
        <li>Chop Forest Trees for Wood &amp; scoop fresh River Water</li>
        <li>Restock seeds automatically with <code>buy_seed()</code></li>
        <li>Upgrade Camp with <code>upgrade_camp()</code>!</li>
      </ul>
    `,
    activities: [
      {
        id: 't12-a1',
        stage: 'Stage 1',
        title: 'Build the Auto-Market Function',
        prompt: 'Harvest one column of Wheat and run manage_market() to sell surplus crops and buy 2 Carrot seeds!',
        commands: ['def manage_market():', '    sell_all()', '    buy_seed(Entities.Carrot, 2)'],
        victoryText: 'First autonomous block complete: Harvest → Sell → Restock!',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 10);
        },
        starterCode: `# Stage 12.1: First building block — Auto-Market!
def manage_market():
    earned = sell_all()
    if earned > 0:
        print("Sold harvest for +", earned, "g!")
    if num_seeds(Entities.Carrot) < 4 and num_items(Items.Coins) >= 4:
        buy_seed(Entities.Carrot, 2)

for y in range(4):
    if can_harvest():
        harvest()
    move(North)

manage_market()
`,
        objectives: [
          {
            id: 't12-a1-fn',
            label: 'Define a market def function',
            check: (ctx) => {
              const cnt = ctx.userMeta?.funcCount ?? 0;
              return { done: cnt >= 1, current: Math.min(1, cnt), target: 1 };
            },
          },
          {
            id: 't12-a1-sell',
            label: 'Sell at least 1 crop',
            check: (ctx) => ({
              done: ctx.engine.stats.cropsSold >= 1,
              current: Math.min(1, ctx.engine.stats.cropsSold),
              target: 1,
            }),
          },
          {
            id: 't12-a1-buy',
            label: 'Buy 2+ seeds automatically',
            check: (ctx) => ({
              done: ctx.engine.stats.seedsBought >= 2,
              current: Math.min(2, ctx.engine.stats.seedsBought),
              target: 2,
            }),
          },
        ],
        hints: [
          'Press <strong>Run</strong> to see <code>manage_market()</code> turn Wheat into fresh Carrot seeds!',
        ],
        solutionCode: `def manage_market():
    sell_all()
    if num_seeds(Entities.Carrot) < 4 and num_items(Items.Coins) >= 4:
        buy_seed(Entities.Carrot, 2)
for y in range(4):
    if can_harvest():
        harvest()
    move(North)
manage_market()
`,
        rewards: { items: { [Items.Coins]: 3 } },
      },
      {
        id: 't12-a2',
        stage: 'Stage 2',
        title: 'Write the Auto-Gatherer Brain',
        prompt: 'Complete tend_tile() to chop 2+ Trees, fetch Water 2+ times, and sweep every tile!',
        commands: ['if g == Grounds.Water: fetch_water()', 'elif g == Grounds.Forest and can_harvest(): chop()', 'elif g == Grounds.Grassland and can_harvest(): harvest()'],
        victoryText: 'Pip now gathers Water, Wood, and food automatically!',
        starterCode: `# Stage 12.2: Gather every resource across the valley!
def tend_tile():
    g = get_ground_type()
    # Handle Water (fetch_water), Forest (chop), and Grassland (harvest)

size = get_world_size()
for x in range(size):
    for y in range(size):
        tend_tile()
        move(North)
    move(East)
`,
        objectives: [
          {
            id: 't12-a2-visit',
            label: 'Visit all tiles in the valley',
            check: (ctx) => {
              const total = ctx.engine.size * ctx.engine.size;
              const v = ctx.engine.stats.uniqueVisited.length;
              return { done: v >= total, current: Math.min(total, v), target: total };
            },
          },
          {
            id: 't12-a2-chop',
            label: 'Chop 2+ Forest Trees',
            check: (ctx) => ({
              done: ctx.engine.stats.choppedCount >= 2,
              current: Math.min(2, ctx.engine.stats.choppedCount),
              target: 2,
            }),
          },
          {
            id: 't12-a2-water',
            label: 'Fetch River Water 2+ times',
            check: (ctx) => ({
              done: ctx.engine.stats.waterFetchedCount >= 2,
              current: Math.min(2, ctx.engine.stats.waterFetchedCount),
              target: 2,
            }),
          },
        ],
        hints: [
          'Click all 3 command chips inside <code>tend_tile()</code>!',
        ],
        solutionCode: `def tend_tile():
    g = get_ground_type()
    if g == Grounds.Water:
        fetch_water()
    elif g == Grounds.Forest and can_harvest():
        chop()
    elif g == Grounds.Grassland and can_harvest():
        harvest()
size = get_world_size()
for x in range(size):
    for y in range(size):
        tend_tile()
        move(North)
    move(East)
`,
        rewards: { items: { [Items.Coins]: 3 } },
      },
      {
        id: 't12-a3',
        stage: 'Stage 3',
        title: 'Fix the Bankruptcy Bug!',
        prompt: 'Harvest & sell_all() FIRST before buying seeds, check Coins, then buy & plant 3 Carrots!',
        commands: ['sell_all()', 'buy_seed(Entities.Carrot, 3)', 'plant(Entities.Carrot)'],
        victoryText: 'Smart order! Earn first, check budget, then buy and replant.',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = 8;
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 4);
          engine.seeds[Entities.Carrot] = 0;
        },
        starterCode: `# Stage 12.3: Buying too many seeds BEFORE selling fails!
buy_seed(Entities.Carrot, 10)   # Bug! Only 8 Coins!

for i in range(4):
    if can_harvest():
        harvest()
    move(North)

sell_all()
# Move harvest + sell_all() above buy_seed(), buy 3 Carrot seeds, and plant 3 Carrots!
`,
        objectives: [
          {
            id: 't12-a3-earn',
            label: 'Earn 6+ Coins selling crops first',
            check: (ctx) => ({
              done: ctx.engine.stats.coinsEarned >= 6,
              current: Math.min(6, ctx.engine.stats.coinsEarned),
              target: 6,
            }),
          },
          {
            id: 't12-a3-buy',
            label: 'Buy 3+ Carrot seeds',
            check: (ctx) => ({
              done: ctx.engine.stats.boughtBySeed[Entities.Carrot] >= 3,
              current: Math.min(3, ctx.engine.stats.boughtBySeed[Entities.Carrot]),
              target: 3,
            }),
          },
          {
            id: 't12-a3-plant',
            label: 'Plant 3 Carrots in plowed Soil',
            check: (ctx) => ({
              done: ctx.engine.stats.plantedByEntity[Entities.Carrot] >= 3,
              current: Math.min(3, ctx.engine.stats.plantedByEntity[Entities.Carrot]),
              target: 3,
            }),
          },
        ],
        hints: [
          'Delete line 2, harvest & <code>sell_all()</code> first, then buy 3 Carrot seeds and plant 3 Carrots!',
        ],
        solutionCode: `for i in range(4):
    if can_harvest():
        harvest()
    move(North)
sell_all()
if num_items(Items.Coins) >= get_seed_price(Entities.Carrot) * 3:
    buy_seed(Entities.Carrot, 3)
move(North)
for i in range(3):
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_seeds(Entities.Carrot) > 0:
        plant(Entities.Carrot)
    move(North)
`,
        rewards: { items: { [Items.Coins]: 4 } },
      },
      {
        id: 't12-a4',
        stage: 'Stage 4',
        title: 'Multi-Crop Farm & Trade',
        prompt: 'Use plant_here(crop) to plant Carrots AND a Pumpkin (or Sunflower), sweep Wheat, and sell_all() for 15+ Coins!',
        commands: ['buy_seed(Entities.Carrot, 2)', 'buy_seed(Entities.Pumpkin, 1)', 'plant_here(Entities.Carrot)', 'sell_all()'],
        victoryText: 'Diverse farm! Growing multiple crops boosts your village income.',
        setup(engine) {
          engine.worker.x = 2;
          engine.worker.y = 0;
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 20);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 6);
        },
        starterCode: `# Stage 12.4: Grow multiple crops automatically!
def plant_here(crop):
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_seeds(crop) > 0:
        plant(crop)
        if num_items(Items.Water) > 0:
            water()

# Buy 2 Carrot seeds + 1 Pumpkin seed, plant them, sweep Wheat, and sell_all()!
`,
        objectives: [
          {
            id: 't12-a4-fn',
            label: 'Define at least 1 def function',
            check: (ctx) => {
              const cnt = ctx.userMeta?.funcCount ?? 0;
              return { done: cnt >= 1, current: Math.min(1, cnt), target: 1 };
            },
          },
          {
            id: 't12-a4-crops',
            label: 'Plant Carrots AND (Pumpkin or Sunflower)',
            check: (ctx) => {
              const c = ctx.engine.stats.plantedByEntity[Entities.Carrot] >= 1 ? 1 : 0;
              const o =
                ctx.engine.stats.plantedByEntity[Entities.Pumpkin] >= 1 ||
                ctx.engine.stats.plantedByEntity[Entities.Sunflower] >= 1
                  ? 1
                  : 0;
              return { done: c + o === 2, current: c + o, target: 2 };
            },
          },
          {
            id: 't12-a4-earn',
            label: 'Earn 15+ Coins selling harvest',
            check: (ctx) => ({
              done: ctx.engine.stats.coinsEarned >= 15,
              current: Math.min(15, ctx.engine.stats.coinsEarned),
              target: 15,
            }),
          },
        ],
        hints: [
          'Call <code>plant_here(Entities.Carrot)</code> twice and <code>plant_here(Entities.Pumpkin)</code> once, then sweep Wheat and call <code>sell_all()</code>.',
        ],
        solutionCode: `def plant_here(crop):
    if can_harvest():
        harvest()
    if get_ground_type() == Grounds.Grassland:
        till()
    if num_seeds(crop) > 0:
        plant(crop)
        if num_items(Items.Water) > 0:
            water()
buy_seed(Entities.Carrot, 2)
buy_seed(Entities.Pumpkin, 1)
plant_here(Entities.Carrot)
move(North)
plant_here(Entities.Carrot)
move(North)
plant_here(Entities.Pumpkin)
size = get_world_size()
for x in range(size):
    for y in range(size):
        if get_ground_type() == Grounds.Grassland and can_harvest():
            harvest()
        move(North)
    move(East)
sell_all()
`,
        rewards: { items: { [Items.Coins]: 5 } },
      },
      {
        id: 't12-a5',
        stage: 'Stage 5',
        title: 'Self-Sustaining AI Farmer Capstone!',
        prompt: 'Run 3 autonomous cycles combining def, buy_seed(), sell_all(), chopping Wood, fetching Water, earning 20+ Coins, and upgrade_camp()!',
        commands: ['manage_market()', 'tend_tile()', 'upgrade_camp()'],
        victoryText: 'CONGRATULATIONS! You completed all 60 stages and built a self-sustaining AI Farmer!',
        setup(engine) {
          engine.inventory[Items.Coins] = Math.max(engine.inventory[Items.Coins], 16);
          engine.inventory[Items.Wood] = Math.max(engine.inventory[Items.Wood], 4);
          engine.inventory[Items.Water] = Math.max(engine.inventory[Items.Water], 4);
        },
        starterCode: `# Stage 12.5 Capstone: Self-Sustaining AI Farmer!
def manage_market():
    earned = sell_all()
    if earned > 0:
        print("Sold harvest for +", earned, "Coins!")
    if num_seeds(Entities.Carrot) < 4 and num_items(Items.Coins) >= 8:
        buy_seed(Entities.Carrot, 2)
    upgrade_camp()

def tend_tile():
    g = get_ground_type()
    if g == Grounds.Water:
        if num_items(Items.Water) < 12:
            fetch_water()
    elif g == Grounds.Forest:
        if can_harvest():
            chop()
    elif g in [Grounds.Grassland, Grounds.Soil]:
        if can_harvest():
            harvest()
        if get_water() < 0.5 and num_items(Items.Water) > 1:
            water()
        if g == Grounds.Grassland and num_seeds(Entities.Carrot) > 0:
            till()
            plant(Entities.Carrot)
        elif g == Grounds.Soil and get_entity_type() == None and num_seeds(Entities.Carrot) > 0:
            plant(Entities.Carrot)

size = get_world_size()
for cycle in range(3):
    for x in range(size):
        for y in range(size):
            tend_tile()
            move(North)
        move(East)
    manage_market()
    print("Cycle", cycle + 1, "done! Coins:", num_items(Items.Coins))
`,
        objectives: [
          {
            id: 't12-a5-arch',
            label: 'Use def, buy_seed(), and sell()/sell_all()',
            check: (ctx) => {
              const ok =
                (ctx.userMeta?.funcCount ?? 0) >= 1 &&
                usesPattern(ctx, /buy_seed\s*\(/) &&
                usesPattern(ctx, /sell(_all)?\s*\(/);
              return { done: ok, current: ok ? 1 : 0, target: 1 };
            },
          },
          {
            id: 't12-a5-pillars',
            label: 'Chop Wood, fetch Water, and buy a seed',
            check: (ctx) => {
              const w = ctx.engine.stats.choppedCount >= 1 ? 1 : 0;
              const h = ctx.engine.stats.waterFetchedCount >= 1 ? 1 : 0;
              const s = ctx.engine.stats.seedsBought >= 1 ? 1 : 0;
              return { done: w + h + s === 3, current: w + h + s, target: 3 };
            },
          },
          {
            id: 't12-a5-profit',
            label: 'Earn 20+ Coins from selling crops',
            check: (ctx) => ({
              done: ctx.engine.stats.coinsEarned >= 20,
              current: Math.min(20, ctx.engine.stats.coinsEarned),
              target: 20,
            }),
          },
        ],
        hints: [
          'Switch to <strong>Fast</strong> mode and press <strong>Run</strong> to watch your self-sustaining AI Farmer thrive!',
        ],
        solutionCode: `def manage_market():
    sell_all()
    if num_seeds(Entities.Carrot) < 4 and num_items(Items.Coins) >= 4:
        buy_seed(Entities.Carrot, 2)
    upgrade_camp()
def tend_tile():
    g = get_ground_type()
    if g == Grounds.Water and num_items(Items.Water) < 12:
        fetch_water()
    elif g == Grounds.Forest and can_harvest():
        chop()
    elif g in [Grounds.Grassland, Grounds.Soil]:
        if can_harvest():
            harvest()
        if get_water() < 0.5 and num_items(Items.Water) > 1:
            water()
        if g == Grounds.Grassland and num_seeds(Entities.Carrot) > 0:
            till()
            plant(Entities.Carrot)
size = get_world_size()
for cycle in range(3):
    for x in range(size):
        for y in range(size):
            tend_tile()
            move(North)
        move(East)
    manage_market()
`,
        rewards: { items: { [Items.Coins]: 60, [Items.Wood]: 30, [Items.Water]: 10, [Items.Power]: 40 } },
      },
    ],
  },
];

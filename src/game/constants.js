export const Directions = Object.freeze({
  North: 'North',
  East: 'East',
  South: 'South',
  West: 'West',
});

export const Grounds = Object.freeze({
  Camp: 'Camp',
  Market: 'Market',
  Forest: 'Forest',
  Water: 'Water',
  Grassland: 'Grassland',
  Soil: 'Soil',
});

export const Entities = Object.freeze({
  Wheat: 'Wheat',
  Grass: 'Wheat', // Backward-compatible alias
  Tree: 'Tree',
  Stump: 'Stump',
  Bush: 'Bush',
  Carrot: 'Carrot',
  Pumpkin: 'Pumpkin',
  Dead_Pumpkin: 'Dead_Pumpkin',
  Sunflower: 'Sunflower',
});

export const Items = Object.freeze({
  Coins: 'Coins',
  Wood: 'Wood',
  Wheat: 'Wheat',
  Carrot: 'Carrot',
  Pumpkin: 'Pumpkin',
  Water: 'Water',
  Power: 'Power',
  Food: 'Food', // Virtual sum helper: Wheat + Carrot + Pumpkin
});

export const SEED_PRICES = Object.freeze({
  [Entities.Wheat]: 1,
  [Entities.Carrot]: 2,
  [Entities.Pumpkin]: 5,
  [Entities.Sunflower]: 4,
});

export const SELL_PRICES = Object.freeze({
  [Items.Wheat]: 2,
  [Items.Wood]: 3,
  [Items.Carrot]: 6,
  [Items.Pumpkin]: 14,
  [Items.Power]: 2,
});

export const DIRECTION_VECTORS = Object.freeze({
  North: { dx: 0, dy: 1 },
  East: { dx: 1, dy: 0 },
  South: { dx: 0, dy: -1 },
  West: { dx: -1, dy: 0 },
});

export const CROP_CONFIG = Object.freeze({
  [Entities.Wheat]: {
    name: 'Wheat',
    ground: null, // grows on Grassland or Soil
    cost: {},
    usesSeed: false, // Free wild regrowth on Grassland; seeds optional on Soil
    growTime: 2.2,
    yieldItem: Items.Wheat,
    baseYield: 1,
    regrowsOnGrassland: true,
    description: 'Golden wheat that regrows free on Grassland and sells for 2 Coins.',
  },
  [Entities.Bush]: {
    name: 'Bush',
    ground: null,
    cost: {},
    usesSeed: false,
    growTime: 3.4,
    yieldItem: Items.Wood,
    baseYield: 1,
    choppable: true,
    description: 'Hardy woody shrub yielding 1 Wood when chopped or harvested.',
  },
  [Entities.Tree]: {
    name: 'Tree',
    ground: null,
    cost: {},
    usesSeed: false,
    growTime: 6.0,
    yieldItem: Items.Wood,
    baseYield: 3,
    choppable: true,
    description: 'Tall timber tree yielding 3 Wood (sells for 3 Coins each). Regrows from stumps on Forest!',
  },
  [Entities.Stump]: {
    name: 'Stump',
    ground: Grounds.Forest,
    cost: null,
    usesSeed: false,
    growTime: 6.0,
    yieldItem: null,
    baseYield: 0,
    unplantable: true,
    regrowsTo: Entities.Tree,
    description: 'Freshly cut tree stump regrowing into a mature Tree.',
  },
  [Entities.Carrot]: {
    name: 'Carrot',
    ground: Grounds.Soil,
    cost: {},
    usesSeed: true,
    growTime: 4.0,
    yieldItem: Items.Carrot,
    baseYield: 1,
    description: 'Needs plowed Soil + 1 Carrot seed (2g). Sells for 6 Coins!',
  },
  [Entities.Pumpkin]: {
    name: 'Pumpkin',
    ground: Grounds.Soil,
    cost: {},
    usesSeed: true,
    growTime: 5.2,
    yieldItem: Items.Pumpkin,
    baseYield: 1,
    blightChance: 0.2,
    description: 'Needs plowed Soil + 1 Pumpkin seed (5g). Sells for 14g! k×k patches merge into Mega-Pumpkins.',
  },
  [Entities.Dead_Pumpkin]: {
    name: 'Dead_Pumpkin',
    ground: Grounds.Soil,
    cost: null,
    usesSeed: false,
    growTime: Infinity,
    yieldItem: null,
    baseYield: 0,
    unplantable: true,
    description: 'A blighted pumpkin. Replant or harvest to clear it.',
  },
  [Entities.Sunflower]: {
    name: 'Sunflower',
    ground: Grounds.Soil,
    cost: {},
    usesSeed: true,
    growTime: 4.6,
    yieldItem: Items.Power,
    baseYield: 5,
    maxPetalBonusMultiplier: 5,
    minPetals: 7,
    maxPetals: 15,
    minFieldForBonus: 4,
    description: 'Needs plowed Soil + 1 Sunflower seed (4g). Max-petal harvest (4+ planted) yields 5× Power!',
  },
});

export const UPGRADES = Object.freeze([
  {
    id: 'camp',
    name: 'Homestead Camp',
    desc: 'Build up your home landmark at (0, 0) from a campfire tent into a grand estate.',
    levels: [
      { value: 1, label: 'Tent & Campfire', short: 'Tent', cost: {} },
      { value: 2, label: 'Log Cabin', short: 'Cabin', cost: { [Items.Wood]: 6, [Items.Coins]: 12, [Items.Water]: 3 } },
      { value: 3, label: 'Stone Farmhouse', short: 'Farmhouse', cost: { [Items.Wood]: 16, [Items.Coins]: 40, [Items.Water]: 8 } },
      { value: 4, label: 'Grand Homestead', short: 'Estate', cost: { [Items.Wood]: 35, [Items.Coins]: 100, [Items.Water]: 15, [Items.Power]: 30 } },
    ],
  },
  {
    id: 'expand',
    name: 'Expand Valley',
    desc: 'Widen the valley grid with more forest grove, farmland, and river bank.',
    levels: [
      { value: 5, label: '5 × 5', cost: {} },
      { value: 6, label: '6 × 6', cost: { [Items.Wood]: 14, [Items.Coins]: 24 } },
      { value: 7, label: '7 × 7', cost: { [Items.Wood]: 28, [Items.Coins]: 55, [Items.Power]: 20 } },
      { value: 8, label: '8 × 8', cost: { [Items.Wood]: 50, [Items.Coins]: 110, [Items.Power]: 50 } },
    ],
  },
  {
    id: 'speed',
    name: 'AI Thrusters & Tools',
    desc: 'Speeds up your AI Farmer hovering, chopping, water fetching, plowing, and trading.',
    levels: [
      { value: 1.0, label: '1.0× speed', cost: {} },
      { value: 1.5, label: '1.5× speed', cost: { [Items.Wood]: 10, [Items.Coins]: 15 } },
      { value: 2.2, label: '2.2× speed', cost: { [Items.Wood]: 22, [Items.Coins]: 35, [Items.Power]: 20 } },
      { value: 3.5, label: '3.5× speed', cost: { [Items.Wood]: 40, [Items.Coins]: 75, [Items.Power]: 60 } },
    ],
  },
  {
    id: 'yield',
    name: 'Harvest Basket Size',
    desc: 'Multiplies crops harvested and Wood chopped on every swing.',
    levels: [
      { value: 1, label: '1× yield', cost: {} },
      { value: 2, label: '2× yield', cost: { [Items.Wood]: 14, [Items.Coins]: 28 } },
      { value: 3, label: '3× yield', cost: { [Items.Wood]: 26, [Items.Coins]: 60, [Items.Power]: 30 } },
      { value: 5, label: '5× yield', cost: { [Items.Wood]: 50, [Items.Coins]: 120, [Items.Power]: 80 } },
    ],
  },
  {
    id: 'watering',
    name: 'Water Cistern',
    desc: 'Increases bucket yield at the river and maximum stored Water.',
    levels: [
      { value: { fetch: 3, max: 15 }, label: '+3/fetch · max 15', cost: {} },
      { value: { fetch: 5, max: 35 }, label: '+5/fetch · max 35', cost: { [Items.Wood]: 8, [Items.Coins]: 14 } },
      { value: { fetch: 8, max: 75 }, label: '+8/fetch · max 75', cost: { [Items.Wood]: 20, [Items.Coins]: 32, [Items.Power]: 25 } },
      { value: { fetch: 12, max: 150 }, label: '+12/fetch · max 150', cost: { [Items.Wood]: 38, [Items.Coins]: 70, [Items.Power]: 55 } },
    ],
  },
]);

export const ACTION_BASE_DURATIONS = Object.freeze({
  move: 0.22,
  chop: 0.28,
  fetch_water: 0.26,
  water: 0.22,
  harvest: 0.24,
  till: 0.28,
  plow: 0.28,
  plant: 0.22,
  use_item: 0.22,
  buy_seed: 0.2,
  sell: 0.2,
  sell_all: 0.24,
  upgrade_camp: 0.45,
  do_a_flip: 0.7,
  say: 0.14,
  clear: 0.18,
  // Sensors take 0 physical duration
  can_harvest: 0,
  is_near_water: 0,
  get_ground_type: 0,
  get_entity_type: 0,
  get_pos_x: 0,
  get_pos_y: 0,
  get_world_size: 0,
  get_camp_level: 0,
  num_items: 0,
  num_seeds: 0,
  get_price: 0,
  get_seed_price: 0,
  get_water: 0,
  measure: 0,
  get_time: 0,
});

export function getUpgradeDef(id) {
  return UPGRADES.find((u) => u.id === id) || null;
}

export function getUpgradeValue(id, levelIndex) {
  const def = getUpgradeDef(id);
  if (!def) return null;
  const clamped = Math.max(0, Math.min(levelIndex, def.levels.length - 1));
  return def.levels[clamped].value;
}

export function getCampLabel(levelIndex) {
  const def = getUpgradeDef('camp');
  if (!def) return 'Tent';
  const clamped = Math.max(0, Math.min(levelIndex, def.levels.length - 1));
  return def.levels[clamped].short;
}

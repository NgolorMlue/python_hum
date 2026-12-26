export const API_DOC_SECTIONS = [
  {
    title: 'Market & Trade (Village Merchant)',
    items: [
      {
        sig: 'buy_seed(entity, count=1)',
        desc: 'Buy seeds from the Merchant using Coins. Carrot=2g, Sunflower=4g, Pumpkin=5g, Wheat=1g.',
        example: 'buy_seed(Entities.Carrot, 2)',
      },
      {
        sig: 'sell(item, count=1)',
        desc: 'Sell harvested crops, Wood, or Power for Coins. Returns total Coins earned.',
        example: 'earned = sell(Items.Wheat, 2)',
      },
      {
        sig: 'sell_all()',
        desc: 'Sell all Wheat, Carrots, and Pumpkins in your basket at once. Keeps Wood, Water, and Power.',
        example: 'profit = sell_all()',
      },
      {
        sig: 'num_seeds(entity)',
        desc: 'Return how many seeds of Entities.* you own right now.',
        example: 'print(num_seeds(Entities.Carrot))',
      },
      {
        sig: 'get_price(item) / get_seed_price(entity)',
        desc: 'Check the Merchant sell price for an item or buy price for a seed.',
        example: 'profit = get_price(Items.Carrot) - get_seed_price(Entities.Carrot)',
      },
    ],
  },
  {
    title: 'AI Farmer Actions',
    items: [
      {
        sig: 'move(direction)',
        desc: 'Move 1 block North, East, South, or West. Edges wrap around.',
        example: 'move(North)',
      },
      {
        sig: 'plow()',
        desc: 'Turn the grassy block under Pip into soil. Calling it again leaves the soil ready.',
        example: 'plow()',
      },
      {
        sig: 'harvest()',
        desc: 'Harvest ripe Wheat, Carrots, Pumpkins, or Sunflowers into your basket (or chop a Tree).',
        example: 'if can_harvest():\n    harvest()',
      },
      {
        sig: 'chop()',
        desc: 'Chop a mature Tree (+3 Wood) or Bush (+1 Wood). Forest trees regrow from stumps.',
        example: 'if get_entity_type() == Entities.Tree:\n    chop()',
      },
      {
        sig: 'fetch_water() / water()',
        desc: 'fetch_water() scoops from the East River; water() pours 1 Water onto crops for up to 5× speed.',
        example: 'if is_near_water():\n    fetch_water()',
      },
      {
        sig: 'till() / plant(entity)',
        desc: 'till() toggles Grassland ↔ plowed Soil; plant() plants crops (Carrots/Pumpkins/Sunflowers use 1 seed).',
        example: 'if get_ground_type() == Grounds.Grassland:\n    till()\nplant(Entities.Carrot)',
      },
      {
        sig: 'upgrade_camp()',
        desc: 'Upgrade your Camp landmark at (0, 0): Tent → Log Cabin → Stone Farmhouse → Grand Homestead.',
        example: 'upgrade_camp()',
      },
      {
        sig: 'say(text) / print(text) / do_a_flip()',
        desc: 'say() pops a bubble over your AI Farmer; print() talks to the Merchant & Console!',
        example: 'print("Hello Merchant!")\nsay("Ready!")',
      },
      {
        sig: 'clear()',
        desc: 'Reset valley terrain back to fresh trees, wheat, market, and river. Keeps Coins, seeds & camp level.',
        example: 'clear()',
      },
    ],
  },
  {
    title: 'Sensors & Constants',
    items: [
      {
        sig: 'can_harvest() / is_near_water()',
        desc: 'Booleans checking if the tile is ripe to harvest/chop, or beside the blue River.',
        example: 'if can_harvest():\n    harvest()',
      },
      {
        sig: 'get_ground_type() / get_entity_type()',
        desc: 'Inspect tile terrain (Camp, Market, Forest, Water, Grassland, Soil) and crop/tree entity.',
        example: 'if get_ground_type() == Grounds.Forest:\n    chop()',
      },
      {
        sig: 'get_pos_x() / get_pos_y() / get_world_size()',
        desc: 'Check AI Farmer coordinates (Camp is (0, 0), Market is (1, 0)) and grid size N.',
        example: 'size = get_world_size()',
      },
      {
        sig: 'num_items(item)',
        desc: 'Check Coins, Wood, Wheat, Carrot, Pumpkin, Water, Power, or Food (sum of all crops).',
        example: 'num_items(Items.Coins)',
      },
      {
        sig: 'measure() / get_water()',
        desc: 'measure() returns Sunflower petals (7–15) or Mega-Pumpkin size; get_water() returns 0.0–1.0.',
        example: 'petals = measure()',
      },
      {
        sig: 'Grounds / Entities / Items',
        desc: 'Built-in constants for terrain, crops, and resources.',
        example: 'Grounds.Market, Grounds.Forest, Grounds.Water\nEntities.Wheat, Entities.Carrot, Entities.Pumpkin, Entities.Sunflower\nItems.Coins, Items.Wood, Items.Wheat, Items.Carrot, Items.Pumpkin',
      },
    ],
  },
  {
    title: 'Python Learning Ladder Cheat Sheet',
    items: [
      { sig: '1. print()', desc: 'Reply to the Merchant.', example: 'print("My name is Pip")' },
      { sig: '2. move(), plow(), harvest()', desc: 'Move one block and work the field.', example: 'move(North)\nplow()\nharvest()' },
      { sig: '3. Variables and types', desc: 'Use a basket number and a crop name.', example: 'basket = 0\ncrop = "wheat"\nbasket = basket + 1' },
      { sig: '4. Choices', desc: 'Use if, elif, else, comparisons, and logic.', example: 'if can_harvest() and basket < 3:\n    harvest()' },
      { sig: '5. Lists and loops', desc: 'Repeat farm actions and store a row of crops.', example: 'crops = ["wheat", "wheat"]\nfor crop in crops:\n    print(crop)' },
    ],
  },
];

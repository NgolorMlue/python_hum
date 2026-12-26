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
        desc: 'Hover 1 tile North, East, South, or West. Edges wrap seamlessly.',
        example: 'move(North)',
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
      { sig: '1. print() & # Comments', desc: 'Chat with the Merchant and leave notes.', example: 'print("Hello Merchant!")  # note' },
      { sig: '2. Variables (Baskets)', desc: 'Store harvested crops in named baskets.', example: 'wheat_basket = 0\nwheat_basket = wheat_basket + 1' },
      { sig: '3. Data Types', desc: 'str, int, float, bool — inspect with type().', example: 'name = "Carrot"  # str\ncount = 2        # int\nprice = 2.0      # float\nopen_now = True  # bool' },
      { sig: '4. Math & f-strings', desc: 'Compute profits with +, -, *, +=.', example: 'profit = 6 - 2\nprint(f"Profit: {profit}g")' },
      { sig: '5. if / elif / else', desc: 'Make smart farm decisions.', example: 'if num_seeds(Entities.Carrot) > 0:\n    plant(Entities.Carrot)' },
      { sig: '6–8. while, for & Nested Loops', desc: 'Repeat chores and patrol the 2D valley.', example: 'for x in range(size):\n    for y in range(size):\n        move(North)\n    move(East)' },
      { sig: '9. Functions (def)', desc: 'Build reusable AI Farmer skills.', example: 'def restock():\n    buy_seed(Entities.Carrot, 2)' },
      { sig: '10–11. Lists ([]) & Dicts ({})', desc: 'Track Mega-Pumpkin patches & Sunflower petals.', example: 'patch = [(1, 1), (1, 2)]\npetals = {(1, 1): 12}' },
    ],
  },
];

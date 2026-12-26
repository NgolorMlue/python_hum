import { Entities, Grounds, Items } from '../game/constants.js';
import { getMaxListLen, getMaxNumber, getTypes, stdoutMatches, usesPattern } from './helpers.js';

const yes = (done) => ({ done: Boolean(done), current: done ? 1 : 0, target: 1 });
const printed = (pattern) => ({ label: `Print ${pattern}`, check: (ctx) => yes(stdoutMatches(ctx, new RegExp(pattern, 'i'))) });
const codeHas = (pattern, label) => ({ label, check: (ctx) => yes(usesPattern(ctx, pattern)) });
const count = (key, target) => ({ label: `${key} at least ${target}`, check: ({ engine }) => {
  const current = engine.stats[key] || 0;
  return { done: current >= target, current: Math.min(current, target), target };
} });
const at = (x, y) => ({ label: `Reach (${x}, ${y})`, check: ({ engine }) => yes(engine.worker.x === x && engine.worker.y === y) });
const wheat = (target) => ({ label: `Harvest ${target} wheat`, check: ({ engine }) => {
  const current = engine.stats.harvestedByItem[Items.Wheat] || 0;
  return { done: current >= target, current: Math.min(current, target), target };
} });
const size = (target) => ({ label: `${target} × ${target} farm`, check: ({ engine }) => yes(engine.size >= target) });
const type = (name) => ({ label: `Create a ${name} value`, check: (ctx) => yes(getTypes(ctx)[name] > 0) });
const number = (target) => ({ label: `Store ${target} or more in a variable`, check: (ctx) => yes(getMaxNumber(ctx) >= target) });
const basket = (target) => ({ label: `Put ${target} in basket`, check: (ctx) => yes(ctx.userMeta?.primitives?.basket === target) });
const list = (target) => ({ label: `Make a list with ${target} items`, check: (ctx) => yes(getMaxListLen(ctx) >= target) });
const start = (x = 2, y = 1, grid = 5) => (engine) => {
  engine.ensureGridSize(grid);
  if (grid > 5) {
    for (let row = 1; row <= 5; row++) {
      for (let column = 2; column <= 4; column++) {
        const tile = engine.getTile(column, row);
        tile.ground = Grounds.Grassland;
        tile.entity = Entities.Wheat;
        tile.growth = 1;
      }
    }
  }
  engine.worker.x = x;
  engine.worker.y = y;
};

function activity(title, prompt, solution, checks, options = {}) {
  return {
    title, prompt, merchantMessage: options.merchantMessage, starterCode: options.starter || `# ${prompt}\n`, solutionCode: `${solution.trim()}\n`,
    commands: options.commands || solution.trim().split('\n').filter(Boolean).slice(0, 4),
    objectives: checks.map((check, index) => ({ id: `${title}-${index}`, ...check })),
    hints: [options.hint || `Try these commands: <code>${solution.trim().split('\n')[0]}</code>`],
    victoryText: options.victory || `${title} complete!`,
    setup: options.setup || start(), rewards: options.rewards || {},
  };
}
function topic(id, tier, title, conceptBadge, summary, guideHtml, activities) {
  return {
    id: `topic-${id}`, tier, title, conceptBadge, summary, guideHtml,
    topic: `Topic ${id} · ${conceptBadge}`, activities: activities.map((a, index) => ({ ...a, id: `t${id}-a${index + 1}`, stage: `Stage ${index + 1}` })),
  };
}
const merchant = start(1, 0);
const field = start(2, 1);
const lane = start(2, 1);
const msg = (text) => printed(text);
const printCall = codeHas(/\bprint\s*\(/, 'Use print()');
const moveCall = codeHas(/\bmove\s*\(/, 'Use move()');
const tillCall = codeHas(/\bplow\s*\(/, 'Use plow()');
const harvestCall = codeHas(/\bharvest\s*\(/, 'Use harvest()');
const ifCall = codeHas(/\bif\s+[^\n]+:/, 'Use if');
const elseCall = codeHas(/\belse\s*:/, 'Use else');
const elifCall = codeHas(/\belif\s+[^\n]+:/, 'Use elif');
const forCall = codeHas(/\bfor\s+\w+\s+in\s+/, 'Use for');
const whileCall = codeHas(/\bwhile\s+[^\n]+:/, 'Use while');
const recipe = (body) => `# Follow the path one command at a time.\n${body}`;

export const SIMPLE_TOPICS = [
  topic(1, 'foundations', 'Chat with the Merchant', 'print()', 'Reply to each message with print().',
    '<p>The Merchant reads what Python prints. Put your answer in quotes: <code>print("Hello!")</code>. Each activity asks for a particular reply.</p>', [
    activity('Say hello', 'Reply with Hello! using print().', 'print("Hello!")', [printCall, msg('Hello')], { setup: merchant, merchantMessage: 'Hello, farmer!', starter: '# Reply to the Merchant.\nprint("")\n' }),
    activity('Tell your name', 'Reply with My name is Pip using print().', 'print("My name is Pip")', [printCall, msg('My name is Pip')], { setup: merchant, merchantMessage: 'What is your name?', starter: '# Type your reply between the quotes.\nprint("")\n' }),
    activity('Tell your age', 'Reply with I am 10 years old using print().', 'print("I am 10 years old")', [printCall, msg('I am 10 years old')], { setup: merchant, merchantMessage: 'How old are you?', starter: '# Type your reply between the quotes.\nprint("")\n' }),
    activity('Share a favorite', 'Reply with My favorite crop is carrots using print().', 'print("My favorite crop is carrots")', [printCall, msg('My favorite crop is carrots')], { setup: merchant, merchantMessage: 'What is your favorite crop?', starter: '# Type your reply between the quotes.\nprint("")\n' }),
    activity('Finish the chat', 'Print your name, age, favorite crop, and Thank you on separate lines.', 'print("My name is Pip")\nprint("I am 10 years old")\nprint("My favorite crop is carrots")\nprint("Thank you")', [msg('My name is Pip'), msg('I am 10 years old'), msg('favorite crop'), msg('Thank you')], { setup: merchant, merchantMessage: 'Tell me about yourself!', starter: '# Write four print() lines for your reply.\nprint("")\n' }),
  ]),
  topic(2, 'foundations', 'Move Like Turtle', 'move()', 'Move one farm block with each command.',
    '<p><code>move(East)</code>, <code>move(West)</code>, <code>move(North)</code>, and <code>move(South)</code> each move one block. Directions are words without quotes.</p>', [
    activity('One block east', 'Start at (2, 1). Move one block East.', 'move(East)', [moveCall, at(3, 1)], { setup: lane }),
    activity('Two blocks north', 'Start at (2, 1). Move North twice.', 'move(North)\nmove(North)', [count('movesCount', 2), at(2, 3)], { setup: lane }),
    activity('Turn a corner', 'Go East, then North to (3, 2).', 'move(East)\nmove(North)', [count('movesCount', 2), at(3, 2)], { setup: lane }),
    activity('Walk around a square', 'Move East, North, West, South. Return to (2, 1).', 'move(East)\nmove(North)\nmove(West)\nmove(South)', [count('movesCount', 4), at(2, 1)], { setup: lane }),
    activity('Reach the far corner', 'Move from (2, 1) to (4, 3). Four steps total.', 'move(East)\nmove(East)\nmove(North)\nmove(North)', [count('movesCount', 4), at(4, 3)], { setup: lane }),
  ]),
  topic(3, 'foundations', 'Plow the Field', 'plow()', 'Move to grass and turn it into soil.',
    '<p>Move onto a grassy farm block. Call <code>plow()</code> to make soil. Each action goes on its own line.</p>', [
    activity('First plow', 'Plow the grassy block under your farmer.', 'plow()', [tillCall, count('tilledCount', 1)], { setup: field }),
    activity('Next block', 'Plow your block, move North, and plow again.', 'plow()\nmove(North)\nplow()', [count('tilledCount', 2), at(2, 2)], { setup: field }),
    activity('Three block row', 'Plow three blocks in a row toward North.', 'plow()\nmove(North)\nplow()\nmove(North)\nplow()', [count('tilledCount', 3), at(2, 3)], { setup: field }),
    activity('Turn to a new row', 'Plow, move East, and plow another block.', 'plow()\nmove(East)\nplow()', [count('tilledCount', 2), at(3, 1)], { setup: field }),
    activity('Four block patch', 'Plow a 2 by 2 patch starting at (2, 1).', 'plow()\nmove(North)\nplow()\nmove(East)\nplow()\nmove(South)\nplow()', [count('tilledCount', 4), at(3, 1)], { setup: field }),
  ]),
  topic(4, 'foundations', 'Harvest Wheat', 'harvest()', 'Collect ripe wheat with simple action lines.',
    '<p>Golden wheat is ready to collect. <code>harvest()</code> adds it to the farm inventory. Move to the next block for another crop.</p>', [
    activity('One ripe crop', 'Harvest the wheat under your farmer.', 'harvest()', [harvestCall, wheat(1)], { setup: field }),
    activity('Two ripe crops', 'Harvest, move North, and harvest again.', 'harvest()\nmove(North)\nharvest()', [wheat(2), at(2, 2)], { setup: field }),
    activity('Three ripe crops', 'Harvest three blocks in a row.', 'harvest()\nmove(North)\nharvest()\nmove(North)\nharvest()', [wheat(3), at(2, 3)], { setup: field }),
    activity('Turn and collect', 'Harvest two blocks connected by an East move.', 'harvest()\nmove(East)\nharvest()', [wheat(2), at(3, 1)], { setup: field }),
    activity('Harvest a patch', 'Collect four crops from a 2 by 2 patch.', 'harvest()\nmove(North)\nharvest()\nmove(East)\nharvest()\nmove(South)\nharvest()', [wheat(4), at(3, 1)], { setup: field }),
  ]),
  topic(5, 'foundations', 'Fill a Basket', 'variables', 'A variable is a named basket for a value.',
    '<p>Make a basket with <code>basket = 0</code>. After each harvest, update it: <code>basket = basket + 1</code>. Print it to show the Merchant.</p>', [
    activity('Name a basket', 'Make basket = 0, harvest once, then put 1 into basket.', 'basket = 0\nharvest()\nbasket = basket + 1\nprint(basket)', [wheat(1), basket(1), msg('1')], { setup: field }),
    activity('Pack two crops', 'Harvest two blocks and count both in basket.', 'basket = 0\nharvest()\nbasket = basket + 1\nmove(North)\nharvest()\nbasket = basket + 1\nprint(basket)', [wheat(2), basket(2), msg('2')], { setup: field }),
    activity('Label your basket', 'Harvest once and print Wheat: 1 using basket.', 'basket = 0\nharvest()\nbasket = basket + 1\nprint("Wheat:", basket)', [wheat(1), msg('Wheat: 1'), codeHas(/print\s*\([^)]*basket/, 'Print the basket')], { setup: field }),
    activity('Fix the counter', 'Harvest two crops; make basket show 2.', 'basket = 0\nharvest()\nbasket = basket + 1\nmove(North)\nharvest()\nbasket = basket + 1\nprint(basket)', [wheat(2), basket(2), msg('2')], { setup: field, starter: 'basket = 0\nharvest()\nbasket = basket + 1\nmove(North)\nharvest()\n# Add the missing basket update here.\nprint(basket)\n' }),
    activity('Pack three', 'Collect three crops and show 3 in your basket.', 'basket = 0\nharvest()\nbasket = basket + 1\nmove(North)\nharvest()\nbasket = basket + 1\nmove(North)\nharvest()\nbasket = basket + 1\nprint(basket)', [wheat(3), basket(3), msg('3')], { setup: field }),
  ]),
];

SIMPLE_TOPICS.push(
  topic(6, 'control', 'Words and Whole Numbers', 'str + int', 'Use strings for words and integers for counts.',
    '<p><code>"Wheat"</code> is a string. <code>3</code> is an integer. Save both in variables, then print them.</p>', [
    activity('A word', 'Store your name as a string and print it.', 'name = "Pip"\nprint(name)', [type('str'), msg('Pip')]),
    activity('A number', 'Store age as an integer and print it.', 'age = 10\nprint(age)', [type('int'), number(10), msg('10')]),
    activity('Word and count', 'Store crop = "wheat" and count = 2. Print both.', 'crop = "wheat"\ncount = 2\nprint(crop, count)', [type('str'), type('int'), msg('wheat 2')]),
    activity('A harvest receipt', 'Harvest two crops, then print Wheat: 2 from a number variable.', 'count = 0\nharvest()\ncount = count + 1\nmove(North)\nharvest()\ncount = count + 1\nprint("Wheat:", count)', [wheat(2), number(2), msg('Wheat: 2')]),
    activity('Add another', 'Start with 2, add 1, and print Total: 3.', 'total = 2\ntotal = total + 1\nprint("Total:", total)', [type('int'), number(3), msg('Total: 3')]),
  ]),
  topic(7, 'control', 'Two Choices', 'if / else', 'Choose one action when something is true and another when false.',
    '<p><code>if ready:</code> runs the indented line when ready is true. <code>else:</code> runs the other choice.</p>', [
    activity('Ready to pick', 'Set ready = True. Print Pick! when ready, or Wait. otherwise.', 'ready = True\nif ready:\n    print("Pick!")\nelse:\n    print("Wait.")', [type('bool'), ifCall, elseCall, msg('Pick!')]),
    activity('Not ready yet', 'Set ready = False. Print Wait. from the else branch.', 'ready = False\nif ready:\n    print("Pick!")\nelse:\n    print("Wait.")', [type('bool'), ifCall, elseCall, msg('Wait')]),
    activity('Harvest if ready', 'Use can_harvest() in if. Harvest if true, or print Wait. if false.', 'if can_harvest():\n    harvest()\nelse:\n    print("Wait.")', [ifCall, elseCall, wheat(1)]),
    activity('Choose a tool', 'Set ready = True. If ready, harvest; otherwise plow.', 'ready = True\nif ready:\n    harvest()\nelse:\n    plow()', [ifCall, elseCall, wheat(1)]),
    activity('Tell the Merchant', 'Harvest if wheat is ready; print Collected. Otherwise print Waiting.', 'if can_harvest():\n    harvest()\n    print("Collected")\nelse:\n    print("Waiting")', [ifCall, elseCall, wheat(1), msg('Collected')]),
  ]),
  topic(8, 'control', 'Three Choices', 'if / elif / else', 'Use elif to add a third branch.',
    '<p><code>elif</code> means “otherwise, if”. Check first condition, then the next, then <code>else</code>.</p>', [
    activity('Wheat choice', 'Set crop = "wheat". Print Harvest wheat for wheat, Plow for soil, or Wait otherwise.', 'crop = "wheat"\nif crop == "wheat":\n    print("Harvest wheat")\nelif crop == "soil":\n    print("Plow")\nelse:\n    print("Wait")', [ifCall, elifCall, elseCall, msg('Harvest wheat')]),
    activity('Soil choice', 'Set crop = "soil" and print Plow from elif.', 'crop = "soil"\nif crop == "wheat":\n    print("Harvest wheat")\nelif crop == "soil":\n    print("Plow")\nelse:\n    print("Wait")', [ifCall, elifCall, elseCall, msg('Plow')]),
    activity('Unknown choice', 'Set crop = "stone" and print Wait from else.', 'crop = "stone"\nif crop == "wheat":\n    print("Harvest wheat")\nelif crop == "soil":\n    print("Plow")\nelse:\n    print("Wait")', [ifCall, elifCall, elseCall, msg('Wait')]),
    activity('Choose a farm action', 'If the tile is wheat, harvest it. If it is soil, print Soil. Otherwise print Other.', 'tile = get_entity_type()\nif tile == Entities.Wheat:\n    harvest()\nelif get_ground_type() == Grounds.Soil:\n    print("Soil")\nelse:\n    print("Other")', [ifCall, elifCall, elseCall, wheat(1)]),
    activity('Receipt choices', 'Print Full for 3, Almost for 2, or Empty for other basket counts.', 'basket = 3\nif basket == 3:\n    print("Full")\nelif basket == 2:\n    print("Almost")\nelse:\n    print("Empty")', [ifCall, elifCall, elseCall, msg('Full')]),
  ]),
  topic(9, 'control', 'Compare Values', '== < >', 'Use comparisons to answer farm questions.',
    '<p><code>==</code> means equal. <code>&lt;</code> means less than. <code>&gt;</code> means greater than. Each gives True or False.</p>', [
    activity('Equal count', 'Use == to check whether basket has 2 crops. Print Full.', 'basket = 2\nif basket == 2:\n    print("Full")', [codeHas(/==/, 'Use =='), msg('Full')]),
    activity('Less than goal', 'Use < to see whether basket needs more crops. Print More.', 'basket = 1\nif basket < 3:\n    print("More")', [codeHas(/</, 'Use <'), msg('More')]),
    activity('More than one', 'Use > to check if basket has more than one crop. Print Plenty.', 'basket = 3\nif basket > 1:\n    print("Plenty")', [codeHas(/>/, 'Use >'), msg('Plenty')]),
    activity('At least two', 'Use >= to check whether basket has at least two. Print Ready.', 'basket = 2\nif basket >= 2:\n    print("Ready")', [codeHas(/>=/, 'Use >='), msg('Ready')]),
    activity('Different crop', 'Use != to check that crop is not carrot. Print Wheat.', 'crop = "wheat"\nif crop != "carrot":\n    print("Wheat")', [codeHas(/!=/, 'Use !='), msg('Wheat')]),
  ]),
  topic(10, 'control', 'Combine Questions', 'and / or / not', 'Put two farm questions together.',
    '<p><code>and</code> needs both conditions. <code>or</code> needs either one. <code>not</code> reverses a Boolean.</p>', [
    activity('Both ready', 'Use and to check ripe and basket_has_room. Print Pick.', 'ripe = True\nbasket_has_room = True\nif ripe and basket_has_room:\n    print("Pick")', [codeHas(/\band\b/, 'Use and'), msg('Pick')]),
    activity('Either crop', 'Use or to accept wheat or carrot. Print Crop.', 'crop = "wheat"\nif crop == "wheat" or crop == "carrot":\n    print("Crop")', [codeHas(/\bor\b/, 'Use or'), msg('Crop')]),
    activity('Not full', 'Use not to check full = False. Print Room.', 'full = False\nif not full:\n    print("Room")', [codeHas(/\bnot\b/, 'Use not'), msg('Room')]),
    activity('Safe harvest', 'Use and with can_harvest() and a basket limit. Harvest one wheat.', 'basket = 0\nif can_harvest() and basket < 3:\n    harvest()\n    basket = basket + 1', [codeHas(/\band\b/, 'Use and'), wheat(1), basket(1)]),
    activity('Two rules', 'Use and and not to check ready and not full. Print Go.', 'ready = True\nfull = False\nif ready and not full:\n    print("Go")', [codeHas(/\band\b/, 'Use and'), codeHas(/\bnot\b/, 'Use not'), msg('Go')]),
  ]),
);

SIMPLE_TOPICS.push(
  topic(11, 'control', 'Repeat an Action', 'loops', 'A loop repeats commands without copying lines.',
    '<p><code>for step in range(3):</code> repeats its indented lines three times. Start with a small number so you can watch each move.</p>', [
    activity('Three moves', 'Repeat move(North) three times with a loop.', 'for step in range(3):\n    move(North)', [forCall, count('movesCount', 3), at(2, 4)], { setup: field }),
    activity('Two crops', 'Use a loop to harvest two crops in a row.', 'for step in range(2):\n    harvest()\n    move(North)', [forCall, wheat(2)], { setup: field }),
    activity('Three crops', 'Use a loop to harvest three crops in a row.', 'for step in range(3):\n    harvest()\n    move(North)', [forCall, wheat(3)], { setup: field }),
    activity('Three plows', 'Use a loop to plow three blocks in a row.', 'for step in range(3):\n    plow()\n    move(North)', [forCall, count('tilledCount', 3)], { setup: field }),
    activity('Count the steps', 'Print Step three times from a loop, then reach (2, 4).', 'for step in range(3):\n    print("Step")\n    move(North)', [forCall, count('movesCount', 3), { label: 'Print Step three times', check: ({ stdoutLines }) => yes(stdoutLines.filter((line) => /Step/.test(line)).length >= 3) }], { setup: field }),
  ]),
  topic(12, 'control', 'Store a Row in a List', 'lists []', 'A list holds several values in order.',
    '<p>A Python list looks like <code>row = ["wheat", "wheat"]</code>. The first item is <code>row[0]</code>. You can repeat an action for each item.</p>', [
    activity('Make a list', 'Make a list of three crop names and print it.', 'crops = ["wheat", "carrot", "wheat"]\nprint(crops)', [type('list'), list(3), msg('wheat')]),
    activity('First crop', 'Make a list with two crops. Print its first item.', 'crops = ["wheat", "carrot"]\nprint(crops[0])', [type('list'), list(2), codeHas(/\[0\]/, 'Use [0]'), msg('wheat')]),
    activity('Count a list', 'Make three crops and print 3 using len().', 'crops = ["wheat", "wheat", "carrot"]\nprint(len(crops))', [list(3), codeHas(/\blen\s*\(/, 'Use len()'), msg('3')]),
    activity('Add to the row', 'Start with two crops. Append another and print the list.', 'crops = ["wheat", "wheat"]\ncrops.append("carrot")\nprint(crops)', [list(3), codeHas(/\.append\s*\(/, 'Use append()'), msg('carrot')]),
    activity('Visit each crop', 'Print every crop in a three item list.', 'crops = ["wheat", "carrot", "wheat"]\nfor crop in crops:\n    print(crop)', [list(3), forCall, { label: 'Print all three crops', check: ({ stdoutLines }) => yes(stdoutLines.length >= 3) }]),
  ]),
  topic(13, 'control', 'Keep Going While Needed', 'while', 'Use while until a goal is reached.',
    '<p><code>while basket &lt; 3:</code> repeats while the test stays true. Change the basket inside the loop so it ends.</p>', [
    activity('Count to three', 'Use while to count basket from 0 to 3, then print 3.', 'basket = 0\nwhile basket < 3:\n    basket = basket + 1\nprint(basket)', [whileCall, basket(3), msg('3')]),
    activity('Walk two blocks', 'Use while and a step counter to move North twice.', 'steps = 0\nwhile steps < 2:\n    move(North)\n    steps = steps + 1', [whileCall, count('movesCount', 2), at(2, 3)], { setup: field }),
    activity('Fill a small basket', 'Use while to harvest two crops and count them.', 'basket = 0\nwhile basket < 2:\n    harvest()\n    basket = basket + 1\n    move(North)\nprint(basket)', [whileCall, wheat(2), basket(2)], { setup: field }),
    activity('Reach a column', 'Use while and get_pos_y() to reach row 3.', 'while get_pos_y() < 3:\n    move(North)', [whileCall, at(2, 3)], { setup: field }),
    activity('Harvest to a goal', 'Use while to harvest three crops, count them, then print 3.', 'basket = 0\nwhile basket < 3:\n    harvest()\n    basket = basket + 1\n    move(North)\nprint(basket)', [whileCall, wheat(3), basket(3), msg('3')], { setup: field }),
  ]),
  topic(14, 'control', 'Farm with For', 'for', 'Use for to farm rows and count the result.',
    '<p><code>for block in range(3):</code> repeats exactly three times. Put harvest and move on indented lines.</p>', [
    activity('Walk a row', 'Use for to move three blocks North.', 'for block in range(3):\n    move(North)', [forCall, count('movesCount', 3), at(2, 4)], { setup: field }),
    activity('Harvest a row', 'Use for to harvest three blocks.', 'for block in range(3):\n    harvest()\n    move(North)', [forCall, wheat(3)], { setup: field }),
    activity('Plow a row', 'Use for to plow three blocks.', 'for block in range(3):\n    plow()\n    move(North)', [forCall, count('tilledCount', 3)], { setup: field }),
    activity('Fill and count', 'Use for to collect three crops into basket and print 3.', 'basket = 0\nfor block in range(3):\n    harvest()\n    basket = basket + 1\n    move(North)\nprint(basket)', [forCall, wheat(3), basket(3), msg('3')], { setup: field }),
    activity('Four crop column', 'On the larger farm, use for to harvest four blocks.', 'for block in range(4):\n    harvest()\n    move(North)', [forCall, wheat(4), size(6)], { setup: start(2, 1, 6) }),
  ]),
  topic(15, 'structures', 'Automate the Farm', 'farm goal', 'Combine movement, checks, a list, a basket, and loops.',
    '<p>Farm gets larger. Check each tile before harvesting, add crops to a basket, and print the total when done.</p>', [
    activity('Automatic three', 'Use a loop and can_harvest() to collect three crops.', 'basket = 0\nfor block in range(3):\n    if can_harvest():\n        harvest()\n        basket = basket + 1\n    move(North)\nprint(basket)', [forCall, ifCall, wheat(3), basket(3)], { setup: field }),
    activity('A larger column', 'On a 6 by 6 farm, harvest four blocks with a loop and print the count.', 'basket = 0\nfor block in range(4):\n    if can_harvest():\n        harvest()\n        basket = basket + 1\n    move(North)\nprint(basket)', [size(6), forCall, wheat(4), basket(4)], { setup: start(2, 1, 6) }),
    activity('Use a plan list', 'Make a four item plan list, loop over it, and harvest four crops.', 'plan = ["pick", "pick", "pick", "pick"]\nbasket = 0\nfor job in plan:\n    if can_harvest():\n        harvest()\n        basket = basket + 1\n    move(North)\nprint(basket)', [list(4), forCall, wheat(4), basket(4)], { setup: start(2, 1, 6) }),
    activity('Two columns', 'On a 7 by 7 farm, harvest two columns of four crops each.', 'basket = 0\nfor column in range(2):\n    for block in range(4):\n        if can_harvest():\n            harvest()\n            basket = basket + 1\n        move(North)\n    for step in range(4):\n        move(South)\n    move(East)\nprint(basket)', [size(7), forCall, wheat(8), basket(8)], { setup: start(2, 1, 7) }),
    activity('Final farm automation', 'On an 8 by 8 farm, harvest three columns of five crops. Print Total: 15.', 'basket = 0\nfor column in range(3):\n    for block in range(5):\n        if can_harvest():\n            harvest()\n            basket = basket + 1\n        move(North)\n    for step in range(5):\n        move(South)\n    move(East)\nprint("Total:", basket)', [size(8), forCall, ifCall, wheat(15), basket(15), msg('Total: 15')], { setup: start(2, 1, 8) }),
  ]),
);

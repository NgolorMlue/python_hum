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
    title, prompt, merchantMessage: options.merchantMessage, chatChoices: options.chatChoices,
    chatVariable: options.chatVariable, chatRequireChange: options.chatRequireChange,
    chatFreeAnswer: options.chatFreeAnswer, chatReply: options.chatReply,
    chatPrefix: options.chatPrefix, chatSuffix: options.chatSuffix,
    chatIntent: options.chatIntent, chatSubject: options.chatSubject,
    starterCode: options.starter || `# ${prompt}\n`, solutionCode: `${solution.trim()}\n`,
    commands: options.commands || solution.trim().split('\n').filter(Boolean).slice(0, 4),
    objectives: [...checks, ...(options.chatChoices ? [{ label: 'Reply to the Merchant', check: (ctx) => yes(checkChatAnswer(options, ctx).done) }] : [])].map((check, index) => ({ id: `${title}-${index}`, ...check })),
    hints: [options.hint || `Try these commands: <code>${solution.trim().split('\n')[0]}</code>`],
    victoryText: options.victory || `${title} complete!`,
    setup: options.setup || start(), rewards: options.rewards || {},
  };
}
function topic(id, tier, title, conceptBadge, summary, guideHtml, activities) {
  const stages = activities.length === 5
    ? [...activities, ...activities.map((a) => ({
      ...a,
      title: `${a.title} on your own`,
      prompt: `${a.prompt} Write the code without a suggested answer.`,
      starterCode: `# ${a.prompt}\n`,
      commands: [],
    }))]
    : activities;
  return {
    id: `topic-${id}`, tier, title, conceptBadge, summary, guideHtml,
    topic: `Topic ${id} · ${conceptBadge}`, activities: stages.map((a, index) => ({
      ...a,
      id: `t${id}-a${index + 1}`,
      stage: `Stage ${index + 1}`,
      practiceMode: index < 3 ? 'tutorial' : index < 5 ? 'guided' : 'independent',
      commands: index >= 5 ? [] : a.commands,
      starterCode: index >= 3 && index < 5 ? '# Type each line from the guide below.\n' : a.starterCode,
      suggestedCodes: index < 3
        ? (a.chatChoices
          ? a.chatChoices.map((choice) => a.chatVariable
            ? a.solutionCode.replace(`${a.chatVariable} = "${a.chatChoices[0]}"`, `${a.chatVariable} = ${JSON.stringify(choice)}`)
            : `print(${JSON.stringify(choice)})\n`)
          : [a.solutionCode])
        : [],
      guidedLines: index >= 3 && index < 5 ? a.solutionCode.trimEnd().split('\n') : [],
    })),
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

export function checkChatAnswer(activity, ctx) {
  if (!activity.chatChoices || !ctx.userMeta) return { done: false, feedback: '' };
  const choices = activity.chatChoices;
  const lines = ctx.stdoutLines.map((line) => String(line).trim()).filter(Boolean);
  const expected = activity.chatRequireChange ? 2 : 1;
  const example = activity.chatVariable
    ? `${activity.chatVariable} = "${choices[0]}"\n${activity.chatPrefix !== undefined ? `print("${activity.chatPrefix}" + ${activity.chatVariable}${activity.chatSuffix ? ` + "${activity.chatSuffix}"` : ''})` : `print(${activity.chatVariable})`}`
    : `print("${choices.includes('Hi!') ? 'Hi!' : choices[0]}")`;
  const retry = activity.chatPrefix !== undefined
    ? `Store your own answer in ${activity.chatVariable}, then join it into a sentence with +. Example:\n${example}`
    : activity.chatFreeAnswer
    ? `Type your own answer inside the double quotes and try again. Example:\n${example}`
    : `Type ${choices.join(', ')} inside the double quotes and try again. Example:\n${example}`;
  const scope = checkChatCode(activity, ctx.code);
  if (scope) return { done: false, feedback: scope };
  if (lines.length !== expected) return { done: false, feedback: `I need ${expected === 1 ? 'one printed answer' : 'two printed answers'}. ${retry}` };
  if (lines.some((line) => !activity.chatFreeAnswer && !choices.includes(line))) return { done: false, feedback: `I don't understand that answer. ${retry}` };
  if (activity.chatIntent === 'question' && (!lines[0].endsWith('?') || !/\b(?:what|when|where|why|who|how|which|is|are|do|does|did|can|could|would|will|may|should)\b/i.test(lines[0]))) {
    return { done: false, feedback: 'That sounds like a statement. Ask me a question ending in ?. For example: print("When does the market close?")' };
  }
  if (activity.chatSubject && !activity.chatSubject.test(lines[0])) {
    return { done: false, feedback: 'Ask me about my stall or the market. For example: print("What do you sell here?")' };
  }
  if (!activity.chatVariable) return { done: true, feedback: activity.chatReply?.replace('{answer}', lines[0]) || 'Thanks for telling me!' };
  const name = activity.chatVariable;
  const value = ctx.userMeta.primitives?.[name];
  if (typeof value !== 'string') return { done: false, feedback: `Store your answer in ${name}, then use it in print(). ${retry}` };
  if (!activity.chatFreeAnswer && !choices.includes(value)) return { done: false, feedback: `The value in ${name} is outside my choices. ${retry}` };
  if (!new RegExp(`\\bprint\\s*\\([^\\n]*\\b${name}\\b`).test(ctx.code)) return { done: false, feedback: `Use ${name} inside print() so I can read it.` };
  const expectedReply = activity.chatPrefix !== undefined ? `${activity.chatPrefix}${value}${activity.chatSuffix || ''}` : value;
  if (lines.at(-1) !== expectedReply) return { done: false, feedback: `Your printed answer should include the words around ${name}. ${retry}` };
  if (activity.chatRequireChange && lines[0] === lines[1]) return { done: false, feedback: `Change ${name} to a different choice before printing it again.` };
  return { done: true, feedback: activity.chatReply?.replace('{answer}', value) || `I’ll remember ${value}.` };
}

export function checkChatCode(activity, code) {
  if (!activity.chatChoices) return '';
  const lines = code.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  const name = activity.chatVariable;
  const allowed = name
    ? new RegExp(`^(?:${name}\\s*=|print\\s*\\()`)
    : /^print\s*\(/;
  const required = name ? (activity.chatRequireChange ? 4 : 2) : 1;
  if (lines.length !== required || lines.some((line) => !allowed.test(line) || /;|\b(?:move|plow|harvest|eval|exec|__import__)\s*\(/.test(line))) {
    const example = name ? `${name} = "${activity.chatChoices[0]}"\n${activity.chatPrefix !== undefined ? `print("${activity.chatPrefix}" + ${name}${activity.chatSuffix ? ` + "${activity.chatSuffix}"` : ''})` : `print(${name})`}` : `print("${activity.chatChoices.includes('Hi!') ? 'Hi!' : activity.chatChoices[0]}")`;
    return `Stay with this activity: use only ${name ? `${name} and one print() reply` : 'one print() reply'}. Example:\n${example}`;
  }
  if (name && lines.some((line, index) => index % 2 === 0 ? !new RegExp(`^${name}\\s*=`).test(line) : !/^print\s*\(/.test(line))) {
    return `First put your answer in ${name}, then use print(${name}).`;
  }
  const offTopic = lines.some((line, index) => {
    const stripped = line.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
    const malformed = /["']/.test(stripped.replace(/""/g, '')) || (line.startsWith('print') && !line.endsWith(')'));
    if (malformed) return false; // Let Python report the syntax error in the chat.
    if (!name) return !/^print\s*\(\s*(?:""|\d+)\s*\)$/.test(stripped);
    return index % 2 === 0
      ? !new RegExp(`^${name}\\s*=\\s*(?:""|[a-zA-Z_]\\w*)$`).test(stripped)
      : !new RegExp(activity.chatPrefix !== undefined
        ? `^print\\s*\\(\\s*""\\s*\\+\\s*${name}${activity.chatSuffix ? '\\s*\\+\\s*""' : ''}\\s*\\)$`
        : `^print\\s*\\(\\s*${name}\\s*\\)$`).test(stripped);
  });
  if (offTopic) return `This activity only needs ${name ? `${name} and one print() reply` : 'print("your answer")'}. Try the example in the Hint.`;
  return '';
}


function concatChat(title, question, name, choices, prefix, suffix, reply) {
  return activity(title, `Store an answer in ${name}, then join it into a sentence with +.`,
    `${name} = "${choices[0]}"\nprint("${prefix}" + ${name} + "${suffix}")`, [], {
      setup: merchant, merchantMessage: question, chatChoices: choices, chatFreeAnswer: true,
      chatVariable: name, chatPrefix: prefix, chatSuffix: suffix, chatReply: reply,
      starter: `# Store a word, then make a sentence.\n${name} = ""\nprint("${prefix}" + ${name} + "${suffix}")\n`,
    });
}

export const SIMPLE_TOPICS = [
  topic(1, 'foundations', 'Chat with the Merchant', 'print()', 'Reply to the Merchant with print().',
    '<p>What Python prints appears as your reply. Put words inside quotes: <code>print("Hello!")</code>. You can use your own answer for personal questions.</p>', [
    activity('Say hello', 'Greet the Merchant with one of the replies shown.', 'print("Hello!")', [printCall], { setup: merchant, merchantMessage: 'Hey there! Glad you came by. How are you greeting me today?', chatChoices: ['Hello!', 'Hi!', 'Good morning!'], chatReply: 'It’s good to see you!', starter: '# Say hello.\nprint("")\n' }),
    activity('Tell your name', 'Tell the Merchant your name with print().', 'print("Pip")', [printCall], { setup: merchant, merchantMessage: 'I’m Mira. What should I call you?', chatChoices: ['Pip', 'Ada', 'Sam'], chatFreeAnswer: true, chatReply: 'Nice to meet you, {answer}!', starter: '# Print your name.\nprint("")\n' }),
    activity('Tell your age', 'Tell the Merchant your age with print().', 'print("10")', [printCall], { setup: merchant, merchantMessage: 'How old are you, if you don’t mind me asking?', chatChoices: ['8', '9', '10'], chatFreeAnswer: true, chatReply: 'Thanks for telling me!', starter: '# Print your age.\nprint("")\n' }),
    activity('Share a favorite', 'Tell the Merchant your favorite crop with print().', 'print("Carrot")', [printCall], { setup: merchant, merchantMessage: 'The harvest smells wonderful today. Which crop is your favorite?', chatChoices: ['Carrot', 'Wheat', 'Pumpkin'], chatFreeAnswer: true, chatReply: '{answer} sounds delicious!', starter: '# Print your favorite crop.\nprint("")\n' }),
    activity('Finish the chat', 'Send one of the goodbye replies shown.', 'print("Thank you!")', [printCall], { setup: merchant, merchantMessage: 'I should get back to my stall. See you around?', chatChoices: ['Bye!', 'Thank you!', 'See you!'], chatReply: 'See you soon!', starter: '# Say goodbye.\nprint("")\n' }),
    activity('Ask about the stall', 'Ask the Merchant a question about the stall.', 'print("What do you sell here?")', [printCall], { setup: merchant, merchantMessage: 'You’re looking at my stall. Anything you’d like to ask?', chatChoices: ['What do you sell here?', 'Is the market open?', 'How is business?'], chatFreeAnswer: true, chatIntent: 'question', chatSubject: /market|stall|sell|buy|price|shop|bread|open|close|business|crop|seed/i, chatReply: 'I’m glad you asked!', starter: '# Write your question.\n' }),
    activity('Talk about the sky', 'Reply to the Merchant in a sentence.', 'print("The sky looks beautiful today.")', [printCall], { setup: merchant, merchantMessage: 'Look at those clouds! What do you think of the sky?', chatChoices: ['The sky looks beautiful today.', 'I hope it stays sunny.', 'Those clouds look fluffy.'], chatFreeAnswer: true, chatReply: 'I like hearing your thoughts.', starter: '# Write your reply.\n' }),
    activity('Share a plan', 'Tell the Merchant what you plan to do today.', 'print("I am going to explore the village.")', [printCall], { setup: merchant, merchantMessage: 'What are you planning to do after this?', chatChoices: ['I am going to explore the village.', 'I will visit a friend.', 'I will rest at home.'], chatFreeAnswer: true, chatReply: 'That sounds like a lovely plan.', starter: '# Write your plan.\n' }),
    activity('Ask a question', 'Ask the Merchant one question.', 'print("When does the market close?")', [printCall], { setup: merchant, merchantMessage: 'Before you go, is there anything else you’d like to know?', chatChoices: ['When does the market close?', 'Where is the river?', 'Do you have fresh bread?'], chatFreeAnswer: true, chatIntent: 'question', chatReply: 'Good question. Let’s talk about it!', starter: '# Write your question.\n' }),
    activity('Leave a note', 'Leave the Merchant one friendly sentence.', 'print("I enjoyed talking with you, Mira.")', [printCall], { setup: merchant, merchantMessage: 'It was nice meeting you. What would you like to say before you leave?', chatChoices: ['I enjoyed talking with you, Mira.', 'Have a wonderful day!', 'I will come back soon.'], chatFreeAnswer: true, chatReply: 'That made my day. Thank you!', starter: '# Write your note.\n' }),
  ]),
  topic(2, 'foundations', 'Chat with Variables', 'variables', 'Keep your answers in variables, then print them.',
    '<p>A variable keeps a value. Store your answer like <code>breakfast = "Pancakes"</code>, then reply with <code>print(breakfast)</code>. You may choose your own answer.</p>', [
    activity('Breakfast chat', 'Store your breakfast in breakfast, then print the variable.', 'breakfast = "Pancakes"\nprint(breakfast)', [], { setup: merchant, merchantMessage: 'The market just opened, and I’m hungry. What would you eat for breakfast?', chatChoices: ['Pancakes', 'Eggs', 'Toast'], chatFreeAnswer: true, chatVariable: 'breakfast', chatReply: '{answer} sounds like a good start to the day!', starter: '# Keep your answer in a variable.\nbreakfast = ""\nprint(breakfast)\n' }),
    activity('Weather chat', 'Store your favorite weather in weather, then print the variable.', 'weather = "Sunny"\nprint(weather)', [], { setup: merchant, merchantMessage: 'It’s warm out here today. What kind of weather do you like?', chatChoices: ['Sunny', 'Rainy', 'Snowy'], chatFreeAnswer: true, chatVariable: 'weather', chatReply: 'I can picture a {answer} day!', starter: '# Keep your answer in a variable.\nweather = ""\nprint(weather)\n' }),
    activity('Weekend chat', 'Store a place you would visit in place, then print the variable.', 'place = "Beach"\nprint(place)', [], { setup: merchant, merchantMessage: 'If you could go anywhere this weekend, where would you visit?', chatChoices: ['Beach', 'Forest', 'Mountains'], chatFreeAnswer: true, chatVariable: 'place', chatReply: 'I’d love to hear about {answer} when you get back.', starter: '# Keep your answer in a variable.\nplace = ""\nprint(place)\n' }),
    activity('Market gift', 'Store a gift in gift, then print the variable.', 'gift = "Flowers"\nprint(gift)', [], { setup: merchant, merchantMessage: 'I’m picking a gift for a friend. What would you give them?', chatChoices: ['Flowers', 'Book', 'Cookies'], chatFreeAnswer: true, chatVariable: 'gift', chatReply: '{answer} would make a thoughtful gift.', starter: '# Keep your answer in a variable.\ngift = ""\nprint(gift)\n' }),
    activity('Change your mind', 'Print one snack from snack, change it, then print the new snack.', 'snack = "Apple"\nprint(snack)\nsnack = "Cookie"\nprint(snack)', [], { setup: merchant, merchantMessage: 'I’m packing a snack for the road. What should I take? You can change your mind.', chatChoices: ['Apple', 'Cookie', 'Sandwich'], chatFreeAnswer: true, chatVariable: 'snack', chatRequireChange: true, chatReply: 'All right, I’ll pack {answer} instead!', starter: '# Pick a snack, print it, change it, then print again.\nsnack = ""\nprint(snack)\nsnack = ""\nprint(snack)\n' }),
    activity('Favorite color', 'Store a color in color and print it.', 'color = "Green"\nprint(color)', [], { setup: merchant, merchantMessage: 'I’m painting a sign. What color would look good?', chatChoices: ['Green', 'Blue', 'Yellow'], chatFreeAnswer: true, chatVariable: 'color', chatReply: 'I can picture it in {answer}.', starter: '# Store your color and print it.\n' }),
    activity('Music for the stall', 'Store a music style in music and print it.', 'music = "Jazz"\nprint(music)', [], { setup: merchant, merchantMessage: 'What music should I play at the stall?', chatChoices: ['Jazz', 'Folk', 'Pop'], chatFreeAnswer: true, chatVariable: 'music', chatReply: '{answer} would make the market lively.', starter: '# Store your music and print it.\n' }),
    activity('Market pet', 'Store a pet name in pet and print it.', 'pet = "Mochi"\nprint(pet)', [], { setup: merchant, merchantMessage: 'A little cat has been visiting me. What should I name it?', chatChoices: ['Mochi', 'Sunny', 'Pebble'], chatFreeAnswer: true, chatVariable: 'pet', chatReply: '{answer} is a sweet name.', starter: '# Store the cat’s name and print it.\n' }),
    activity('Favorite season', 'Store a season in season and print it.', 'season = "Spring"\nprint(season)', [], { setup: merchant, merchantMessage: 'The year goes by so quickly. Which season do you enjoy most?', chatChoices: ['Spring', 'Summer', 'Winter'], chatFreeAnswer: true, chatVariable: 'season', chatReply: '{answer} has its own charm.', starter: '# Store your season and print it.\n' }),
    activity('A place to meet', 'Store a meeting place in meeting_place and print it.', 'meeting_place = "Fountain"\nprint(meeting_place)', [], { setup: merchant, merchantMessage: 'Where should we meet next time?', chatChoices: ['Fountain', 'Market', 'Bridge'], chatFreeAnswer: true, chatVariable: 'meeting_place', chatReply: 'I’ll look for you at the {answer}.', starter: '# Store your place and print it.\n' }),
  ]),
  topic(3, 'foundations', 'Make a Sentence Together', 'concatenation +', 'Join your words and a variable into a full reply.',
    '<p>The <code>+</code> sign joins strings. Save your answer in a variable, then build a sentence: <code>print("I like " + book + ".")</code>.</p>', [
    concatChat('A book to read', 'I found a quiet place to read. What book would you bring?', 'book', ['Comics', 'Mystery', 'Poetry'], 'I would bring ', '.', 'I might borrow {answer} too!'),
    concatChat('A dream job', 'If you could try any job for a day, what would it be?', 'job', ['Chef', 'Artist', 'Pilot'], 'I would choose ', '.', 'That sounds exciting!'),
    concatChat('A new hobby', 'I need a new hobby. What do you enjoy doing?', 'hobby', ['Drawing', 'Cooking', 'Dancing'], 'I enjoy ', '.', 'Maybe you can teach me {answer}.'),
    concatChat('A place to explore', 'There is a path beyond the village. Where would you go?', 'destination', ['Library', 'Castle', 'Lake'], 'I would go to the ', '.', 'The {answer} sounds worth a visit.'),
    concatChat('Something to drink', 'It is getting hot. What drink should we make?', 'drink', ['Tea', 'Lemonade', 'Juice'], 'Let us make ', ' together.', '{answer} sounds refreshing.'),
    concatChat('A special day', 'What would make today feel special?', 'event', ['Picnic', 'Party', 'Concert'], 'Today needs a ', '.', 'A {answer} would be wonderful.'),
    concatChat('A game to play', 'I have a little free time. What game could we play?', 'game', ['Tag', 'Chess', 'Cards'], 'Let us play ', '.', 'I am ready for {answer}!'),
    concatChat('A funny sound', 'The old cart makes a strange sound. What does it sound like?', 'sound', ['Squeak', 'Rattle', 'Clunk'], 'I hear a ', ' from the cart.', 'That {answer} makes me laugh.'),
    concatChat('A story idea', 'I want to tell a story tonight. What should it be about?', 'story', ['Dragon', 'Treasure', 'Friendship'], 'The story is about ', '.', 'I cannot wait to hear about {answer}.'),
    concatChat('A farewell wish', 'Before I leave, what should I wish for tomorrow?', 'wish', ['Sunshine', 'Adventure', 'Peace'], 'I wish for ', ' tomorrow.', 'Here is to {answer}!'),
  ]),
  topic(4, 'foundations', 'Move Like Turtle', 'move()', 'Move one farm block with each command.',
    '<p><code>move(East)</code>, <code>move(West)</code>, <code>move(North)</code>, and <code>move(South)</code> each move one block. Directions are words without quotes.</p>', [
    activity('One block east', 'Start at (2, 1). Move one block East.', 'move(East)', [moveCall, at(3, 1)], { setup: lane }),
    activity('Two blocks north', 'Start at (2, 1). Move North twice.', 'move(North)\nmove(North)', [count('movesCount', 2), at(2, 3)], { setup: lane }),
    activity('Turn a corner', 'Go East, then North to (3, 2).', 'move(East)\nmove(North)', [count('movesCount', 2), at(3, 2)], { setup: lane }),
    activity('Walk around a square', 'Move East, North, West, South. Return to (2, 1).', 'move(East)\nmove(North)\nmove(West)\nmove(South)', [count('movesCount', 4), at(2, 1)], { setup: lane }),
    activity('Reach the far corner', 'Move from (2, 1) to (4, 3). Four steps total.', 'move(East)\nmove(East)\nmove(North)\nmove(North)', [count('movesCount', 4), at(4, 3)], { setup: lane }),
  ]),
  topic(5, 'foundations', 'Plow the Field', 'plow()', 'Move to grass and turn it into soil.',
    '<p>Move onto a grassy farm block. Call <code>plow()</code> to make soil. Each action goes on its own line.</p>', [
    activity('First plow', 'Plow the grassy block under your farmer.', 'plow()', [tillCall, count('tilledCount', 1)], { setup: field }),
    activity('Next block', 'Plow your block, move North, and plow again.', 'plow()\nmove(North)\nplow()', [count('tilledCount', 2), at(2, 2)], { setup: field }),
    activity('Three block row', 'Plow three blocks in a row toward North.', 'plow()\nmove(North)\nplow()\nmove(North)\nplow()', [count('tilledCount', 3), at(2, 3)], { setup: field }),
    activity('Turn to a new row', 'Plow, move East, and plow another block.', 'plow()\nmove(East)\nplow()', [count('tilledCount', 2), at(3, 1)], { setup: field }),
    activity('Four block patch', 'Plow a 2 by 2 patch starting at (2, 1).', 'plow()\nmove(North)\nplow()\nmove(East)\nplow()\nmove(South)\nplow()', [count('tilledCount', 4), at(3, 1)], { setup: field }),
  ]),
  topic(6, 'foundations', 'Harvest Wheat', 'harvest()', 'Collect ripe wheat with simple action lines.',
    '<p>Golden wheat is ready to collect. <code>harvest()</code> adds it to the farm inventory. Move to the next block for another crop.</p>', [
    activity('One ripe crop', 'Harvest the wheat under your farmer.', 'harvest()', [harvestCall, wheat(1)], { setup: field }),
    activity('Two ripe crops', 'Harvest, move North, and harvest again.', 'harvest()\nmove(North)\nharvest()', [wheat(2), at(2, 2)], { setup: field }),
    activity('Three ripe crops', 'Harvest three blocks in a row.', 'harvest()\nmove(North)\nharvest()\nmove(North)\nharvest()', [wheat(3), at(2, 3)], { setup: field }),
    activity('Turn and collect', 'Harvest two blocks connected by an East move.', 'harvest()\nmove(East)\nharvest()', [wheat(2), at(3, 1)], { setup: field }),
    activity('Harvest a patch', 'Collect four crops from a 2 by 2 patch.', 'harvest()\nmove(North)\nharvest()\nmove(East)\nharvest()\nmove(South)\nharvest()', [wheat(4), at(3, 1)], { setup: field }),
  ]),
];

SIMPLE_TOPICS.push(
  topic(7, 'control', 'Words and Whole Numbers', 'str + int', 'Use strings for words and integers for counts.',
    '<p><code>"Wheat"</code> is a string. <code>3</code> is an integer. Save both in variables, then print them.</p>', [
    activity('A word', 'Store your name as a string and print it.', 'name = "Pip"\nprint(name)', [type('str'), msg('Pip')]),
    activity('A number', 'Store age as an integer and print it.', 'age = 10\nprint(age)', [type('int'), number(10), msg('10')]),
    activity('Word and count', 'Store crop = "wheat" and count = 2. Print both.', 'crop = "wheat"\ncount = 2\nprint(crop, count)', [type('str'), type('int'), msg('wheat 2')]),
    activity('A harvest receipt', 'Harvest two crops, then print Wheat: 2 from a number variable.', 'count = 0\nharvest()\ncount = count + 1\nmove(North)\nharvest()\ncount = count + 1\nprint("Wheat:", count)', [wheat(2), number(2), msg('Wheat: 2')]),
    activity('Add another', 'Start with 2, add 1, and print Total: 3.', 'total = 2\ntotal = total + 1\nprint("Total:", total)', [type('int'), number(3), msg('Total: 3')]),
  ]),
  topic(8, 'control', 'Two Choices', 'if / else', 'Choose one action when something is true and another when false.',
    '<p><code>if ready:</code> runs the indented line when ready is true. <code>else:</code> runs the other choice.</p>', [
    activity('Ready to pick', 'Set ready = True. Print Pick! when ready, or Wait. otherwise.', 'ready = True\nif ready:\n    print("Pick!")\nelse:\n    print("Wait.")', [type('bool'), ifCall, elseCall, msg('Pick!')]),
    activity('Not ready yet', 'Set ready = False. Print Wait. from the else branch.', 'ready = False\nif ready:\n    print("Pick!")\nelse:\n    print("Wait.")', [type('bool'), ifCall, elseCall, msg('Wait')]),
    activity('Harvest if ready', 'Use can_harvest() in if. Harvest if true, or print Wait. if false.', 'if can_harvest():\n    harvest()\nelse:\n    print("Wait.")', [ifCall, elseCall, wheat(1)]),
    activity('Choose a tool', 'Set ready = True. If ready, harvest; otherwise plow.', 'ready = True\nif ready:\n    harvest()\nelse:\n    plow()', [ifCall, elseCall, wheat(1)]),
    activity('Tell the Merchant', 'Harvest if wheat is ready; print Collected. Otherwise print Waiting.', 'if can_harvest():\n    harvest()\n    print("Collected")\nelse:\n    print("Waiting")', [ifCall, elseCall, wheat(1), msg('Collected')]),
  ]),
  topic(9, 'control', 'Three Choices', 'if / elif / else', 'Use elif to add a third branch.',
    '<p><code>elif</code> means “otherwise, if”. Check first condition, then the next, then <code>else</code>.</p>', [
    activity('Wheat choice', 'Set crop = "wheat". Print Harvest wheat for wheat, Plow for soil, or Wait otherwise.', 'crop = "wheat"\nif crop == "wheat":\n    print("Harvest wheat")\nelif crop == "soil":\n    print("Plow")\nelse:\n    print("Wait")', [ifCall, elifCall, elseCall, msg('Harvest wheat')]),
    activity('Soil choice', 'Set crop = "soil" and print Plow from elif.', 'crop = "soil"\nif crop == "wheat":\n    print("Harvest wheat")\nelif crop == "soil":\n    print("Plow")\nelse:\n    print("Wait")', [ifCall, elifCall, elseCall, msg('Plow')]),
    activity('Unknown choice', 'Set crop = "stone" and print Wait from else.', 'crop = "stone"\nif crop == "wheat":\n    print("Harvest wheat")\nelif crop == "soil":\n    print("Plow")\nelse:\n    print("Wait")', [ifCall, elifCall, elseCall, msg('Wait')]),
    activity('Choose a farm action', 'If the tile is wheat, harvest it. If it is soil, print Soil. Otherwise print Other.', 'tile = get_entity_type()\nif tile == Entities.Wheat:\n    harvest()\nelif get_ground_type() == Grounds.Soil:\n    print("Soil")\nelse:\n    print("Other")', [ifCall, elifCall, elseCall, wheat(1)]),
    activity('Receipt choices', 'Print Full for 3, Almost for 2, or Empty for other basket counts.', 'basket = 3\nif basket == 3:\n    print("Full")\nelif basket == 2:\n    print("Almost")\nelse:\n    print("Empty")', [ifCall, elifCall, elseCall, msg('Full')]),
  ]),
  topic(10, 'control', 'Compare Values', '== < >', 'Use comparisons to answer farm questions.',
    '<p><code>==</code> means equal. <code>&lt;</code> means less than. <code>&gt;</code> means greater than. Each gives True or False.</p>', [
    activity('Equal count', 'Use == to check whether basket has 2 crops. Print Full.', 'basket = 2\nif basket == 2:\n    print("Full")', [codeHas(/==/, 'Use =='), msg('Full')]),
    activity('Less than goal', 'Use < to see whether basket needs more crops. Print More.', 'basket = 1\nif basket < 3:\n    print("More")', [codeHas(/</, 'Use <'), msg('More')]),
    activity('More than one', 'Use > to check if basket has more than one crop. Print Plenty.', 'basket = 3\nif basket > 1:\n    print("Plenty")', [codeHas(/>/, 'Use >'), msg('Plenty')]),
    activity('At least two', 'Use >= to check whether basket has at least two. Print Ready.', 'basket = 2\nif basket >= 2:\n    print("Ready")', [codeHas(/>=/, 'Use >='), msg('Ready')]),
    activity('Different crop', 'Use != to check that crop is not carrot. Print Wheat.', 'crop = "wheat"\nif crop != "carrot":\n    print("Wheat")', [codeHas(/!=/, 'Use !='), msg('Wheat')]),
  ]),
  topic(11, 'control', 'Combine Questions', 'and / or / not', 'Put two farm questions together.',
    '<p><code>and</code> needs both conditions. <code>or</code> needs either one. <code>not</code> reverses a Boolean.</p>', [
    activity('Both ready', 'Use and to check ripe and basket_has_room. Print Pick.', 'ripe = True\nbasket_has_room = True\nif ripe and basket_has_room:\n    print("Pick")', [codeHas(/\band\b/, 'Use and'), msg('Pick')]),
    activity('Either crop', 'Use or to accept wheat or carrot. Print Crop.', 'crop = "wheat"\nif crop == "wheat" or crop == "carrot":\n    print("Crop")', [codeHas(/\bor\b/, 'Use or'), msg('Crop')]),
    activity('Not full', 'Use not to check full = False. Print Room.', 'full = False\nif not full:\n    print("Room")', [codeHas(/\bnot\b/, 'Use not'), msg('Room')]),
    activity('Safe harvest', 'Use and with can_harvest() and a basket limit. Harvest one wheat.', 'basket = 0\nif can_harvest() and basket < 3:\n    harvest()\n    basket = basket + 1', [codeHas(/\band\b/, 'Use and'), wheat(1), basket(1)]),
    activity('Two rules', 'Use and and not to check ready and not full. Print Go.', 'ready = True\nfull = False\nif ready and not full:\n    print("Go")', [codeHas(/\band\b/, 'Use and'), codeHas(/\bnot\b/, 'Use not'), msg('Go')]),
  ]),
);

SIMPLE_TOPICS.push(
  topic(12, 'control', 'Repeat an Action', 'loops', 'A loop repeats commands without copying lines.',
    '<p><code>for step in range(3):</code> repeats its indented lines three times. Start with a small number so you can watch each move.</p>', [
    activity('Three moves', 'Repeat move(North) three times with a loop.', 'for step in range(3):\n    move(North)', [forCall, count('movesCount', 3), at(2, 4)], { setup: field }),
    activity('Two crops', 'Use a loop to harvest two crops in a row.', 'for step in range(2):\n    harvest()\n    move(North)', [forCall, wheat(2)], { setup: field }),
    activity('Three crops', 'Use a loop to harvest three crops in a row.', 'for step in range(3):\n    harvest()\n    move(North)', [forCall, wheat(3)], { setup: field }),
    activity('Three plows', 'Use a loop to plow three blocks in a row.', 'for step in range(3):\n    plow()\n    move(North)', [forCall, count('tilledCount', 3)], { setup: field }),
    activity('Count the steps', 'Print Step three times from a loop, then reach (2, 4).', 'for step in range(3):\n    print("Step")\n    move(North)', [forCall, count('movesCount', 3), { label: 'Print Step three times', check: ({ stdoutLines }) => yes(stdoutLines.filter((line) => /Step/.test(line)).length >= 3) }], { setup: field }),
  ]),
  topic(13, 'control', 'Store a Row in a List', 'lists []', 'A list holds several values in order.',
    '<p>A Python list looks like <code>row = ["wheat", "wheat"]</code>. The first item is <code>row[0]</code>. You can repeat an action for each item.</p>', [
    activity('Make a list', 'Make a list of three crop names and print it.', 'crops = ["wheat", "carrot", "wheat"]\nprint(crops)', [type('list'), list(3), msg('wheat')]),
    activity('First crop', 'Make a list with two crops. Print its first item.', 'crops = ["wheat", "carrot"]\nprint(crops[0])', [type('list'), list(2), codeHas(/\[0\]/, 'Use [0]'), msg('wheat')]),
    activity('Count a list', 'Make three crops and print 3 using len().', 'crops = ["wheat", "wheat", "carrot"]\nprint(len(crops))', [list(3), codeHas(/\blen\s*\(/, 'Use len()'), msg('3')]),
    activity('Add to the row', 'Start with two crops. Append another and print the list.', 'crops = ["wheat", "wheat"]\ncrops.append("carrot")\nprint(crops)', [list(3), codeHas(/\.append\s*\(/, 'Use append()'), msg('carrot')]),
    activity('Visit each crop', 'Print every crop in a three item list.', 'crops = ["wheat", "carrot", "wheat"]\nfor crop in crops:\n    print(crop)', [list(3), forCall, { label: 'Print all three crops', check: ({ stdoutLines }) => yes(stdoutLines.length >= 3) }]),
  ]),
  topic(14, 'control', 'Keep Going While Needed', 'while', 'Use while until a goal is reached.',
    '<p><code>while basket &lt; 3:</code> repeats while the test stays true. Change the basket inside the loop so it ends.</p>', [
    activity('Count to three', 'Use while to count basket from 0 to 3, then print 3.', 'basket = 0\nwhile basket < 3:\n    basket = basket + 1\nprint(basket)', [whileCall, basket(3), msg('3')]),
    activity('Walk two blocks', 'Use while and a step counter to move North twice.', 'steps = 0\nwhile steps < 2:\n    move(North)\n    steps = steps + 1', [whileCall, count('movesCount', 2), at(2, 3)], { setup: field }),
    activity('Fill a small basket', 'Use while to harvest two crops and count them.', 'basket = 0\nwhile basket < 2:\n    harvest()\n    basket = basket + 1\n    move(North)\nprint(basket)', [whileCall, wheat(2), basket(2)], { setup: field }),
    activity('Reach row three', 'Use while and get_pos_y() to reach row 3.', 'while get_pos_y() < 3:\n    move(North)', [whileCall, at(2, 3)], { setup: field }),
    activity('Harvest to a goal', 'Use while to harvest three crops, count them, then print 3.', 'basket = 0\nwhile basket < 3:\n    harvest()\n    basket = basket + 1\n    move(North)\nprint(basket)', [whileCall, wheat(3), basket(3), msg('3')], { setup: field }),
  ]),
  topic(15, 'control', 'Farm with For', 'for', 'Use for to farm rows and count the result.',
    '<p><code>for block in range(3):</code> repeats exactly three times. Put harvest and move on indented lines.</p>', [
    activity('Walk a row', 'Use for to move three blocks North.', 'for block in range(3):\n    move(North)', [forCall, count('movesCount', 3), at(2, 4)], { setup: field }),
    activity('Harvest a row', 'Use for to harvest three blocks.', 'for block in range(3):\n    harvest()\n    move(North)', [forCall, wheat(3)], { setup: field }),
    activity('Plow a row', 'Use for to plow three blocks.', 'for block in range(3):\n    plow()\n    move(North)', [forCall, count('tilledCount', 3)], { setup: field }),
    activity('Fill and count', 'Use for to collect three crops into basket and print 3.', 'basket = 0\nfor block in range(3):\n    harvest()\n    basket = basket + 1\n    move(North)\nprint(basket)', [forCall, wheat(3), basket(3), msg('3')], { setup: field }),
    activity('Four crop column', 'On the larger farm, use for to harvest four blocks.', 'for block in range(4):\n    harvest()\n    move(North)', [forCall, wheat(4), size(6)], { setup: start(2, 1, 6) }),
  ]),
  topic(16, 'structures', 'Automate the Farm', 'farm goal', 'Combine movement, checks, a list, a basket, and loops.',
    '<p>Farm gets larger. Check each tile before harvesting, add crops to a basket, and print the total when done.</p>', [
    activity('Automatic three', 'Use a loop and can_harvest() to collect three crops.', 'basket = 0\nfor block in range(3):\n    if can_harvest():\n        harvest()\n        basket = basket + 1\n    move(North)\nprint(basket)', [forCall, ifCall, wheat(3), basket(3)], { setup: field }),
    activity('A larger column', 'On a 6 by 6 farm, harvest four blocks with a loop and print the count.', 'basket = 0\nfor block in range(4):\n    if can_harvest():\n        harvest()\n        basket = basket + 1\n    move(North)\nprint(basket)', [size(6), forCall, wheat(4), basket(4)], { setup: start(2, 1, 6) }),
    activity('Use a plan list', 'Make a four item plan list, loop over it, and harvest four crops.', 'plan = ["pick", "pick", "pick", "pick"]\nbasket = 0\nfor job in plan:\n    if can_harvest():\n        harvest()\n        basket = basket + 1\n    move(North)\nprint(basket)', [list(4), forCall, wheat(4), basket(4)], { setup: start(2, 1, 6) }),
    activity('Two columns', 'On a 7 by 7 farm, harvest two columns of four crops each.', 'basket = 0\nfor column in range(2):\n    for block in range(4):\n        if can_harvest():\n            harvest()\n            basket = basket + 1\n        move(North)\n    for step in range(4):\n        move(South)\n    move(East)\nprint(basket)', [size(7), forCall, wheat(8), basket(8)], { setup: start(2, 1, 7) }),
    activity('Final farm automation', 'On an 8 by 8 farm, harvest three columns of five crops. Print Total: 15.', 'basket = 0\nfor column in range(3):\n    for block in range(5):\n        if can_harvest():\n            harvest()\n            basket = basket + 1\n        move(North)\n    for step in range(5):\n        move(South)\n    move(East)\nprint("Total:", basket)', [size(8), forCall, ifCall, wheat(15), basket(15), msg('Total: 15')], { setup: start(2, 1, 8) }),
  ]),
);

// Independent practice changes the task, not just the amount of help shown.
function replaceSolo(topicNumber, exercises) {
  const topicData = SIMPLE_TOPICS[topicNumber - 1];
  topicData.activities.splice(5, 5, ...exercises.map((exercise, index) => ({
    ...exercise,
    id: `t${topicNumber}-a${index + 6}`,
    stage: `Stage ${index + 6}`,
    practiceMode: 'independent',
    commands: [], suggestedCodes: [], guidedLines: [],
  })));
}

replaceSolo(4, [
  activity('Walk north from a new spot', 'Start at (1, 1). Reach (1, 3).', 'move(North)\nmove(North)', [count('movesCount', 2), at(1, 3)], { setup: start(1, 1) }),
  activity('Cross to the west', 'Start at (3, 2). Reach (1, 2).', 'move(West)\nmove(West)', [count('movesCount', 2), at(1, 2)], { setup: start(3, 2) }),
  activity('South then east', 'Start at (2, 2). Reach (3, 1) in two moves.', 'move(South)\nmove(East)', [count('movesCount', 2), at(3, 1)], { setup: start(2, 2) }),
  activity('Return to the starting block', 'Walk North, East, South, then West from (2, 1).', 'move(North)\nmove(East)\nmove(South)\nmove(West)', [count('movesCount', 4), at(2, 1)], { setup: start(2, 1) }),
  activity('Cross the larger field', 'On a 6 by 6 farm, reach (4, 4) from (1, 1).', 'move(East)\nmove(East)\nmove(East)\nmove(North)\nmove(North)\nmove(North)', [size(6), count('movesCount', 6), at(4, 4)], { setup: start(1, 1, 6) }),
]);

replaceSolo(5, [
  activity('Plow from the east', 'Start at (3, 1). Plow this block.', 'plow()', [tillCall, count('tilledCount', 1)], { setup: start(3, 1) }),
  activity('Plow toward the west', 'Plow at (3, 1), move West, and plow again.', 'plow()\nmove(West)\nplow()', [count('tilledCount', 2), at(2, 1)], { setup: start(3, 1) }),
  activity('Plow toward the south', 'Start at (2, 3). Plow two blocks while moving South.', 'plow()\nmove(South)\nplow()', [count('tilledCount', 2), at(2, 2)], { setup: start(2, 3) }),
  activity('Plow an L shape', 'Start at (2, 1). Plow three connected blocks, turning East after moving North.', 'plow()\nmove(North)\nplow()\nmove(East)\nplow()', [count('tilledCount', 3), at(3, 2)], { setup: start(2, 1) }),
  activity('Prepare a larger patch', 'On a 6 by 6 farm, plow four connected blocks starting at (3, 1).', 'plow()\nmove(North)\nplow()\nmove(East)\nplow()\nmove(South)\nplow()', [size(6), count('tilledCount', 4), at(4, 1)], { setup: start(3, 1, 6) }),
]);

replaceSolo(6, [
  activity('Harvest from the next row', 'Start at (3, 2). Harvest one ripe crop.', 'harvest()', [harvestCall, wheat(1)], { setup: start(3, 2) }),
  activity('Harvest southward', 'Start at (2, 3). Harvest, move South, and harvest again.', 'harvest()\nmove(South)\nharvest()', [wheat(2), at(2, 2)], { setup: start(2, 3) }),
  activity('Harvest the east column', 'Start at (3, 1). Collect three crops toward North.', 'harvest()\nmove(North)\nharvest()\nmove(North)\nharvest()', [wheat(3), at(3, 3)], { setup: start(3, 1) }),
  activity('Cross to another crop', 'Collect at (2, 2), move East, then collect again.', 'harvest()\nmove(East)\nharvest()', [wheat(2), at(3, 2)], { setup: start(2, 2) }),
  activity('Harvest a larger column', 'On a 6 by 6 farm, collect four crops from (4, 1) toward North.', 'harvest()\nmove(North)\nharvest()\nmove(North)\nharvest()\nmove(North)\nharvest()', [size(6), wheat(4), at(4, 4)], { setup: start(4, 1, 6) }),
]);

replaceSolo(7, [
  activity('A different word', 'Store a tool name in tool and print it.', 'tool = "hoe"\nprint(tool)', [type('str'), msg('hoe')]),
  activity('Zero is a number', 'Store zero in count and print it.', 'count = 0\nprint(count)', [type('int'), msg('0')]),
  activity('Two kinds of value', 'Store "carrot" and 4 separately, then print both.', 'crop = "carrot"\namount = 4\nprint(crop, amount)', [type('str'), type('int'), msg('carrot 4')]),
  activity('Count after a harvest', 'Harvest one crop, store 1 in total, and print the total.', 'harvest()\ntotal = 1\nprint(total)', [wheat(1), type('int'), msg('1')], { setup: field }),
  activity('Add to a number', 'Start at 4, add 2, and print 6.', 'total = 4\ntotal = total + 2\nprint(total)', [type('int'), number(6), msg('6')]),
]);

replaceSolo(8, [
  activity('No crop yet', 'Use if and else to print Wait when ready is False.', 'ready = False\nif ready:\n    print("Pick")\nelse:\n    print("Wait")', [ifCall, elseCall, msg('Wait')]),
  activity('Crop is ready', 'Use if and else to print Pick when ready is True.', 'ready = True\nif ready:\n    print("Pick")\nelse:\n    print("Wait")', [ifCall, elseCall, msg('Pick')]),
  activity('Empty block', 'At the camp (0, 0), print Empty from else when there is no crop to harvest.', 'if can_harvest():\n    harvest()\nelse:\n    print("Empty")', [ifCall, elseCall, msg('Empty')], { setup: start(0, 0) }),
  activity('Enough room', 'With basket = 2, print Room when basket is below 3, otherwise Full.', 'basket = 2\nif basket < 3:\n    print("Room")\nelse:\n    print("Full")', [ifCall, elseCall, msg('Room')]),
  activity('Basket at the limit', 'With basket = 3, print Full from else when the basket reaches its limit.', 'basket = 3\nif basket < 3:\n    print("Room")\nelse:\n    print("Full")', [ifCall, elseCall, msg('Full')]),
]);

replaceSolo(9, [
  activity('First branch', 'Use if, elif, and else to print Wheat when crop is wheat.', 'crop = "wheat"\nif crop == "wheat":\n    print("Wheat")\nelif crop == "carrot":\n    print("Carrot")\nelse:\n    print("Other")', [ifCall, elifCall, elseCall, msg('Wheat')]),
  activity('Second branch', 'Use elif to print Carrot when crop is carrot.', 'crop = "carrot"\nif crop == "wheat":\n    print("Wheat")\nelif crop == "carrot":\n    print("Carrot")\nelse:\n    print("Other")', [ifCall, elifCall, elseCall, msg('Carrot')]),
  activity('Neither crop', 'Use else to print Other when crop is pumpkin.', 'crop = "pumpkin"\nif crop == "wheat":\n    print("Wheat")\nelif crop == "carrot":\n    print("Carrot")\nelse:\n    print("Other")', [ifCall, elifCall, elseCall, msg('Other')]),
  activity('Zero in the basket', 'Use three branches for basket = 0. Print Empty.', 'basket = 0\nif basket >= 3:\n    print("Full")\nelif basket > 0:\n    print("Some")\nelse:\n    print("Empty")', [ifCall, elifCall, elseCall, msg('Empty')]),
  activity('One in the basket', 'Use three branches for basket = 1. Print Some.', 'basket = 1\nif basket >= 3:\n    print("Full")\nelif basket > 0:\n    print("Some")\nelse:\n    print("Empty")', [ifCall, elifCall, elseCall, msg('Some')]),
]);

replaceSolo(10, [
  activity('Equal at zero', 'Check that basket equals zero with == and print Empty.', 'basket = 0\nif basket == 0:\n    print("Empty")', [codeHas(/==/, 'Use =='), msg('Empty')]),
  activity('Below the boundary', 'Check whether 2 is less than 3 and print More.', 'basket = 2\nif basket < 3:\n    print("More")', [codeHas(/</, 'Use <'), msg('More')]),
  activity('At the boundary', 'Check whether 3 is less than 3. Print Full from else.', 'basket = 3\nif basket < 3:\n    print("More")\nelse:\n    print("Full")', [codeHas(/</, 'Use <'), elseCall, msg('Full')]),
  activity('Above the boundary', 'Check that 4 is greater than 3 and print Extra.', 'basket = 4\nif basket > 3:\n    print("Extra")', [codeHas(/>/, 'Use >'), msg('Extra')]),
  activity('Not the same crop', 'Check that pumpkin is not wheat with != and print Different.', 'crop = "pumpkin"\nif crop != "wheat":\n    print("Different")', [codeHas(/!=/, 'Use !='), msg('Different')]),
]);

replaceSolo(11, [
  activity('Both conditions true', 'Use and to print Go when ready and room are True.', 'ready = True\nroom = True\nif ready and room:\n    print("Go")', [codeHas(/\band\b/, 'Use and'), msg('Go')]),
  activity('One condition false', 'Use and and else. Print Wait when room is False.', 'ready = True\nroom = False\nif ready and room:\n    print("Go")\nelse:\n    print("Wait")', [codeHas(/\band\b/, 'Use and'), elseCall, msg('Wait')]),
  activity('Either condition true', 'Use or to print Visit when the market is open.', 'market_open = True\nfestival = False\nif market_open or festival:\n    print("Visit")', [codeHas(/\bor\b/, 'Use or'), msg('Visit')]),
  activity('Neither condition true', 'Use or and else. Print Stay when both conditions are False.', 'market_open = False\nfestival = False\nif market_open or festival:\n    print("Visit")\nelse:\n    print("Stay")', [codeHas(/\bor\b/, 'Use or'), elseCall, msg('Stay')]),
  activity('Not full and ready', 'Use and and not to print Pick when ready is True and full is False.', 'ready = True\nfull = False\nif ready and not full:\n    print("Pick")', [codeHas(/\band\b/, 'Use and'), codeHas(/\bnot\b/, 'Use not'), msg('Pick')]),
]);

replaceSolo(12, [
  activity('Two moves from a new row', 'Use a loop to move North twice from (3, 1).', 'for step in range(2):\n    move(North)', [forCall, count('movesCount', 2), at(3, 3)], { setup: start(3, 1) }),
  activity('Four moves west', 'On a 6 by 6 farm, use a loop to move West four times from (4, 2).', 'for step in range(4):\n    move(West)', [forCall, count('movesCount', 4), at(0, 2)], { setup: start(4, 2, 6) }),
  activity('Harvest two from the east', 'Use a loop to collect two crops from (3, 1).', 'for step in range(2):\n    harvest()\n    move(North)', [forCall, wheat(2)], { setup: start(3, 1) }),
  activity('Plow toward the south', 'Use a loop to plow two blocks from (2, 3) toward South.', 'for step in range(2):\n    plow()\n    move(South)', [forCall, count('tilledCount', 2)], { setup: start(2, 3) }),
  activity('Zero repeats', 'Use a loop with range(0). Print Done once after the loop.', 'for step in range(0):\n    move(North)\nprint("Done")', [forCall, msg('Done'), { label: 'Do not move', check: ({ engine }) => yes(engine.stats.movesCount === 0) }], { setup: field }),
]);

replaceSolo(13, [
  activity('Start an empty list', 'Make an empty crops list and print it.', 'crops = []\nprint(crops)', [type('list'), msg('\\[\\]')]),
  activity('Last item', 'Make three crops and print the last item with [-1].', 'crops = ["wheat", "carrot", "pumpkin"]\nprint(crops[-1])', [list(3), codeHas(/\[-1\]/, 'Use [-1]'), msg('pumpkin')]),
  activity('Add to an empty list', 'Start with an empty list, append wheat, and print it.', 'crops = []\ncrops.append("wheat")\nprint(crops)', [type('list'), codeHas(/\.append\s*\(/, 'Use append()'), msg('wheat')]),
  activity('Count four items', 'Make a four item list and print its length.', 'crops = ["wheat", "wheat", "carrot", "pumpkin"]\nprint(len(crops))', [list(4), codeHas(/\blen\s*\(/, 'Use len()'), msg('4')]),
  activity('Visit three different crops', 'Use a for loop to print three different items from a list.', 'crops = ["wheat", "carrot", "pumpkin"]\nfor crop in crops:\n    print(crop)', [list(3), forCall, { label: 'Print three crops', check: ({ stdoutLines }) => yes(['wheat', 'carrot', 'pumpkin'].every((crop) => stdoutLines.includes(crop))) }]),
]);

replaceSolo(14, [
  activity('While at the goal', 'Start basket at 3. A while loop with basket < 3 should not run. Print 3.', 'basket = 3\nwhile basket < 3:\n    basket = basket + 1\nprint(basket)', [whileCall, basket(3), msg('3')]),
  activity('Count from one', 'Use while to increase basket from 1 to 4, then print 4.', 'basket = 1\nwhile basket < 4:\n    basket = basket + 1\nprint(basket)', [whileCall, basket(4), msg('4')]),
  activity('Walk until row two', 'Use while and get_pos_y() to move from row 0 to row 2.', 'while get_pos_y() < 2:\n    move(North)', [whileCall, at(2, 2), count('movesCount', 2)], { setup: start(2, 0) }),
  activity('Collect from the east', 'Use while to collect two crops from (3, 1) and count them.', 'basket = 0\nwhile basket < 2:\n    harvest()\n    basket = basket + 1\n    move(North)\nprint(basket)', [whileCall, wheat(2), basket(2)], { setup: start(3, 1) }),
  activity('Stop at four', 'On a 6 by 6 farm, use while to collect four crops from (4, 1).', 'basket = 0\nwhile basket < 4:\n    harvest()\n    basket = basket + 1\n    move(North)\nprint(basket)', [size(6), whileCall, wheat(4), basket(4)], { setup: start(4, 1, 6) }),
]);

replaceSolo(15, [
  activity('No trips', 'Use for with range(0) and print Rest after the loop without moving.', 'for block in range(0):\n    move(North)\nprint("Rest")', [forCall, msg('Rest'), { label: 'Stay put', check: ({ engine }) => yes(engine.stats.movesCount === 0) }], { setup: field }),
  activity('Two harvests', 'Use for to harvest two crops starting at (3, 1).', 'for block in range(2):\n    harvest()\n    move(North)', [forCall, wheat(2)], { setup: start(3, 1) }),
  activity('Count a plowed row', 'Use for to plow two blocks and count them in basket.', 'basket = 0\nfor block in range(2):\n    plow()\n    basket = basket + 1\n    move(North)\nprint(basket)', [forCall, count('tilledCount', 2), basket(2)], { setup: field }),
  activity('Four crop east column', 'On a 6 by 6 farm, use for to collect four crops from (4, 1).', 'for block in range(4):\n    harvest()\n    move(North)', [forCall, size(6), wheat(4)], { setup: start(4, 1, 6) }),
  activity('Collect and report', 'On a 6 by 6 farm, use for to collect four crops and print Count: 4.', 'basket = 0\nfor block in range(4):\n    harvest()\n    basket = basket + 1\n    move(North)\nprint("Count:", basket)', [forCall, size(6), wheat(4), basket(4), msg('Count: 4')], { setup: start(4, 1, 6) }),
]);

replaceSolo(16, [
  activity('Check a single crop', 'Use a list, a loop, and can_harvest() to collect one crop.', 'plan = ["pick"]\nbasket = 0\nfor job in plan:\n    if can_harvest():\n        harvest()\n        basket = basket + 1\nprint(basket)', [list(1), forCall, ifCall, wheat(1), basket(1)], { setup: field }),
  activity('Skip an empty block', 'Start at the empty camp. Use a loop and can_harvest() to avoid harvesting, then print 0.', 'basket = 0\nfor block in range(1):\n    if can_harvest():\n        harvest()\n        basket = basket + 1\nprint(basket)', [forCall, ifCall, basket(0), msg('0'), { label: 'Skip empty tile', check: ({ engine }) => yes(engine.stats.harvestedByItem[Items.Wheat] === 0) }], { setup: start(0, 0) }),
  activity('Collect the east column', 'On a 6 by 6 farm, use a checked loop to collect four crops from (4, 1).', 'basket = 0\nfor block in range(4):\n    if can_harvest():\n        harvest()\n        basket = basket + 1\n    move(North)\nprint(basket)', [size(6), forCall, ifCall, wheat(4), basket(4)], { setup: start(4, 1, 6) }),
  activity('A two-column plan', 'On a 7 by 7 farm, use a two-item plan list to collect two columns of three crops.', 'plan = ["column", "column"]\nbasket = 0\nfor job in plan:\n    for block in range(3):\n        if can_harvest():\n            harvest()\n            basket = basket + 1\n        move(North)\n    for step in range(3):\n        move(South)\n    move(East)\nprint(basket)', [size(7), list(2), forCall, ifCall, wheat(6), basket(6)], { setup: start(2, 1, 7) }),
  activity('Automate a wider harvest', 'On an 8 by 8 farm, use a checked loop to collect three columns of four crops and print Total: 12.', 'basket = 0\nfor column in range(3):\n    for block in range(4):\n        if can_harvest():\n            harvest()\n            basket = basket + 1\n        move(North)\n    for step in range(4):\n        move(South)\n    move(East)\nprint("Total:", basket)', [size(8), forCall, ifCall, wheat(12), basket(12), msg('Total: 12')], { setup: start(2, 1, 8) }),
]);

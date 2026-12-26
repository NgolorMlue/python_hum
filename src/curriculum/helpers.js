export const TIERS = Object.freeze([
  {
    id: 'foundations',
    name: 'Tier 1 · Easy Start (Young Coders)',
    subtitle: 'Talk to the Merchant with print(), pack baskets with variables, learn data types, and trade seeds',
  },
  {
    id: 'control',
    name: 'Tier 2 · Smart Decisions & Loops',
    subtitle: 'Teach your AI Farmer to think with if/else, automate chores with while & for, and build a Log Cabin',
  },
  {
    id: 'structures',
    name: 'Tier 3 · Self-Sustaining AI Farmer',
    subtitle: 'Master def functions, lists, dictionaries, Giant Pumpkins, and full autonomous trading',
  },
]);

export const ACTIVITY_STAGES = Object.freeze([
  'Stage 1',
  'Stage 2',
  'Stage 3',
  'Stage 4',
  'Stage 5',
]);

/**
 * Strip Python single-line comments so keyword checks inspect real code only.
 */
export function stripPythonComments(code = '') {
  return String(code)
    .split('\n')
    .map((line) => {
      let inSingle = false;
      let inDouble = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        const prev = line[i - 1];
        if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
        else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
        else if (ch === '#' && !inSingle && !inDouble) {
          return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

export function usesPattern(ctx, regex) {
  return regex.test(stripPythonComments(ctx.code || ''));
}

export function getTypes(ctx) {
  return ctx.userMeta?.types || { str: 0, int: 0, float: 0, bool: 0, list: 0, dict: 0, tuple: 0, function: 0 };
}

export function getMaxNumber(ctx) {
  const val = ctx.userMeta?.maxNumber;
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

export function getMaxListLen(ctx) {
  return ctx.userMeta?.maxListLen ?? 0;
}

export function getMaxDictLen(ctx) {
  return ctx.userMeta?.maxDictLen ?? 0;
}

export function stdoutMatches(ctx, regex) {
  const lines = Array.isArray(ctx.stdoutLines) ? ctx.stdoutLines : [];
  return lines.some((line) => regex.test(String(line)));
}

export const DEFAULT_HELPERS_CODE = `# helpers.py — Reusable AI Farmer helper functions!
# Import them inside main.py with:
#   from helpers import goto, restock_seed, water_if_dry

def goto(target_x, target_y):
    """Fly directly to (target_x, target_y)."""
    while get_pos_x() < target_x:
        move(East)
    while get_pos_x() > target_x:
        move(West)
    while get_pos_y() < target_y:
        move(North)
    while get_pos_y() > target_y:
        move(South)

def restock_seed(entity, target=4):
    """Buy seeds from the Merchant when low and Coins allow."""
    while num_seeds(entity) < target and num_items(Items.Coins) >= get_seed_price(entity):
        buy_seed(entity, 1)

def water_if_dry(threshold=0.5):
    """Pour water if tile moisture is below threshold."""
    if get_water() < threshold and num_items(Items.Water) > 0:
        return water()
    return False
`;

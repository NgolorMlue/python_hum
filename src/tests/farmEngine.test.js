import assert from 'node:assert/strict';
import test from 'node:test';

import { LESSONS, TIERS, TOPICS, stripPythonComments } from '../curriculum/lessons.js';
import { Entities, Grounds, Items } from '../game/constants.js';
import { FarmEngine } from '../game/farmEngine.js';

test('5x5 Homestead layout places Camp, Market, Forest, River, and Wheat correctly', () => {
  const engine = new FarmEngine({ rng: () => 0.99 });
  assert.equal(engine.size, 5);
  assert.equal(engine.getTile(0, 0).ground, Grounds.Camp);
  assert.equal(engine.getTile(1, 0).ground, Grounds.Market);
  assert.equal(engine.getTile(0, 3).ground, Grounds.Forest);
  assert.equal(engine.getTile(0, 3).entity, Entities.Tree);
  assert.equal(engine.getTile(4, 2).ground, Grounds.Water);
  assert.equal(engine.getTile(1, 1).ground, Grounds.Grassland);
  assert.equal(engine.getTile(1, 1).entity, Entities.Wheat);
  assert.equal(engine.inventory[Items.Coins], 10);
  assert.equal(engine.inventory[Items.Water], 2);
});

test('Market buy_seed(), seed-gated planting, sell(), and sell_all() profit cycle', () => {
  const engine = new FarmEngine({ rng: () => 0.99 });
  assert.equal(engine.executeAction('get_seed_price', [Entities.Carrot]).result, 2);
  assert.equal(engine.executeAction('get_price', [Items.Carrot]).result, 6);

  // Move to farmland (2, 1) and till -> cannot plant Carrot with 0 seeds
  engine.worker.x = 2;
  engine.worker.y = 1;
  assert.equal(engine.executeAction('till').result, true);
  const noSeed = engine.executeAction('plant', [Entities.Carrot]);
  assert.equal(noSeed.result, false);
  assert.match(noSeed.event.message, /buy_seed/);

  // Buy 2 Carrot seeds (cost 4g -> 6g left)
  assert.equal(engine.executeAction('buy_seed', [Entities.Carrot, 2]).result, true);
  assert.equal(engine.inventory[Items.Coins], 6);
  assert.equal(engine.executeAction('num_seeds', [Entities.Carrot]).result, 2);

  // Plant & harvest Carrot -> sells for 6g
  assert.equal(engine.executeAction('plant', [Entities.Carrot]).result, true);
  assert.equal(engine.executeAction('num_seeds', [Entities.Carrot]).result, 1);
  engine.tick(6.0);
  assert.equal(engine.executeAction('harvest').result, true);
  assert.equal(engine.inventory[Items.Carrot], 1);

  const earned = engine.executeAction('sell', [Items.Carrot, 1]).result;
  assert.equal(earned, 6);
  assert.equal(engine.inventory[Items.Coins], 12);

  // sell_all() sells Wheat + Carrot + Pumpkin, keeps Wood
  engine.inventory[Items.Wheat] = 2;
  engine.inventory[Items.Wood] = 5;
  const allEarned = engine.executeAction('sell_all').result;
  assert.equal(allEarned, 4);
  assert.equal(engine.inventory[Items.Wheat], 0);
  assert.equal(engine.inventory[Items.Wood], 5);
});

test('till() protects Camp, Market, Forest, and Water tiles', () => {
  const engine = new FarmEngine({ rng: () => 0.99 });
  assert.equal(engine.executeAction('till').result, false); // Camp (0,0)
  engine.worker.x = 1;
  engine.worker.y = 0;
  assert.equal(engine.executeAction('till').result, false); // Market (1,0)
  engine.worker.x = 0;
  engine.worker.y = 3;
  assert.equal(engine.executeAction('till').result, false); // Forest
  engine.worker.x = 4;
  engine.worker.y = 2;
  assert.equal(engine.executeAction('till').result, false); // Water
  engine.worker.x = 2;
  engine.worker.y = 1;
  assert.equal(engine.executeAction('till').result, true); // Grassland
});

test('plow() prepares grass once without turning soil back to grass', () => {
  const engine = new FarmEngine();
  engine.worker.x = 2;
  engine.worker.y = 1;
  assert.equal(engine.executeAction('plow').result, true);
  assert.equal(engine.getCurrentTile().ground, Grounds.Soil);
  assert.equal(engine.executeAction('plow').result, false);
  assert.equal(engine.getCurrentTile().ground, Grounds.Soil);
  assert.equal(engine.stats.tilledCount, 1);
});

test('chop() yields Wood, turns Forest tree to Stump, and regrows', () => {
  const engine = new FarmEngine({ rng: () => 0.99 });
  engine.worker.x = 0;
  engine.worker.y = 3;
  assert.equal(engine.executeAction('chop').result, true);
  assert.equal(engine.inventory[Items.Wood], 3);
  assert.equal(engine.getCurrentTile().entity, Entities.Stump);
  engine.tick(7.0);
  assert.equal(engine.getCurrentTile().entity, Entities.Tree);
});

test('fetch_water() works on and adjacent to River, rejects dry inland tiles', () => {
  const engine = new FarmEngine({ rng: () => 0.99 });
  assert.equal(engine.executeAction('fetch_water').result, false);
  engine.worker.x = 3;
  engine.worker.y = 2;
  assert.equal(engine.executeAction('fetch_water').result, true);
  assert.equal(engine.inventory[Items.Water], 5);
});

test('upgrade_camp() uses Wood, Coins, and Water to advance Tent -> Log Cabin', () => {
  const engine = new FarmEngine({ rng: () => 0.99 });
  assert.equal(engine.executeAction('upgrade_camp').result, false);
  engine.inventory[Items.Wood] = 25;
  engine.inventory[Items.Coins] = 60;
  engine.inventory[Items.Water] = 15;
  assert.equal(engine.executeAction('upgrade_camp').result, true);
  assert.equal(engine.getCampLevel(), 2);
  assert.equal(engine.executeAction('upgrade_camp').result, true);
  assert.equal(engine.getCampLevel(), 3);
});

test('giant 2x2 Mega-Pumpkin merges using seeds and yields 8 Pumpkins', () => {
  const engine = new FarmEngine({ rng: () => 0.99 });
  engine.seeds[Entities.Pumpkin] = 4;
  for (const [x, y] of [[1, 1], [1, 2], [2, 1], [2, 2]]) {
    engine.worker.x = x;
    engine.worker.y = y;
    engine.executeAction('till');
    assert.equal(engine.executeAction('plant', [Entities.Pumpkin]).result, true);
  }
  engine.tick(10.0);
  assert.equal(engine.megaPumpkins.length, 1);
  engine.worker.x = 1;
  engine.worker.y = 1;
  const res = engine.executeAction('harvest');
  assert.equal(res.event.type, 'mega_harvest');
  assert.equal(engine.inventory[Items.Pumpkin], 8);
});

test('sunflower measure() uses seeds and awards 5x Power bonus', () => {
  let seq = 0;
  const rolls = [0.1, 0.2, 0.3, 0.99];
  const engine = new FarmEngine({ rng: () => rolls[seq++ % rolls.length] });
  engine.seeds[Entities.Sunflower] = 4;
  for (const [x, y] of [[1, 1], [1, 2], [2, 1], [2, 2]]) {
    engine.worker.x = x;
    engine.worker.y = y;
    engine.executeAction('till');
    assert.equal(engine.executeAction('plant', [Entities.Sunflower]).result, true);
  }
  engine.tick(10.0);
  engine.worker.x = 2;
  engine.worker.y = 2;
  assert.equal(engine.executeAction('measure').result, 15);
  assert.equal(engine.executeAction('harvest').event.bonus, true);
  assert.equal(engine.inventory[Items.Power], 25);
});

test('all 16 topics x 10 activities = 160 mastery lessons structure and west forest stability', () => {
  assert.equal(TIERS.length, 3);
  assert.equal(TOPICS.length, 16);
  assert.equal(LESSONS.length, 160);
  for (let i = 0; i < TOPICS.length; i++) {
    const t = TOPICS[i];
    assert.equal(t.number, i + 1);
    assert.equal(t.activities.length, 10, `Topic ${t.number} must have 10 activities`);
    for (const a of t.activities) {
      assert.ok(t.tier && t.conceptBadge && a.title && a.prompt && a.starterCode && a.solutionCode);
    }
  }

  // (0, 3) and (0, 4) stay Forest even when expanded to 6x6+
  const expanded = new FarmEngine({ upgrades: { expand: 1 }, rng: () => 0.99 });
  assert.equal(expanded.size, 6);
  assert.equal(expanded.getTile(0, 3).ground, Grounds.Forest);
  assert.equal(expanded.getTile(0, 4).ground, Grounds.Forest);

  assert.ok(!stripPythonComments('# buy_seed()').includes('buy_seed'));
});

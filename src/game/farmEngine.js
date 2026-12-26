import {
  ACTION_BASE_DURATIONS,
  CROP_CONFIG,
  DIRECTION_VECTORS,
  Directions,
  Entities,
  Grounds,
  Items,
  SEED_PRICES,
  SELL_PRICES,
  getUpgradeDef,
  getUpgradeValue,
} from './constants.js';

function createEmptyStats() {
  return {
    totalHarvested: 0,
    harvestedByItem: {
      [Items.Wood]: 0,
      [Items.Wheat]: 0,
      [Items.Carrot]: 0,
      [Items.Pumpkin]: 0,
      [Items.Water]: 0,
      [Items.Power]: 0,
    },
    choppedCount: 0,
    waterFetchedCount: 0,
    wateredCount: 0,
    tilledCount: 0,
    campUpgradesCount: 0,
    coinsEarned: 0,
    coinsSpent: 0,
    seedsBought: 0,
    cropsSold: 0,
    soldByItem: {
      [Items.Wheat]: 0,
      [Items.Wood]: 0,
      [Items.Carrot]: 0,
      [Items.Pumpkin]: 0,
      [Items.Power]: 0,
    },
    boughtBySeed: {
      [Entities.Wheat]: 0,
      [Entities.Carrot]: 0,
      [Entities.Pumpkin]: 0,
      [Entities.Sunflower]: 0,
    },
    plantedByEntity: {
      [Entities.Wheat]: 0,
      [Entities.Bush]: 0,
      [Entities.Tree]: 0,
      [Entities.Carrot]: 0,
      [Entities.Pumpkin]: 0,
      [Entities.Sunflower]: 0,
    },
    giantPumpkinsHarvested: 0,
    maxSunflowerHarvested: 0,
    movesCount: 0,
    flipsCount: 0,
    sayCount: 0,
    actionsCount: 0,
    wastedHarvests: 0,
    uniqueVisited: [],
    lastSaid: '',
  };
}

function normalizeEntity(raw) {
  if (raw === 'Grass') return Entities.Wheat;
  return raw;
}

export class FarmEngine {
  /**
   * Pure deterministic Homestead & Market simulation engine with zero DOM dependencies.
   * Coordinates use bottom-left origin (0, 0):
   * - (0, 0) is Camp (Tent -> Log Cabin -> Stone Farmhouse -> Grand Homestead)
   * - (1, 0) is Market (Village Merchant Stall: buy_seed(), sell(), sell_all())
   * - NW grove holds Forest Trees (chop() -> Stump -> regrows into Tree)
   * - East edge (x = size - 1, y >= 1) is the sparkling River (fetch_water())
   * - Remaining interior tiles are fertile Grassland (Wheat) plowable into Soil
   */
  constructor(options = {}) {
    this.rng = typeof options.rng === 'function' ? options.rng : Math.random;
    this.upgrades = {
      camp: options.upgrades?.camp ?? 0,
      expand: options.upgrades?.expand ?? 0,
      speed: options.upgrades?.speed ?? 0,
      yield: options.upgrades?.yield ?? 0,
      watering: options.upgrades?.watering ?? 0,
    };
    this.size = getUpgradeValue('expand', this.upgrades.expand) || 5;
    this.inventory = {
      [Items.Coins]: 10,
      [Items.Wood]: 0,
      [Items.Wheat]: 0,
      [Items.Carrot]: 0,
      [Items.Pumpkin]: 0,
      [Items.Water]: 2,
      [Items.Power]: 0,
      ...(options.inventory || {}),
    };
    this.seeds = {
      [Entities.Wheat]: 0,
      [Entities.Carrot]: 0,
      [Entities.Pumpkin]: 0,
      [Entities.Sunflower]: 0,
      ...(options.seeds || {}),
    };
    this.simTime = options.simTime ?? 0;
    this.stats = createEmptyStats();
    this.worker = {
      x: 0,
      y: 0,
      facing: Directions.East,
      lastAction: null,
      speech: '',
      speechUntil: 0,
      carrying: null, // { item, amount, until }
    };
    this.tiles = [];
    this.megaPumpkins = [];
    this.pumpkinGroupByCoord = new Map();
    this._initHomesteadGrid(options.initialGrowth ?? 1);
    this._recordVisited(0, 0);
  }

  _classifyZone(x, y, size = this.size) {
    if (x === 0 && y === 0) return Grounds.Camp;
    if (x === 1 && y === 0) return Grounds.Market;
    if (x === size - 1 && y >= 1) return Grounds.Water;
    const isTopForest = y === size - 1 && x <= Math.max(2, size - 3);
    const isWestForest = x === 0 && y >= 3;
    const isExtraForest = size >= 6 && y === size - 2 && x === 1;
    if (isTopForest || isWestForest || isExtraForest) return Grounds.Forest;
    return Grounds.Grassland;
  }

  _makeDefaultTile(x, y, growth = 1, size = this.size) {
    const zone = this._classifyZone(x, y, size);
    if (zone === Grounds.Camp || zone === Grounds.Market) {
      return { x, y, ground: zone, entity: null, growth: 0, water: 0, petals: 0, pumpkinGroupId: null, dead: false };
    }
    if (zone === Grounds.Water) {
      return { x, y, ground: Grounds.Water, entity: null, growth: 0, water: 1, petals: 0, pumpkinGroupId: null, dead: false };
    }
    if (zone === Grounds.Forest) {
      return { x, y, ground: Grounds.Forest, entity: Entities.Tree, growth, water: 0.2, petals: 0, pumpkinGroupId: null, dead: false };
    }
    return { x, y, ground: Grounds.Grassland, entity: Entities.Wheat, growth, water: 0.14, petals: 0, pumpkinGroupId: null, dead: false };
  }

  _initHomesteadGrid(initialGrowth = 1) {
    this.tiles = [];
    for (let y = 0; y < this.size; y++) {
      const row = [];
      for (let x = 0; x < this.size; x++) {
        row.push(this._makeDefaultTile(x, y, initialGrowth, this.size));
      }
      this.tiles.push(row);
    }
    this._recomputeMegaPumpkins();
  }

  _recordVisited(x, y) {
    const key = `${x},${y}`;
    if (!this.stats.uniqueVisited.includes(key)) {
      this.stats.uniqueVisited.push(key);
    }
  }

  getTile(x, y) {
    const wx = ((x % this.size) + this.size) % this.size;
    const wy = ((y % this.size) + this.size) % this.size;
    return this.tiles[wy][wx];
  }

  getCurrentTile() {
    return this.getTile(this.worker.x, this.worker.y);
  }

  getSpeedMultiplier() {
    return getUpgradeValue('speed', this.upgrades.speed) || 1.0;
  }

  getYieldMultiplier() {
    return getUpgradeValue('yield', this.upgrades.yield) || 1;
  }

  getWaterConfig() {
    return getUpgradeValue('watering', this.upgrades.watering) || { fetch: 3, max: 15 };
  }

  getCampLevel() {
    return (this.upgrades.camp ?? 0) + 1;
  }

  getFoodTotal() {
    return (
      Math.floor(this.inventory[Items.Wheat] || 0) +
      Math.floor(this.inventory[Items.Carrot] || 0) +
      Math.floor(this.inventory[Items.Pumpkin] || 0)
    );
  }

  isNearWater(x = this.worker.x, y = this.worker.y) {
    const cur = this.getTile(x, y);
    if (cur.ground === Grounds.Water) return true;
    const offsets = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ];
    return offsets.some(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= this.size || ny >= this.size) return false;
      return this.tiles[ny][nx].ground === Grounds.Water;
    });
  }

  canHarvestTile(tile) {
    if (!tile || !tile.entity || tile.dead) return false;
    if (tile.entity === Entities.Dead_Pumpkin || tile.entity === Entities.Stump) return false;
    return tile.growth >= 1;
  }

  getAdjacentTreeCount(x, y) {
    let count = 0;
    const offsets = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ];
    for (const [dx, dy] of offsets) {
      const neighbor = this.getTile(x + dx, y + dy);
      if (neighbor.entity === Entities.Tree) count++;
    }
    return count;
  }

  _setCarrying(item, amount) {
    this.worker.carrying = { item, amount, until: this.simTime + 2.8 };
  }

  tick(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return [];
    const events = [];
    this.simTime += dt;

    if (this.worker.speech && this.simTime >= this.worker.speechUntil) {
      this.worker.speech = '';
    }
    if (this.worker.carrying && this.simTime >= this.worker.carrying.until) {
      this.worker.carrying = null;
    }

    let pumpkinChanged = false;

    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        const tile = this.tiles[y][x];
        if (tile.ground === Grounds.Water || tile.ground === Grounds.Camp || tile.ground === Grounds.Market) {
          continue;
        }

        if (tile.water > 0) {
          tile.water = Math.max(0, tile.water - 0.011 * dt);
        }

        if (!tile.entity || tile.dead || tile.entity === Entities.Dead_Pumpkin) continue;

        const cfg = CROP_CONFIG[tile.entity];
        if (!cfg || !Number.isFinite(cfg.growTime) || tile.growth >= 1) continue;

        const waterBonus = tile.entity === Entities.Stump ? 1 + 2 * tile.water : 1 + 4 * tile.water;
        const rate = (1 / cfg.growTime) * waterBonus;
        const prevGrowth = tile.growth;
        tile.growth = Math.min(1, tile.growth + rate * dt);

        if (prevGrowth < 1 && tile.growth >= 1) {
          if (tile.entity === Entities.Stump) {
            tile.entity = Entities.Tree;
            tile.growth = 1;
            events.push({ type: 'regrow_tree', x, y });
          } else if (tile.entity === Entities.Pumpkin) {
            if (this.rng() < (cfg.blightChance ?? 0.2)) {
              tile.entity = Entities.Dead_Pumpkin;
              tile.dead = true;
              tile.growth = 0;
              pumpkinChanged = true;
              events.push({ type: 'blight', x, y, message: `Pumpkin blighted at (${x}, ${y})` });
            } else {
              pumpkinChanged = true;
            }
          }
        }
      }
    }

    if (pumpkinChanged) {
      this._recomputeMegaPumpkins();
    }

    return events;
  }

  _isHealthyMaturePumpkin(x, y) {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return false;
    const t = this.tiles[y][x];
    return t.entity === Entities.Pumpkin && !t.dead && t.growth >= 1;
  }

  _recomputeMegaPumpkins() {
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        this.tiles[y][x].pumpkinGroupId = null;
      }
    }
    this.megaPumpkins = [];
    this.pumpkinGroupByCoord.clear();

    const claimed = Array.from({ length: this.size }, () => Array(this.size).fill(false));
    let nextId = 1;

    for (let k = this.size; k >= 2; k--) {
      for (let sy = 0; sy <= this.size - k; sy++) {
        for (let sx = 0; sx <= this.size - k; sx++) {
          let valid = true;
          for (let dy = 0; dy < k && valid; dy++) {
            for (let dx = 0; dx < k && valid; dx++) {
              if (claimed[sy + dy][sx + dx] || !this._isHealthyMaturePumpkin(sx + dx, sy + dy)) {
                valid = false;
              }
            }
          }
          if (!valid) continue;

          const id = `mega_${nextId++}`;
          const group = { id, x: sx, y: sy, size: k };
          this.megaPumpkins.push(group);

          for (let dy = 0; dy < k; dy++) {
            for (let dx = 0; dx < k; dx++) {
              const gx = sx + dx;
              const gy = sy + dy;
              claimed[gy][gx] = true;
              this.tiles[gy][gx].pumpkinGroupId = id;
              this.pumpkinGroupByCoord.set(`${gx},${gy}`, group);
            }
          }
        }
      }
    }
  }

  getSunflowerStats() {
    let count = 0;
    let maxPetals = 0;
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        const t = this.tiles[y][x];
        if (t.entity === Entities.Sunflower && !t.dead) {
          count++;
          if (t.petals > maxPetals) maxPetals = t.petals;
        }
      }
    }
    return { count, maxPetals };
  }

  _performChop(tile) {
    if (!tile || (tile.entity !== Entities.Tree && tile.entity !== Entities.Bush)) {
      return {
        result: false,
        event: {
          type: 'chop_miss',
          x: this.worker.x,
          y: this.worker.y,
          message: 'Fly to a Tree in the Forest grove before calling chop()!',
        },
      };
    }
    if (tile.growth < 1) {
      return {
        result: false,
        event: { type: 'chop_miss', x: tile.x, y: tile.y, message: 'This tree is still growing!' },
      };
    }

    const cfg = CROP_CONFIG[tile.entity];
    const amount = cfg.baseYield * this.getYieldMultiplier();
    this.inventory[Items.Wood] += amount;
    this.stats.harvestedByItem[Items.Wood] += amount;
    this.stats.totalHarvested += amount;
    this.stats.choppedCount++;

    if (tile.ground === Grounds.Forest && tile.entity === Entities.Tree) {
      tile.entity = Entities.Stump;
      tile.growth = 0;
    } else if (tile.ground === Grounds.Grassland) {
      tile.entity = Entities.Wheat;
      tile.growth = 0;
    } else {
      tile.entity = null;
      tile.growth = 0;
    }
    tile.dead = false;
    this._setCarrying(Items.Wood, amount);

    return {
      result: true,
      event: { type: 'chop', x: tile.x, y: tile.y, item: Items.Wood, amount },
    };
  }

  executeAction(fn, args = []) {
    const baseDuration = ACTION_BASE_DURATIONS[fn] ?? 0;
    const actionDuration = baseDuration > 0 ? baseDuration / this.getSpeedMultiplier() : 0;
    const tile = this.getCurrentTile();
    let result = null;
    let event = null;

    if (baseDuration > 0) {
      this.stats.actionsCount++;
      this.worker.lastAction = fn;
    }

    switch (fn) {
      case 'move': {
        const dir = args[0];
        const vec = DIRECTION_VECTORS[dir];
        if (!vec) {
          throw new Error(`ValueError: Invalid direction '${dir}'. Use North, East, South, or West.`);
        }
        const fromX = this.worker.x;
        const fromY = this.worker.y;
        this.worker.x = ((this.worker.x + vec.dx) % this.size + this.size) % this.size;
        this.worker.y = ((this.worker.y + vec.dy) % this.size + this.size) % this.size;
        this.worker.facing = dir;
        this.stats.movesCount++;
        this._recordVisited(this.worker.x, this.worker.y);
        result = true;
        event = { type: 'move', dir, fromX, fromY, x: this.worker.x, y: this.worker.y };
        break;
      }

      case 'chop': {
        const out = this._performChop(tile);
        result = out.result;
        event = out.event;
        break;
      }

      case 'fetch_water': {
        if (!this.isNearWater()) {
          result = false;
          event = {
            type: 'water_miss',
            x: tile.x,
            y: tile.y,
            message: 'Fly to (or next to) the blue River on the east edge before calling fetch_water()!',
          };
          break;
        }
        const cfg = this.getWaterConfig();
        const before = this.inventory[Items.Water] || 0;
        const target = Math.min(cfg.max, before + cfg.fetch);
        const gained = Math.max(0, target - before);
        this.inventory[Items.Water] = target;
        this.stats.waterFetchedCount++;
        this.stats.harvestedByItem[Items.Water] += gained || cfg.fetch;
        this._setCarrying(Items.Water, gained || cfg.fetch);
        result = true;
        event = {
          type: 'fetch_water',
          x: tile.x,
          y: tile.y,
          item: Items.Water,
          amount: gained || cfg.fetch,
          message: gained === 0 ? 'Water cistern is already full!' : null,
        };
        break;
      }

      case 'water': {
        return this.executeAction('use_item', [Items.Water]);
      }

      case 'buy_seed': {
        const entity = normalizeEntity(args[0]);
        const unitPrice = SEED_PRICES[entity];
        const count = args[1] === undefined ? 1 : Math.floor(Number(args[1]));
        if (!unitPrice) {
          result = false;
          event = {
            type: 'trade_fail',
            x: 1,
            y: 0,
            message: `Cannot buy '${args[0]}' seeds. Try Entities.Carrot, Pumpkin, Sunflower, or Wheat.`,
          };
          break;
        }
        if (!Number.isFinite(count) || count <= 0) {
          result = false;
          event = { type: 'trade_fail', x: 1, y: 0, message: 'Seed count must be a positive whole number.' };
          break;
        }
        const cost = unitPrice * count;
        if ((this.inventory[Items.Coins] || 0) < cost) {
          result = false;
          event = {
            type: 'trade_fail',
            x: 1,
            y: 0,
            message: `Need ${cost} Coins for ${count} ${entity} seed${count > 1 ? 's' : ''} (you have ${Math.floor(this.inventory[Items.Coins] || 0)}). Sell crops first!`,
          };
          break;
        }
        this.inventory[Items.Coins] -= cost;
        this.seeds[entity] = (this.seeds[entity] || 0) + count;
        this.stats.coinsSpent += cost;
        this.stats.seedsBought += count;
        this.stats.boughtBySeed[entity] = (this.stats.boughtBySeed[entity] || 0) + count;
        this._setCarrying(entity, count);
        result = true;
        event = {
          type: 'buy_seed',
          x: 1,
          y: 0,
          entity,
          count,
          cost,
          message: `Bought ${count} ${entity} seed${count > 1 ? 's' : ''} for ${cost} Coins!`,
        };
        break;
      }

      case 'sell': {
        const item = args[0];
        const unitPrice = SELL_PRICES[item];
        const requested = args[1] === undefined ? 1 : Math.floor(Number(args[1]));
        if (!unitPrice) {
          result = 0;
          event = {
            type: 'trade_fail',
            x: 1,
            y: 0,
            message: `The Merchant does not buy '${item}'. Sell Wheat, Carrot, Pumpkin, Wood, or Power!`,
          };
          break;
        }
        const have = Math.floor(this.inventory[item] || 0);
        const qty = Math.min(have, Math.max(0, requested));
        if (qty <= 0) {
          result = 0;
          event = {
            type: 'trade_fail',
            x: 1,
            y: 0,
            message: `No ${item} in your basket to sell right now.`,
          };
          break;
        }
        const earned = qty * unitPrice;
        this.inventory[item] -= qty;
        this.inventory[Items.Coins] += earned;
        this.stats.coinsEarned += earned;
        this.stats.cropsSold += qty;
        this.stats.soldByItem[item] = (this.stats.soldByItem[item] || 0) + qty;
        this._setCarrying(Items.Coins, earned);
        result = earned;
        event = {
          type: 'sell',
          x: 1,
          y: 0,
          item,
          count: qty,
          earned,
          message: `Sold ${qty} ${item} for +${earned} Coins!`,
        };
        break;
      }

      case 'sell_all': {
        const sellables = [Items.Wheat, Items.Carrot, Items.Pumpkin];
        let totalEarned = 0;
        let totalCount = 0;
        for (const item of sellables) {
          const qty = Math.floor(this.inventory[item] || 0);
          if (qty <= 0) continue;
          const earned = qty * SELL_PRICES[item];
          this.inventory[item] -= qty;
          this.inventory[Items.Coins] += earned;
          this.stats.coinsEarned += earned;
          this.stats.cropsSold += qty;
          this.stats.soldByItem[item] = (this.stats.soldByItem[item] || 0) + qty;
          totalEarned += earned;
          totalCount += qty;
        }
        if (totalCount === 0) {
          result = 0;
          event = { type: 'trade_fail', x: 1, y: 0, message: 'Harvest Wheat, Carrots, or Pumpkins before calling sell_all().' };
          break;
        }
        this._setCarrying(Items.Coins, totalEarned);
        result = totalEarned;
        event = {
          type: 'sell',
          x: 1,
          y: 0,
          item: 'Crops',
          count: totalCount,
          earned: totalEarned,
          message: `Sold ${totalCount} crop${totalCount > 1 ? 's' : ''} for +${totalEarned} Coins!`,
        };
        break;
      }

      case 'upgrade_camp': {
        const res = this.applyUpgrade('camp');
        if (res.ok) {
          this.stats.campUpgradesCount++;
          result = true;
          event = {
            type: 'upgrade_camp',
            x: 0,
            y: 0,
            level: res.level + 1,
            label: res.label,
            message: `Camp upgraded to ${res.label}!`,
          };
        } else {
          result = false;
          event = {
            type: 'upgrade_fail',
            x: tile.x,
            y: tile.y,
            message: `Camp upgrade unavailable: ${res.reason}.`,
          };
        }
        break;
      }

      case 'harvest': {
        if (tile.entity === Entities.Tree || tile.entity === Entities.Bush) {
          const out = this._performChop(tile);
          result = out.result;
          event = out.event;
          break;
        }

        if (!this.canHarvestTile(tile)) {
          if (tile.entity === Entities.Dead_Pumpkin) {
            tile.entity = tile.ground === Grounds.Grassland ? Entities.Wheat : null;
            tile.growth = 0;
            tile.dead = false;
            this._recomputeMegaPumpkins();
            this.stats.wastedHarvests++;
            result = false;
            event = { type: 'clear_dead', x: tile.x, y: tile.y, message: 'Cleared a Dead Pumpkin.' };
            break;
          }
          this.stats.wastedHarvests++;
          result = false;
          event = { type: 'harvest_miss', x: tile.x, y: tile.y };
          break;
        }

        const yieldMult = this.getYieldMultiplier();
        const megaGroup = this.pumpkinGroupByCoord.get(`${tile.x},${tile.y}`);

        if (tile.entity === Entities.Pumpkin && megaGroup) {
          const k = megaGroup.size;
          const amount = k * k * Math.min(k, 5) * yieldMult;
          for (let dy = 0; dy < k; dy++) {
            for (let dx = 0; dx < k; dx++) {
              const pt = this.getTile(megaGroup.x + dx, megaGroup.y + dy);
              pt.entity = pt.ground === Grounds.Grassland ? Entities.Wheat : null;
              pt.growth = 0;
              pt.pumpkinGroupId = null;
              pt.dead = false;
            }
          }
          this._recomputeMegaPumpkins();
          this.inventory[Items.Pumpkin] += amount;
          this.stats.totalHarvested += amount;
          this.stats.harvestedByItem[Items.Pumpkin] += amount;
          this.stats.giantPumpkinsHarvested++;
          this._setCarrying(Items.Pumpkin, amount);
          result = true;
          event = {
            type: 'mega_harvest',
            x: megaGroup.x + (k - 1) / 2,
            y: megaGroup.y + (k - 1) / 2,
            item: Items.Pumpkin,
            amount,
            size: k,
            message: `Giant ${k}×${k} Mega-Pumpkin harvested! +${amount} Pumpkins`,
          };
          break;
        }

        const cfg = CROP_CONFIG[tile.entity];
        let amount = cfg.baseYield * yieldMult;
        let bonus = false;

        if (tile.entity === Entities.Sunflower) {
          const { count, maxPetals } = this.getSunflowerStats();
          if (count >= cfg.minFieldForBonus && tile.petals === maxPetals) {
            amount = cfg.baseYield * cfg.maxPetalBonusMultiplier * yieldMult;
            bonus = true;
            this.stats.maxSunflowerHarvested++;
          }
        }

        const harvestedEntity = tile.entity;
        const item = cfg.yieldItem;
        this.inventory[item] = (this.inventory[item] || 0) + amount;
        this.stats.totalHarvested += amount;
        this.stats.harvestedByItem[item] = (this.stats.harvestedByItem[item] || 0) + amount;

        if (tile.ground === Grounds.Grassland) {
          tile.entity = Entities.Wheat;
          tile.growth = 0;
        } else {
          tile.entity = null;
          tile.growth = 0;
        }
        tile.petals = 0;
        tile.dead = false;

        if (harvestedEntity === Entities.Pumpkin) {
          this._recomputeMegaPumpkins();
        }
        this._setCarrying(item, amount);

        result = true;
        event = {
          type: 'harvest',
          x: tile.x,
          y: tile.y,
          entity: harvestedEntity,
          item,
          amount,
          bonus,
          message: bonus ? `Max-petal Sunflower! +${amount} Power` : null,
        };
        break;
      }

      case 'plow':
      case 'till': {
        if (
          tile.ground === Grounds.Camp ||
          tile.ground === Grounds.Market ||
          tile.ground === Grounds.Forest ||
          tile.ground === Grounds.Water
        ) {
          result = false;
          event = {
            type: 'till_fail',
            x: tile.x,
            y: tile.y,
            message: `Cannot plow ${tile.ground}! Fly onto Grassland or Soil.`,
          };
          break;
        }
        if (tile.ground === Grounds.Grassland) {
          tile.ground = Grounds.Soil;
          tile.entity = null;
        } else if (fn === 'till') {
          tile.ground = Grounds.Grassland;
          tile.entity = Entities.Wheat;
        } else {
          result = false;
          event = { type: 'till_fail', x: tile.x, y: tile.y, message: 'This block is already plowed.' };
          break;
        }
        tile.growth = 0;
        tile.petals = 0;
        tile.dead = false;
        tile.pumpkinGroupId = null;
        this._recomputeMegaPumpkins();
        this.stats.tilledCount++;
        result = true;
        event = { type: 'till', x: tile.x, y: tile.y, ground: tile.ground };
        break;
      }

      case 'plant': {
        const entity = normalizeEntity(args[0]);
        const cfg = CROP_CONFIG[entity];
        if (!cfg || cfg.unplantable) {
          result = false;
          event = {
            type: 'plant_fail',
            x: tile.x,
            y: tile.y,
            message: `Cannot plant '${args[0]}'. Use Entities.Wheat, Bush, Tree, Carrot, Pumpkin, or Sunflower.`,
          };
          break;
        }
        if (tile.ground === Grounds.Camp || tile.ground === Grounds.Market || tile.ground === Grounds.Water) {
          result = false;
          event = {
            type: 'plant_fail',
            x: tile.x,
            y: tile.y,
            message: `Cannot plant on ${tile.ground}! Move to farmland or forest.`,
          };
          break;
        }
        if (cfg.ground && tile.ground !== cfg.ground) {
          result = false;
          event = {
            type: 'plant_fail',
            x: tile.x,
            y: tile.y,
            message: `${cfg.name} requires ${cfg.ground}! Call till() first.`,
          };
          break;
        }

        if (cfg.usesSeed) {
          if ((this.seeds[entity] || 0) < 1) {
            result = false;
            event = {
              type: 'plant_fail',
              x: tile.x,
              y: tile.y,
              message: `You have 0 ${cfg.name} seeds! Buy some with buy_seed(Entities.${cfg.name}, 2).`,
            };
            break;
          }
          this.seeds[entity] -= 1;
        } else if (entity === Entities.Wheat && tile.ground === Grounds.Soil && (this.seeds[Entities.Wheat] || 0) >= 1) {
          this.seeds[Entities.Wheat] -= 1;
        }

        const wasPumpkin = tile.entity === Entities.Pumpkin;
        tile.entity = entity;
        tile.growth = 0;
        tile.dead = false;
        tile.pumpkinGroupId = null;
        if (entity === Entities.Sunflower) {
          tile.petals = cfg.minPetals + Math.floor(this.rng() * (cfg.maxPetals - cfg.minPetals + 1));
        } else {
          tile.petals = 0;
        }
        if (wasPumpkin) {
          this._recomputeMegaPumpkins();
        }
        this.stats.plantedByEntity[entity] = (this.stats.plantedByEntity[entity] || 0) + 1;
        result = true;
        event = { type: 'plant', x: tile.x, y: tile.y, entity, petals: tile.petals };
        break;
      }

      case 'use_item': {
        const item = args[0];
        if (item === Items.Water) {
          if (tile.ground === Grounds.Water || tile.ground === Grounds.Camp || tile.ground === Grounds.Market) {
            result = false;
            event = { type: 'use_item_fail', x: tile.x, y: tile.y, message: `Fly onto farmland or forest to water crops.` };
            break;
          }
          if ((this.inventory[Items.Water] || 0) >= 1) {
            this.inventory[Items.Water] -= 1;
            tile.water = Math.min(1, tile.water + 0.3);
            this.stats.wateredCount++;
            result = true;
            event = { type: 'water', x: tile.x, y: tile.y, level: tile.water };
          } else {
            result = false;
            event = {
              type: 'water_empty',
              x: tile.x,
              y: tile.y,
              message: 'Out of Water! Fly to the east river and call fetch_water().',
            };
          }
        } else {
          result = false;
          event = { type: 'use_item_fail', message: `Cannot use '${item}'. Try Items.Water.` };
        }
        break;
      }

      case 'can_harvest':
        result = this.canHarvestTile(tile);
        break;

      case 'is_near_water':
        result = this.isNearWater();
        break;

      case 'get_ground_type':
        result = tile.ground;
        break;

      case 'get_entity_type':
        result = tile.entity;
        break;

      case 'get_pos_x':
        result = this.worker.x;
        break;

      case 'get_pos_y':
        result = this.worker.y;
        break;

      case 'get_world_size':
        result = this.size;
        break;

      case 'get_camp_level':
        result = this.getCampLevel();
        break;

      case 'num_items': {
        const item = args[0];
        if (item === Items.Food) {
          result = this.getFoodTotal();
        } else {
          result = Math.floor(this.inventory[item] || 0);
        }
        break;
      }

      case 'num_seeds': {
        const entity = normalizeEntity(args[0]);
        result = Math.floor(this.seeds[entity] || 0);
        break;
      }

      case 'get_price': {
        result = SELL_PRICES[args[0]] || 0;
        break;
      }

      case 'get_seed_price': {
        const entity = normalizeEntity(args[0]);
        result = SEED_PRICES[entity] || 0;
        break;
      }

      case 'get_water':
        result = Number(tile.water.toFixed(3));
        break;

      case 'measure':
        if (tile.entity === Entities.Sunflower) {
          result = tile.petals;
        } else if (tile.entity === Entities.Pumpkin && tile.pumpkinGroupId) {
          const g = this.pumpkinGroupByCoord.get(`${tile.x},${tile.y}`);
          result = g ? g.size : 1;
        } else {
          result = null;
        }
        break;

      case 'get_time':
        result = Number(this.simTime.toFixed(3));
        break;

      case 'do_a_flip':
        this.stats.flipsCount++;
        result = true;
        event = { type: 'flip', x: this.worker.x, y: this.worker.y };
        break;

      case 'say': {
        const raw = args[0] === undefined || args[0] === null ? '' : String(args[0]);
        const text = raw.slice(0, 42);
        this.worker.speech = text;
        this.worker.speechUntil = this.simTime + 3.2;
        this.stats.sayCount++;
        this.stats.lastSaid = text;
        result = true;
        event = { type: 'say', x: this.worker.x, y: this.worker.y, text };
        break;
      }

      case 'clear':
        this.clear();
        result = true;
        event = { type: 'clear', message: 'Valley reset to fresh trees, wheat, market, and river.' };
        break;

      default:
        throw new Error(`NameError: Unknown farm function '${fn}'`);
    }

    return { result, actionDuration, event };
  }

  clear() {
    this.worker.x = 0;
    this.worker.y = 0;
    this.worker.facing = Directions.East;
    this.worker.speech = '';
    this.worker.carrying = null;
    this._initHomesteadGrid(1);
    this._recordVisited(0, 0);
  }

  resetStats() {
    this.stats = createEmptyStats();
    this._recordVisited(this.worker.x, this.worker.y);
  }

  ensureGridSize(minSize) {
    if (minSize <= this.size) return false;
    const expandDef = getUpgradeDef('expand');
    const idx = expandDef.levels.findIndex((lvl) => lvl.value >= minSize);
    if (idx > this.upgrades.expand) {
      this._resizeGrid(expandDef.levels[idx].value);
      this.upgrades.expand = idx;
      return true;
    }
    return false;
  }

  _resizeGrid(newSize) {
    const oldSize = this.size;
    const oldTiles = this.tiles;
    this.size = newSize;
    this.tiles = [];

    for (let y = 0; y < newSize; y++) {
      const row = [];
      for (let x = 0; x < newSize; x++) {
        const zone = this._classifyZone(x, y, newSize);
        if (zone === Grounds.Water || zone === Grounds.Camp || zone === Grounds.Market) {
          row.push(this._makeDefaultTile(x, y, 1, newSize));
        } else if (y < oldSize && x < oldSize && oldTiles[y][x].ground !== Grounds.Water) {
          row.push(oldTiles[y][x]);
        } else {
          row.push(this._makeDefaultTile(x, y, 1, newSize));
        }
      }
      this.tiles.push(row);
    }

    this.worker.x = Math.min(this.worker.x, newSize - 1);
    this.worker.y = Math.min(this.worker.y, newSize - 1);
    this._recomputeMegaPumpkins();
  }

  getUpgradeCost(id) {
    const def = getUpgradeDef(id);
    if (!def) return null;
    const nextIdx = (this.upgrades[id] ?? 0) + 1;
    if (nextIdx >= def.levels.length) return null;
    return def.levels[nextIdx].cost;
  }

  canAffordUpgrade(id) {
    const cost = this.getUpgradeCost(id);
    if (!cost) return false;
    return Object.entries(cost).every(([item, qty]) => (this.inventory[item] || 0) >= qty);
  }

  applyUpgrade(id) {
    const def = getUpgradeDef(id);
    if (!def) return { ok: false, reason: 'Unknown upgrade' };
    const nextIdx = (this.upgrades[id] ?? 0) + 1;
    if (nextIdx >= def.levels.length) return { ok: false, reason: 'Already maxed' };
    const cost = def.levels[nextIdx].cost;
    if (!this.canAffordUpgrade(id)) return { ok: false, reason: 'Insufficient resources' };

    for (const [item, qty] of Object.entries(cost)) {
      this.inventory[item] -= qty;
    }

    this.upgrades[id] = nextIdx;
    if (id === 'expand') {
      this._resizeGrid(def.levels[nextIdx].value);
    }
    return { ok: true, level: nextIdx, label: def.levels[nextIdx].label };
  }

  grantRewards(rewards) {
    if (!rewards) return;
    if (rewards.items) {
      for (const [item, qty] of Object.entries(rewards.items)) {
        const cap = item === Items.Water ? this.getWaterConfig().max : Infinity;
        this.inventory[item] = Math.min(cap, (this.inventory[item] || 0) + qty);
      }
    }
    if (rewards.seeds) {
      for (const [entity, qty] of Object.entries(rewards.seeds)) {
        this.seeds[entity] = (this.seeds[entity] || 0) + qty;
      }
    }
    if (rewards.expandTo) {
      this.ensureGridSize(rewards.expandTo);
    }
  }

  serialize() {
    return {
      size: this.size,
      simTime: this.simTime,
      upgrades: { ...this.upgrades },
      inventory: { ...this.inventory },
      seeds: { ...this.seeds },
      worker: { ...this.worker, carrying: this.worker.carrying ? { ...this.worker.carrying } : null },
      tiles: this.tiles.map((row) => row.map((t) => ({ ...t }))),
      stats: {
        ...this.stats,
        harvestedByItem: { ...this.stats.harvestedByItem },
        soldByItem: { ...this.stats.soldByItem },
        boughtBySeed: { ...this.stats.boughtBySeed },
        plantedByEntity: { ...this.stats.plantedByEntity },
        uniqueVisited: [...this.stats.uniqueVisited],
      },
    };
  }

  deserialize(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return;
    this.upgrades = {
      camp: snapshot.upgrades?.camp ?? 0,
      expand: snapshot.upgrades?.expand ?? 0,
      speed: snapshot.upgrades?.speed ?? 0,
      yield: snapshot.upgrades?.yield ?? 0,
      watering: snapshot.upgrades?.watering ?? 0,
    };
    this.size = snapshot.size || getUpgradeValue('expand', this.upgrades.expand) || 5;
    this.simTime = snapshot.simTime ?? 0;
    this.inventory = {
      [Items.Coins]: 10,
      [Items.Wood]: 0,
      [Items.Wheat]: 0,
      [Items.Carrot]: 0,
      [Items.Pumpkin]: 0,
      [Items.Water]: 2,
      [Items.Power]: 0,
      ...(snapshot.inventory || {}),
    };
    this.seeds = {
      [Entities.Wheat]: 0,
      [Entities.Carrot]: 0,
      [Entities.Pumpkin]: 0,
      [Entities.Sunflower]: 0,
      ...(snapshot.seeds || {}),
    };
    this.worker = {
      x: snapshot.worker?.x ?? 0,
      y: snapshot.worker?.y ?? 0,
      facing: snapshot.worker?.facing ?? Directions.East,
      lastAction: null,
      speech: '',
      speechUntil: 0,
      carrying: null,
    };
    if (Array.isArray(snapshot.tiles) && snapshot.tiles.length === this.size) {
      this.tiles = snapshot.tiles.map((row) => row.map((t) => ({ ...t })));
    } else {
      this._initHomesteadGrid(1);
    }
    const baseStats = createEmptyStats();
    this.stats = {
      ...baseStats,
      ...(snapshot.stats || {}),
      harvestedByItem: { ...baseStats.harvestedByItem, ...(snapshot.stats?.harvestedByItem || {}) },
      soldByItem: { ...baseStats.soldByItem, ...(snapshot.stats?.soldByItem || {}) },
      boughtBySeed: { ...baseStats.boughtBySeed, ...(snapshot.stats?.boughtBySeed || {}) },
      plantedByEntity: { ...baseStats.plantedByEntity, ...(snapshot.stats?.plantedByEntity || {}) },
      uniqueVisited: Array.isArray(snapshot.stats?.uniqueVisited) ? [...snapshot.stats.uniqueVisited] : [],
    };
    this._recomputeMegaPumpkins();
  }
}

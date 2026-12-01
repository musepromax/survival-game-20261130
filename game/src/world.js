// Emberfall Vale's rules and state, with no drawing and no browser in it:
// the wanderer, the day-night cycle, gathering, crafting, hunger, wolves and
// score. step() advances one fixed step and returns what happened as bit
// flags, so the caller can play sounds without the world knowing about them.
import {
  BUILDINGS,
  CYCLE_SECONDS,
  DAY_SECONDS,
  FOOD,
  NODE,
  PLAYER,
  SCORE,
  STEP,
  WOLF,
  WORLD,
} from './config.js';
import { makeRandom, randomInt } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const BUILD_CAMPFIRE = 'campfire';
export const BUILD_SHELTER = 'shelter';

export const EVENT_GATHER = 1;
export const EVENT_BUILD = 2;
export const EVENT_HIT = 4;
export const EVENT_KILL = 8;
export const EVENT_EAT = 16;
export const EVENT_DAWN = 32;
export const EVENT_NIGHT = 64;
export const EVENT_OVER = 128;
export const EVENT_DENIED = 256;
export const EVENT_SWING = 512;

const SPAWN = { x: WORLD.width / 2, y: WORLD.height / 2 };

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clampToWorld(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createWorld(seed = 1) {
  const state = {
    player: { x: SPAWN.x, y: SPAWN.y, health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, facing: 1, swingTimer: 0, hurtTimer: 0, gatherTimer: 0, moving: false },
    day: 1,
    clock: 8,
    elapsed: 0,
    score: 0,
    gathered: 0,
    kills: 0,
    built: 0,
    inventory: { wood: 0, stone: 0, berry: 0, meat: 0 },
    nodes: [],
    buildings: [],
    wolves: [],
    particles: [],
    rain: { active: false, timer: 20, drops: [] },
    message: '',
    messageTimer: 0,
    over: false,
    overReason: '',
    nightSpawned: false,
  };
  let random = makeRandom(seed);

  function scatterNodes() {
    state.nodes = [];
    for (const kind of [KIND_TREE, KIND_ROCK, KIND_BUSH]) {
      const spec = NODE[kind];
      for (let n = 0; n < spec.count; n += 1) {
        let x = 0;
        let y = 0;
        for (let attempt = 0; attempt < 40; attempt += 1) {
          x = 90 + random() * (WORLD.width - 180);
          y = 90 + random() * (WORLD.height - 180);
          if (distance(x, y, SPAWN.x, SPAWN.y) > 200) break;
        }
        state.nodes.push({ kind, x, y, hits: spec.hits, maxHits: spec.hits, regrow: 0, shake: 0, sway: random() * Math.PI * 2 });
      }
    }
  }

  function scatterDecor() {
    // Patches of dry grass and pebbles the renderer draws; pure decoration.
    state.patches = [];
    for (let n = 0; n < 90; n += 1) {
      state.patches.push({
        x: 40 + random() * (WORLD.width - 80),
        y: 40 + random() * (WORLD.height - 80),
        r: 14 + random() * 42,
        dry: random() < 0.4,
      });
    }
  }

  function reset(newSeed = seed) {
    seed = newSeed;
    random = makeRandom(seed);
    state.player.x = SPAWN.x;
    state.player.y = SPAWN.y;
    state.player.health = PLAYER.maxHealth;
    state.player.hunger = PLAYER.maxHunger;
    state.player.facing = 1;
    state.player.swingTimer = 0;
    state.player.hurtTimer = 0;
    state.player.gatherTimer = 0;
    state.player.moving = false;
    state.day = 1;
    state.clock = 8;
    state.elapsed = 0;
    state.score = 0;
    state.gathered = 0;
    state.kills = 0;
    state.built = 0;
    state.inventory = { wood: 0, stone: 0, berry: 0, meat: 0 };
    state.buildings = [];
    state.wolves = [];
    state.particles = [];
    state.rain = { active: false, timer: 18 + random() * 20, drops: [] };
    state.message = '';
    state.messageTimer = 0;
    state.over = false;
    state.overReason = '';
    state.nightSpawned = false;
    scatterNodes();
    scatterDecor();
  }

  function isNight() {
    return state.clock >= DAY_SECONDS;
  }

  /** 0 at dawn, 1 at dusk; used by the renderer for the sky and the HUD dial. */
  function daylight() {
    if (!isNight()) return state.clock / DAY_SECONDS;
    return 1 - (state.clock - DAY_SECONDS) / (CYCLE_SECONDS - DAY_SECONDS);
  }

  function nearestNode(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const node of state.nodes) {
      if (node.hits <= 0) continue;
      const d = distance(x, y, node.x, node.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  function nearestWolf(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const wolf of state.wolves) {
      const d = distance(x, y, wolf.x, wolf.y);
      if (d < bestDist) {
        bestDist = d;
        best = wolf;
      }
    }
    return best;
  }

  function nearCampfire(x, y) {
    for (const b of state.buildings) {
      if (b.kind === BUILD_CAMPFIRE && distance(x, y, b.x, b.y) < BUILDINGS.campfire.lightRadius) return b;
    }
    return null;
  }

  function nearShelter(x, y) {
    for (const b of state.buildings) {
      if (b.kind === BUILD_SHELTER && distance(x, y, b.x, b.y) < BUILDINGS.shelter.healRadius) return b;
    }
    return null;
  }

  function canAfford(kind) {
    const cost = BUILDINGS[kind].cost;
    return state.inventory.wood >= cost.wood && state.inventory.stone >= cost.stone;
  }

  function addParticle(x, y, text, color) {
    state.particles.push({ x, y, vx: (random() - 0.5) * 20, vy: -34, life: 1.1, text, color });
    if (state.particles.length > 60) state.particles.splice(0, state.particles.length - 60);
  }

  function say(text) {
    state.message = text;
    state.messageTimer = 3;
  }

  /** Chop, mine or pick the node nearest the click, if it is in reach. */
  function gatherAt(wx, wy) {
    if (state.over) return 0;
    if (state.player.gatherTimer > 0) return 0;
    const node = nearestNode(wx, wy, 70);
    if (node === null) return 0;
    if (distance(state.player.x, state.player.y, node.x, node.y) > PLAYER.gatherReach + 30) {
      say('Too far away — walk closer first.');
      return EVENT_DENIED;
    }
    state.player.gatherTimer = PLAYER.gatherCooldown;
    node.hits -= 1;
    node.shake = 0.25;
    const got = NODE[node.kind].yield;
    state.inventory[got] += 1;
    state.gathered += 1;
    state.score += SCORE.perGather;
    const label = { wood: '+1 Wood', stone: '+1 Stone', berry: '+1 Berry' }[got];
    addParticle(node.x, node.y - 24, label, '#f2ecd8');
    if (node.hits <= 0) {
      node.regrow = NODE.regrowSeconds;
      addParticle(node.x, node.y - 44, node.kind === KIND_BUSH ? 'Bush stripped' : 'Node spent', '#b8b49a');
    }
    return EVENT_GATHER;
  }

  /** Swing the axe at the wolf nearest the click, if it is in reach. */
  function attackAt(wx, wy) {
    if (state.over || state.player.swingTimer > 0) return 0;
    const wolf = nearestWolf(wx, wy, 70);
    if (wolf === null) return 0;
    if (distance(state.player.x, state.player.y, wolf.x, wolf.y) > PLAYER.swingReach) {
      say('Too far to swing — step closer.');
      return EVENT_DENIED;
    }
    state.player.swingTimer = PLAYER.swingCooldown;
    state.player.facing = wolf.x >= state.player.x ? 1 : -1;
    wolf.hp -= PLAYER.swingDamage;
    wolf.flash = 0.2;
    const push = 26;
    const angle = Math.atan2(wolf.y - state.player.y, wolf.x - state.player.x);
    wolf.x += Math.cos(angle) * push;
    wolf.y += Math.sin(angle) * push;
    let events = EVENT_SWING;
    if (wolf.hp <= 0) {
      state.wolves.splice(state.wolves.indexOf(wolf), 1);
      state.kills += 1;
      state.score += SCORE.perKill;
      state.inventory.meat += 2;
      addParticle(wolf.x, wolf.y - 20, '+2 Meat', '#e8a13c');
      addParticle(wolf.x, wolf.y - 40, 'Wolf driven off!', '#f2ecd8');
      events |= EVENT_KILL;
    }
    return events;
  }

  /** Raise a building at the clicked spot, paying its cost. */
  function placeBuilding(kind, wx, wy) {
    if (state.over) return { ok: false, reason: 'The run is over.' };
    const spec = BUILDINGS[kind];
    if (!canAfford(kind)) {
      const missing = [];
      if (state.inventory.wood < spec.cost.wood) missing.push(`${spec.cost.wood - state.inventory.wood} more wood`);
      if (state.inventory.stone < spec.cost.stone) missing.push(`${spec.cost.stone - state.inventory.stone} more stone`);
      say(`Need ${missing.join(' and ')} for a ${spec.name}.`);
      return { ok: false, reason: 'not enough resources' };
    }
    if (distance(state.player.x, state.player.y, wx, wy) > 220) {
      say('Build closer to yourself.');
      return { ok: false, reason: 'too far' };
    }
    for (const b of state.buildings) {
      if (distance(wx, wy, b.x, b.y) < spec.spacing) {
        say('Too close to another building.');
        return { ok: false, reason: 'too close' };
      }
    }
    if (nearestNode(wx, wy, 60) !== null) {
      say('Something is growing there.');
      return { ok: false, reason: 'blocked' };
    }
    state.inventory.wood -= spec.cost.wood;
    state.inventory.stone -= spec.cost.stone;
    state.buildings.push({ kind, x: clampToWorld(wx, 60, WORLD.width - 60), y: clampToWorld(wy, 60, WORLD.height - 60) });
    state.built += 1;
    state.score += SCORE.perBuilding;
    addParticle(wx, wy - 30, `${spec.name} built!`, '#ffd23e');
    return { ok: true };
  }

  /** Eat a berry or a piece of meat from the pack. */
  function eat(item) {
    if (state.over) return 0;
    if (item !== 'berry' && item !== 'meat') return 0;
    if (state.inventory[item] <= 0) {
      say(item === 'berry' ? 'No berries in the pack.' : 'No meat in the pack.');
      return EVENT_DENIED;
    }
    if (state.player.hunger >= PLAYER.maxHunger && state.player.health >= PLAYER.maxHealth) {
      say('Already full and hale.');
      return EVENT_DENIED;
    }
    state.inventory[item] -= 1;
    const food = FOOD[item];
    state.player.hunger = Math.min(PLAYER.maxHunger, state.player.hunger + food.hunger);
    state.player.health = Math.min(PLAYER.maxHealth, state.player.health + food.health);
    addParticle(state.player.x, state.player.y - 34, item === 'berry' ? 'Ate a berry' : 'Ate roast meat', '#e8a13c');
    return EVENT_EAT;
  }

  function spawnNightWolves() {
    const count = Math.min(WOLF.perNight + state.day - 1, WOLF.maxAtOnce);
    for (let n = 0; n < count; n += 1) {
      const edge = randomInt(random, 0, 3);
      let x = 0;
      let y = 0;
      if (edge === 0) { x = random() * WORLD.width; y = 60; }
      else if (edge === 1) { x = random() * WORLD.width; y = WORLD.height - 60; }
      else if (edge === 2) { x = 60; y = random() * WORLD.height; }
      else { x = WORLD.width - 60; y = random() * WORLD.height; }
      if (distance(x, y, state.player.x, state.player.y) < 420) {
        x = WORLD.width - x;
        y = WORLD.height - y;
      }
      state.wolves.push({
        x, y,
        hp: WOLF.health,
        speed: Math.min(WOLF.speed + WOLF.speedPerDay * (state.day - 1), WOLF.maxSpeed),
        biteTimer: 0,
        flash: 0,
        orbit: random() * Math.PI * 2,
      });
    }
  }

  function stepWolves(dt) {
    const player = state.player;
    for (const wolf of state.wolves) {
      wolf.biteTimer = Math.max(0, wolf.biteTimer - dt);
      wolf.flash = Math.max(0, wolf.flash - dt);
      const fire = nearCampfire(player.x, player.y);
      let targetX = player.x;
      let targetY = player.y;
      if (fire !== null) {
        // Wolves circle the firelight, snarling, but will not step into it.
        wolf.orbit += dt * 0.5;
        targetX = fire.x + Math.cos(wolf.orbit) * (BUILDINGS.campfire.lightRadius + 26);
        targetY = fire.y + Math.sin(wolf.orbit) * (BUILDINGS.campfire.lightRadius + 26);
      }
      const d = distance(wolf.x, wolf.y, targetX, targetY);
      if (d > 4) {
        const stepLen = Math.min(wolf.speed * dt, d);
        wolf.x += ((targetX - wolf.x) / d) * stepLen;
        wolf.y += ((targetY - wolf.y) / d) * stepLen;
      }
      wolf.x = clampToWorld(wolf.x, 30, WORLD.width - 30);
      wolf.y = clampToWorld(wolf.y, 30, WORLD.height - 30);
      const pd = distance(wolf.x, wolf.y, player.x, player.y);
      if (pd < WOLF.radius + PLAYER.radius + 6 && wolf.biteTimer <= 0 && player.hurtTimer <= 0) {
        wolf.biteTimer = WOLF.biteCooldown;
        player.hurtTimer = PLAYER.hurtGrace;
        player.health -= WOLF.bite;
        addParticle(player.x, player.y - 30, `-${WOLF.bite} HP`, '#ff5a4a');
        state.pendingHit = true;
      }
    }
  }

  function step(dt, move) {
    if (state.over) return EVENT_OVER;
    let events = 0;
    const wasNight = isNight();
    state.elapsed += dt;
    state.clock += dt;
    state.score += SCORE.perSecond * dt;
    if (state.clock >= CYCLE_SECONDS) {
      state.clock -= CYCLE_SECONDS;
      state.day += 1;
      state.score += SCORE.perDay;
      state.nightSpawned = false;
      events |= EVENT_DAWN;
    }
    if (!wasNight && isNight() && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnNightWolves();
      events |= EVENT_NIGHT;
    }

    const player = state.player;
    player.swingTimer = Math.max(0, player.swingTimer - dt);
    player.hurtTimer = Math.max(0, player.hurtTimer - dt);
    player.gatherTimer = Math.max(0, player.gatherTimer - dt);
    const moving = move.x !== 0 || move.y !== 0;
    player.moving = moving;
    if (moving) {
      player.x = clampToWorld(player.x + move.x * PLAYER.speed * dt, 30, WORLD.width - 30);
      player.y = clampToWorld(player.y + move.y * PLAYER.speed * dt, 30, WORLD.height - 30);
      if (move.x !== 0) player.facing = move.x > 0 ? 1 : -1;
    }

    // Hunger drains; an empty belly eats health instead.
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
    if (player.hunger <= 0) player.health -= PLAYER.starveDamage * dt;
    if (nearShelter(player.x, player.y) !== null) player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.shelterHeal * dt);
    if (isNight() && nearCampfire(player.x, player.y) !== null) player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.fireHeal * dt);

    // Stripped nodes grow back elsewhere.
    for (const node of state.nodes) {
      node.shake = Math.max(0, node.shake - dt);
      if (node.hits <= 0) {
        node.regrow -= dt;
        if (node.regrow <= 0) {
          node.hits = NODE[node.kind].hits;
          node.x = 90 + random() * (WORLD.width - 180);
          node.y = 90 + random() * (WORLD.height - 180);
        }
      }
    }

    stepWolves(dt);
    if (state.pendingHit === true) {
      state.pendingHit = false;
      events |= EVENT_HIT;
    }

    // Weather: rain comes and goes on its own timer.
    state.rain.timer -= dt;
    if (state.rain.timer <= 0) {
      state.rain.active = !state.rain.active;
      state.rain.timer = state.rain.active ? 12 + random() * 18 : 20 + random() * 30;
    }
    if (state.rain.active) {
      for (let n = 0; n < 3; n += 1) {
        state.rain.drops.push({ x: random() * WORLD.width, y: -10, speed: 520 + random() * 160 });
      }
    }
    for (let i = state.rain.drops.length - 1; i >= 0; i -= 1) {
      const drop = state.rain.drops[i];
      drop.y += drop.speed * dt;
      drop.x -= drop.speed * 0.18 * dt;
      if (drop.y > WORLD.height) state.rain.drops.splice(i, 1);
    }
    if (state.rain.drops.length > 400) state.rain.drops.splice(0, state.rain.drops.length - 400);

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    state.messageTimer = Math.max(0, state.messageTimer - dt);

    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
      state.overReason = state.hunger <= 0 ? 'Hunger took the wanderer in the end.' : 'The wolves of the vale closed in.';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset(seed);
  return {
    state,
    reset,
    step,
    gatherAt,
    attackAt,
    placeBuilding,
    eat,
    canAfford,
    isNight,
    daylight,
    nearestNode,
    nearestWolf,
    nearCampfire,
    nearShelter,
    say,
    STEP,
  };
}

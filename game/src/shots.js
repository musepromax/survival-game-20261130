// The screenshot scenes behind ?shot=start|day|night|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (walk to the nearest node and gather, raise a fire
// and a shelter when affordable, eat when hungry, swing at close wolves), so
// the frame is what a real game looks like and the same seed always gives
// the same frame.
import { BUILDINGS, CYCLE_SECONDS, DAY_SECONDS, STEP } from './config.js';
import { BUILD_CAMPFIRE, BUILD_SHELTER, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const DAY_SECONDS_SIM = 30;
const NIGHT_SECONDS_SIM = DAY_SECONDS + 12;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Steer the wanderer toward the nearest thing worth gathering. */
function autopilotMove(world) {
  const state = world.state;
  const player = state.player;
  // A wolf inside swing range: stand and let the caller swing.
  const wolf = world.nearestWolf(player.x, player.y, 110);
  if (wolf !== null) return { x: 0, y: 0 };
  const fire = state.buildings.find((b) => b.kind === BUILD_CAMPFIRE);
  // At night, hold the firelight: walk to the campfire and stay in its glow,
  // so the wolves circle where the screenshot can see them.
  if (world.isNight() && fire !== undefined) {
    const dx = fire.x - player.x;
    const dy = fire.y - player.y;
    const len = Math.hypot(dx, dy);
    if (len < 50) return { x: 0, y: 0 };
    return { x: dx / len, y: dy / len };
  }
  // By day, once a fire is lit, work the ground around it: gather the nodes
  // near the fire and drift back to it, so the fire and the shelter stay in
  // frame instead of being left behind.
  if (fire !== undefined) {
    let node = null;
    let bestDist = 520;
    for (const n of state.nodes) {
      if (n.hits <= 0) continue;
      const d = Math.hypot(n.x - fire.x, n.y - fire.y);
      if (d < bestDist) {
        bestDist = d;
        node = n;
      }
    }
    if (node !== null) {
      const dx = node.x - player.x;
      const dy = node.y - player.y;
      const len = Math.hypot(dx, dy);
      if (len < 60) return { x: 0, y: 0 };
      return { x: dx / len, y: dy / len };
    }
    const dx = fire.x - player.x;
    const dy = fire.y - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 90) return { x: dx / len, y: dy / len };
    return { x: 0, y: 0 };
  }
  const node = world.nearestNode(player.x, player.y, 4000);
  if (node === null) return { x: 0, y: 0 };
  const dx = node.x - player.x;
  const dy = node.y - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 60) return { x: 0, y: 0 };
  return { x: dx / len, y: dy / len };
}

/** One autopilot beat: gather what is close, build when rich, eat when peckish. */
function autopilotAct(world) {
  const state = world.state;
  const player = state.player;
  const wolf = world.nearestWolf(player.x, player.y, 110);
  if (wolf !== null) {
    world.attackAt(wolf.x, wolf.y);
    return;
  }
  const node = world.nearestNode(player.x, player.y, 130);
  if (node !== null) {
    world.gatherAt(node.x, node.y);
    return;
  }
  if (state.inventory.berry >= 2 && player.hunger < 55) world.eat('berry');
  if (world.canAfford(BUILD_CAMPFIRE) && !state.buildings.some((b) => b.kind === BUILD_CAMPFIRE)) {
    world.placeBuilding(BUILD_CAMPFIRE, player.x + 70, player.y + 40);
    return;
  }
  if (world.canAfford(BUILD_SHELTER) && !state.buildings.some((b) => b.kind === BUILD_SHELTER)) {
    world.placeBuilding(BUILD_SHELTER, player.x - 90, player.y - 50);
  }
}

function runFor(world, seconds, act) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (act) autopilotAct(world);
    const events = world.step(SAMPLE, autopilotMove(world));
    if (events & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, day, night or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset(1);
  if (name === 'day') {
    runFor(world, DAY_SECONDS_SIM, true);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    runFor(world, NIGHT_SECONDS_SIM, true);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // A hurried wanderer who never eats, never builds and never swings: the
    // vale takes them on the first or second night.
    const steps = Math.floor(END_LIMIT_SECONDS / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      const events = world.step(SAMPLE, { x: 0, y: 0 });
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: Math.floor(world.state.score) };
  }
  runFor(world, START_SECONDS, false);
  return { screen: SCREEN_TITLE, best: 0 };
}

/** How many seconds of the cycle a shot name stands for (for tests). */
export function shotSeconds(name) {
  if (name === 'day') return DAY_SECONDS_SIM;
  if (name === 'night') return NIGHT_SECONDS_SIM;
  if (name === 'end') return END_LIMIT_SECONDS;
  return START_SECONDS;
}

export { CYCLE_SECONDS, DAY_SECONDS };

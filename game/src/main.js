// Emberfall Vale — entry point. Owns the canvas, the fixed-step loop, the
// screens (title, play, game over) and the ?shot= scenes the screenshots
// come from. The rules live in world.js, the drawing in render.js.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { createSound } from './audio.js';
import { BUILD_CAMPFIRE, BUILD_SHELTER, EVENT_BUILD, EVENT_DAWN, EVENT_DENIED, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_KILL, EVENT_NIGHT, EVENT_OVER, EVENT_SWING, createWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, cameraFor, render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

const world = createWorld(seed);
const input = createInput(canvas);
const sound = createSound();

// A read-only handle for automated playtests (and for curious players in the
// console). It changes nothing about the game.
window.__vale = {
  world,
  get screen() { return screen; },
  get buildMode() { return buildMode; },
  get best() { return best; },
};

let screen = SCREEN_TITLE;
let buildMode = null;
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  best = 0;
}

function saveBest() {
  const score = Math.floor(world.state.score);
  if (score > best) {
    best = score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // A private window is fine; the best score is a nicety, not a rule.
    }
  }
}

function announce(text) {
  statusLine.textContent = text;
}

function mouseWorld() {
  const camera = cameraFor(world);
  return { x: input.mouse.x + camera.x, y: input.mouse.y + camera.y };
}

/** What the mouse click does, from the screen and the build mode. */
function handleClick() {
  sound.unlock();
  if (screen === SCREEN_TITLE) {
    screen = SCREEN_PLAY;
    announce('The vale wakes. Gather wood and stone before dark.');
    return;
  }
  if (screen === SCREEN_OVER) return;
  const target = mouseWorld();
  if (buildMode !== null) {
    const result = world.placeBuilding(buildMode, target.x, target.y);
    if (result.ok) {
      sound.build();
      buildMode = null;
    } else {
      sound.hurt();
    }
    return;
  }
  const wolf = world.nearestWolf(target.x, target.y, 70);
  if (wolf !== null) {
    const events = world.attackAt(target.x, target.y);
    if (events & EVENT_SWING) sound.swing();
    return;
  }
  const events = world.gatherAt(target.x, target.y);
  if (events & EVENT_GATHER) sound.chop();
}

function handleKeys() {
  if (input.wasPressed('Enter') || input.wasPressed(' ')) {
    sound.unlock();
    if (screen === SCREEN_TITLE) {
      screen = SCREEN_PLAY;
      announce('The vale wakes. Gather wood and stone before dark.');
    }
  }
  if (input.wasPressed('r') && screen === SCREEN_OVER) {
    world.reset(seed);
    screen = SCREEN_PLAY;
    announce('A new wanderer enters the vale.');
  }
  if (screen !== SCREEN_PLAY) return;
  if (input.wasPressed('m')) sound.setMuted(!sound.isMuted());
  if (input.wasPressed('Escape')) buildMode = null;
  if (input.wasPressed('1')) buildMode = buildMode === BUILD_CAMPFIRE ? null : BUILD_CAMPFIRE;
  if (input.wasPressed('2')) buildMode = buildMode === BUILD_SHELTER ? null : BUILD_SHELTER;
  if (input.wasPressed('e') && world.eat('berry') & EVENT_EAT) sound.eat();
  if (input.wasPressed('r') && world.eat('meat') & EVENT_EAT) sound.eat();
  if (input.mouse.rightClicked) buildMode = null;
  if (input.mouse.clicked) handleClick();
}

/** Turn the world's event flags into sounds and announcements. */
function handleEvents(events) {
  if (events & EVENT_GATHER) sound.pickup();
  if (events & EVENT_BUILD) sound.build();
  if (events & EVENT_HIT) {
    sound.hurt();
    announce(`A wolf bit you — health ${Math.ceil(world.state.player.health)}.`);
  }
  if (events & EVENT_KILL) sound.wolfDie();
  if (events & EVENT_NIGHT) {
    sound.howl();
    announce('Night falls. Wolves hunt beyond the firelight.');
  }
  if (events & EVENT_DAWN) {
    sound.dawn();
    announce(`Dawn of day ${world.state.day}. You survived the night.`);
  }
  if (events & EVENT_DENIED) sound.hurt();
  if (events & EVENT_OVER) {
    sound.gameOver();
    saveBest();
    screen = SCREEN_OVER;
    announce('The vale claims you. Press R to wander again.');
  }
}

let frozen = false;

function frame(now) {
  const dt = STEP;
  handleKeys();
  if (!frozen && screen === SCREEN_PLAY) {
    const events = world.step(dt, input.moveVector());
    handleEvents(events);
  } else if (!frozen && screen === SCREEN_TITLE) {
    // The title screen lives over a slow, waking vale.
    world.step(dt, { x: 0, y: 0 });
  }
  render(ctx, world, screen, { buildMode, mouseWorld: mouseWorld(), best, muted: sound.isMuted() });
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shotName !== null) {
  // A screenshot scene: stage the world deterministically, draw it once, and
  // keep re-drawing the same frozen frame so the browser captures it.
  sound.setMuted(true);
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = staged.best;
  frozen = true;
  render(ctx, world, screen, { buildMode: null, mouseWorld: { x: 0, y: 0 }, best, muted: true });
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(frame);
}

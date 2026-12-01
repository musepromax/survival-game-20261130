// Emberfall Vale — every tuning number and colour in one place.
// The world is bigger than the screen; the camera follows the wanderer.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2200, height: 1500 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** One full day: 60 s of daylight, then 35 s of night. */
export const DAY_SECONDS = 60;
export const NIGHT_SECONDS = 35;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;

export const PLAYER = {
  radius: 16,
  speed: 230,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second while awake. */
  hungerDrain: 0.62,
  /** Health lost per second once hunger hits zero. */
  starveDamage: 4,
  /** Health regained per second while resting beside a shelter. */
  shelterHeal: 2,
  /** Health regained per second while warming at a campfire at night. */
  fireHeal: 0.6,
  /** Seconds of mercy after a wolf bite. */
  hurtGrace: 0.8,
  /** Seconds between one gather and the next: a chop takes a moment. */
  gatherCooldown: 0.3,
  /** How close the wanderer must be to chop, mine or pick. */
  gatherReach: 120,
  /** How close a click must land to a wolf to swing the axe. */
  swingReach: 120,
  swingDamage: 25,
  swingCooldown: 0.35,
};

export const NODE = {
  tree: { hits: 3, yield: 'wood', count: 14 },
  rock: { hits: 3, yield: 'stone', count: 8 },
  bush: { hits: 2, yield: 'berry', count: 10 },
  /** Seconds before a stripped node grows back somewhere new. */
  regrowSeconds: 45,
};

export const BUILDINGS = {
  campfire: {
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    /** Wolves will not step inside this radius of a lit fire. */
    lightRadius: 230,
    /** A fire only counts once it is this far from another building. */
    spacing: 90,
  },
  shelter: {
    name: 'Shelter',
    cost: { wood: 8, stone: 4 },
    healRadius: 130,
    spacing: 110,
  },
};

export const FOOD = {
  berry: { hunger: 22, health: 0 },
  meat: { hunger: 42, health: 6 },
};

export const WOLF = {
  radius: 15,
  health: 50,
  speed: 150,
  speedPerDay: 8,
  maxSpeed: 205,
  bite: 8,
  biteCooldown: 1.0,
  /** Extra wolves each night, up to this many at once. */
  perNight: 2,
  maxAtOnce: 6,
};

export const SCORE = {
  perSecond: 1,
  perGather: 2,
  perKill: 25,
  perBuilding: 30,
  perDay: 100,
};

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassNight: '#2c4630',
  grassDry: '#7a9a52',
  dirt: '#8a6b48',
  dirtDark: '#6e5439',
  pine: '#2f6b3a',
  pineDark: '#245430',
  trunk: '#5d4128',
  rock: '#8d8d94',
  rockDark: '#6f6f77',
  berryBush: '#3f7a34',
  berry: '#d94f6a',
  playerCloak: '#c98a3d',
  playerHood: '#8a5a24',
  playerSkin: '#e8b98a',
  wolf: '#7d7d88',
  wolfDark: '#5b5b66',
  wolfEye: '#e8b13c',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e84a1f',
  fireGlow: 'rgba(255, 150, 50, 0.28)',
  shelterCloth: '#a9804e',
  shelterPole: '#4a3520',
  panel: 'rgba(20, 26, 20, 0.78)',
  panelEdge: '#3d4a35',
  text: '#f2ecd8',
  textDim: '#b8b49a',
  health: '#e84a3c',
  hunger: '#e8a13c',
  danger: '#ff5a4a',
  nightVeil: 'rgba(8, 14, 42, 0.62)',
  duskVeil: 'rgba(30, 20, 60, 0.25)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** localStorage key for the best run (this browser only). */
export const BEST_KEY = 'emberfall-vale.best';

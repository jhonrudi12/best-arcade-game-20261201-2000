// NOVA SALVAGE — central tuning table.
// Every number the game balances on lives here so a tweak never means
// hunting through the simulation. All sizes are in logical pixels on a
// 1280x800 field; all times are in seconds.
export const FIELD = { width: 1280, height: 800 };

export const STEP = 1 / 60; // fixed simulation step

export const PLAYER = {
  radius: 16,
  accel: 2600,
  maxSpeed: 520,
  drag: 0.86,
  fireInterval: 0.14,
  bulletSpeed: 760,
  bulletDamage: 1,
  invulnSeconds: 2.2,
  startLives: 3,
  startBombs: 2,
  maxBombs: 5,
};

export const COMBO = {
  windowSeconds: 3.0, // core chain decays after this long without a pickup
  perTier: 5, // cores per multiplier tier
  maxMultiplier: 8,
};

export const SCORING = {
  graze: 25,
  waveClear: 250,
  bossBonus: 2000,
  lowHullRisk: 50, // extra per core collected while at 1 life
};

export const ENEMY = {
  // base hit points per type; waves scale them up
  hp: {
    drifter: 2, weaver: 3, spinner: 4, splitter: 4, dasher: 2,
    sniper: 3, minelayer: 3, bulwark: 14, leech: 2, kamikaze: 1,
    orbiter: 3, gunboat: 6,
  },
  // base score per kill, before the combo multiplier
  score: {
    drifter: 50, weaver: 80, spinner: 120, splitter: 100, dasher: 90,
    sniper: 130, minelayer: 110, bulwark: 300, leech: 90, kamikaze: 70,
    orbiter: 110, gunboat: 160,
  },
};

export const BOSS = {
  // waves 5 / 10 / 15 in order
  names: ['SCRAP LEVIATHAN', 'HIVE MATRIARCH', 'THE FOUNDRY'],
  hp: [420, 620, 900],
  radius: [72, 84, 96],
};

export const POWERUP = {
  kinds: ['spread', 'rail', 'shield', 'magnet', 'overdrive', 'bomb'],
  labels: {
    spread: 'SPREADSHOT', rail: 'RAIL LANCE', shield: 'AEGIS SHIELD',
    magnet: 'MAGNET', overdrive: 'OVERDRIVE', bomb: 'NOVA BOMB +1',
  },
  colors: {
    spread: '#ff5df2', rail: '#5df2ff', shield: '#7dff8a',
    magnet: '#ffd25d', overdrive: '#b78cff', bomb: '#ff7a5d',
  },
  weaponSeconds: 14,
  overdriveSeconds: 6,
};

export const HAZARD = {
  kinds: ['asteroid-storm', 'gravity-well', 'solar-flare'],
  labels: {
    'asteroid-storm': 'ASTEROID STORM',
    'gravity-well': 'GRAVITY WELL',
    'solar-flare': 'SOLAR FLARE',
  },
  durationSeconds: 18,
};

export const COLORS = {
  bg: '#04040f',
  hud: '#e8f6ff',
  accent: '#5df2ff',
  warn: '#ff5d7a',
  gold: '#ffd25d',
  core: '#7dffc4',
};

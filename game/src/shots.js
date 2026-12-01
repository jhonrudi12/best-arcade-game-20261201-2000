// NOVA SALVAGE — deterministic screenshot scenes for ?shot=.
// Each scene plays the real rules forward from a fresh world with a fixed
// seed, steered by a simple autopilot (chase the nearest core, shoot at
// the nearest enemy, dodge the nearest bullet or asteroid), so the frame
// is what a real game looks like and the same seed always gives the same
// frame. No fake drawn screens: every pixel comes from the live state.
import { FIELD, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 4;
const PLAY_SECONDS = 40;
const BOSS_SECONDS = 300;
const OVER_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Where the pilot wants the skiff: a core close by, else under the nearest enemy. */
function pickTarget(state) {
  const p = state.player;
  let core = null;
  let coreD = Infinity;
  for (const c of state.cores) {
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < coreD) { coreD = d; core = c; }
  }
  // Grab a core only when it is close; hunting enemies pays the score.
  if (core && coreD < 220) return { x: core.x, y: core.y, kind: 'core' };
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  if (best) return { x: best.x, y: Math.min(best.y + 280, FIELD.height - 60), kind: 'enemy' };
  if (state.boss) return { x: state.boss.x, y: state.boss.y + 280, kind: 'boss' };
  if (core) return { x: core.x, y: core.y, kind: 'core' };
  return { x: FIELD.width / 2, y: FIELD.height - 200, kind: 'idle' };
}

/** True when (x, y) is about to be hit by a bullet, asteroid or enemy. */
function dangerAt(state, x, y, horizon) {
  const p = state.player;
  for (const b of state.ebullets) {
    const nx = b.x + b.vx * horizon;
    const ny = b.y + b.vy * horizon;
    if (Math.hypot(nx - x, ny - y) < p.r + b.r + 12) return true;
  }
  for (const a of state.asteroids) {
    const nx = a.x + a.vx * horizon;
    const ny = a.y + a.vy * horizon;
    if (Math.hypot(nx - x, ny - y) < p.r + a.r) return true;
  }
  for (const e of state.enemies) {
    if (Math.hypot(e.x - x, e.y - y) < p.r + e.r + 6) return true;
  }
  for (const m of state.mines) {
    if (m.armT <= 0 && Math.hypot(m.x - x, m.y - y) < 52) return true;
  }
  return false;
}

/**
 * The most threatening incoming hazard: the enemy bullet or asteroid whose
 * closest approach to the player in the next second comes nearest.
 */
function threateningBullet(state) {
  const p = state.player;
  let worst = null;
  let worstScore = Infinity;
  function consider(x, y, vx, vy, radius) {
    const rx = x - p.x;
    const ry = y - p.y;
    const v2 = vx * vx + vy * vy || 1;
    let t = -(rx * vx + ry * vy) / v2;
    t = Math.max(0, Math.min(1.0, t));
    const cx = x + vx * t;
    const cy = y + vy * t;
    const d = Math.hypot(cx - p.x, cy - p.y) - radius;
    if (d < 56 && t < worstScore) { worstScore = t; worst = { x, y, vx, vy }; }
  }
  for (const b of state.ebullets) consider(b.x, b.y, b.vx, b.vy, b.r);
  for (const a of state.asteroids) consider(a.x, a.y, a.vx, a.vy, a.r);
  return worst;
}

/**
 * The autopilot's control for one tick. `dodge` turns avoidance on
 * (play / boss scenes); the game-over scene flies carelessly so it dies.
 */
export function autopilotControl(state, dodge) {
  const p = state.player;
  const target = pickTarget(state);
  let mx = target.x;
  let my = target.y;
  let bomb = false;
  if (dodge) {
    // Strafe while hunting: never sit still under a firing enemy — sweep
    // side to side so aimed shots cross empty space. Cores are still
    // chased precisely (no strafe) so pickups land.
    if (target.kind === 'enemy' || target.kind === 'boss') {
      mx = Math.max(120, Math.min(FIELD.width - 120, target.x + Math.sin(state.time * 1.9) * 110));
    }
    // Bomb out when the sky is thick with bullets and a bomb is held.
    let near = 0;
    for (const b of state.ebullets) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < 280) near += 1;
    }
    if (near >= 6 && state.bombs > 0) bomb = true;
    const threat = threateningBullet(state);
    if (threat && !bomb) {
      // Sidestep perpendicular to the threat: try several escapes and
      // take the first that stays clear for the next 0.8 seconds.
      const options = [
        { x: p.x - 150, y: p.y }, { x: p.x + 150, y: p.y },
        { x: p.x - 110, y: p.y - 100 }, { x: p.x + 110, y: p.y - 100 },
        { x: p.x, y: p.y - 130 }, { x: p.x - 110, y: p.y + 100 },
        { x: p.x + 110, y: p.y + 100 },
      ];
      for (const opt of options) {
        if (opt.x > 30 && opt.x < FIELD.width - 30 && opt.y > 30 && opt.y < FIELD.height - 30
          && !dangerAt(state, opt.x, opt.y, 0.8)) {
          mx = opt.x;
          my = opt.y;
          break;
        }
      }
    } else if (dangerAt(state, p.x, p.y, 0.4)) {
      const options = [
        { x: p.x - 130, y: p.y }, { x: p.x + 130, y: p.y },
        { x: p.x, y: p.y - 110 }, { x: p.x, y: p.y + 110 },
      ];
      for (const opt of options) {
        if (opt.x > 30 && opt.x < FIELD.width - 30 && opt.y > 30 && opt.y < FIELD.height - 30
          && !dangerAt(state, opt.x, opt.y, 0.5)) {
          mx = opt.x;
          my = opt.y;
          break;
        }
      }
    }
  }
  return {
    axes: { x: 0, y: 0 },
    firing: true,
    bomb,
    mouse: { x: mx, y: my, inside: true },
  };
}

/** A control that never dodges and barely moves: the game-over scene. */
function carelessControl(state) {
  return {
    axes: { x: 0, y: 0 },
    firing: true,
    bomb: false,
    mouse: { x: FIELD.width / 2, y: FIELD.height - 140, inside: true },
  };
}

/**
 * Drive `world` into the named scene and return the screen to draw and
 * the best score to show. Names: title, play, boss, gameover.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'title') {
    world.reset();
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilotControl(state, true));
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }

  world.startGame();
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      if (state.screen !== 'play') break;
      world.step(STEP, autopilotControl(state, true));
    }
    return { screen: state.screen === 'play' ? SCREEN_PLAY : SCREEN_OVER, best: state.score };
  }

  if (name === 'boss') {
    for (let i = 0; i < BOSS_SECONDS / STEP; i += 1) {
      if (state.screen !== 'play') break;
      if (state.boss && state.boss.state === 'fight') break;
      world.step(STEP, autopilotControl(state, true));
    }
    // Let the boss fight run just long enough for a radial burst to fill
    // the frame — but stop the moment the skiff is lost, so the shot is
    // always the fight, never the game-over panel over it. The bomb is
    // held during framing: the shot should show the burst, not the white
    // flash of a bomb going off.
    let burstSeen = false;
    let spreadSteps = 0;
    for (let i = 0; i < 12 / STEP; i += 1) {
      if (state.screen !== 'play' || !state.boss) break;
      const ctrl = autopilotControl(state, true);
      ctrl.bomb = false;
      world.step(STEP, ctrl);
      if (!burstSeen && state.ebullets.length >= 6) burstSeen = true;
      if (burstSeen) {
        spreadSteps += 1;
        if (spreadSteps >= 24) break; // 0.4 s: the burst ring has spread out
      }
    }
    // Let any bomb flash from the run-up fade before the frame is taken.
    for (let i = 0; i < 40 && state.flash > 0.05; i += 1) {
      if (state.screen !== 'play' || !state.boss) break;
      const ctrl = autopilotControl(state, true);
      ctrl.bomb = false;
      world.step(STEP, ctrl);
    }
    return { screen: state.screen === 'play' ? SCREEN_PLAY : SCREEN_OVER, best: state.score };
  }

  // gameover: fly carelessly until the skiff is lost.
  for (let i = 0; i < OVER_SECONDS / STEP; i += 1) {
    if (state.screen === 'over') break;
    world.step(STEP, carelessControl(state));
  }
  return { screen: SCREEN_OVER, best: state.score };
}

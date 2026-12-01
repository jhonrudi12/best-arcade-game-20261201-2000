// NOVA SALVAGE — the twelve enemy types of the debris field.
// Each type owns one movement pattern and one attack, so the player can
// read a threat by its shape and motion alone. Enemies are plain objects;
// `spawnEnemy` builds one, `updateEnemies` steps them and fires their
// attacks, `drawEnemy` paints each type's distinct silhouette.
import { ENEMY, FIELD } from './config.js';
import { randRange, pick } from './random.js';

export const ENEMY_TYPES = [
  'drifter', 'weaver', 'spinner', 'splitter', 'dasher', 'sniper',
  'minelayer', 'bulwark', 'leech', 'kamikaze', 'orbiter', 'gunboat',
];

const ENEMY_COLORS = {
  drifter: '#8fa8c8', weaver: '#c88fff', spinner: '#ff8fd0', splitter: '#8fffc8',
  dasher: '#ffb35d', sniper: '#ff5d5d', minelayer: '#c8ff5d', bulwark: '#aab4c8',
  leech: '#5dff8f', kamikaze: '#ffdf5d', orbiter: '#5dc8ff', gunboat: '#ff8f5d',
};

const ENEMY_RADIUS = {
  drifter: 16, weaver: 17, spinner: 20, splitter: 22, dasher: 15,
  sniper: 17, minelayer: 18, bulwark: 34, leech: 15, kamikaze: 13,
  orbiter: 16, gunboat: 24,
};

/** Build one enemy of `type` at (x, y) with the wave's scaling applied. */
export function spawnEnemy(rng, type, x, y, scale) {
  const base = {
    type,
    x, y,
    vx: 0, vy: 0,
    r: ENEMY_RADIUS[type],
    hp: Math.round(ENEMY.hp[type] * scale.hp),
    maxHp: Math.round(ENEMY.hp[type] * scale.hp),
    score: ENEMY.score[type],
    t: 0, // age in seconds
    fireTimer: randRange(rng, 1.2, 2.6),
    angle: randRange(rng, 0, Math.PI * 2),
    spin: randRange(rng, 1, 3) * (rng() < 0.5 ? -1 : 1),
    anchorX: x, anchorY: y,
    orbitAngle: randRange(rng, 0, Math.PI * 2),
    state: 'enter',
    stateT: 0,
    flash: 0,
    coreDrop: type === 'bulwark' ? 3 : type === 'gunboat' ? 2 : 1,
  };
  // Per-type entry speeds and quirks.
  if (type === 'drifter') base.vy = randRange(rng, 55, 85) * scale.speed;
  if (type === 'weaver') base.vy = randRange(rng, 70, 95) * scale.speed;
  if (type === 'spinner') base.vy = randRange(rng, 45, 60) * scale.speed;
  if (type === 'splitter') base.vy = randRange(rng, 50, 70) * scale.speed;
  if (type === 'dasher') base.vy = randRange(rng, 60, 80) * scale.speed;
  if (type === 'sniper') base.vy = randRange(rng, 30, 45) * scale.speed;
  if (type === 'minelayer') base.vy = randRange(rng, 40, 55) * scale.speed;
  if (type === 'bulwark') base.vy = randRange(rng, 22, 30) * scale.speed;
  if (type === 'leech') base.vy = randRange(rng, 65, 85) * scale.speed;
  if (type === 'kamikaze') base.vy = randRange(rng, 80, 110) * scale.speed;
  if (type === 'orbiter') base.vy = randRange(rng, 55, 75) * scale.speed;
  if (type === 'gunboat') base.vy = randRange(rng, 28, 38) * scale.speed;
  return base;
}

/** Pick a random type allowed at this wave (new types join as waves rise). */
export function typeForWave(rng, wave) {
  const pool = ['drifter', 'weaver'];
  if (wave >= 2) pool.push('spinner', 'splitter');
  if (wave >= 3) pool.push('dasher', 'kamikaze');
  if (wave >= 4) pool.push('sniper', 'minelayer');
  if (wave >= 5) pool.push('orbiter', 'leech');
  if (wave >= 6) pool.push('gunboat', 'bulwark');
  return pick(rng, pool);
}

function aimAt(e, px, py) {
  const dx = px - e.x;
  const dy = py - e.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

/**
 * Step every enemy one tick. `api` is the world's shared handle:
 * { dt, player, rng, fireEnemyBullet(x,y,vx,vy,speed), layMine(x,y),
 *   spawnMinion(type,x,y), explodeEnemy(e, silent) }.
 * Returns nothing; enemies mutate in place, deaths are flagged hp <= 0.
 */
export function updateEnemies(enemies, api) {
  const { dt, player } = api;
  for (const e of enemies) {
    e.t += dt;
    e.stateT += dt;
    if (e.flash > 0) e.flash -= dt;
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;

    switch (e.type) {
      case 'drifter': {
        e.y += e.vy * dt;
        e.x += Math.sin(e.t * 1.4) * 26 * dt;
        break;
      }
      case 'weaver': {
        e.y += e.vy * dt;
        e.x += Math.sin(e.t * 3.2) * 150 * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 0 && e.y < FIELD.height * 0.6) {
          const a = aimAt(e, player.x, player.y);
          api.fireEnemyBullet(e.x, e.y + e.r, a.x * 240, a.y * 240);
          e.fireTimer = 2.4;
        }
        break;
      }
      case 'spinner': {
        e.y += e.vy * dt;
        e.angle += e.spin * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 40) {
          for (let i = 0; i < 6; i += 1) {
            const a = (i / 6) * Math.PI * 2 + e.angle;
            api.fireEnemyBullet(e.x, e.y, Math.cos(a) * 170, Math.sin(a) * 170);
          }
          e.fireTimer = 3.1;
        }
        break;
      }
      case 'splitter': {
        e.y += e.vy * dt;
        e.x += Math.sin(e.t * 2) * 60 * dt;
        break;
      }
      case 'dasher': {
        if (e.state === 'enter' && e.y > 120) { e.state = 'aim'; e.stateT = 0; }
        if (e.state === 'aim') {
          e.y += e.vy * 0.3 * dt;
          if (e.stateT > 0.7) {
            const a = aimAt(e, player.x, player.y);
            e.vx = a.x * 460;
            e.vy = a.y * 460;
            e.state = 'dash';
            e.stateT = 0;
          }
        } else if (e.state === 'dash') {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          if (e.stateT > 0.8) { e.state = 'aim'; e.stateT = 0; e.vx = 0; e.vy = 60; }
        } else {
          e.y += e.vy * dt;
        }
        break;
      }
      case 'sniper': {
        e.y += e.vy * dt;
        if (e.y > 90 && e.y < 320) e.vy = 12;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 40) {
          const a = aimAt(e, player.x, player.y);
          api.fireEnemyBullet(e.x, e.y + e.r, a.x * 520, a.y * 520, true);
          e.fireTimer = 2.8;
        }
        break;
      }
      case 'minelayer': {
        e.y += e.vy * dt;
        e.x += Math.sin(e.t * 1.8) * 40 * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 60 && e.y < 420) {
          api.layMine(e.x, e.y + e.r);
          e.fireTimer = 2.6;
        }
        break;
      }
      case 'bulwark': {
        e.y += e.vy * dt;
        if (e.y > 150) e.vy = 8;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 40) {
          for (const off of [-0.35, 0, 0.35]) {
            api.fireEnemyBullet(e.x, e.y + e.r, Math.sin(off) * 200, Math.cos(off) * 200);
          }
          e.fireTimer = 2.2;
        }
        break;
      }
      case 'leech': {
        // Slow homing drift: it wants to touch you and steal your combo.
        e.x += (dx / dist) * 95 * dt;
        e.y += (dy / dist) * 95 * dt;
        e.angle += dt * 4;
        break;
      }
      case 'kamikaze': {
        if (e.state === 'enter' && e.y > 80) { e.state = 'hunt'; e.stateT = 0; }
        if (e.state === 'hunt') {
          const a = aimAt(e, player.x, player.y);
          e.vx += a.x * 620 * dt;
          e.vy += a.y * 620 * dt;
          const sp = Math.hypot(e.vx, e.vy) || 1;
          const cap = 330;
          if (sp > cap) { e.vx = (e.vx / sp) * cap; e.vy = (e.vy / sp) * cap; }
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        } else {
          e.y += e.vy * dt;
        }
        break;
      }
      case 'orbiter': {
        e.anchorY += e.vy * dt;
        e.orbitAngle += dt * 1.6;
        e.x = e.anchorX + Math.cos(e.orbitAngle) * 90;
        e.y = e.anchorY + Math.sin(e.orbitAngle) * 46;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.anchorY > 40) {
          const a = aimAt(e, player.x, player.y);
          api.fireEnemyBullet(e.x, e.y, a.x * 230, a.y * 230);
          e.fireTimer = 2.0;
        }
        break;
      }
      case 'gunboat': {
        e.y += e.vy * dt;
        if (e.y > 110) e.vy = 10;
        e.x += Math.sin(e.t * 1.1) * 50 * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 40) {
          for (const off of [-0.5, -0.25, 0, 0.25, 0.5]) {
            api.fireEnemyBullet(e.x, e.y + e.r, Math.sin(off) * 230, Math.cos(off) * 230);
          }
          e.fireTimer = 2.9;
        }
        break;
      }
      default: {
        e.y += e.vy * dt;
      }
    }
    // Drift off the bottom or sides: recycle out of the field.
    if (e.y > FIELD.height + 60 || e.x < -80 || e.x > FIELD.width + 80) e.escaped = true;
  }
}

/** Paint one enemy; `time` drives idle animation (spin, pulse, blink). */
export function drawEnemy(ctx, e, time) {
  const color = ENEMY_COLORS[e.type];
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.strokeStyle = e.flash > 0 ? '#ffffff' : color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.95;
  const r = e.r;
  switch (e.type) {
    case 'drifter': {
      ctx.rotate(Math.sin(e.t * 1.4) * 0.3);
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, r * 0.7); ctx.lineTo(-r * 0.8, r * 0.7); ctx.closePath();
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'weaver': {
      ctx.rotate(Math.sin(e.t * 3.2) * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'spinner': {
      ctx.rotate(e.angle);
      for (let i = 0; i < 4; i += 1) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r); ctx.lineTo(r * 0.35, -r * 0.4); ctx.closePath(); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'splitter': {
      ctx.beginPath(); ctx.arc(-r * 0.45, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.45, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'dasher': {
      ctx.rotate(Math.atan2(e.vy, e.vx) + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.7, r * 0.6); ctx.lineTo(0, r * 0.2); ctx.lineTo(-r * 0.7, r * 0.6);
      ctx.closePath(); ctx.stroke();
      break;
    }
    case 'sniper': {
      ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, r * 0.8); ctx.lineTo(0, r * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'minelayer': {
      ctx.save(); ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-r * 0.6, -r * 0.6, r * 1.2, r * 1.2);
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bulwark': {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'leech': {
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.quadraticCurveTo(r, 0, 0, r); ctx.quadraticCurveTo(-r, 0, 0, -r);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'kamikaze': {
      const pulse = 1 + Math.sin(time * 14) * 0.18;
      ctx.scale(pulse, pulse);
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.55, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.55, 0);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'orbiter': {
      ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.5, -r * 0.4, r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-r * 0.5, r * 0.4, r * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'gunboat': {
      ctx.beginPath(); ctx.moveTo(-r, -r * 0.5); ctx.lineTo(r, -r * 0.5); ctx.lineTo(r * 0.7, r * 0.7); ctx.lineTo(-r * 0.7, r * 0.7); ctx.closePath(); ctx.stroke();
      ctx.fillRect(-r * 0.5, -r * 1.1, r, r * 0.6);
      break;
    }
    default: {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // Hit-point pips for tough enemies.
  if (e.maxHp >= 6) {
    ctx.fillStyle = '#ffffff';
    const w = Math.max(18, r * 1.4);
    ctx.fillRect(-w / 2, -r - 10, w * (e.hp / e.maxHp), 3);
  }
  ctx.restore();
}

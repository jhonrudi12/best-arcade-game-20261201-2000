// NOVA SALVAGE — the three bosses of waves 5, 10 and 15.
// Each boss has named attack phases keyed to its remaining hull: a slow
// opening, a mid-fight pattern change, and an enraged finale under 30%.
// The boss is one big object the world owns; these functions build it,
// step it, and paint it.
import { BOSS, FIELD } from './config.js';
import { randRange } from './random.js';

const BOSS_COLORS = ['#ff5d7a', '#c88fff', '#ffb35d'];

/** Build the boss for wave 5 / 10 / 15 (index 0 / 1 / 2). */
export function spawnBoss(rng, wave) {
  const index = Math.min(2, Math.floor(wave / 5) - 1);
  const hp = BOSS.hp[index];
  return {
    kind: 'boss',
    name: BOSS.names[index],
    index,
    x: FIELD.width / 2,
    y: -120,
    vx: 0, vy: 55,
    r: BOSS.radius[index],
    hp, maxHp: hp,
    t: 0,
    state: 'enter',
    stateT: 0,
    fireTimer: 2,
    sweepDir: 1,
    flash: 0,
    phase: 1,
  };
}

/** Current phase from remaining hull: 1 above 60%, 2 above 30%, 3 below. */
export function bossPhase(boss) {
  const frac = boss.hp / boss.maxHp;
  if (frac > 0.6) return 1;
  if (frac > 0.3) return 2;
  return 3;
}

function aimAt(b, px, py) {
  const dx = px - b.x;
  const dy = py - b.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

/**
 * Step the boss one tick. `api` mirrors the enemies module's handle, plus
 * `spawnMinion(type, x, y)` for the Hive Matriarch's brood.
 */
export function updateBoss(boss, api) {
  const { dt, player, rng } = api;
  boss.t += dt;
  boss.stateT += dt;
  if (boss.flash > 0) boss.flash -= dt;
  boss.phase = bossPhase(boss);

  if (boss.state === 'enter') {
    boss.y += boss.vy * dt;
    if (boss.y >= 150) { boss.state = 'fight'; boss.stateT = 0; boss.vy = 0; }
    return;
  }

  // Fight: slow horizontal sweep across the top of the arena.
  boss.x += boss.sweepDir * (46 + boss.phase * 18) * dt;
  if (boss.x > FIELD.width - boss.r - 30) boss.sweepDir = -1;
  if (boss.x < boss.r + 30) boss.sweepDir = 1;
  boss.y = 150 + Math.sin(boss.t * 0.7) * 26;

  boss.fireTimer -= dt;
  if (boss.fireTimer > 0) return;

  // Phase-scaled attack cadence; each boss has its own signature.
  if (boss.index === 0) {
    // SCRAP LEVIATHAN — radial scrap bursts, faster as it breaks apart.
    const count = 8 + boss.phase * 3;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + boss.t;
      api.fireEnemyBullet(boss.x, boss.y, Math.cos(a) * 190, Math.sin(a) * 190);
    }
    const a = aimAt(boss, player.x, player.y);
    api.fireEnemyBullet(boss.x, boss.y + boss.r, a.x * 380, a.y * 380, true);
    boss.fireTimer = Math.max(1.1, 2.6 - boss.phase * 0.45);
  } else if (boss.index === 1) {
    // HIVE MATRIARCH — spawns a brood of drifters and weavers, plus aimed fire.
    const brood = boss.phase === 1 ? 2 : 3;
    for (let i = 0; i < brood; i += 1) {
      api.spawnMinion(i % 2 === 0 ? 'drifter' : 'weaver',
        boss.x + randRange(rng, -70, 70), boss.y + boss.r * 0.5);
    }
    for (const off of [-0.3, 0, 0.3]) {
      const a = aimAt(boss, player.x, player.y);
      const ca = Math.cos(off);
      const sa = Math.sin(off);
      api.fireEnemyBullet(boss.x, boss.y + boss.r,
        (a.x * ca - a.y * sa) * 300, (a.x * sa + a.y * ca) * 300);
    }
    boss.fireTimer = Math.max(1.4, 3.0 - boss.phase * 0.5);
  } else {
    // THE FOUNDRY — sweeping fan barrages and a heavy aimed lance.
    const base = Math.atan2(player.y - boss.y, player.x - boss.x);
    const fan = 5 + boss.phase * 2;
    for (let i = 0; i < fan; i += 1) {
      const a = base + (i - (fan - 1) / 2) * 0.16;
      api.fireEnemyBullet(boss.x, boss.y + boss.r * 0.6, Math.cos(a) * 300, Math.sin(a) * 300);
    }
    const a = aimAt(boss, player.x, player.y);
    api.fireEnemyBullet(boss.x, boss.y + boss.r, a.x * 560, a.y * 560, true);
    boss.fireTimer = Math.max(1.0, 2.4 - boss.phase * 0.4);
  }
}

/** Paint the boss: a big layered hull with phase-driven glow and eyes. */
export function drawBoss(ctx, boss, time) {
  const color = BOSS_COLORS[boss.index];
  ctx.save();
  ctx.translate(boss.x, boss.y);
  ctx.strokeStyle = boss.flash > 0 ? '#ffffff' : color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  const r = boss.r;
  const pulse = 1 + Math.sin(time * 5) * 0.04;
  ctx.scale(pulse, pulse);

  if (boss.index === 0) {
    // Leviathan: a ringed maw with scrap teeth.
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 + time * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
      ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#04040f';
    ctx.beginPath(); ctx.arc(-r * 0.18, -r * 0.1, r * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.18, -r * 0.1, r * 0.1, 0, Math.PI * 2); ctx.fill();
  } else if (boss.index === 1) {
    // Matriarch: a hexagonal hive with pulsing brood cells.
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2 + Math.sin(time * 0.8) * 0.08;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.stroke();
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const cx = Math.cos(a) * r * 0.5;
      const cy = Math.sin(a) * r * 0.5;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.16, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  } else {
    // The Foundry: a furnace slab with a glowing core slit.
    ctx.strokeRect(-r, -r * 0.7, r * 2, r * 1.4);
    ctx.strokeRect(-r * 0.7, -r * 0.45, r * 1.4, r * 0.9);
    const glow = 0.55 + Math.sin(time * 6) * 0.25;
    ctx.globalAlpha = glow;
    ctx.fillRect(-r * 0.55, -r * 0.12, r * 1.1, r * 0.24);
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(-r * 0.45, -r * 0.45, r * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.45, r * 0.12, 0, Math.PI * 2); ctx.fill();
  }

  // Phase badge: enraged (phase 3) gets a red ring.
  if (boss.phase === 3) {
    ctx.strokeStyle = '#ff2d55';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r + 10 + Math.sin(time * 9) * 3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// NOVA SALVAGE — the six power-ups.
// Each one drops as a glowing capsule with its own letter, colour and
// effect. Pickup is handled by the world; this module builds, steps and
// paints them.
import { POWERUP, FIELD } from './config.js';
import { pick } from './random.js';

export const POWERUP_KINDS = POWERUP.kinds;

/** A random power-up kind, weighted so bombs are rarer than weapons. */
export function randomPowerupKind(rng) {
  const bag = ['spread', 'spread', 'rail', 'shield', 'magnet', 'magnet',
    'overdrive', 'spread', 'rail', 'bomb'];
  return pick(rng, bag);
}

/** Build one power-up capsule at (x, y), drifting down slowly. */
export function spawnPowerup(rng, kind, x, y) {
  return {
    kind,
    x, y,
    vx: 0, vy: 46,
    r: 17,
    t: 0,
    label: POWERUP.labels[kind],
    color: POWERUP.colors[kind],
    letter: kind === 'spread' ? 'S' : kind === 'rail' ? 'R'
      : kind === 'shield' ? 'A' : kind === 'magnet' ? 'M'
      : kind === 'overdrive' ? 'O' : 'B',
  };
}

export function updatePowerups(powerups, dt) {
  for (const p of powerups) {
    p.t += dt;
    p.y += p.vy * dt;
    p.x += Math.sin(p.t * 2.2) * 24 * dt;
    if (p.y > FIELD.height + 30) p.escaped = true;
  }
}

/** Paint a capsule: coloured ring, letter, and a slow pulse. */
export function drawPowerup(ctx, p, time) {
  const pulse = 1 + Math.sin(time * 6 + p.x) * 0.12;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = p.color;
  ctx.fillStyle = p.color;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.18;
  ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.letter, 0, 1);
  // Tiny rotating orbit ticks so the capsule reads as "pick me up".
  ctx.rotate(time * 2);
  ctx.fillRect(-p.r - 6, -2, 4, 4);
  ctx.fillRect(p.r + 2, -2, 4, 4);
  ctx.restore();
}

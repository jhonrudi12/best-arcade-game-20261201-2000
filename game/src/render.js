// NOVA SALVAGE — canvas rendering: background, entities, HUD, screens.
// The renderer never mutates the world; it reads `world.state` and paints
// one frame. Neon palette, parallax starfield, procedural nebula, engine
// trail, particles, floating text, and a HUD that is always legible.
import { FIELD, COLORS, POWERUP } from './config.js';
import { makeRng } from './random.js';
import { drawEnemy } from './enemies.js';
import { drawBoss } from './bosses.js';
import { drawPowerup } from './powerups.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

// Three parallax star layers, generated once from a fixed seed so the
// backdrop is identical every run.
const starRng = makeRng(1337);
const STARS = [];
for (let layer = 0; layer < 3; layer += 1) {
  const count = [90, 60, 36][layer];
  for (let i = 0; i < count; i += 1) {
    STARS.push({
      x: starRng() * FIELD.width,
      y: starRng() * FIELD.height,
      layer,
      size: [1, 1.6, 2.4][layer],
      tw: starRng() * Math.PI * 2,
    });
  }
}

// A soft procedural nebula, painted once to an offscreen canvas.
function makeNebula() {
  const off = document.createElement('canvas');
  off.width = FIELD.width;
  off.height = FIELD.height;
  const c = off.getContext('2d');
  const blobs = [
    { x: 240, y: 180, r: 320, color: 'rgba(64, 32, 128, 0.20)' },
    { x: 1080, y: 620, r: 360, color: 'rgba(16, 80, 120, 0.18)' },
    { x: 900, y: 120, r: 260, color: 'rgba(128, 32, 80, 0.14)' },
    { x: 180, y: 680, r: 280, color: 'rgba(24, 96, 96, 0.14)' },
  ];
  for (const b of blobs) {
    const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  return off;
}
let nebulaCanvas = null;

function drawBackground(ctx, state, time) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  if (!nebulaCanvas) nebulaCanvas = makeNebula();
  ctx.drawImage(nebulaCanvas, 0, 0);
  // Parallax stars drift down slowly, faster on the near layer.
  for (const s of STARS) {
    const speed = [6, 14, 26][s.layer];
    const y = (s.y + time * speed) % FIELD.height;
    const twinkle = 0.55 + Math.sin(time * 2 + s.tw) * 0.45;
    ctx.globalAlpha = twinkle * [0.5, 0.7, 1][s.layer];
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(s.x, y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Engine trail.
  for (const t of p.trail) {
    ctx.globalAlpha = Math.max(0, t.life / 0.3) * 0.5;
    ctx.fillStyle = '#ff9a5d';
    ctx.beginPath();
    ctx.arc(t.x - p.x, t.y - p.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Invulnerability blink.
  if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Aegis shield ring.
  if (p.shield) {
    ctx.strokeStyle = '#7dff8a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, p.r + 9, 0, Math.PI * 2); ctx.stroke();
  }
  // Overdrive aura.
  if (p.overdrive) {
    ctx.strokeStyle = '#b78cff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, p.r + 16 + Math.sin(time * 8) * 3, 0, Math.PI * 2); ctx.stroke();
  }
  const tilt = Math.max(-0.35, Math.min(0.35, p.vx / 1400));
  ctx.rotate(tilt);
  ctx.strokeStyle = '#5df2ff';
  ctx.fillStyle = '#0e2a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(5, 8); ctx.lineTo(0, 12); ctx.lineTo(-5, 8); ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit glow + engine flame.
  ctx.fillStyle = '#ffd25d';
  ctx.beginPath(); ctx.arc(0, -4, 3.5, 0, Math.PI * 2); ctx.fill();
  const flame = 8 + Math.sin(time * 30) * 3;
  ctx.fillStyle = '#ff9a5d';
  ctx.beginPath(); ctx.moveTo(-4, 12); ctx.lineTo(0, 12 + flame); ctx.lineTo(4, 12); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawAsteroid(ctx, a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);
  ctx.strokeStyle = '#c8b8a8';
  ctx.fillStyle = '#2a2118';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i < n; i += 1) {
    const ang = (i / n) * Math.PI * 2;
    const rr = a.r * (0.82 + ((i * 37) % 10) / 42);
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath(); ctx.arc(-a.r * 0.3, -a.r * 0.2, a.r * 0.18, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawMine(ctx, m, time) {
  const blink = m.armT > 0 ? 0.5 : 0.6 + Math.sin(time * 10) * 0.4;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.globalAlpha = blink;
  ctx.strokeStyle = '#c8ff5d';
  ctx.fillStyle = '#c8ff5d';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, m.r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * m.r, Math.sin(a) * m.r);
    ctx.lineTo(Math.cos(a) * (m.r + 6), Math.sin(a) * (m.r + 6));
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawCore(ctx, c, time) {
  ctx.save();
  ctx.translate(c.x, c.y);
  const pulse = 1 + Math.sin(time * 8 + c.x) * 0.15;
  ctx.scale(pulse, pulse);
  ctx.rotate(time * 3);
  ctx.strokeStyle = '#7dffc4';
  ctx.fillStyle = '#7dffc4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -c.r); ctx.lineTo(c.r * 0.7, 0); ctx.lineTo(0, c.r); ctx.lineTo(-c.r * 0.7, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, c.r * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBullet(ctx, b, friendly) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (friendly) {
    ctx.fillStyle = '#5df2ff';
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.arc(0, 0, b.r + 3, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = b.heavy ? '#ff5d7a' : '#ff8f5d';
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawShipIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#5df2ff';
  ctx.fillStyle = '#0e2a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -12); ctx.lineTo(8, 8); ctx.lineTo(0, 4); ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ HUD ---

function drawHud(ctx, state) {
  const w = FIELD.width;
  ctx.save();
  ctx.textBaseline = 'top';

  // Lives (ship icons) top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 15px monospace';
  ctx.fillText('LIVES', 20, 14);
  for (let i = 0; i < Math.max(0, state.lives); i += 1) drawShipIcon(ctx, 34 + i * 30, 48, 1);
  // Bombs under the lives.
  ctx.fillStyle = '#ff7a5d';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`BOMBS ${'●'.repeat(Math.max(0, state.bombs))}${'○'.repeat(Math.max(0, 5 - state.bombs))}`, 20, 74);

  // Score, big, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 34px monospace';
  ctx.fillText(String(state.score).padStart(7, '0'), w / 2, 8);
  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = '#9fc8e8';
  ctx.fillText('SCORE', w / 2, 44);
  // Combo multiplier + timer bar under the score.
  if (state.multiplier > 1 || state.combo > 0) {
    ctx.fillStyle = state.multiplier >= 5 ? '#ffd25d' : '#7dffc4';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`COMBO x${state.multiplier}  (${state.combo})`, w / 2, 62);
    const barW = 150;
    const frac = Math.max(0, state.comboTimer / 3);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(w / 2 - barW / 2, 88, barW, 6);
    ctx.fillStyle = '#7dffc4';
    ctx.fillRect(w / 2 - barW / 2, 88, barW * frac, 6);
  }
  // Wave number top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`WAVE ${Math.max(1, state.wave)}`, w - 20, 14);
  ctx.font = 'bold 13px monospace';
  ctx.fillStyle = '#9fc8e8';
  const sub = state.waveName ? state.waveName.replace(/^WAVE \d+ — /, '') : '';
  ctx.fillText(sub, w - 20, 42);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`KILLS ${state.kills}`, w - 20, 62);

  // Boss HP bar, bottom centre, when a boss is live — the top stays clear
  // for the score and the boss itself, which fights near the top.
  if (state.boss) {
    const barW = 520;
    const frac = Math.max(0, state.boss.hp / state.boss.maxHp);
    const y = FIELD.height - 80;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d7a';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(`${state.boss.name}  —  PHASE ${state.boss.phase}`, w / 2, y);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(w / 2 - barW / 2, y + 22, barW, 12);
    ctx.fillStyle = frac > 0.3 ? '#ff5d7a' : '#ff2d55';
    ctx.fillRect(w / 2 - barW / 2, y + 22, barW * frac, 12);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(w / 2 - barW / 2, y + 22, barW, 12);
  }

  // Hazard banner.
  if (state.hazard) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9a5d';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`⚠ ${state.hazard.label} — ${Math.ceil(state.hazard.timer)}s`, w / 2, FIELD.height - 28);
  }

  // Active power-up timers, bottom-left.
  const p = state.player;
  let line = FIELD.height - 52;
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px monospace';
  if (p.weapon !== 'single') {
    ctx.fillStyle = POWERUP.colors[p.weapon];
    ctx.fillText(`${POWERUP.labels[p.weapon]} ${Math.ceil(p.weaponTimer)}s`, 20, line);
    line -= 18;
  }
  if (p.magnet) { ctx.fillStyle = POWERUP.colors.magnet; ctx.fillText(`MAGNET ${Math.ceil(p.magnetTimer)}s`, 20, line); line -= 18; }
  if (p.overdrive) { ctx.fillStyle = POWERUP.colors.overdrive; ctx.fillText(`OVERDRIVE ${Math.ceil(p.overdriveTimer)}s`, 20, line); line -= 18; }
  if (p.shield) { ctx.fillStyle = POWERUP.colors.shield; ctx.fillText('AEGIS SHIELD READY', 20, line); }
  ctx.restore();
}

// --------------------------------------------------------------- screens ---

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4, 8, 24, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#5df2ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5df2ff';
  ctx.font = 'bold 74px monospace';
  ctx.fillText('NOVA SALVAGE', FIELD.width / 2, 150);
  ctx.fillStyle = '#ffd25d';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('— SALVAGE THE DEBRIS FIELD · CHAIN THE CORES · SURVIVE —', FIELD.width / 2, 232);

  panel(ctx, FIELD.width / 2 - 330, 280, 660, 250);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 17px monospace';
  const lines = [
    'MOUSE steers · WASD / ARROWS move',
    'CLICK or SPACE fires · SHIFT / RIGHT-CLICK drops a NOVA BOMB',
    'P pause · M mute · R instant restart',
    '',
    'Destroy ships, grab glowing CORES to build your COMBO (x2–x8).',
    'GRAZE enemy fire for bonus · collect cores at 1 life for risk pay.',
    '12 enemy types · 12 wave patterns · bosses on waves 5 / 10 / 15.',
    '6 power-ups: SPREADSHOT · RAIL LANCE · AEGIS · MAGNET · OVERDRIVE · BOMB',
  ];
  lines.forEach((line, i) => {
    ctx.fillStyle = line === '' ? COLORS.hud : COLORS.hud;
    ctx.font = line.startsWith('Destroy') || line.startsWith('GRAZE') || line.startsWith('12 enemy') || line.startsWith('6 power')
      ? '15px monospace' : 'bold 17px monospace';
    ctx.fillText(line, FIELD.width / 2, 306 + i * 28);
  });

  ctx.fillStyle = '#7dffc4';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('CLICK OR PRESS SPACE TO LAUNCH', FIELD.width / 2, 580);
  if (state.best > 0) {
    ctx.fillStyle = '#ffd25d';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`BEST THIS SESSION: ${state.best}`, FIELD.width / 2, 622);
  }
  ctx.restore();
}

function drawPause(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,4,15,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, FIELD.width / 2 - 240, 300, 480, 180);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 44px monospace';
  ctx.fillText('PAUSED', FIELD.width / 2, 330);
  ctx.font = '17px monospace';
  ctx.fillText('P to resume · R to restart · M to mute', FIELD.width / 2, 400);
  ctx.fillStyle = '#ffd25d';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`SCORE ${state.score}   WAVE ${state.wave}`, FIELD.width / 2, 436);
  ctx.restore();
}

function drawGameOver(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,2,8,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, FIELD.width / 2 - 300, 190, 600, 400);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ff5d7a';
  ctx.font = 'bold 56px monospace';
  ctx.fillText('GAME OVER', FIELD.width / 2, 222);
  if (state.deathReason) {
    ctx.fillStyle = '#ff9a5d';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(state.deathReason, FIELD.width / 2, 292);
  }
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 20px monospace';
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 326);
  ctx.fillStyle = '#ffd25d';
  ctx.font = 'bold 52px monospace';
  ctx.fillText(String(state.score), FIELD.width / 2, 354);
  ctx.fillStyle = COLORS.hud;
  ctx.font = '19px monospace';
  ctx.fillText(`WAVE REACHED: ${state.wave}`, FIELD.width / 2, 428);
  ctx.fillText(`KILLS: ${state.kills}    CORES: ${state.coresCollected}    GRAZES: ${state.grazes}`, FIELD.width / 2, 460);
  ctx.fillStyle = '#7dffc4';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`BEST THIS SESSION: ${state.best}`, FIELD.width / 2, 496);
  ctx.fillStyle = '#5df2ff';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', FIELD.width / 2, 544);
  ctx.restore();
}

// ---------------------------------------------------------------- frame ---

export function renderFrame(ctx, world, time) {
  const state = world.state;
  ctx.save();
  // Screen shake.
  if (state.shake > 0.3) {
    const s = state.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, state, time);

  // Solar flare tint.
  if (state.hazard && state.hazard.kind === 'solar-flare') {
    ctx.fillStyle = 'rgba(255, 90, 40, 0.07)';
    ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
  }
  // Gravity well ring.
  if (state.hazard && state.hazard.kind === 'gravity-well') {
    const h = state.hazard;
    ctx.save();
    ctx.strokeStyle = 'rgba(183, 140, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(h.x, h.y, 46 + Math.sin(time * 4) * 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(h.x, h.y, 90 + Math.sin(time * 4 + 1) * 8, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  for (const a of state.asteroids) drawAsteroid(ctx, a);
  for (const m of state.mines) drawMine(ctx, m, time);
  for (const pu of state.powerups) drawPowerup(ctx, pu, time);
  for (const c of state.cores) drawCore(ctx, c, time);
  for (const e of state.enemies) drawEnemy(ctx, e, time);
  if (state.boss) drawBoss(ctx, state.boss, time);
  for (const b of state.bullets) drawBullet(ctx, b, true);
  for (const b of state.ebullets) drawBullet(ctx, b, false);

  // Particles.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  if (state.screen !== 'title') drawShip(ctx, state.player, time);

  // Floating score text.
  ctx.textAlign = 'center';
  for (const t of state.texts) {
    ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
    ctx.fillStyle = t.color;
    ctx.font = `bold ${t.size}px monospace`;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  // Wave banner during the intro.
  if (state.screen === 'play' && state.wavePhase === 'intro' && state.waveName) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd25d';
    ctx.font = 'bold 40px monospace';
    ctx.fillText(state.waveName, FIELD.width / 2, 330);
  }

  if (state.screen !== 'title') drawHud(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'pause') drawPause(ctx, state);
  if (state.screen === 'over') drawGameOver(ctx, state);

  // Bomb flash.
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 240, 200, ${Math.min(0.5, state.flash)})`;
    ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
  }
  ctx.restore();
}

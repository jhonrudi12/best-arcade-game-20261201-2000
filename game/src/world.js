// NOVA SALVAGE — the world: state, waves, hazards, scoring and combat.
// One object owns everything the game simulates. The renderer only reads
// it; the input layer only feeds it a small control object each tick, so
// the screenshot autopilot can drive the exact same simulation.
import { FIELD, STEP, PLAYER, COMBO, SCORING, ENEMY, BOSS, POWERUP, HAZARD } from './config.js';
import { makeRng, randInt, randRange, pick, shuffled } from './random.js';
import { spawnEnemy, typeForWave, updateEnemies, ENEMY_TYPES } from './enemies.js';
import { spawnBoss, updateBoss } from './bosses.js';
import { spawnPowerup, updatePowerups, randomPowerupKind } from './powerups.js';

// ---------------------------------------------------------------- waves --

// Twelve named wave patterns. Each one builds a queue of spawn events
// { t, type, x, y } from the wave's seed; endless waves after 12 reuse
// the list with rising hit points and speed.
const PATTERNS = [
  { name: 'DRIFTER STREAM', build(rng) {
    const events = [];
    for (let i = 0; i < 9; i += 1) events.push({ t: i * 0.55, type: 'drifter', x: 120 + i * 130, y: -40 });
    return events;
  } },
  { name: 'WEAVER SPIRAL', build(rng) {
    const events = [];
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      events.push({ t: i * 0.5, type: 'weaver', x: 640 + Math.cos(a) * 320, y: -30 - i * 20 });
    }
    return events;
  } },
  { name: 'SPINNER RING', build(rng) {
    const events = [];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      events.push({ t: 0.4 + i * 0.35, type: 'spinner', x: 640 + Math.cos(a) * 300, y: 60 + Math.sin(a) * 60 });
    }
    events.push({ t: 3.5, type: 'drifter', x: 300, y: -40 });
    events.push({ t: 3.5, type: 'drifter', x: 980, y: -40 });
    return events;
  } },
  { name: 'SPLIT PARADE', build(rng) {
    const events = [];
    for (let i = 0; i < 6; i += 1) events.push({ t: i * 0.7, type: 'splitter', x: 150 + i * 190, y: -40 });
    return events;
  } },
  { name: 'DASHER RUSH', build(rng) {
    const events = [];
    for (let i = 0; i < 10; i += 1) events.push({ t: i * 0.45, type: 'dasher', x: randRange(rng, 100, 1180), y: -40 });
    return events;
  } },
  { name: 'SNIPER ALLEY', build(rng) {
    const events = [];
    for (let i = 0; i < 4; i += 1) {
      events.push({ t: i * 0.9, type: 'sniper', x: 180 + i * 300, y: -40 });
      events.push({ t: 1.2 + i * 0.9, type: 'drifter', x: 120 + i * 340, y: -40 });
    }
    return events;
  } },
  { name: 'MINEFIELD', build(rng) {
    const events = [];
    for (let i = 0; i < 4; i += 1) events.push({ t: i * 1.1, type: 'minelayer', x: 220 + i * 280, y: -40 });
    for (let i = 0; i < 4; i += 1) events.push({ t: 2 + i * 0.8, type: 'weaver', x: randRange(rng, 150, 1130), y: -40 });
    return events;
  } },
  { name: 'ORBITAL SWARM', build(rng) {
    const events = [];
    for (let i = 0; i < 8; i += 1) events.push({ t: i * 0.5, type: 'orbiter', x: 200 + (i % 4) * 280, y: -40 });
    return events;
  } },
  { name: 'GUNBOAT LINE', build(rng) {
    const events = [];
    for (let i = 0; i < 3; i += 1) events.push({ t: i * 1.4, type: 'gunboat', x: 320 + i * 320, y: -40 });
    for (let i = 0; i < 5; i += 1) events.push({ t: 1 + i * 0.6, type: 'spinner', x: randRange(rng, 150, 1130), y: -40 });
    return events;
  } },
  { name: 'LEECH CLOUD', build(rng) {
    const events = [];
    for (let i = 0; i < 9; i += 1) events.push({ t: i * 0.5, type: 'leech', x: randRange(rng, 120, 1160), y: -40 });
    return events;
  } },
  { name: 'KAMIKAZE RAIN', build(rng) {
    const events = [];
    for (let i = 0; i < 12; i += 1) events.push({ t: i * 0.4, type: 'kamikaze', x: randRange(rng, 100, 1180), y: -40 });
    return events;
  } },
  { name: 'CROSSFIRE', build(rng) {
    const events = [];
    const mix = shuffled(rng, ['weaver', 'spinner', 'drifter', 'gunboat', 'weaver', 'spinner', 'dasher', 'orbiter']);
    mix.forEach((type, i) => events.push({ t: i * 0.6, type, x: 140 + (i % 5) * 240, y: -40 }));
    events.push({ t: 5.5, type: 'bulwark', x: 640, y: -60 });
    return events;
  } },
];

const BOSS_WAVES = [5, 10, 15];

// ---------------------------------------------------------------- world ---

export function createWorld(seed, audio) {
  const rng = makeRng(seed);
  const state = {
    screen: 'title', // title | play | pause | over
    time: 0,
    score: 0,
    best: 0,
    lives: PLAYER.startLives,
    wave: 0,
    waveName: '',
    wavePhase: 'intro', // intro | fighting | cleared
    waveTimer: 0,
    spawnQueue: [],
    spawnClock: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    bombs: PLAYER.startBombs,
    kills: 0,
    grazes: 0,
    coresCollected: 0,
    player: {
      x: FIELD.width / 2, y: FIELD.height - 110,
      vx: 0, vy: 0, r: PLAYER.radius,
      invuln: 0, fireTimer: 0,
      weapon: 'single', weaponTimer: 0,
      shield: false, magnet: false, magnetTimer: 0,
      overdrive: false, overdriveTimer: 0,
      trail: [],
    },
    enemies: [], bullets: [], ebullets: [], cores: [], powerups: [],
    asteroids: [], mines: [], particles: [], texts: [],
    boss: null,
    hazard: null, // { kind, label, timer, x, y }
    hazardIndex: 0,
    asteroidTimer: 3,
    shake: 0,
    flash: 0,
    deathReason: '',
    slowmo: 1,
    rng,
  };

  // ------------------------------------------------------------ helpers ---
  function addText(x, y, text, color, size) {
    state.texts.push({ x, y, text, color: color || '#e8f6ff', size: size || 15, life: 1.1, maxLife: 1.1 });
  }
  function burst(x, y, color, count, speed, size) {
    for (let i = 0; i < count; i += 1) {
      const a = rng() * Math.PI * 2;
      const sp = randRange(rng, speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: randRange(rng, 0.35, 0.8), maxLife: 0.8,
        color, size: randRange(rng, 1.5, size || 3.5),
      });
    }
  }
  function addScore(base, x, y, label) {
    const gained = base * state.multiplier;
    state.score += gained;
    if (x !== undefined) addText(x, y, `+${gained}${label ? ' ' + label : ''}`, '#ffd25d', 15);
    return gained;
  }
  function dropCores(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const a = rng() * Math.PI * 2;
      state.cores.push({
        x, y,
        vx: Math.cos(a) * randRange(rng, 40, 140),
        vy: Math.sin(a) * randRange(rng, 20, 120) + 40,
        r: 8, t: 0, value: 10,
      });
    }
  }
  function maybeDropPowerup(x, y, guaranteed) {
    if (guaranteed || rng() < 0.08) {
      state.powerups.push(spawnPowerup(rng, randomPowerupKind(rng), x, y));
    }
  }

  // ------------------------------------------------------------- waves ----
  function waveScale(wave) {
    return { hp: 1 + (wave - 1) * 0.12, speed: 1 + Math.min(0.5, (wave - 1) * 0.02) };
  }
  function startWave(n) {
    state.wave = n;
    state.wavePhase = 'intro';
    state.waveTimer = 1.6;
    state.spawnQueue = [];
    state.spawnClock = 0;
    if (BOSS_WAVES.includes(n)) {
      state.waveName = `${BOSS.names[Math.min(2, Math.floor(n / 5) - 1)]} APPROACHES`;
      state.boss = spawnBoss(rng, n);
      audio.bossAlarm();
      addText(FIELD.width / 2, 300, 'WARNING', '#ff5d7a', 34);
    } else {
      const pattern = PATTERNS[(n - 1) % PATTERNS.length];
      state.waveName = `WAVE ${n} — ${pattern.name}`;
      state.spawnQueue = pattern.build(rng);
    }
    // Arena hazards rotate in from wave 4.
    if (n >= 4) {
      const kind = HAZARD.kinds[state.hazardIndex % HAZARD.kinds.length];
      state.hazardIndex += 1;
      state.hazard = {
        kind, label: HAZARD.labels[kind],
        timer: HAZARD.durationSeconds,
        x: randRange(rng, 300, 980), y: randRange(rng, 200, 500),
      };
      addText(FIELD.width / 2, 340, state.hazard.label, '#ff9a5d', 22);
    } else {
      state.hazard = null;
    }
  }
  function waveCleared() {
    const bonus = SCORING.waveClear * state.wave;
    state.score += bonus;
    addText(FIELD.width / 2, 360, `WAVE CLEAR +${bonus}`, '#7dff8a', 26);
    audio.waveClear();
    state.wavePhase = 'cleared';
    state.waveTimer = 2.0;
  }

  // ------------------------------------------------------------ combat ----
  function killEnemy(e, byBomb) {
    state.kills += 1;
    addScore(ENEMY.score[e.type], e.x, e.y);
    burst(e.x, e.y, '#ff8f5d', e.type === 'bulwark' ? 26 : 14, 260, 4);
    burst(e.x, e.y, '#ffd25d', 8, 180, 3);
    dropCores(e.x, e.y, e.coreDrop);
    maybeDropPowerup(e.x, e.y, false);
    audio.explosion(e.type === 'bulwark');
    state.shake = Math.max(state.shake, e.type === 'bulwark' ? 9 : 4);
    if (e.type === 'splitter') {
      // Splitters burst into two drifters.
      for (const off of [-26, 26]) {
        const d = spawnEnemy(rng, 'drifter', e.x + off, e.y, waveScale(state.wave));
        d.vy = 90;
        state.enemies.push(d);
      }
    }
  }
  function killBoss() {
    const boss = state.boss;
    state.score += SCORING.bossBonus * state.multiplier;
    addText(boss.x, boss.y, `BOSS DOWN +${SCORING.bossBonus * state.multiplier}`, '#ffd25d', 28);
    burst(boss.x, boss.y, '#ff5d7a', 60, 420, 5);
    burst(boss.x, boss.y, '#ffd25d', 40, 320, 4);
    dropCores(boss.x, boss.y, 6);
    maybeDropPowerup(boss.x, boss.y, true);
    audio.explosion(true);
    state.shake = 16;
    state.flash = 0.35;
    state.boss = null;
  }
  function damagePlayer(reason) {
    const p = state.player;
    if (p.invuln > 0 || state.screen !== 'play') return;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.4;
      addText(p.x, p.y - 30, 'AEGIS ABSORBED THE HIT', '#7dff8a', 18);
      burst(p.x, p.y, '#7dff8a', 20, 240, 3);
      audio.hit();
      return;
    }
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    state.comboTimer = 0;
    state.deathReason = reason;
    p.invuln = PLAYER.invulnSeconds;
    burst(p.x, p.y, '#ff5d7a', 30, 320, 4);
    state.shake = 12;
    audio.hit();
    addText(p.x, p.y - 34, reason, '#ff5d7a', 20);
    if (state.lives <= 0) {
      state.screen = 'over';
      if (state.score > state.best) state.best = state.score;
      audio.gameOver();
      audio.stopMusic();
    }
  }
  function fireNovaBomb() {
    if (state.bombs <= 0 || state.screen !== 'play') return;
    state.bombs -= 1;
    state.flash = 0.5;
    state.shake = 18;
    audio.bomb();
    for (const b of state.ebullets) burst(b.x, b.y, '#ff7a5d', 2, 120, 2);
    state.ebullets = [];
    for (const m of state.mines) burst(m.x, m.y, '#c8ff5d', 6, 160, 3);
    state.mines = [];
    for (const e of state.enemies) { e.hp -= 8; e.flash = 0.15; }
    for (const a of state.asteroids) { a.hp -= 8; }
    if (state.boss) { state.boss.hp -= 40; state.boss.flash = 0.2; }
    addText(FIELD.width / 2, 300, 'NOVA BOMB', '#ff7a5d', 30);
  }

  function firePlayerBullet() {
    const p = state.player;
    const rail = p.weapon === 'rail';
    const speed = rail ? 1100 : PLAYER.bulletSpeed;
    const dmg = rail ? 3 : PLAYER.bulletDamage;
    const mk = (vx, vy) => state.bullets.push({
      x: p.x + vx * 0.02, y: p.y - 18, vx, vy, r: rail ? 5 : 4, dmg, pierce: rail,
    });
    if (p.weapon === 'spread') {
      mk(-260, -speed * 0.92); mk(0, -speed); mk(260, -speed * 0.92);
    } else {
      mk(0, -speed);
    }
    if (rail) audio.rail(); else audio.laser();
  }

  function applyPowerup(kind) {
    const p = state.player;
    audio.powerup();
    if (kind === 'spread' || kind === 'rail') {
      p.weapon = kind;
      p.weaponTimer = POWERUP.weaponSeconds;
    } else if (kind === 'shield') {
      p.shield = true;
    } else if (kind === 'magnet') {
      p.magnet = true;
      p.magnetTimer = 12;
    } else if (kind === 'overdrive') {
      p.overdrive = true;
      p.overdriveTimer = POWERUP.overdriveSeconds;
    } else if (kind === 'bomb') {
      state.bombs = Math.min(PLAYER.maxBombs, state.bombs + 1);
    }
    addText(p.x, p.y - 34, POWERUP.labels[kind], POWERUP.colors[kind], 18);
  }

  // -------------------------------------------------------------- step ----
  function stepPlayer(dt, ctrl) {
    const p = state.player;
    // Keyboard thrust.
    const ax = ctrl.axes.x;
    const ay = ctrl.axes.y;
    if (ax !== 0 || ay !== 0) {
      p.vx += ax * PLAYER.accel * dt;
      p.vy += ay * PLAYER.accel * dt;
      p.vx *= Math.pow(PLAYER.drag, dt * 60);
      p.vy *= Math.pow(PLAYER.drag, dt * 60);
    } else if (ctrl.mouse.inside) {
      // Mouse steering: velocity straight toward the pointer, proportional
      // to the distance, so the skiff snaps under a target and tracks it.
      const dx = ctrl.mouse.x - p.x;
      const dy = ctrl.mouse.y - p.y;
      p.vx = Math.max(-PLAYER.maxSpeed, Math.min(PLAYER.maxSpeed, dx * 9));
      p.vy = Math.max(-PLAYER.maxSpeed, Math.min(PLAYER.maxSpeed, dy * 9));
    } else {
      p.vx *= Math.pow(PLAYER.drag, dt * 60);
      p.vy *= Math.pow(PLAYER.drag, dt * 60);
    }
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER.maxSpeed) { p.vx = (p.vx / sp) * PLAYER.maxSpeed; p.vy = (p.vy / sp) * PLAYER.maxSpeed; }
    p.x = Math.max(20, Math.min(FIELD.width - 20, p.x + p.vx * dt));
    p.y = Math.max(20, Math.min(FIELD.height - 20, p.y + p.vy * dt));

    // Engine trail.
    p.trail.push({ x: p.x, y: p.y + 16, life: 0.3 });
    if (p.trail.length > 18) p.trail.shift();

    if (p.invuln > 0) p.invuln -= dt;
    if (p.weaponTimer > 0) { p.weaponTimer -= dt; if (p.weaponTimer <= 0) p.weapon = 'single'; }
    if (p.magnetTimer > 0) { p.magnetTimer -= dt; if (p.magnetTimer <= 0) p.magnet = false; }
    if (p.overdriveTimer > 0) { p.overdriveTimer -= dt; if (p.overdriveTimer <= 0) p.overdrive = false; }

    p.fireTimer -= dt;
    if (ctrl.firing && p.fireTimer <= 0) {
      firePlayerBullet();
      p.fireTimer = PLAYER.fireInterval;
    }
    if (ctrl.bomb) fireNovaBomb();
  }

  function stepWorld(dt, ctrl) {
    state.time += dt;
    const p = state.player;

    // Slow-mo from Overdrive: enemies and bullets run at 45% speed.
    state.slowmo = p.overdrive ? 0.45 : 1;
    const edt = dt * state.slowmo;

    stepPlayer(dt, ctrl);

    // Wave flow.
    if (state.wavePhase === 'intro') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) state.wavePhase = 'fighting';
    } else if (state.wavePhase === 'fighting') {
      state.spawnClock += dt;
      while (state.spawnQueue.length > 0 && state.spawnQueue[0].t <= state.spawnClock) {
        const ev = state.spawnQueue.shift();
        state.enemies.push(spawnEnemy(rng, ev.type, ev.x, ev.y, waveScale(state.wave)));
      }
      const fieldClear = state.enemies.length === 0 && state.spawnQueue.length === 0 && !state.boss;
      if (fieldClear) waveCleared();
    } else if (state.wavePhase === 'cleared') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        const next = state.wave + 1;
        if (next > 15 && state.wave >= 15) startWave(next); // endless past 15
        else startWave(next);
      }
    }

    // Hazard lifetime and asteroid storm.
    if (state.hazard) {
      state.hazard.timer -= dt;
      if (state.hazard.timer <= 0) state.hazard = null;
    }
    state.asteroidTimer -= edt;
    const storm = state.hazard && state.hazard.kind === 'asteroid-storm';
    if (state.asteroidTimer <= 0) {
      state.asteroidTimer = storm ? 0.9 : randRange(rng, 2.2, 3.6);
      state.asteroids.push({
        x: randRange(rng, 40, FIELD.width - 40), y: -50,
        vx: randRange(rng, -40, 40), vy: randRange(rng, 90, 170),
        r: randRange(rng, 14, 30), rot: randRange(rng, 0, Math.PI * 2),
        spin: randRange(rng, -1.5, 1.5), hp: 3, t: 0,
      });
    }
    // Solar flare embers.
    if (state.hazard && state.hazard.kind === 'solar-flare' && rng() < 0.3) {
      state.particles.push({
        x: randRange(rng, 0, FIELD.width), y: FIELD.height + 10,
        vx: randRange(rng, -20, 20), vy: randRange(rng, -160, -90),
        life: 1.2, maxLife: 1.2, color: '#ff9a5d', size: 2.5,
      });
    }
    // Gravity well pull.
    if (state.hazard && state.hazard.kind === 'gravity-well') {
      const h = state.hazard;
      const dx = h.x - p.x;
      const dy = h.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.vx += (dx / d) * 150 * dt;
      p.vy += (dy / d) * 150 * dt;
    }

    // Enemies, boss, bullets.
    const api = {
      dt: edt, player: p, rng,
      fireEnemyBullet(x, y, vx, vy, heavy) {
        const boost = state.hazard && state.hazard.kind === 'solar-flare' ? 1.1 : 1;
        state.ebullets.push({ x, y, vx: vx * boost, vy: vy * boost, r: heavy ? 7 : 5, heavy: !!heavy, grazed: false });
      },
      layMine(x, y) { state.mines.push({ x, y, r: 14, armT: 0.8, life: 14 }); },
      spawnMinion(type, x, y) {
        state.enemies.push(spawnEnemy(rng, type, x, y, waveScale(state.wave)));
      },
    };
    updateEnemies(state.enemies, api);
    if (state.boss) updateBoss(state.boss, api);
    if (state.boss && state.boss.hp <= 0) killBoss();

    for (const e of state.enemies) {
      if (e.hp <= 0) killEnemy(e, false);
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0 && !e.escaped);

    // Player bullets.
    for (const b of state.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) b.dead = true;
    }
    // Bullets vs enemies / asteroids / boss.
    for (const b of state.bullets) {
      if (b.dead) continue;
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d < e.r + b.r) {
          e.hp -= b.dmg;
          e.flash = 0.08;
          burst(b.x, b.y, '#5df2ff', 3, 140, 2);
          if (!b.pierce) { b.dead = true; break; }
        }
      }
      if (b.dead) continue;
      for (const a of state.asteroids) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < a.r + b.r) {
          a.hp -= b.dmg;
          if (!b.pierce) { b.dead = true; break; }
        }
      }
      if (b.dead) continue;
      if (state.boss) {
        const boss = state.boss;
        const d = Math.hypot(boss.x - b.x, boss.y - b.y);
        if (d < boss.r + b.r) {
          boss.hp -= b.dmg;
          boss.flash = 0.06;
          burst(b.x, b.y, '#ff5d7a', 3, 140, 2);
          if (!b.pierce) b.dead = true;
        }
      }
    }
    state.bullets = state.bullets.filter((b) => !b.dead);

    // Sweep kills now: enemies the bullets just finished must score and
    // burst here, before the later filters drop them from the field.
    for (const e of state.enemies) {
      if (e.hp <= 0) killEnemy(e, false);
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0 && !e.escaped);

    // Asteroids.
    for (const a of state.asteroids) {
      a.t += edt;
      a.x += a.vx * edt;
      a.y += a.vy * edt;
      a.rot += a.spin * edt;
      if (a.y > FIELD.height + 60) a.escaped = true;
      if (a.hp <= 0) {
        addScore(20, a.x, a.y);
        burst(a.x, a.y, '#c8b8a8', 16, 220, 3);
        if (rng() < 0.3) dropCores(a.x, a.y, 1);
        audio.explosion(false);
      }
      // Asteroid hits the player.
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      if (!a.escaped && a.hp > 0 && d < a.r + p.r - 4 && p.invuln <= 0) {
        a.hp = 0;
        burst(a.x, a.y, '#c8b8a8', 20, 260, 4);
        damagePlayer('SMASHED BY ASTEROID');
      }
    }
    state.asteroids = state.asteroids.filter((a) => a.hp > 0 && !a.escaped);

    // Mines.
    for (const m of state.mines) {
      if (m.armT > 0) m.armT -= edt;
      m.life -= edt;
      if (m.life <= 0) { m.dead = true; burst(m.x, m.y, '#c8ff5d', 8, 150, 2); continue; }
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (m.armT <= 0 && d < 46 && p.invuln <= 0) {
        m.dead = true;
        burst(m.x, m.y, '#c8ff5d', 24, 300, 4);
        damagePlayer('CAUGHT IN MINE BLAST');
      }
    }
    state.mines = state.mines.filter((m) => !m.dead);

    // Enemy bullets: move, graze, hit.
    for (const b of state.ebullets) {
      b.x += b.vx * edt;
      b.y += b.vy * edt;
      if (b.y > FIELD.height + 20 || b.y < -20 || b.x < -20 || b.x > FIELD.width + 20) { b.dead = true; continue; }
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (!b.grazed && d < p.r + 16 && d >= p.r + b.r) {
        b.grazed = true;
        state.grazes += 1;
        addScore(SCORING.graze, p.x, p.y - 24, 'GRAZE');
        audio.graze();
      }
      if (d < p.r + b.r - 2 && p.invuln <= 0) {
        b.dead = true;
        damagePlayer('SHOT DOWN BY ENEMY FIRE');
      }
    }
    state.ebullets = state.ebullets.filter((b) => !b.dead);

    // Enemy collisions with the player.
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < e.r + p.r - 4 && p.invuln <= 0) {
        if (e.type === 'leech') {
          // Leeches steal the combo instead of dealing a life — but still hurt.
          state.combo = 0;
          state.multiplier = 1;
          state.comboTimer = 0;
          addText(p.x, p.y - 30, 'LEECH STOLE YOUR COMBO', '#5dff8f', 18);
        }
        e.hp = 0;
        burst(e.x, e.y, '#ff5d7a', 16, 240, 3);
        const names = {
          drifter: 'RAMMED BY DRIFTER', weaver: 'RAMMED BY WEAVER', spinner: 'HIT BY SPINNER',
          splitter: 'HIT BY SPLITTER', dasher: 'SLAMMED BY DASHER', sniper: 'RAMMED BY SNIPER',
          minelayer: 'RAMMED BY MINE-LAYER', bulwark: 'CRASHED INTO BULWARK', leech: 'DRAINED BY LEECH',
          kamikaze: 'BLOWN UP BY KAMIKAZE', orbiter: 'HIT BY ORBITER', gunboat: 'RAMMED BY GUNBOAT',
        };
        damagePlayer(names[e.type] || 'HIT BY ENEMY');
        if (state.screen !== 'play') break;
      }
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);

    // Boss collision.
    if (state.boss) {
      const boss = state.boss;
      const d = Math.hypot(boss.x - p.x, boss.y - p.y);
      if (d < boss.r + p.r - 6 && p.invuln <= 0) damagePlayer(`CRASHED INTO ${boss.name}`);
    }

    // Cores: drift, magnet, collect.
    for (const c of state.cores) {
      c.t += dt;
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      const magnetRange = p.magnet ? 320 : 70;
      if (d < magnetRange) {
        const pull = p.magnet ? 620 : 420;
        c.vx += ((p.x - c.x) / (d || 1)) * pull * dt;
        c.vy += ((p.y - c.y) / (d || 1)) * pull * dt;
      }
      c.vx *= 0.98;
      c.vy = c.vy * 0.98 + 26 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.y > FIELD.height + 20) c.dead = true;
      if (d < p.r + c.r + 4) {
        c.dead = true;
        state.coresCollected += 1;
        state.combo += 1;
        state.comboTimer = COMBO.windowSeconds;
        state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.perTier));
        let gain = c.value * state.multiplier;
        if (state.lives === 1) gain += SCORING.lowHullRisk; // risk bonus at 1 life
        state.score += gain;
        addText(c.x, c.y - 10, `+${gain}`, '#7dffc4', 13);
        audio.pickup(state.multiplier);
      }
    }
    state.cores = state.cores.filter((c) => !c.dead);

    // Combo decay.
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.combo = 0; state.multiplier = 1; }
    }

    // Power-ups.
    updatePowerups(state.powerups, dt);
    for (const pu of state.powerups) {
      const d = Math.hypot(pu.x - p.x, pu.y - p.y);
      if (d < p.r + pu.r + 4) {
        pu.dead = true;
        applyPowerup(pu.kind);
        burst(pu.x, pu.y, pu.color, 14, 200, 3);
      }
    }
    state.powerups = state.powerups.filter((pu) => !pu.dead && !pu.escaped);

    // Particles and floating text.
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.98;
      pt.vy *= 0.98;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const t of state.texts) {
      t.life -= dt;
      t.y -= 34 * dt;
    }
    state.texts = state.texts.filter((t) => t.life > 0);
    for (const t of p.trail) t.life -= dt;
    p.trail = p.trail.filter((t) => t.life > 0);

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.flash > 0) state.flash -= dt;
  }

  // -------------------------------------------------------------- public ---
  function reset() {
    state.screen = 'title';
    state.time = 0;
    state.score = 0;
    state.lives = PLAYER.startLives;
    state.wave = 0;
    state.waveName = '';
    state.wavePhase = 'intro';
    state.waveTimer = 0;
    state.spawnQueue = [];
    state.spawnClock = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.bombs = PLAYER.startBombs;
    state.kills = 0;
    state.grazes = 0;
    state.coresCollected = 0;
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height - 110;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.invuln = 0;
    state.player.weapon = 'single';
    state.player.weaponTimer = 0;
    state.player.shield = false;
    state.player.magnet = false;
    state.player.overdrive = false;
    state.player.trail = [];
    state.enemies = [];
    state.bullets = [];
    state.ebullets = [];
    state.cores = [];
    state.powerups = [];
    state.asteroids = [];
    state.mines = [];
    state.particles = [];
    state.texts = [];
    state.boss = null;
    state.hazard = null;
    state.hazardIndex = 0;
    state.shake = 0;
    state.flash = 0;
    state.deathReason = '';
  }

  function startGame() {
    reset();
    state.screen = 'play';
    state.best = state.best; // best is kept across runs in this session
    startWave(1);
    audio.resume();
    audio.startMusic();
  }

  return {
    state,
    reset,
    startGame,
    startWave,
    fireNovaBomb,
    /** One fixed step. `ctrl` = { axes:{x,y}, firing, bomb, mouse:{x,y,inside} }. */
    step(dt, ctrl) {
      if (state.screen === 'play') stepWorld(dt, ctrl);
    },
    /** Screen-level keys handled here so title/pause/over behave the same. */
    handleKey(key) {
      if (key === 'p' || key === 'P') {
        if (state.screen === 'play') { state.screen = 'pause'; audio.stopMusic(); }
        else if (state.screen === 'pause') { state.screen = 'play'; audio.startMusic(); }
        return;
      }
      if (key === 'm' || key === 'M') {
        audio.setMuted(!audio.isMuted());
        return;
      }
      if (key === 'r' || key === 'R') {
        if (state.screen === 'over' || state.screen === 'pause') startGame();
        return;
      }
      if (state.screen === 'title' && (key === ' ' || key === 'Enter')) startGame();
      if (state.screen === 'over' && (key === ' ' || key === 'Enter')) startGame();
    },
    handleClick() {
      if (state.screen === 'title' || state.screen === 'over') startGame();
    },
  };
}

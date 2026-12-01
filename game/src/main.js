// NOVA SALVAGE — entry point: loop, wiring, and ?shot= screenshot mode.
// The canvas runs at a fixed 1280x800 logical size with a 60 Hz fixed
// simulation step. With ?shot=<title|play|boss|gameover>&seed=N the game
// fast-forwards the real simulation to that scene, renders one frame and
// stops — that is how the screenshots are taken.
import { FIELD, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createWorld } from './world.js';
import { renderFrame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '7') || 7;

const audio = createAudio();
const input = createInput(canvas);
const world = createWorld(seed, audio);

// Surface fatal errors in the title so a headless run can see them.
window.addEventListener('error', (event) => {
  document.title = `NOVA SALVAGE ERROR: ${event.message}`;
});

let screen = 'title';
let best = 0;

if (shotName) {
  // Screenshot mode: stage the scene deterministically, draw once.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = staged.best;
  world.state.best = best;
  renderFrame(ctx, world, world.state.time);
  document.title = `NOVA SALVAGE — shot ${shotName} seed ${seed} score ${world.state.score}`;
} else {
  // Live play: fixed-step loop with an accumulator.
  let last = performance.now();
  let acc = 0;
  let time = 0;

  function controlFromInput() {
    return {
      axes: input.axes(),
      firing: input.firing,
      bomb: input.bombPressed(),
      mouse: input.mouse,
    };
  }

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += elapsed;

    // Edge-triggered keys (pause / mute / restart / start).
    for (const key of ['p', 'P', 'm', 'M', 'r', 'R', ' ', 'Enter']) {
      if (input.pressed(key)) world.handleKey(key);
    }
    if (input.mouse.down) {
      audio.resume();
      world.handleClick();
    }

    while (acc >= STEP) {
      world.step(STEP, controlFromInput());
      acc -= STEP;
    }
    time += elapsed;
    screen = world.state.screen;
    best = world.state.best;
    renderFrame(ctx, world, time);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

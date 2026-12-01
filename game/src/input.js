// NOVA SALVAGE — keyboard + mouse input, one object for the whole game.
// Mouse steers (the skiff eases toward the pointer), WASD / arrows move,
// click or Space fires, Shift or right-click drops a Nova Bomb, P pauses,
// M mutes, R restarts from game over. Edge-triggered actions (bomb, pause,
// mute, restart) are consumed once per press via `pressed()`.
export function createInput(canvas) {
  const keys = new Set();
  const pressedKeys = new Set();
  const mouse = { x: 640, y: 600, down: false, inside: false, rightDown: false };
  let bombQueued = false;

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  function onKeyDown(e) {
    const k = keyName(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (!keys.has(k)) pressedKeys.add(k);
    keys.add(k);
    if (k === 'Shift') bombQueued = true;
  }
  function onKeyUp(e) { keys.delete(keyName(e)); }
  function onBlur() { keys.clear(); mouse.down = false; }

  function trackPointer(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    mouse.inside = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (e) => {
    trackPointer(e);
    if (e.button === 2) { mouse.rightDown = true; bombQueued = true; }
    else mouse.down = true;
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 2) mouse.rightDown = false;
    else mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    mouse,
    /** Held keys: 'w','a','s','d' or 'ArrowUp' etc. */
    down(key) { return keys.has(key); },
    /** True once per physical press; call once per frame. */
    pressed(key) { return pressedKeys.has(key); },
    /** True once when Shift or right-click asked for a bomb. */
    bombPressed() {
      const b = bombQueued;
      bombQueued = false;
      return b;
    },
    get firing() {
      return mouse.down || keys.has(' ') || keys.has('Spacebar');
    },
    /** -1/0/1 horizontal and vertical intent from keys. */
    axes() {
      const x = (this.down('d') || this.down('ArrowRight') ? 1 : 0)
        - (this.down('a') || this.down('ArrowLeft') ? 1 : 0);
      const y = (this.down('s') || this.down('ArrowDown') ? 1 : 0)
        - (this.down('w') || this.down('ArrowUp') ? 1 : 0);
      return { x, y };
    },
    /** Clear edge-triggered state at the end of each frame. */
    endFrame() { pressedKeys.clear(); },
  };
}

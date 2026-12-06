// input.js — one job: turn keyboard and mouse into the plain input record
// the ship and the game loop read. W/up thrusts, A/D or arrows turn,
// S/down brakes, E or Space scans, mouse hold steers toward the pointer.

export function createInput(canvas, toWorld) {
  const input = {
    left: false, right: false, thrust: false, brake: false, scan: false,
    pointerDown: false, pointerWorld: null, anyKey: false,
  };
  const keys = new Set();

  function sync() {
    input.left = keys.has('a') || keys.has('arrowleft');
    input.right = keys.has('d') || keys.has('arrowright');
    input.thrust = keys.has('w') || keys.has('arrowup');
    input.brake = keys.has('s') || keys.has('arrowdown');
    input.scan = keys.has('e') || keys.has(' ');
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    keys.add(k);
    input.anyKey = true;
    sync();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    sync();
  });
  canvas.addEventListener('pointerdown', (e) => {
    input.pointerDown = true;
    input.pointerWorld = toWorld(e.clientX, e.clientY);
    input.anyKey = true;
  });
  window.addEventListener('pointermove', (e) => {
    if (input.pointerDown) input.pointerWorld = toWorld(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', () => {
    input.pointerDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

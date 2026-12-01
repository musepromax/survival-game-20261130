// Keyboard and mouse state for Emberfall Vale. The game reads this each frame;
// the browser-facing listeners live here so world.js never touches the DOM.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, clicked: false, rightClicked: false };
  const pressed = new Set();

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const name = keyName(event);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (!event.repeat) pressed.add(name);
    keys.add(name);
  });
  window.addEventListener('keyup', (event) => keys.delete(keyName(event)));
  window.addEventListener('blur', () => {
    keys.clear();
    pressed.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (event) => {
    // Record the position here too: a click with no mouse move before it
    // (a tap, or an automated click) still has to land where it points.
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    if (event.button === 0) mouse.clicked = true;
    if (event.button === 2) mouse.rightClicked = true;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** -1, 0 or 1 on each axis from WASD or the arrow keys. */
  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  /** True once for a key pressed since the last frame; call after reading. */
  function wasPressed(name) {
    return pressed.has(name);
  }

  function endFrame() {
    pressed.clear();
    mouse.clicked = false;
    mouse.rightClicked = false;
  }

  return { keys, mouse, moveVector, wasPressed, endFrame };
}

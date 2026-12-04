// Starfall Survey — keyboard and mouse input.
// Keyboard state is polled each frame; one-shot actions (confirm, pause,
// mute) and clicks are queued and consumed with takeActions()/takeClick().

export function createInput(canvas) {
  const keys = new Set();
  const actions = [];
  let click = null;
  let unlocked = false;

  function keyOf(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  function onKeyDown(e) {
    const k = keyOf(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (k === ' ') actions.push('confirm');
      if (k === 'p' || k === 'P' || k === 'Escape') actions.push('pause');
      if (k === 'm' || k === 'M') actions.push('mute');
    }
    keys.add(k);
    unlocked = true;
  }

  function onKeyUp(e) {
    keys.delete(keyOf(e));
  }

  function onMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
    unlocked = true;
  }

  function onBlur() {
    keys.clear();
  }

  // Keyboard listens on the window, not just the canvas: the game must
  // start on Space even before the player has clicked the canvas.
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('blur', onBlur);
  canvas.tabIndex = 0;

  return {
    // Held-state direction for this frame: thrust, turn (-1..1), brake.
    direction() {
      const up = keys.has('w') || keys.has('W') || keys.has('ArrowUp');
      const down = keys.has('s') || keys.has('S') || keys.has('ArrowDown');
      const left = keys.has('a') || keys.has('A') || keys.has('ArrowLeft');
      const right = keys.has('d') || keys.has('D') || keys.has('ArrowRight');
      return {
        thrust: up,
        brake: down,
        turn: (left ? -1 : 0) + (right ? 1 : 0),
      };
    },
    // One-shot actions pressed since the last call.
    takeActions() {
      const out = actions.splice(0, actions.length);
      return out;
    },
    // The latest click in canvas pixels, or null.
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    // True once the player has pressed anything (audio unlock gate).
    wasUnlocked() {
      return unlocked;
    },
    // Test hook: pretend keys are held without a real keyboard.
    _press(k) {
      keys.add(k);
    },
    _release(k) {
      keys.delete(k);
    },
  };
}

// Starfall Survey — boot and main loop.
// Fixed 1/60s simulation, render every animation frame. Shot mode
// (?shot=start|play|discovery|end&seed=N) stages a scene headlessly, paints
// it twice, then sets window.__shotReady for the screenshot harness.
// window.__game exposes { world, screen } for live playtests.

import { GAME, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './config.js';
import { createWorld, step, resetWorld, EV_SCANNED, EV_DISCOVERED, EV_ARTIFACT, EV_HIT, EV_PICKUP, EV_REFUEL, EV_WIN, EV_LOSE } from './world.js';
import { createInput } from './input.js';
import { createParticles } from './particles.js';
import { createSound } from './sound.js';
import { createRenderer } from './render.js';
import { stageShot, autopilotInput } from './shots.js';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const particles = createParticles();
const sound = createSound();

let world = createWorld(seed);
let screen = SCREEN_TITLE;
world.screen = screen;
let ambient = 0; // render clock: nebula drift, title gradient, slam easing
let lastBlip = 0;
let refuelHumAt = 0;

window.__game = { world, screen };
Object.defineProperty(window.__game, 'screen', { get: () => screen });
window.__shotReady = false;

function syncScreen() {
  world.screen = screen;
  window.__game.world = world;
}

function startGame() {
  resetWorld(world, seed);
  world.log = ['KESTREL away. Survey window open: 300s.', 'Scan 8 worlds before the window closes.'];
  screen = SCREEN_PLAY;
  syncScreen();
  sound.unlock();
  sound.confirmBlip();
}

function handleActions(actions) {
  for (const a of actions) {
    if (a === 'confirm') {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
    } else if (a === 'pause') {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        syncScreen();
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        syncScreen();
      }
    } else if (a === 'mute') {
      const muted = sound.toggleMute();
      world.log.push(muted ? 'Audio muted.' : 'Audio on.');
    }
  }
}

function handleClick(click) {
  if (!click || screen !== SCREEN_PLAY) return;
  // Canvas pixels -> world coordinates through the ship-centred camera.
  const wx = click.x - renderer.width / 2 + world.ship.x;
  const wy = click.y - renderer.height / 2 + world.ship.y;
  world.nav = { x: wx, y: wy };
  world.log.push(`Nav target set (${Math.round(wx)}, ${Math.round(wy)}).`);
  sound.pickupTick();
}

function playSoundsFor(events, dt) {
  if (events & EV_SCANNED) sound.surveyChime();
  if (events & EV_DISCOVERED) sound.discoveryChime();
  if (events & EV_ARTIFACT) sound.discoveryChime();
  if (events & EV_HIT) sound.hitThud();
  if (events & EV_PICKUP) sound.pickupTick();
  if (events & EV_WIN) sound.winFanfare();
  if (events & EV_LOSE) sound.hitThud();
  if (events & EV_REFUEL && ambient - refuelHumAt > 0.5) {
    refuelHumAt = ambient;
    sound.refuelHum();
  }
  // Scan tick while a planet is being surveyed.
  const scanning = world.planets.find((p) => !p.scanned && p.progress > 0);
  if (scanning && ambient - lastBlip > 0.5) {
    lastBlip = ambient;
    sound.scanBlip(scanning.progress / GAME.scanSeconds);
  }
}

function spawnFrameFx(events) {
  const ship = world.ship;
  if (ship.thrusting) {
    const bx = ship.x - Math.cos(ship.angle) * 14;
    const by = ship.y - Math.sin(ship.angle) * 14;
    particles.thrust(bx, by, ship.angle);
  }
  if (events & EV_HIT) particles.burst(ship.x, ship.y, '#ff5a5a', 22);
  if (events & EV_PICKUP) particles.burst(ship.x, ship.y, '#f2b13c', 10);
  if (events & EV_SCANNED) {
    const p = world.planets.find((pl) => pl.scanned && pl.progress >= GAME.scanSeconds);
    if (p) particles.pulse(p.x, p.y, '#39c5d8', 200);
  }
  if (events & EV_ARTIFACT) particles.pulse(ship.x, ship.y, '#c94fd6', 240);
  if (events & EV_WIN) particles.celebrate(ship.x, ship.y);
  if (Math.random() < 0.06) {
    particles.sparkle(ship.x + (Math.random() - 0.5) * 900, ship.y + (Math.random() - 0.5) * 600);
  }
}

function tick(dt) {
  ambient += dt;
  handleActions(input.takeActions());
  handleClick(input.takeClick());
  if (screen === SCREEN_PLAY) {
    const dir = input.direction();
    const events = step(world, dt, dir);
    playSoundsFor(events, dt);
    spawnFrameFx(events);
    if (world.over) {
      screen = SCREEN_OVER;
      syncScreen();
    }
  } else if (screen === SCREEN_TITLE) {
    // Title ambience: the Reach drifts, the station ring turns.
    step(world, dt, { thrust: false, brake: false, turn: 0 });
  }
  particles.update(dt);
  if (statusLine) {
    statusLine.textContent =
      screen === SCREEN_PLAY
        ? `Surveying: ${world.scannedCount} of 8 worlds, score ${world.score}, fuel ${Math.round(world.fuel)}, hull ${Math.round(world.hull)}, ${Math.round(world.timeLeft)}s left.`
        : screen === SCREEN_OVER
          ? `${world.overReason}. Final score ${world.score}. Press Space to fly again.`
          : 'Starfall Survey. Press Space to launch the Kestrel.';
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const nowS = now / 1000;
  if (!frame.last) frame.last = nowS;
  let acc = Math.min(0.1, nowS - frame.last);
  frame.last = nowS;
  while (acc >= 1 / 60) {
    tick(1 / 60);
    acc -= 1 / 60;
  }
  renderer.draw(world, particles, ambient);
}

// Shot mode: stage the scene synchronously, paint it twice, signal ready.
if (shotName) {
  const staged = stageShot(shotName, seed);
  world = staged.world;
  screen = staged.screen;
  syncScreen();
  // A couple of scan pulses so the staged frame reads alive.
  for (const p of world.planets) {
    if (!p.scanned && p.progress > 0) particles.pulse(p.x, p.y, '#39c5d8', 160);
  }
  renderer.draw(world, particles, 6);
  // Paint the final frame at t=6.6, when the blinking "PRESS SPACE" prompt
  // is on, so the staged shot shows the call to action.
  renderer.draw(world, particles, 6.6);
  if (statusLine) {
    statusLine.textContent =
      screen === SCREEN_OVER
        ? `${world.overReason}. Final score ${world.score}. Press Space to fly again.`
        : screen === SCREEN_PLAY
          ? `Surveying: ${world.scannedCount} of 8 worlds, score ${world.score}, fuel ${Math.round(world.fuel)}, hull ${Math.round(world.hull)}, ${Math.round(world.timeLeft)}s left.`
          : 'Starfall Survey. Press Space to launch the Kestrel.';
  }
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}

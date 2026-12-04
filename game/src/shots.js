// Starfall Survey — staged scenes and the autopilot.
// The autopilot flies the same way a careful player would: steer to the
// nearest unfinished objective, slow down as it closes in, dodge big rocks
// and the star's corona, and swing by HELIOS GATE when fuel runs low.
// stageShot runs it headlessly so a screenshot and a sim of the same seed
// always show the same moment. Pure logic — no DOM, no canvas.

import { GAME, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './config.js';
import { createWorld, step, nearestUnscanned, scanRangeOf, EV_ARTIFACT, EV_WIN } from './world.js';

const TAU = Math.PI * 2;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

// Pick the autopilot's current objective and COMMIT to it: the lock stays
// until the planet is surveyed or the site collected, so the ship never
// flip-flops between two near targets mid-flight. A revealed artifact site
// comes first (it changes the rest of the run), then the nearest unscanned
// world. Fuel emergencies override the lock without clearing it.
function pickTarget(world) {
  const lock = world.apLock;
  if (lock) {
    if (lock.kind === 'planet') {
      const p = world.planets.find((pl) => pl.name === lock.name);
      if (p && !p.scanned) return { x: p.x, y: p.y, kind: 'planet', radius: scanRangeOf(world) * 0.8 };
    } else if (lock.kind === 'site') {
      const s = world.sites.find((st) => st.name === lock.name);
      if (s && s.revealed && !s.collected) return { x: s.x, y: s.y, kind: 'site', radius: GAME.sitePickupRadius };
    }
    world.apLock = null;
  }
  for (const site of world.sites) {
    if (site.revealed && !site.collected) {
      world.apLock = { kind: 'site', name: site.name };
      return { x: site.x, y: site.y, kind: 'site', radius: GAME.sitePickupRadius };
    }
  }
  const planet = nearestUnscanned(world);
  if (planet) {
    world.apLock = { kind: 'planet', name: planet.name };
    return { x: planet.x, y: planet.y, kind: 'planet', radius: scanRangeOf(world) * 0.8 };
  }
  return null;
}

export function autopilotInput(world) {
  const ship = world.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  const out = { thrust: false, brake: false, turn: 0 };

  // Fuel emergency: HELIOS GATE outranks everything below 45 fuel.
  let target = null;
  let targetRadius = 100;
  if (world.fuel < 45) {
    target = { x: GAME.stationPos.x, y: GAME.stationPos.y };
    targetRadius = GAME.stationRadius * 0.7;
  } else {
    const picked = pickTarget(world);
    if (picked) {
      target = picked;
      targetRadius = picked.radius;
    }
  }
  if (!target) return out;

  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distTo = Math.hypot(dx, dy);

  // Velocity-matching pursuit: aim for a desired velocity pointing at the
  // target, capped by distance so the ship arrives slow enough to hold a
  // scan ring instead of orbiting past it at full speed.
  let wantSpeed = Math.min(GAME.maxSpeed, distTo * 0.5);
  let desVx = (dx / (distTo || 1)) * wantSpeed;
  let desVy = (dy / (distTo || 1)) * wantSpeed;

  // Hazard dodge: a big rock dead ahead, or the corona closing in.
  const starD = Math.hypot(ship.x, ship.y);
  if (starD < GAME.coronaRadius + 120) {
    desVx = (ship.x / (starD || 1)) * 220;
    desVy = (ship.y / (starD || 1)) * 220;
  } else {
    for (const rock of world.asteroids) {
      if (!rock.big || rock.taken) continue;
      const rx = rock.x - ship.x;
      const ry = rock.y - ship.y;
      const rd = Math.hypot(rx, ry);
      if (rd < 150) {
        const ahead = Math.cos(Math.atan2(ry, rx) - ship.angle);
        if (ahead > 0.5) {
          // Sidestep: push the desired velocity perpendicular to the rock.
          const side = Math.sign(wrapAngle(Math.atan2(ry, rx) - ship.angle)) || 1;
          const px = -ry / rd;
          const py = rx / rd;
          desVx += px * -side * 260;
          desVy += py * -side * 260;
          break;
        }
      }
    }
  }

  // Inside the objective: kill drift so a scan can tick.
  if (distTo <= targetRadius) {
    out.brake = speed > 25;
    return out;
  }

  // Thrust along the velocity error (desired minus current): this both
  // accelerates toward the target and brakes out of a bad drift.
  const errX = desVx - ship.vx;
  const errY = desVy - ship.vy;
  const errMag = Math.hypot(errX, errY);
  if (errMag < 20) return out;
  const desired = Math.atan2(errY, errX);
  const diff = wrapAngle(desired - ship.angle);
  out.turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  out.thrust = Math.abs(diff) < 0.6;
  return out;
}

// Run the autopilot for one staged scene. Returns the world plus a short
// report of what the run reached, so the sim and the browser agree.
export function stageShot(name, seed = 7) {
  const world = createWorld(seed);
  const dt = 1 / 60;
  let steps = 0;

  if (name === 'start') {
    // Title ambience: six seconds of drifting starfield, no play.
    world.screen = SCREEN_TITLE;
    for (let i = 0; i < 360; i++) {
      step(world, dt, { thrust: false, brake: false, turn: 0 });
      steps++;
    }
    return { world, screen: SCREEN_TITLE, steps, elapsed: world.elapsed };
  }

  world.screen = SCREEN_PLAY;
  world.elapsed = 0;
  world.timeLeft = GAME.windowSeconds;

  if (name === 'play') {
    // Thirty-four seconds into a survey: mid-flight, scanning in progress.
    const targetSteps = Math.round(34 * 60);
    for (let i = 0; i < targetSteps && !world.over; i++) {
      step(world, dt, autopilotInput(world));
      steps++;
    }
    return { world, screen: SCREEN_PLAY, steps, elapsed: world.elapsed };
  }

  if (name === 'discovery') {
    // Fly until the first artifact is secured, then freeze on the moment.
    for (let i = 0; i < 60 * GAME.windowSeconds && !world.over; i++) {
      const ev = step(world, dt, autopilotInput(world));
      steps++;
      if (ev & EV_ARTIFACT) break;
    }
    // Let the discovery slam finish its ease-in so the frozen frame shows
    // "ARTIFACT FOUND" at full size instead of mid-scale (scale is 0 at t=0).
    if (world.slam) world.slam.t = 0.5;
    return { world, screen: SCREEN_PLAY, steps, elapsed: world.elapsed };
  }

  // end: fly the whole survey to its conclusion, win or lose.
  for (let i = 0; i < 60 * GAME.windowSeconds && !world.over; i++) {
    const ev = step(world, dt, autopilotInput(world));
    steps++;
    if (ev & EV_WIN) break;
    if (world.over) break;
  }
  world.screen = SCREEN_OVER;
  return { world, screen: SCREEN_OVER, steps, elapsed: world.elapsed };
}

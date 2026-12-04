// Starfall Survey — the rules and the state. No drawing, no browser APIs:
// createWorld builds a Reach, step(dt, input) advances it one tick and
// returns a bit-flag of what happened, so a headless sim and the live game
// run exactly the same code.
//
// Event flags returned by step():
export const EV_NONE = 0;
export const EV_SCANNED = 1 << 0; // a planet finished its 4s survey
export const EV_DISCOVERED = 1 << 1; // scanning revealed a hidden site
export const EV_ARTIFACT = 1 << 2; // an artifact was picked up
export const EV_HIT = 1 << 3; // hull took damage
export const EV_PICKUP = 1 << 4; // ore rock or fuel cell collected
export const EV_REFUEL = 1 << 5; // fuel flowing at HELIOS GATE
export const EV_WIN = 1 << 6; // all 8 worlds surveyed
export const EV_LOSE = 1 << 7; // hull gone, or the window closed short of 8

import { GAME, PLANETS, SITES, BELTS, SCREEN_TITLE, SCREEN_PLAY } from './config.js';
import { createRandom } from './random.js';

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

export function createWorld(seed = 7) {
  const rng = createRandom(seed);
  const planets = PLANETS.map((def) => {
    const angle = rng.range(0, TAU);
    return {
      name: def.name,
      orbit: def.orbit,
      blurb: def.blurb,
      angle,
      x: Math.cos(angle) * def.orbit,
      y: Math.sin(angle) * def.orbit,
      // Survey value 100-240, plus ore*2 + data*3 when the scan lands.
      value: 100 + Math.floor(rng.range(0, 141)),
      ore: 25 + Math.floor(rng.range(0, 31)),
      data: 20 + Math.floor(rng.range(0, 36)),
      scanned: false,
      progress: 0,
      // Visual variety, seeded so every seed looks different but stable.
      hue: rng.range(0, 360),
      ringed: rng.chance(0.375),
      bands: 3 + Math.floor(rng.range(0, 4)),
    };
  });
  const byName = new Map(planets.map((p) => [p.name, p]));

  const sites = SITES.map((def) => {
    const home = byName.get(def.fromPlanet);
    return {
      name: def.name,
      fromPlanet: def.fromPlanet,
      artifact: def.artifact,
      effect: def.effect,
      x: home.x + def.offset.x,
      y: home.y + def.offset.y,
      revealed: false,
      collected: false,
    };
  });

  const asteroids = [];
  for (const belt of BELTS) {
    for (let i = 0; i < belt.count; i++) {
      const a = rng.range(0, TAU);
      const r = rng.range(belt.inner, belt.outer);
      const big = rng.chance(0.3);
      asteroids.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        radius: big ? rng.range(18, 30) : rng.range(6, 12),
        big,
        // Small rocks are ore (65%) or a fuel cell (35%).
        kind: big ? 'rock' : rng.chance(0.35) ? 'fuel' : 'ore',
        spin: rng.range(-0.6, 0.6),
        rot: rng.range(0, TAU),
        taken: false,
      });
    }
  }

  // Backdrop: fixed stars and soft nebula blobs, seeded once per world.
  const stars = [];
  for (let i = 0; i < 240; i++) {
    const a = rng.range(0, TAU);
    const r = rng.range(150, 2700);
    stars.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      size: rng.range(0.6, 2.2),
      twinkle: rng.range(0, TAU),
    });
  }
  const nebulae = [];
  const nebCols = ['#7b5cff', '#c94fd6', '#39c5d8', '#f2b13c'];
  for (let i = 0; i < 14; i++) {
    const a = rng.range(0, TAU);
    const r = rng.range(300, 2400);
    nebulae.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      radius: rng.range(220, 520),
      color: nebCols[i % nebCols.length],
      alpha: rng.range(0.05, 0.11),
    });
  }

  return {
    seed,
    screen: SCREEN_TITLE,
    elapsed: 0, // survey clock; also the title ambience clock while on title
    timeLeft: GAME.windowSeconds,
    score: 0,
    ore: 0,
    data: 0,
    fuel: GAME.fuelStart,
    hull: GAME.hullMax,
    scannedCount: 0,
    artifacts: [],
    won: false,
    lost: false,
    over: false,
    overReason: '',
    invuln: 0,
    slam: null, // { text, sub, t, dur } — set on discoveries, read by render
    log: ['KESTREL away. Survey window open: 300s.', 'Scan 8 worlds before the window closes.'],
    nav: null, // { x, y } click-set navigation target
    ship: {
      x: GAME.shipStart.x,
      y: GAME.shipStart.y,
      angle: GAME.shipStart.angle,
      vx: 0,
      vy: 0,
      thrusting: false,
      braking: false,
    },
    planets,
    sites,
    asteroids,
    stars,
    nebulae,
    stationAngle: 0, // the station ring spins; advanced by step()
  };
}

export function resetWorld(world, seed = world.seed) {
  const fresh = createWorld(seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  return world;
}

export function scanRangeOf(world) {
  return GAME.scanRange + (world.artifacts.includes('LONG-RANGE SCANNER') ? GAME.scannerBonus : 0);
}

export function nearestUnscanned(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    if (p.scanned) continue;
    const d = dist(world.ship.x, world.ship.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function pushLog(world, line) {
  world.log.push(line);
  if (world.log.length > 8) world.log.splice(0, world.log.length - 8);
}

function setSlam(world, text, sub) {
  world.slam = { text, sub: sub || '', t: 0, dur: 2.4 };
}

function applyArtifact(world, site) {
  world.artifacts.push(site.artifact);
  world.score += GAME.artifactScore;
  if (site.artifact === 'REINFORCED HULL') {
    world.hull = Math.min(GAME.hullMax, world.hull + GAME.hullBonus);
  }
  setSlam(world, 'ARTIFACT FOUND', `${site.artifact} — ${site.effect}`);
  pushLog(world, `Artifact secured: ${site.artifact} (${site.effect}).`);
}

export function step(world, dt, input) {
  let events = EV_NONE;
  const ship = world.ship;
  const burnMul = world.artifacts.includes('EFFICIENT THRUSTERS') ? GAME.thrusterSaving : 1;

  // Ambient clock runs on the title screen too (starfield drift, station
  // spin) and during play; it freezes while paused or after the survey ends,
  // so the 300s window is play time only.
  if (world.screen === SCREEN_TITLE || world.screen === SCREEN_PLAY) {
    world.elapsed += dt;
  }
  world.stationAngle += dt * 0.25;
  if (world.slam) {
    world.slam.t += dt;
    if (world.slam.t >= world.slam.dur) world.slam = null;
  }
  if (world.invuln > 0) world.invuln -= dt;
  if (world.screen !== SCREEN_PLAY || world.over) {
    return events;
  }

  // --- steering ---------------------------------------------------------
  const turn = input && input.turn ? input.turn : 0;
  ship.angle += turn * GAME.turnRate * dt;
  ship.thrusting = !!(input && input.thrust) && world.fuel > 0;
  ship.braking = !!(input && input.brake);
  if (ship.thrusting) {
    ship.vx += Math.cos(ship.angle) * GAME.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * GAME.thrustAccel * dt;
    world.fuel = Math.max(0, world.fuel - GAME.thrustBurn * burnMul * dt);
  }
  if (ship.braking) {
    const damp = Math.max(0, 1 - GAME.brakeDrag * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    if (Math.hypot(ship.vx, ship.vy) > 1) {
      world.fuel = Math.max(0, world.fuel - GAME.brakeBurn * dt);
    }
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > GAME.maxSpeed) {
    ship.vx = (ship.vx / speed) * GAME.maxSpeed;
    ship.vy = (ship.vy / speed) * GAME.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // --- the star's corona -------------------------------------------------
  const starD = Math.hypot(ship.x, ship.y);
  if (starD < GAME.coronaRadius) {
    world.hull -= GAME.coronaDps * dt;
    events |= EV_HIT;
    if (world.invuln <= 0) {
      pushLog(world, 'Warning: corona heat is eating the hull.');
      world.invuln = 1;
    }
  }

  // --- asteroids ---------------------------------------------------------
  for (const rock of world.asteroids) {
    if (rock.taken) continue;
    rock.rot += rock.spin * dt;
    const d = dist(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + 14) {
      if (rock.big) {
        if (world.invuln <= 0) {
          world.hull -= GAME.asteroidDamage;
          world.invuln = GAME.invulnSeconds;
          // Knockback away from the rock.
          const ka = angleTo(rock.x, rock.y, ship.x, ship.y);
          ship.vx += Math.cos(ka) * 160;
          ship.vy += Math.sin(ka) * 160;
          events |= EV_HIT;
          pushLog(world, 'Hull strike! Big asteroid impact (-10).');
        }
      } else if (rock.kind === 'ore') {
        rock.taken = true;
        world.ore += GAME.oreRockOre;
        world.score += GAME.oreRockScore;
        events |= EV_PICKUP;
        pushLog(world, `Ore mined +${GAME.oreRockOre}.`);
      } else {
        rock.taken = true;
        world.fuel = Math.min(GAME.fuelMax, world.fuel + GAME.fuelCellFuel);
        world.score += GAME.oreRockScore;
        events |= EV_PICKUP;
        pushLog(world, `Fuel cell recovered +${GAME.fuelCellFuel}.`);
      }
    }
  }

  // --- HELIOS GATE refuel ------------------------------------------------
  const stationD = dist(ship.x, ship.y, GAME.stationPos.x, GAME.stationPos.y);
  if (stationD < GAME.stationRadius && world.fuel < GAME.fuelMax) {
    world.fuel = Math.min(GAME.fuelMax, world.fuel + GAME.refuelRate * dt);
    events |= EV_REFUEL;
  }

  // --- hidden sites / artifacts ------------------------------------------
  for (const site of world.sites) {
    if (!site.revealed || site.collected) continue;
    if (dist(ship.x, ship.y, site.x, site.y) < GAME.sitePickupRadius) {
      site.collected = true;
      events |= EV_ARTIFACT;
      applyArtifact(world, site);
    }
  }

  // --- planet scanning -----------------------------------------------------
  const range = scanRangeOf(world);
  for (const planet of world.planets) {
    if (planet.scanned) continue;
    const d = dist(ship.x, ship.y, planet.x, planet.y);
    if (d < range) {
      planet.progress += dt;
      if (planet.progress >= GAME.scanSeconds) {
        planet.scanned = true;
        planet.progress = GAME.scanSeconds;
        world.scannedCount += 1;
        const award = planet.value + planet.ore * 2 + planet.data * 3;
        world.score += award;
        world.ore += planet.ore;
        world.data += planet.data;
        events |= EV_SCANNED;
        setSlam(world, `${planet.name} SURVEYED`, `+${award} — ${planet.blurb}`);
        pushLog(world, `${planet.name} surveyed +${award} (ore ${planet.ore}, data ${planet.data}).`);
        // Scanning a named planet reveals its hidden site.
        for (const site of world.sites) {
          if (site.fromPlanet === planet.name && !site.revealed) {
            site.revealed = true;
            events |= EV_DISCOVERED;
            pushLog(world, `Anomaly detected: ${site.name} — investigate it.`);
          }
        }
        if (world.scannedCount === 8) {
          world.won = true;
          world.over = true;
          world.overReason = 'SURVEY COMPLETE';
          events |= EV_WIN;
          setSlam(world, 'SURVEY COMPLETE', 'All 8 worlds charted. The Reach is yours.');
          pushLog(world, 'Survey complete — all 8 worlds charted.');
        }
      }
    } else if (planet.progress > 0) {
      planet.progress = Math.max(0, planet.progress - dt * 0.5);
    }
  }

  // --- losing ---------------------------------------------------------------
  if (!world.over) {
    if (world.hull <= 0) {
      world.hull = 0;
      world.lost = true;
      world.over = true;
      world.overReason = 'KESTREL LOST';
      events |= EV_LOSE;
      pushLog(world, 'Hull failure. Kestrel is lost.');
    } else if (world.elapsed >= GAME.windowSeconds) {
      world.lost = true;
      world.over = true;
      world.overReason = 'WINDOW CLOSED';
      events |= EV_LOSE;
      pushLog(world, 'Survey window closed — worlds left uncharted.');
    }
  }
  world.timeLeft = Math.max(0, GAME.windowSeconds - world.elapsed);
  return events;
}

// Helpers the autopilot and the renderer share.
export { dist, angleTo, wrapAngle };

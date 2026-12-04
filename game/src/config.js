// Starfall Survey — configuration.
// Every balance number, planet, site, belt and colour lives here so the
// rules in world.js never carry a magic number of their own.
//
// Palette (UI UX Pro Max pick: deep-space "Nebula Survey" — a near-black
// violet field, warm gold for value, cool teal for systems, magenta nebulae):
//   background #04050a -> #0a0d1a, gold #f2b13c, teal #39c5d8,
//   warm star #fff8e0. Titles in system-ui, HUD and log in ui-monospace.

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

export const GAME = {
  windowSeconds: 300,
  fuelMax: 150,
  fuelStart: 150,
  thrustBurn: 1.5, // fuel per second while thrusting
  brakeBurn: 1.0, // fuel per second while braking
  refuelRate: 30, // fuel per second inside the station ring
  hullMax: 100,
  thrustAccel: 260,
  turnRate: 3.4, // radians per second
  maxSpeed: 420,
  brakeDrag: 3.0, // velocity damping per second while braking
  scanSeconds: 4,
  scanRange: 150, // base scan radius around a planet
  scannerBonus: 60, // LONG-RANGE SCANNER adds this to scan range
  thrusterSaving: 0.8, // EFFICIENT THRUSTERS multiply fuel burn by this
  hullBonus: 40, // REINFORCED HULL heals this much on pickup
  asteroidDamage: 10,
  invulnSeconds: 2,
  coronaRadius: 260, // star heat radius
  coronaDps: 14,
  starRadius: 120,
  stationPos: { x: 0, y: -340 },
  stationRadius: 130, // refuel ring
  sitePickupRadius: 70,
  oreRockScore: 5,
  oreRockOre: 5,
  fuelCellFuel: 25,
  discoveryScore: 150,
  artifactScore: 250,
  shipStart: { x: 0, y: 620, angle: -Math.PI / 2 },
  minimapSpan: 4600, // the Reach spans roughly -2300..2300 on the minimap
};

// Balance notes (why these numbers, for the next tuner): the 300s window is
// generous on purpose — a clean autopilot finishes near 72s, so a human
// player has room to wander, mine and detour to artifacts. Fuel 150 with
// 1.5/s burn means ~100s of continuous thrust, but coasting is free, so the
// real fuel decision is when to burn at full speed versus when to drift.
// Scan range 150 against planet radii near 40 keeps the hold inside the
// ring readable without feeling fiddly.

// Planets of the Veridian Reach. Angles are seeded at world creation, so
// every seed lays the same eight worlds out on different bearings.
export const PLANETS = [
  { name: 'THESIA', orbit: 520, blurb: 'A tide-locked ember world, its dawn side forever burning.' },
  { name: 'VELMORA', orbit: 820, blurb: 'Ocean swells under a thin green sky; something sings below.' },
  { name: 'KORRATH', orbit: 1120, blurb: 'A rust-red forge world, its canyons full of old machine light.' },
  { name: 'LYSSARA', orbit: 1420, blurb: 'Pale ice plains hide warm seas — and a door that should not open.' },
  { name: 'DRAKHAR', orbit: 1720, blurb: 'Storm-wrapped giant; lightning walks its cloud decks at night.' },
  { name: 'NYX PRIME', orbit: 1920, blurb: 'A dark jewel world. Its night side glitters like a circuit board.' },
  { name: 'SOLENNE', orbit: 2060, blurb: 'Golden deserts, glass dunes, and a wind that never stops.' },
  { name: 'THE HOLLOW', orbit: 1980, blurb: 'A cracked world with a hollow heart. Survey teams never came back.' },
];

// Hidden sites. Each is revealed by scanning its source planet and holds
// one artifact that changes how the rest of the survey plays.
export const SITES = [
  {
    name: 'DERELICT STATION',
    fromPlanet: 'LYSSARA',
    artifact: 'EFFICIENT THRUSTERS',
    effect: 'Fuel burn -20%',
    offset: { x: 300, y: 140 },
  },
  {
    name: 'ANCIENT BEACON',
    fromPlanet: 'NYX PRIME',
    artifact: 'LONG-RANGE SCANNER',
    effect: 'Scan range +60',
    offset: { x: -260, y: 300 },
  },
  {
    name: 'CRASHED PROBE',
    fromPlanet: 'KORRATH',
    artifact: 'REINFORCED HULL',
    effect: 'Hull +40 on pickup',
    offset: { x: 240, y: -260 },
  },
];

// Asteroid belts: two rings of rock between the inner and outer worlds.
export const BELTS = [
  { inner: 950, outer: 1280, count: 30 },
  { inner: 1800, outer: 2120, count: 34 },
];

export const PALETTE = {
  bgTop: '#04050a',
  bgBottom: '#0a0d1a',
  gold: '#f2b13c',
  goldSoft: '#d99a2b',
  teal: '#39c5d8',
  tealSoft: '#1e7f92',
  magenta: '#c94fd6',
  violet: '#7b5cff',
  starWarm: '#fff8e0',
  white: '#f4f6ff',
  dim: '#8b93b8',
  danger: '#ff5a5a',
  panel: 'rgba(6, 10, 24, 0.78)',
  panelEdge: 'rgba(57, 197, 216, 0.45)',
};

export const FONTS = {
  title: '700 64px system-ui, -apple-system, "Segoe UI", sans-serif',
  subtitle: '600 20px system-ui, -apple-system, "Segoe UI", sans-serif',
  hud: '600 15px ui-monospace, "SF Mono", Menlo, Consolas, monospace',
  hudSmall: '500 12px ui-monospace, "SF Mono", Menlo, Consolas, monospace',
  log: '500 13px ui-monospace, "SF Mono", Menlo, Consolas, monospace',
  slam: '800 44px system-ui, -apple-system, "Segoe UI", sans-serif',
  body: '500 16px system-ui, -apple-system, "Segoe UI", sans-serif',
};

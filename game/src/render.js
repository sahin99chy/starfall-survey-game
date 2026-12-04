// Starfall Survey — the canvas renderer.
// One job: turn a world into a frame. Background, star, planets, station,
// sites, rocks, ship, nav line, HUD, log, minimap, slam text and the four
// screens. Premium touches adapted natively (no libraries in the game):
// a Magic-UI-style animated gradient title, border-beam panel edges whose
// dash offset drifts with time, and Motion-style easeOutBack slam text.

import { GAME, PALETTE, FONTS, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './config.js';
import { scanRangeOf } from './world.js';

const W = 1280;
const H = 720;

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = t - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

// A panel with a softly glowing edge and a travelling "border beam": a
// bright dash that drifts around the frame, Magic-UI style.
function panel(ctx, x, y, w, h, t, beamColor) {
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  // Border beam: one bright segment travelling the outline.
  ctx.strokeStyle = beamColor || PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.setLineDash([26, 2 * (w + h) - 26]);
  ctx.lineDashOffset = -((t * 60) % (2 * (w + h)));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h, 5);
  ctx.fill();
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = PALETTE.white;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2);
  ctx.restore();
}

function drawBackground(ctx, world, camX, camY, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PALETTE.bgTop);
  g.addColorStop(1, PALETTE.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Nebulae drift at 0.3 parallax; planets and the ship sit on top.
  for (const n of world.nebulae) {
    const sx = n.x - camX * 0.3 + W / 2;
    const sy = n.y - camY * 0.3 + H / 2;
    if (sx < -n.radius || sx > W + n.radius || sy < -n.radius || sy > H + n.radius) continue;
    const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.radius);
    rg.addColorStop(0, n.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = n.alpha;
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(sx, sy, n.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const s of world.stars) {
    const sx = s.x - camX * 0.5 + W / 2;
    const sy = s.y - camY * 0.5 + H / 2;
    if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * 1.4 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = PALETTE.starWarm;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, camX, camY, t) {
  const sx = 0 - camX + W / 2;
  const sy = 0 - camY + H / 2;
  if (sx < -400 || sx > W + 400 || sy < -400 || sy > H + 400) return;
  const pulse = 1 + 0.02 * Math.sin(t * 0.8);
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, GAME.coronaRadius * pulse);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.85)');
  glow.addColorStop(0.45, 'rgba(255, 140, 60, 0.28)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, GAME.coronaRadius * pulse, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(sx, sy, 0, sx, sy, GAME.starRadius);
  core.addColorStop(0, '#fffbe8');
  core.addColorStop(0.6, '#ffd76e');
  core.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, GAME.starRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = '#ffd76e';
  ctx.textAlign = 'center';
  ctx.fillText('VERIDIAN STAR — CORONA BURNS', sx, sy + GAME.starRadius + 18);
}

function drawPlanets(ctx, world, camX, camY, t) {
  for (const p of world.planets) {
    const sx = p.x - camX + W / 2;
    const sy = p.y - camY + H / 2;
    if (sx < -260 || sx > W + 260 || sy < -260 || sy > H + 260) continue;
    const r = 34 + (p.orbit % 37);
    // Orbit ring, faint, so the map reads as a system.
    ctx.strokeStyle = 'rgba(139, 147, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0 - camX + W / 2, 0 - camY + H / 2, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
    // Body: hue-shifted sphere with bands and a terminator shadow.
    const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
    body.addColorStop(0, `hsl(${p.hue} 65% 68%)`);
    body.addColorStop(0.7, `hsl(${p.hue} 60% 42%)`);
    body.addColorStop(1, `hsl(${p.hue} 65% 22%)`);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    for (let i = 0; i < p.bands; i++) {
      const by = sy - r + ((i + 1) * 2 * r) / (p.bands + 1);
      ctx.beginPath();
      ctx.moveTo(sx - r, by);
      ctx.quadraticCurveTo(sx, by + 6, sx + r, by);
      ctx.stroke();
    }
    ctx.restore();
    if (p.ringed) {
      ctx.strokeStyle = 'rgba(242, 177, 60, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(sx, sy, r * 1.7, r * 0.42, -0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Scan ring while a survey is in progress.
    if (p.progress > 0 && !p.scanned) {
      const frac = p.progress / GAME.scanSeconds;
      ctx.strokeStyle = PALETTE.teal;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
      ctx.font = FONTS.hudSmall;
      ctx.fillStyle = PALETTE.teal;
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${Math.floor(frac * 100)}%`, sx, sy - r - 22);
    }
    // Name + surveyed tick.
    ctx.font = FONTS.hud;
    ctx.textAlign = 'center';
    ctx.fillStyle = p.scanned ? PALETTE.gold : PALETTE.white;
    ctx.fillText(p.scanned ? `✓ ${p.name}` : p.name, sx, sy + r + 20);
  }
}

function drawStation(ctx, world, camX, camY) {
  const sx = GAME.stationPos.x - camX + W / 2;
  const sy = GAME.stationPos.y - camY + H / 2;
  if (sx < -200 || sx > W + 200 || sy < -200 || sy > H + 200) return;
  ctx.strokeStyle = 'rgba(57, 197, 216, 0.35)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(sx, sy, GAME.stationRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(world.stationAngle);
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(0, 0, 34, Math.PI * 1.5, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-world.stationAngle);
  ctx.fillStyle = PALETTE.white;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = FONTS.hud;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.teal;
  ctx.fillText('HELIOS GATE — REFUEL', sx, sy + 58);
}

function drawSites(ctx, world, camX, camY, t) {
  for (const site of world.sites) {
    if (!site.revealed || site.collected) continue;
    const sx = site.x - camX + W / 2;
    const sy = site.y - camY + H / 2;
    if (sx < -120 || sx > W + 120 || sy < -120 || sy > H + 120) continue;
    const pulse = 1 + 0.18 * Math.sin(t * 3);
    ctx.strokeStyle = PALETTE.magenta;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 26 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.magenta;
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = FONTS.hudSmall;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f0a8f5';
    ctx.fillText(`◆ ${site.name}`, sx, sy - 36);
  }
}

function drawAsteroids(ctx, world, camX, camY) {
  for (const rock of world.asteroids) {
    if (rock.taken) continue;
    const sx = rock.x - camX + W / 2;
    const sy = rock.y - camY + H / 2;
    if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.rot);
    ctx.fillStyle = rock.big ? '#6b6f85' : rock.kind === 'fuel' ? '#3f9db0' : '#8a6a3f';
    ctx.strokeStyle = rock.big ? '#9aa0b8' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = rock.radius * (0.8 + 0.2 * Math.sin(i * 2.7 + rock.rot));
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (!rock.big) {
      ctx.font = FONTS.hudSmall;
      ctx.textAlign = 'center';
      ctx.fillStyle = rock.kind === 'fuel' ? '#9fe8f5' : '#ffd98a';
      ctx.fillText(rock.kind === 'fuel' ? 'FUEL' : 'ORE', sx, sy - rock.radius - 6);
    }
  }
}

function drawShip(ctx, world, camX, camY, t) {
  const ship = world.ship;
  const sx = ship.x - camX + W / 2;
  const sy = ship.y - camY + H / 2;
  ctx.save();
  ctx.translate(sx, sy);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 12;
    const fg = ctx.createLinearGradient(0, 0, -26 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = fg;
    ctx.rotate(ship.angle);
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-26 - flick, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-ship.angle);
  }
  ctx.rotate(ship.angle);
  // Hull: white dart with a gold stripe, blinking when invulnerable.
  const blink = world.invuln > 0 && Math.floor(t * 10) % 2 === 0;
  ctx.globalAlpha = blink ? 0.45 : 1;
  ctx.fillStyle = '#f4f6ff';
  ctx.strokeStyle = '#c8cede';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-14, -11);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-14, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(-2, -2.5, 14, 5);
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.arc(4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Nav line: dashed gold to the click target, with distance.
  if (world.nav) {
    const nx = world.nav.x - camX + W / 2;
    const ny = world.nav.y - camY + H / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(242, 177, 60, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(nx, ny);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(nx, ny, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'left';
    const d = Math.hypot(world.nav.x - ship.x, world.nav.y - ship.y);
    ctx.fillText(`${Math.round(d)} km`, nx + 14, ny + 4);
    ctx.restore();
  }
}

function drawHud(ctx, world, t) {
  panel(ctx, 16, 14, 300, 92, t, PALETTE.teal);
  ctx.font = FONTS.hud;
  ctx.fillStyle = PALETTE.white;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('KESTREL', 30, 38);
  bar(ctx, 30, 48, 272, 16, world.fuel / GAME.fuelMax, '#f2b13c', 'FUEL', `${Math.round(world.fuel)}`);
  bar(ctx, 30, 70, 272, 16, world.hull / GAME.hullMax, world.hull < 30 ? '#ff5a5a' : '#39c5d8', 'HULL', `${Math.round(world.hull)}`);

  // Centre: clock and score.
  panel(ctx, W / 2 - 150, 14, 300, 62, t, PALETTE.gold);
  ctx.textAlign = 'center';
  ctx.font = FONTS.hud;
  ctx.fillStyle = world.timeLeft < 60 ? '#ff5a5a' : PALETTE.white;
  const mm = Math.floor(world.timeLeft / 60);
  const ss = Math.floor(world.timeLeft % 60).toString().padStart(2, '0');
  ctx.fillText(`T-${mm}:${ss}`, W / 2, 40);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 20px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`SCORE ${world.score}`, W / 2, 64);

  // Right: survey progress, ore/data/artifacts.
  panel(ctx, W - 316, 14, 300, 92, t, PALETTE.magenta);
  ctx.textAlign = 'left';
  ctx.font = FONTS.hud;
  ctx.fillStyle = PALETTE.white;
  ctx.fillText(`WORLDS ${world.scannedCount}/8`, W - 302, 38);
  ctx.fillText(`ORE ${world.ore}   DATA ${world.data}`, W - 302, 62);
  ctx.fillStyle = world.artifacts.length ? PALETTE.magenta : PALETTE.dim;
  ctx.fillText(`ARTIFACTS ${world.artifacts.length}/3`, W - 302, 86);

  // Survey dots: one per world, gold when charted.
  const dotY = 118;
  for (let i = 0; i < 8; i++) {
    const cx = W / 2 - 84 + i * 24;
    ctx.beginPath();
    ctx.arc(cx, dotY, 7, 0, Math.PI * 2);
    ctx.fillStyle = world.planets[i] && world.planets[i].scanned ? PALETTE.gold : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawLog(ctx, world, t) {
  const lines = world.log.slice(-6);
  panel(ctx, 16, H - 26 - lines.length * 20 - 18, 430, lines.length * 20 + 30, t, PALETTE.teal);
  ctx.font = FONTS.log;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.white;
  lines.forEach((line, i) => {
    const shown = line.length > 52 ? line.slice(0, 49) + '...' : line;
    ctx.globalAlpha = 0.55 + 0.45 * ((i + 1) / lines.length);
    ctx.fillText(shown, 30, H - 26 - (lines.length - 1 - i) * 20);
  });
  ctx.globalAlpha = 1;
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('— SURVEY LOG', 30, H - 26 - lines.length * 20 - 4);
}

function drawMinimap(ctx, world) {
  const size = 168;
  const x0 = W - size - 16;
  const y0 = H - size - 16;
  const scale = size / GAME.minimapSpan; // the Reach spans roughly -2300..2300
  const toMap = (x, y) => [x0 + size / 2 + x * scale, y0 + size / 2 + y * scale];
  panel(ctx, x0 - 6, y0 - 6, size + 12, size + 12, 0, PALETTE.teal);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, size, size);
  ctx.clip();
  ctx.fillStyle = 'rgba(4, 5, 10, 0.6)';
  ctx.fillRect(x0, y0, size, size);
  const [stx, sty] = toMap(0, 0);
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath();
  ctx.arc(stx, sty, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const p of world.planets) {
    const [px, py] = toMap(p.x, p.y);
    ctx.fillStyle = p.scanned ? PALETTE.gold : '#9fb4d8';
    ctx.beginPath();
    ctx.arc(px, py, p.scanned ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const [hx, hy] = toMap(GAME.stationPos.x, GAME.stationPos.y);
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(hx - 4, hy - 4, 8, 8);
  for (const site of world.sites) {
    if (!site.revealed || site.collected) continue;
    const [sx, sy] = toMap(site.x, site.y);
    ctx.fillStyle = PALETTE.magenta;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (world.nav) {
    const [nx, ny] = toMap(world.nav.x, world.nav.y);
    ctx.strokeStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(nx, ny, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  const [shx, shy] = toMap(world.ship.x, world.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shx, shy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = PALETTE.dim;
  ctx.textAlign = 'left';
  ctx.fillText('VERIDIAN REACH', x0, y0 - 10);
}

function drawSlam(ctx, world) {
  if (!world.slam) return;
  const s = world.slam;
  const prog = Math.min(1, s.t / 0.45);
  const scale = easeOutBack(prog);
  const fade = s.t > s.dur - 0.6 ? Math.max(0, (s.dur - s.t) / 0.6) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(W / 2, H * 0.32);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.font = FONTS.slam;
  ctx.fillStyle = PALETTE.gold;
  ctx.shadowColor = 'rgba(242, 177, 60, 0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText(s.text, 0, 0);
  ctx.shadowBlur = 0;
  if (s.sub) {
    ctx.font = FONTS.body;
    ctx.fillStyle = PALETTE.white;
    ctx.fillText(s.sub, 0, 32);
  }
  ctx.restore();
}

function drawTitle(ctx, world, t) {
  ctx.fillStyle = 'rgba(4, 5, 10, 0.55)';
  ctx.fillRect(0, 0, W, H);
  // Animated gradient title, Magic-UI style: gold sweeps into teal.
  const hue = (t * 24) % 360;
  const grad = ctx.createLinearGradient(W / 2 - 320, 0, W / 2 + 320, 0);
  grad.addColorStop(0, '#f2b13c');
  grad.addColorStop(0.5, `hsl(${hue} 70% 65%)`);
  grad.addColorStop(1, '#39c5d8');
  ctx.textAlign = 'center';
  ctx.font = FONTS.title;
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(242, 177, 60, 0.5)';
  ctx.shadowBlur = 30;
  ctx.fillText('STARFALL SURVEY', W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.font = FONTS.subtitle;
  ctx.fillStyle = PALETTE.white;
  ctx.fillText('Chart the Veridian Reach — scan 8 worlds before the window closes.', W / 2, 252);
  panel(ctx, W / 2 - 260, 300, 520, 150, t, PALETTE.gold);
  ctx.font = FONTS.body;
  ctx.fillStyle = '#dfe6ff';
  ctx.fillText('W / ↑  thrust      A D / ← →  steer      S / ↓  brake', W / 2, 336);
  ctx.fillText('CLICK  set nav target      P  pause      M  mute', W / 2, 368);
  ctx.fillText('Fuel burns. The star burns hotter. Scan fast, fly smart.', W / 2, 400);
  ctx.fillText('3 hidden sites hold artifacts that change everything.', W / 2, 428);
  const blink = Math.floor(t * 1.6) % 2 === 0;
  if (blink) {
    ctx.font = FONTS.subtitle;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('— PRESS SPACE TO LAUNCH —', W / 2, 520);
  }
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('A 2D survey game in the Veridian Reach · seed ' + world.seed, W / 2, H - 24);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 5, 10, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = FONTS.title;
  ctx.fillStyle = PALETTE.white;
  ctx.fillText('PAUSED', W / 2, H / 2 - 20);
  ctx.font = FONTS.subtitle;
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Press P to resume', W / 2, H / 2 + 24);
}

function drawOver(ctx, world, t) {
  ctx.fillStyle = 'rgba(4, 5, 10, 0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, 150, 600, 330, t, world.won ? PALETTE.gold : PALETTE.danger);
  ctx.textAlign = 'center';
  ctx.font = FONTS.title;
  ctx.fillStyle = world.won ? PALETTE.gold : '#ff5a5a';
  ctx.fillText(world.overReason || 'SURVEY OVER', W / 2, 240);
  ctx.font = '700 34px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = PALETTE.white;
  ctx.fillText(`FINAL SCORE  ${world.score}`, W / 2, 300);
  ctx.font = FONTS.body;
  ctx.fillStyle = '#dfe6ff';
  ctx.fillText(`Worlds surveyed  ${world.scannedCount}/8      Artifacts  ${world.artifacts.length}/3`, W / 2, 340);
  ctx.fillText(`Ore ${world.ore}      Data ${world.data}      Time ${world.elapsed.toFixed(1)}s`, W / 2, 372);
  if (world.artifacts.length) {
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillText('Artifacts: ' + world.artifacts.join(' · '), W / 2, 404);
  }
  ctx.font = FONTS.subtitle;
  ctx.fillStyle = PALETTE.gold;
  const blink = Math.floor(t * 1.6) % 2 === 0;
  if (blink) ctx.fillText('— PRESS SPACE TO FLY AGAIN —', W / 2, 452);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(world, particles, t) {
      const camX = world.ship.x;
      const camY = world.ship.y;
      drawBackground(ctx, world, camX, camY, t);
      drawStar(ctx, camX, camY, t);
      drawPlanets(ctx, world, camX, camY, t);
      drawStation(ctx, world, camX, camY);
      drawSites(ctx, world, camX, camY, t);
      drawAsteroids(ctx, world, camX, camY);
      if (particles) particles.draw(ctx, camX - W / 2, camY - H / 2);
      drawShip(ctx, world, camX, camY, t);
      if (world.screen === SCREEN_PLAY || world.screen === SCREEN_PAUSED || world.screen === SCREEN_OVER) {
        drawHud(ctx, world, t);
        drawLog(ctx, world, t);
        drawMinimap(ctx, world);
        drawSlam(ctx, world);
      }
      if (world.screen === SCREEN_TITLE) drawTitle(ctx, world, t);
      if (world.screen === SCREEN_PAUSED) drawPaused(ctx);
      if (world.screen === SCREEN_OVER) drawOver(ctx, world, t);
    },
    width: W,
    height: H,
  };
}

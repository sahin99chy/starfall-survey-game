// Starfall Survey — pooled particles.
// One fixed pool, no allocation in the hot loop: thrust bursts, impact
// bursts, expanding scan pulses and drifting sparkles all share it.

export function createParticles(capacity = 420) {
  const pool = [];
  for (let i = 0; i < capacity; i++) {
    pool.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#fff', kind: 'dot', rot: 0 });
  }
  let cursor = 0;

  function spawn(kind, x, y, vx, vy, life, size, color) {
    for (let n = 0; n < capacity; n++) {
      cursor = (cursor + 1) % capacity;
      const p = pool[cursor];
      if (!p.alive) {
        p.alive = true;
        p.kind = kind;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = life;
        p.max = life;
        p.size = size;
        p.color = color;
        p.rot = 0;
        return p;
      }
    }
    return null;
  }

  return {
    // Hot exhaust behind the ship, opposite its nose.
    thrust(x, y, angle) {
      const back = angle + Math.PI;
      for (let i = 0; i < 3; i++) {
        const spread = (Math.random() - 0.5) * 0.7;
        const sp = 90 + Math.random() * 90;
        spawn('dot', x, y, Math.cos(back + spread) * sp, Math.sin(back + spread) * sp, 0.35 + Math.random() * 0.25, 2 + Math.random() * 2.5, Math.random() < 0.5 ? '#f2b13c' : '#ff7a3c');
      }
    },
    // Shards and sparks on an impact or a pickup.
    burst(x, y, color, count = 18) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 220;
        spawn('dot', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.4 + Math.random() * 0.5, 1.5 + Math.random() * 3, color);
      }
    },
    // An expanding ring: scan pulses and discovery shockwaves.
    pulse(x, y, color, maxSize = 170) {
      const p = spawn('ring', x, y, 0, 0, 0.9, maxSize, color);
      if (p) p.max = 0.9;
    },
    // Slow ambient sparkles drifting through the Reach.
    sparkle(x, y) {
      spawn('dot', x, y, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, 1.2 + Math.random(), 1 + Math.random() * 1.6, '#cfe9ff');
    },
    // A rising fountain of gold and teal for the survey-complete moment.
    celebrate(x, y) {
      for (let i = 0; i < 60; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
        const sp = 120 + Math.random() * 260;
        const color = ['#f2b13c', '#39c5d8', '#c94fd6', '#ffffff'][i % 4];
        spawn('dot', x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.9 + Math.random() * 0.9, 2 + Math.random() * 3, color);
      }
    },
    update(dt) {
      for (const p of pool) {
        if (!p.alive) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.alive = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - 1.6 * dt;
        p.vy *= 1 - 1.6 * dt;
      }
    },
    draw(ctx, camX, camY) {
      for (const p of pool) {
        if (!p.alive) continue;
        const a = Math.max(0, p.life / p.max);
        if (p.kind === 'ring') {
          const prog = 1 - a;
          ctx.beginPath();
          ctx.arc(p.x - camX, p.y - camY, 8 + prog * p.size, 0, Math.PI * 2);
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = a * 0.9;
          ctx.lineWidth = 3 * a + 1;
          ctx.stroke();
        } else {
          ctx.globalAlpha = a;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x - camX, p.y - camY, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
    count() {
      let n = 0;
      for (const p of pool) if (p.alive) n++;
      return n;
    },
  };
}

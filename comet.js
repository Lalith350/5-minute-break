// Comet Squadron: original low-poly rail shooter.
Arcade.register({
  id: 'comet',
  name: 'Comet Squadron',
  blurb: '3D space shooter. Blast drones and beat the boss.',
  help: 'Drag or use arrow keys to fly. Lasers fire by themselves.\nROLL (Space) deflects enemy shots. NOVA (B) clears the screen.\nFly through green rings to repair.',
  create(a) {
    const ROLL = { x: 365, y: 505, r: 34 }, NOVA = { x: 55, y: 505, r: 34 };
    let x = 0, y = 6, z = 0, shield = 100, novas = 2, roll = 0, cool = 0, safe = 0, fire = 0, flash = 0;
    let foes = [], shots = [], orbs = [], bits = [], boss = null, wave = 25, bossNo = 0, bossAt = 45, t = 0;
    let drag = null, held = {}, msg = 'Juniper: Drones ahead. Good luck, pilot!', msgT = 4;
    const rand = (lo, hi) => lo + Math.random() * (hi - lo);
    const stars = Array.from({ length: 70 }, () => [rand(0, a.W), rand(0, a.H), rand(1, 3)]);
    // Zones alternate every 60 seconds: open space, then a planet surface.
    const surface = () => Math.floor(t / 60) % 2 === 1;
    const say = s => { msg = s; msgT = 3.5; };
    const clamp = () => { x = Math.max(-12, Math.min(12, x)); y = Math.max(1.5, Math.min(14, y)); };

    function burst(p, color, n = 9) {
      for (let i = 0; i < n; i++) bits.push({ x: p.x, y: p.y, z: p.z, vx: rand(-9, 9), vy: rand(-9, 9), vz: rand(5, 28), life: .7, color });
    }
    function spawn() {
      const at = z + 130, cx = rand(-7, 7), cy = rand(4, 10), pick = Math.random();
      if (pick < .4) for (let i = -2; i <= 2; i++) foes.push({ type: 'drone', x: cx + i * 2.6, y: cy, z: at + Math.abs(i) * 4, hp: 1, r: 1.5, ph: i });
      else if (pick < .75) for (let i = 0; i < 5; i++) {
        if (surface()) foes.push(i % 2 ? { type: 'turret', x: rand(-11, 11), y: 1.5, z: at + i * 8, hp: 3, r: 2 } : { type: 'pillar', x: rand(-12, 12), y: 5, z: at + i * 8, hp: 99, r: 1.8 });
        else foes.push({ type: 'rock', x: rand(-11, 11), y: rand(2, 13), z: at + i * 8, hp: 2, r: rand(1.6, 2.6), ph: i });
      } else {
        foes.push({ type: 'ring', x: cx, y: cy, z: at, hp: 99, r: 3 });
        for (const s of [-6, 6]) foes.push({ type: 'gunner', x: cx + s, y: cy, z: at + 10, hp: 3, r: 1.8, ph: s });
      }
    }

    function damage(n) {
      if (safe > 0) return;
      shield -= n; safe = 1; a.beep(120, .3, 'sawtooth');
      if (shield <= 0) { shield = 100; safe = 3; a.add(-1000); a.pop(210, 250, 'Ship rebuilt -1000', '#ff6b6b'); say('Juniper: Fresh ship deployed. Get back in there!'); }
    }
    function kill(f) {
      f.dead = true; const p = { drone: 100, gunner: 250, turret: 200, rock: 75 }[f.type] || 0;
      a.add(p); a.pop(210, 180, '+' + p, '#ffd43b'); burst(f, f.type === 'rock' ? '#a99c8f' : '#ff922b'); a.beep(180, .15, 'square');
    }
    function hurtBoss(n) {
      boss.hp -= n; boss.hit = .1;
      if (boss.hp > 0) return;
      const p = 1500 * bossNo;
      a.add(p); a.pop(210, 180, 'Boss down! +' + p, '#ffd43b'); burst(boss, '#ff6b6b', 30); a.beep(900, .5);
      boss = null; orbs = []; bossAt = t + 50; novas = Math.min(3, novas + 1); say('Juniper: Brilliant flying! Nova restocked.');
    }
    function doRoll() { if (cool <= 0) { roll = .7; cool = 1.1; a.beep(600, .2, 'sine'); } }
    function doNova() {
      if (novas <= 0 || flash > 0) return;
      novas--; flash = .5; a.beep(70, .6, 'sawtooth'); orbs = [];
      foes.forEach(f => { if (f.hp < 99 && f.z < z + 100) kill(f); });
      if (boss) hurtBoss(8);
    }

    // Lasers bend toward whatever is roughly in front of the ship.
    function shoot() {
      const list = boss ? [boss, ...foes] : foes;
      let target = null, bd = 1e9;
      for (const f of list) if (!f.dead && f.hp < 99 && f.z > z + 6 && f.z < z + 90 && Math.hypot(f.x - x, f.y - y) < f.r + .8 && f.z < bd) { target = f; bd = f.z; }
      for (const s of [-1.3, 1.3]) {
        const tz = target ? target.z - z : 60, tx = target ? target.x : x, ty = target ? target.y : y, time = tz / 140;
        shots.push({ x: x + s, y, z: z + 1, vx: (tx - x - s) / time, vy: (ty - y) / time, life: .7 });
      }
      a.beep(980, .03, 'square');
    }

    return {
      get state() { return { boss, shield, bossNo, foes, x, y, z }; },
      key(k, down) {
        if (k.startsWith('Arrow') || ['w', 'a', 's', 'd'].includes(k)) held[k] = down;
        if (down && k === ' ') doRoll();
        if (down && k === 'b') doNova();
      },
      down(p) {
        if (Math.hypot(p.x - ROLL.x, p.y - ROLL.y) < ROLL.r + 8) return doRoll();
        if (Math.hypot(p.x - NOVA.x, p.y - NOVA.y) < NOVA.r + 8) return doNova();
        drag = p;
      },
      move(p) { if (drag && p.id === drag.id) { x += (p.x - drag.x) * .08; y -= (p.y - drag.y) * .06; drag = p; clamp(); } },
      up(p) { if (!p || p.id === drag?.id) drag = null; },
      release() { drag = null; held = {}; },
      update(dt) {
        t += dt; roll -= dt; cool -= dt; safe -= dt; fire -= dt; msgT -= dt; flash -= dt;
        const speed = 24 + 12 * (1 - a.left / 300);
        z += speed * dt;
        const on = (k, l) => held[k] || held[l] ? 1 : 0;
        x += (on('ArrowRight', 'd') - on('ArrowLeft', 'a')) * 15 * dt;
        y += (on('ArrowUp', 'w') - on('ArrowDown', 's')) * 12 * dt; clamp();
        if (fire <= 0) { fire = .16; shoot(); }

        if (!boss && t > bossAt) {
          bossNo++; boss = { type: 'boss', x: 0, y: 7, z: z + 120, hp: 30 + bossNo * 15, max: 30 + bossNo * 15, r: 2.2, gun: 3, hit: 0 };
          foes = []; say('Juniper: Big one incoming. Aim for the core!');
        }
        if (!boss && (wave -= speed * dt) <= 0) { wave = 48; spawn(); }
        if (boss) {
          boss.z = Math.max(z + 42, boss.z - 40 * dt); boss.x = Math.sin(t * .8) * 10; boss.y = 7 + Math.sin(t * 1.3) * 4.5; boss.hit -= dt;
          if ((boss.gun -= dt) <= 0) {
            boss.gun = Math.max(.7, 1.6 - bossNo * .2);
            for (const s of [-3, 3]) orbs.push({ x: boss.x + s, y: boss.y, z: boss.z, vx: (x - boss.x - s) / 1.1, vy: (y - boss.y) / 1.1, vz: speed - 42 / 1.1 });
          }
        }

        for (const s of shots) {
          const was = s.z;
          s.x += s.vx * dt; s.y += s.vy * dt; s.z += (140 + speed) * dt; s.life -= dt;
          const hit = f => !f.dead && f.z >= was - 2 && f.z <= s.z + 2 && Math.hypot(f.x - s.x, f.y - s.y) < f.r;
          if (boss && hit(boss)) { s.life = 0; hurtBoss(1); continue; }
          const f = foes.find(f => f.type !== 'ring' && hit(f));
          if (f) { s.life = 0; if (f.hp < 99 && --f.hp <= 0) kill(f); }
        }
        shots = shots.filter(s => s.life > 0);

        for (const f of foes) {
          const before = f.z - (z - speed * dt);
          if (f.type === 'drone') { f.z -= 10 * dt; f.x += Math.sin(t * 2 + f.ph) * 4 * dt; }
          if (f.type === 'gunner') { f.y += Math.sin(t * 2 + f.ph) * 3 * dt; }
          if ((f.type === 'gunner' || f.type === 'turret') && !f.fired && f.z - z < 60) {
            f.fired = true; orbs.push({ x: f.x, y: f.y, z: f.z, vx: (x - f.x) / 1.4, vy: (y - f.y) / 1.4, vz: speed - (f.z - z) / 1.4 });
          }
          if (f.dead || before < 0 || f.z > z) continue;
          f.dead = true;
          const d = Math.hypot(f.x - x, f.type === 'pillar' ? Math.max(0, y - 11) : f.y - y);
          if (f.type === 'ring') { if (d < f.r) { shield = Math.min(100, shield + 25); a.add(150); a.pop(210, 250, 'Repaired +150', '#69db7c'); a.beep(1000, .2); } }
          else if (d < f.r + .8) { damage(25); burst(f, '#ff6b6b'); }
        }
        foes = foes.filter(f => !f.dead && f.z > z - 5);

        for (const o of orbs) {
          o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
          if (o.z - z < 1.2 && !o.done) {
            o.done = true;
            if (Math.hypot(o.x - x, o.y - y) < 1.8) { if (roll > 0) { a.add(50); a.pop(210, 250, 'Deflected +50', '#74c0fc'); } else damage(15); }
          }
        }
        orbs = orbs.filter(o => !o.done);
        for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt; }
        bits = bits.filter(b => b.life > 0 && b.z > z - 5);
      },
      draw(ctx) {
        const cam = { x: x * .8, y: y * .85 + 3, z: z - 11, yaw: 0, pitch: .12 };
        const flat = [], solid = [], land = surface();
        if (land) for (let i = Math.floor(z / 12) - 1; i < Math.floor(z / 12) + 15; i++)
          for (let j = -4; j < 4; j++) flat.push(Low.face([[j * 10, 0, i * 12], [j * 10 + 10, 0, i * 12], [j * 10 + 10, 0, i * 12 + 12], [j * 10, 0, i * 12 + 12]], (i + j) % 2 ? '#8b4a72' : '#9c5580'));
        const tri = (p, q, r, c) => solid.push(Low.face([p, q, r], c));
        for (const f of foes) {
          if (f.type === 'drone' || f.type === 'gunner') {
            const s = f.type === 'drone' ? 1 : 1.4, c = f.type === 'drone' ? '#ff6b6b' : '#cc5de8';
            const P = (i, j, k) => [f.x + i * s, f.y + j * s, f.z + k * s];
            tri(P(0, 0, -1.4), P(-1.8, 0, .8), P(0, .7, .5), c); tri(P(0, 0, -1.4), P(1.8, 0, .8), P(0, .7, .5), c);
            tri(P(0, 0, -1.4), P(-1.8, 0, .8), P(0, -.7, .5), '#862e9c'); tri(P(0, 0, -1.4), P(1.8, 0, .8), P(0, -.7, .5), '#862e9c');
            Low.box(solid, f.x, f.y - .25, f.z - 1.2 * s, .5, .5, .2, '#ffe066');
          } else if (f.type === 'rock') {
            const p = i => [f.x + [1, -1, 0, 0, 0, 0][i] * f.r, f.y + [0, 0, 1, -1, 0, 0][i] * f.r, f.z + [0, 0, 0, 0, 1, -1][i] * f.r];
            for (const s of [0, 1]) for (const u of [2, 3]) for (const v of [4, 5]) tri(p(s), p(u), p(v), '#8d7f73');
          } else if (f.type === 'turret') { Low.box(solid, f.x, 0, f.z, 3, 1.4, 3, '#495057'); Low.cone(solid, f.x, 1.4, f.z, 1.3, 1.8, '#ff922b', 6); }
          else if (f.type === 'pillar') Low.box(solid, f.x, 0, f.z, 2.4, 11, 2.4, '#5c3b6e', .5);
          else for (let i = 0; i < 10; i++) {
            const p = (j, r) => [f.x + Math.cos(j * Math.PI / 5) * r, f.y + Math.sin(j * Math.PI / 5) * r, f.z];
            solid.push(Low.face([p(i, 2.6), p(i + 1, 2.6), p(i + 1, 3.3), p(i, 3.3)], '#51cf66'));
          }
        }
        if (boss) {
          const c = boss.hit > 0 ? '#ffffff' : '#7048e8';
          Low.box(solid, boss.x, boss.y - 2, boss.z, 6, 4, 3, c);
          for (const s of [-1, 1]) { Low.box(solid, boss.x + s * 5.5, boss.y - .7, boss.z, 5, 1.4, 2, '#495057'); Low.cone(solid, boss.x + s * 7.5, boss.y + .7, boss.z, 1, 3, '#ff6b6b', 5); }
          Low.box(solid, boss.x, boss.y - .9, boss.z - 1.8, 1.8, 1.8, .4, '#ffe066');
        }
        for (const o of orbs) { Low.cone(solid, o.x, o.y, o.z, .7, .8, '#ff8787', 4); Low.cone(solid, o.x, o.y, o.z, .7, -.8, '#f03e3e', 4); }
        for (const s of shots) Low.box(solid, s.x, s.y - .1, s.z, .2, .2, 2.4, '#63e6be');
        for (const b of bits) tri([b.x, b.y, b.z], [b.x + .7, b.y + .2, b.z], [b.x + .2, b.y + .7, b.z], b.color);
        if (safe <= 0 || Math.floor(safe * 10) % 2) {
          const bank = roll > 0 ? (.7 - roll) / .7 * Math.PI * 2 : (held.ArrowLeft || held.a ? .35 : held.ArrowRight || held.d ? -.35 : 0);
          const P = (i, j, k) => [x + i * Math.cos(bank) - j * Math.sin(bank), y + i * Math.sin(bank) + j * Math.cos(bank), z + k];
          tri(P(0, 0, 2.6), P(-.7, 0, -1), P(0, .7, -.8), '#f1f3f5'); tri(P(0, 0, 2.6), P(.7, 0, -1), P(0, .7, -.8), '#dee2e6');
          for (const s of [-1, 1]) { tri(P(s * .6, 0, .6), P(s * 2.7, -.2, -1.2), P(s * .6, 0, -.9), '#228be6'); tri(P(s * 2.7, -.2, -1.2), P(s * 2.7, .7, -1.4), P(s * 2, -.1, -.9), '#ff6b6b'); }
          tri(P(-.4, 0, -1.1), P(.4, 0, -1.1), P(0, .45, -1.1), '#ffd43b');
        }
        const backdrop = land ? null : c => { c.fillStyle = '#fff'; for (const [sx, sy, s] of stars) c.fillRect(sx, sy, s, s); };
        Low.scene(ctx, cam, land ? { sky: '#3b2463', ground: '#8b4a72', flat, solid } : { sky: '#141038', ground: '#141038', solid, backdrop });

        // Crosshair where the lasers go.
        const depth = 41, sx = 210 + 360 * (x - cam.x) / depth, sy = 280 - 360 * ((y - cam.y) * Math.cos(.12) + depth * Math.sin(.12)) / depth;
        ctx.strokeStyle = '#63e6be'; ctx.lineWidth = 2; ctx.strokeRect(sx - 11, sy - 11, 22, 22);
        ctx.fillStyle = '#fff5'; ctx.fillRect(14, 14, 130, 14);
        ctx.fillStyle = shield > 35 ? '#51cf66' : '#ff6b6b'; ctx.fillRect(14, 14, 130 * Math.max(0, shield) / 100, 14);
        Low.label(ctx, 'SHIELD', 38, 40, 11);
        if (boss) { ctx.fillStyle = '#fff5'; ctx.fillRect(220, 14, 186, 14); ctx.fillStyle = '#ff6b6b'; ctx.fillRect(220, 14, 186 * Math.max(0, boss.hp) / boss.max, 14); Low.label(ctx, 'BOSS', 384, 40, 11); }
        for (const [b, text, ready] of [[ROLL, 'ROLL', cool <= 0], [NOVA, 'NOVA ' + novas, novas > 0]]) {
          ctx.fillStyle = ready ? '#7048e8cc' : '#ffffff44'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
          Low.label(ctx, text, b.x, b.y, 13);
        }
        if (msgT > 0) Low.label(ctx, msg, 210, 72, 13);
        if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * 1.6})`; ctx.fillRect(0, 0, a.W, a.H); }
      },
    };
  },
});

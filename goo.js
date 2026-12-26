// Goo Keep: original low-poly first-person maze shooter.
Arcade.register({
  id: 'goo',
  name: 'Goo Keep',
  blurb: 'First-person dungeon crawl. Bubble-blast the goo monsters.',
  help: 'Keys: arrows or W/S to walk and turn, A/D to sidestep, Space to blast.\nTouch: drag the left side to move, hold BLAST to fire.\nFind the glowing portal to go deeper.',
  create(a) {
    const C = 4, FIRE = { x: 355, y: 495, r: 45 };
    const rand = n => Math.floor(Math.random() * n);
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const THEMES = [['#8d6bb8', '#2b2147', '#4a3d5c'], ['#c9774f', '#3a2030', '#6b4a3a'], ['#4f9d8f', '#14303a', '#2f5750'], ['#7f8fc9', '#1b2040', '#3d4266']];
    let floor = 0, N, map, start, exit, x, z, yaw, hp = 100, foes, gobs, items, seen, cool = 0, hurtT = 0, zap = 0, msg = '', msgT = 0;
    let stick = null, firing = null, held = {};

    const open = (i, j) => map[j]?.[i] === 0;
    const cell = v => Math.floor(v / C);
    const mid = i => (i + .5) * C;
    const say = s => { msg = s; msgT = 3; };
    const shadeOf = h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .82).toString(16).padStart(2, '0')).join('');

    function distances(i0, j0) {
      const d = map.map(r => r.map(() => -1)); d[j0][i0] = 0;
      const q = [[i0, j0]];
      for (let k = 0; k < q.length; k++) {
        const [i, j] = q[k];
        for (const [di, dj] of DIRS) if (open(i + di, j + dj) && d[j + dj][i + di] < 0) { d[j + dj][i + di] = d[j][i] + 1; q.push([i + di, j + dj]); }
      }
      return d;
    }

    function build() {
      floor++;
      N = Math.min(9 + floor * 2, 17);
      map = Array.from({ length: N }, () => Array(N).fill(1));
      const stack = [[1, 1]]; map[1][1] = 0;
      while (stack.length) {
        const [i, j] = stack[stack.length - 1];
        const next = DIRS.map(([di, dj]) => [i + di * 2, j + dj * 2, i + di, j + dj]).filter(([p, q]) => p > 0 && q > 0 && p < N - 1 && q < N - 1 && map[q][p]);
        if (!next.length) { stack.pop(); continue; }
        const [p, q, mi, mj] = next[rand(next.length)];
        map[mj][mi] = map[q][p] = 0; stack.push([p, q]);
      }
      // Knock out extra walls so there are loops and little rooms.
      for (let k = 0; k < N * 3; k++) map[1 + rand(N - 2)][1 + rand(N - 2)] = 0;
      const d = distances(1, 1), cells = [];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (open(i, j) && d[j][i] >= 0) cells.push({ i, j, d: d[j][i] });
      cells.sort((p, q) => q.d - p.d);
      exit = cells[0];
      x = z = mid(1); yaw = open(2, 1) ? Math.PI / 2 : 0;
      const pool = cells.filter(c => c.d > 3 && c !== exit).sort(() => Math.random() - .5);
      foes = pool.splice(0, Math.min(5 + floor * 2, 18)).map(c => {
        const r = Math.random(), type = floor > 1 && r < .18 ? 'brute' : r < .45 ? 'spitter' : 'blob';
        return { type, x: mid(c.i), z: mid(c.j), hp: { blob: 2, spitter: 3, brute: 7 }[type], r: type === 'brute' ? 1.3 : .9, cool: 1.5, hit: 0, awake: false };
      });
      items = [...pool.splice(0, 4).map(c => ({ type: 'gem', x: mid(c.i), z: mid(c.j) })), ...pool.splice(0, 2).map(c => ({ type: 'heart', x: mid(c.i), z: mid(c.j) }))];
      gobs = []; seen = new Set();
      say('Floor ' + floor + ': find the portal!');
    }
    build();

    function sight(ax, az, bx, bz) {
      const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .5);
      for (let k = 1; k < n; k++) if (!open(cell(ax + (bx - ax) * k / n), cell(az + (bz - az) * k / n))) return false;
      return true;
    }
    // Move with sliding along walls.
    function walk(o, dx, dz, r) {
      const free = (px, pz) => [-r, r].every(u => [-r, r].every(v => open(cell(px + u), cell(pz + v))));
      if (free(o.x + dx, o.z)) o.x += dx;
      if (free(o.x, o.z + dz)) o.z += dz;
    }
    const angleTo = f => { const d = Math.atan2(f.x - x, f.z - z) - yaw; return Math.atan2(Math.sin(d), Math.cos(d)); };

    function blast() {
      cool = .28; zap = .12; a.beep(520, .06, 'sine');
      let target = null, bd = 60;
      for (const f of foes) {
        const d = Math.hypot(f.x - x, f.z - z);
        if (d < bd && Math.abs(angleTo(f)) < Math.atan(f.r / d) + .05 && sight(x, z, f.x, f.z)) { target = f; bd = d; }
      }
      if (!target) return;
      target.hp--; target.hit = .15; target.awake = true;
      if (target.hp <= 0) {
        const p = { blob: 100, spitter: 150, brute: 400 }[target.type];
        a.add(p); a.pop(210, 230, 'Splash! +' + p, '#2b8a3e'); a.beep(200, .2, 'square');
        foes = foes.filter(f => f !== target);
      }
    }
    function damage(n) {
      hp -= n; hurtT = .35; a.beep(120, .2, 'sawtooth');
      if (hp > 0) return;
      hp = 100; a.add(-500); a.pop(210, 260, 'Slimed! -500', '#d6204a');
      x = z = mid(1); gobs = [];
      foes.forEach(f => { f.awake = false; });
      say('Back to the start of the floor.');
    }

    function monster(out, f, t) {
      const color = f.hit > 0 ? '#ffffff' : { blob: '#5fe06a', spitter: '#ff7ac0', brute: '#ff9f1c' }[f.type];
      const s = f.r, y = .2 + Math.abs(Math.sin(t * 4 + f.x)) * .35;
      const toward = Math.atan2(x - f.x, z - f.z);
      const P = (ang, r, h) => [f.x + Math.sin(ang) * r, y + h, f.z + Math.cos(ang) * r];
      for (let k = 0; k < 6; k++) {
        const p = toward + k * Math.PI / 3, q = p + Math.PI / 3;
        out.push(Low.face([P(p, s, s * .8), P(q, s, s * .8), P(0, 0, s * 2.1)], color), Low.face([P(p, s, s * .8), P(q, s, s * .8), P(0, 0, 0)], color));
      }
      for (const side of [-.42, .42]) {
        const e = P(toward + side, s * 1.05, s * 1.05);
        Low.box(out, e[0], e[1], e[2], s * .32, s * .36, s * .2, '#ffffff', toward);
        const pup = P(toward + side * .85, s * 1.2, s * 1.14);
        Low.box(out, pup[0], pup[1], pup[2], s * .14, s * .16, s * .06, '#201a33', toward);
      }
      if (f.type === 'brute') for (const side of [-1, 1]) { const h = P(toward + side * 1.3, s * .7, s * 1.5); Low.cone(out, h[0], h[1], h[2], .35, 1, '#ffe3c2', 4); }
    }

    return {
      get state() { return { map, x, z, yaw, hp, foes, exit, floor, C }; },
      key(k, down) { const n = k.length === 1 ? k.toLowerCase() : k; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', ' '].includes(n)) held[n] = down; },
      down(p) {
        if (Math.hypot(p.x - FIRE.x, p.y - FIRE.y) < FIRE.r + 15) firing = p.id;
        else stick = { id: p.id, x0: p.x, y0: p.y, dx: 0, dy: 0 };
      },
      move(p) { if (stick && p.id === stick.id) { stick.dx = Math.max(-1, Math.min(1, (p.x - stick.x0) / 60)); stick.dy = Math.max(-1, Math.min(1, (p.y - stick.y0) / 60)); } },
      up(p) { if (!p || p.id === stick?.id) stick = null; if (!p || p.id === firing) firing = null; },
      release() { stick = null; firing = null; held = {}; },
      update(dt) {
        cool -= dt; hurtT -= dt; zap -= dt; msgT -= dt;
        const on = (...k) => k.some(n => held[n]) ? 1 : 0;
        yaw += (on('ArrowRight') - on('ArrowLeft') + (stick ? stick.dx * Math.abs(stick.dx) : 0)) * 2.5 * dt;
        const fwd = on('ArrowUp', 'w') - on('ArrowDown', 's') - (stick ? stick.dy : 0), side = on('d') - on('a');
        const me = { x, z };
        walk(me, (Math.sin(yaw) * fwd + Math.cos(yaw) * side) * 9 * dt, (Math.cos(yaw) * fwd - Math.sin(yaw) * side) * 9 * dt, .9);
        x = me.x; z = me.z;
        const ci = cell(x), cj = cell(z);
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) seen.add((ci + i) + ',' + (cj + j));
        if ((on(' ') || firing !== null) && cool <= 0) blast();

        const d = distances(ci, cj);
        for (const f of foes) {
          f.hit -= dt; f.cool -= dt;
          const dist = Math.hypot(x - f.x, z - f.z), view = dist < 30 && sight(f.x, f.z, x, z);
          if (view) f.awake = true;
          if (!f.awake) continue;
          if (f.type === 'spitter' && view && f.cool <= 0 && dist < 26) {
            f.cool = 2.2;
            gobs.push({ x: f.x, z: f.z, vx: (x - f.x) / dist * 11, vz: (z - f.z) / dist * 11 });
          }
          if (dist < f.r + 1.1) { if (f.cool <= 0) { f.cool = 1.1; damage(f.type === 'brute' ? 25 : 12); } continue; }
          if (f.type === 'spitter' && view && dist < 12) continue;
          let tx = x, tz = z;
          if (!view || dist > 6) {
            // Head for the neighbouring cell that is closest to the player.
            const i = cell(f.x), j = cell(f.z);
            let best = d[j][i] < 0 ? 1e9 : d[j][i], to = [i, j];
            for (const [di, dj] of DIRS) if (open(i + di, j + dj) && d[j + dj][i + di] >= 0 && d[j + dj][i + di] < best) { best = d[j + dj][i + di]; to = [i + di, j + dj]; }
            tx = mid(to[0]); tz = mid(to[1]);
          }
          const l = Math.hypot(tx - f.x, tz - f.z) || 1, sp = { blob: 3.6, spitter: 2.6, brute: 2.8 }[f.type] * dt;
          walk(f, (tx - f.x) / l * sp, (tz - f.z) / l * sp, .7);
        }

        for (const g of gobs) {
          g.x += g.vx * dt; g.z += g.vz * dt;
          if (!open(cell(g.x), cell(g.z))) g.done = true;
          else if (Math.hypot(g.x - x, g.z - z) < 1) { g.done = true; damage(10); }
        }
        gobs = gobs.filter(g => !g.done);
        for (const it of items) if (Math.hypot(it.x - x, it.z - z) < 1.8) {
          it.done = true;
          if (it.type === 'gem') { a.add(200); a.pop(210, 260, 'Gem +200', '#1971c2'); a.beep(1100, .15); }
          else { hp = Math.min(100, hp + 40); a.pop(210, 260, '+40 health', '#d6336c'); a.beep(800, .2); }
        }
        items = items.filter(i => !i.done);
        if (ci === exit.i && cj === exit.j) {
          const bonus = 1000 * floor;
          a.add(bonus); a.pop(210, 200, 'Floor cleared! +' + bonus, '#6c3df4'); a.beep(990, .4); build();
        }
      },
      draw(ctx) {
        const t = performance.now() / 1000, [wall, ceil, ground] = THEMES[(floor - 1) % THEMES.length];
        const solid = [], pc = cell(x), pz = cell(z);
        const ahead = (px, qz) => (px - x) * Math.sin(yaw) + (qz - z) * Math.cos(yaw) > -C * 1.5;
        for (let j = Math.max(0, pz - 9); j <= Math.min(N - 1, pz + 9); j++) for (let i = Math.max(0, pc - 9); i <= Math.min(N - 1, pc + 9); i++) {
          if (open(i, j) || !ahead(mid(i), mid(j))) continue;
          const x0 = i * C, x1 = x0 + C, z0 = j * C, z1 = z0 + C, c = (i + j) % 2 ? wall : shadeOf(wall);
          const side = (p, q, r, s) => solid.push(Low.face([[p, 0, q], [r, 0, s], [r, C, s], [p, C, q]], c));
          // Only the sides that face the player and touch open floor.
          if (x > x1 && open(i + 1, j)) side(x1, z0, x1, z1);
          if (x < x0 && open(i - 1, j)) side(x0, z0, x0, z1);
          if (z > z1 && open(i, j + 1)) side(x0, z1, x1, z1);
          if (z < z0 && open(i, j - 1)) side(x0, z0, x1, z0);
        }
        const visible = o => ahead(o.x, o.z) && [[0, 0], [.8, 0], [-.8, 0], [0, .8], [0, -.8]].some(([u, v]) => sight(x, z, o.x + u, o.z + v));
        for (const f of foes) if (visible(f)) monster(solid, f, t);
        for (const g of gobs) if (visible(g)) { Low.cone(solid, g.x, 1.5, g.z, .45, .5, '#b2f23a', 5); Low.cone(solid, g.x, 1.5, g.z, .45, -.5, '#82c91e', 5); }
        for (const it of items) if (visible(it)) {
          if (it.type === 'gem') { Low.cone(solid, it.x, 1.2, it.z, .7, .9, '#4dd4ff', 4, t * 2); Low.cone(solid, it.x, 1.2, it.z, .7, -.9, '#228be6', 4, t * 2); }
          else { Low.box(solid, it.x, .6, it.z, 1.4, .5, .5, '#ff4f6d', t * 2); Low.box(solid, it.x, .1, it.z, .5, 1.5, .5, '#ff4f6d', t * 2); }
        }
        const portal = { x: mid(exit.i), z: mid(exit.j) };
        if (visible(portal)) for (let k = 0; k < 4; k++) Low.cone(solid, portal.x, k * .8 + .1, portal.z, 1.5 - k * .25, .5, k % 2 ? '#ffe14d' : '#ff9f1c', 8, t * (k + 1));
        Low.scene(ctx, { x, y: 2.1, z, yaw, pitch: 0 }, { sky: ceil, ground, solid });

        // Blaster.
        const kick = zap > 0 ? 14 : 0;
        ctx.fillStyle = '#6c3df4'; ctx.beginPath(); ctx.moveTo(180, 560); ctx.lineTo(195, 455 + kick); ctx.lineTo(225, 455 + kick); ctx.lineTo(240, 560); ctx.fill();
        ctx.fillStyle = '#ffd43b'; ctx.fillRect(193, 445 + kick, 34, 16);
        if (zap > 0) { ctx.strokeStyle = '#9ef0ff'; ctx.lineWidth = 3; for (const [u, v, r] of [[210, 300, 16], [208, 360, 11], [212, 415, 8]]) { ctx.beginPath(); ctx.arc(u, v, r, 0, 7); ctx.stroke(); } }
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(210, 280, 7, 0, 7); ctx.stroke();
        if (hurtT > 0) { ctx.fillStyle = `rgba(130,201,30,${hurtT})`; ctx.fillRect(0, 0, a.W, a.H); }

        // Mini-map of where you have been.
        const s = 90 / N;
        ctx.fillStyle = '#0006'; ctx.fillRect(318, 12, 90, 90);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (open(i, j) && seen.has(i + ',' + j)) { ctx.fillStyle = '#fffa'; ctx.fillRect(318 + i * s, 102 - (j + 1) * s, s + .5, s + .5); }
        ctx.fillStyle = '#ff9f1c'; ctx.fillRect(318 + exit.i * s, 102 - (exit.j + 1) * s, s, s);
        const mx = 318 + x / C * s, my = 102 - z / C * s;
        ctx.strokeStyle = '#d6204a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.sin(yaw) * 9, my - Math.cos(yaw) * 9); ctx.stroke();

        Low.label(ctx, 'Health ' + Math.max(0, hp), 66, 24, 16);
        Low.label(ctx, 'Floor ' + floor, 48, 48, 14);
        ctx.fillStyle = firing !== null ? '#ff4f6d' : '#ff4f6dbb'; ctx.beginPath(); ctx.arc(FIRE.x, FIRE.y, FIRE.r, 0, 7); ctx.fill();
        Low.label(ctx, 'BLAST', FIRE.x, FIRE.y, 14);
        if (stick) { ctx.strokeStyle = '#fff8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(stick.x0, stick.y0, 40, 0, 7); ctx.stroke(); ctx.fillStyle = '#fffc'; ctx.beginPath(); ctx.arc(stick.x0 + stick.dx * 30, stick.y0 + stick.dy * 30, 14, 0, 7); ctx.fill(); }
        if (msgT > 0) Low.label(ctx, msg, 210, 130, 16);
      },
    };
  },
});

// Hop Home: cross roads and rivers, one hop at a time.
Arcade.register({
  id: 'hop',
  name: 'Hop Home',
  blurb: 'Dodge traffic and ride logs. How far can you hop?',
  help: 'Tap to hop forward. Swipe left, right or back.\nOr use arrow keys / WASD.\nRide logs across water. Grab stars.',
  create(a) {
    const C = 3, EDGE = 5, SPAN = 48;
    const rand = (lo, hi) => lo + Math.random() * (hi - lo);
    const rows = new Map();
    let px = 0, row = 0, far = 0, home = 0, hopT = 0, fromX = 0, fromRow = 0, safe = 0, t = 0, start = null, camZ = 0;

    function get(i) {
      let r = rows.get(i);
      if (r) return r;
      const roll = Math.random();
      const type = i < 3 || i % 7 === 0 ? 'grass' : roll < .45 ? 'road' : roll < .72 ? 'river' : 'grass';
      r = { type, trees: [], items: [], speed: 0, star: null };
      if (type === 'grass') {
        for (let c = -7; c <= 7; c++) if (Math.abs(c) > EDGE || (i > 2 && c !== 0 && Math.random() < .14)) r.trees.push(c);
        const c = Math.floor(rand(-4, 5));
        if (i > 2 && Math.random() < .35 && !r.trees.includes(c)) r.star = c;
      } else {
        const hard = 1 + Math.min(i / 150, .8);
        r.speed = (Math.random() < .5 ? -1 : 1) * rand(3, 6) * hard * (type === 'river' ? .6 : 1);
        const count = type === 'river' ? 5 : 2 + (Math.random() < .5 ? 1 : 0);
        for (let k = 0; k < count; k++) r.items.push({ x: k * SPAN / count + rand(0, 3), w: type === 'river' ? rand(5.5, 8) : rand(3, 5), color: ['#ff4f6d', '#2fb8ff', '#ffb11f', '#9b5cff'][k % 4] });
      }
      rows.set(i, r);
      return r;
    }
    const xOf = (r, it) => ((((it.x + r.speed * t) % SPAN) + SPAN) % SPAN) - SPAN / 2;

    function hop(dc, dr) {
      if (hopT > 0 || safe > .6) return;
      const next = Math.max(far - 3, row + dr, 0);
      // Off the river, snap back to the grid.
      const col = Math.round(px / C) + dc;
      const nx = get(next).type === 'river' ? px + dc * C : col * C;
      if (Math.abs(nx) > EDGE * C + .1 || get(next).trees.includes(Math.round(nx / C))) return a.beep(160, .05);
      fromX = px; fromRow = row; px = nx; row = next; hopT = .13; a.beep(440, .05);
      if (row > far) { a.add(10 * (row - far)); far = row; }
    }
    function splat(why) {
      a.add(-100); a.pop(210, 280, why + ' -100', '#d6204a'); a.beep(110, .3, 'sawtooth');
      row = fromRow = home; px = fromX = 0; safe = 1; hopT = 0;
    }

    return {
      get state() { return { px, row, far, safe }; },
      key(k, down) {
        if (!down) return;
        const d = { ArrowUp: [0, 1], w: [0, 1], ' ': [0, 1], ArrowDown: [0, -1], s: [0, -1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[k];
        if (d) hop(...d);
      },
      down(p) { start = p; },
      up(p) {
        if (!start) return;
        const dx = p.x - start.x, dy = p.y - start.y; start = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 25) hop(0, 1);
        else if (Math.abs(dx) > Math.abs(dy)) hop(Math.sign(dx), 0);
        else hop(0, dy < 0 ? 1 : -1);
      },
      release() { start = null; },
      update(dt) {
        t += dt; hopT -= dt; safe -= dt;
        camZ += (row * C - camZ) * Math.min(1, dt * 6);
        const r = get(row);
        if (hopT > 0) return;
        if (r.type === 'river') {
          const log = r.items.find(it => Math.abs(xOf(r, it) - px) < it.w / 2 + .4);
          if (!log) return splat('Splash!');
          px += r.speed * dt;
          if (Math.abs(px) > EDGE * C + 2) return splat('Swept away!');
        }
        if (r.type === 'road' && safe <= 0 && r.items.some(it => Math.abs(xOf(r, it) - px) < it.w / 2 + .8)) return splat('Beep beep!');
        if (r.type === 'grass') {
          home = row;
          if (r.star !== null && Math.abs(r.star * C - px) < 1) { r.star = null; a.add(50); a.pop(210, 280, 'Star +50', '#e8590c'); a.beep(1000, .15); }
        }
      },
      draw(ctx) {
        const cam = { x: px * .5, y: 22, z: camZ - 12, yaw: 0, pitch: .82 };
        const flat = [], solid = [];
        const base = Math.floor(camZ / C);
        for (let i = base + 17; i >= base - 6; i--) {
          if (i < 0) continue;
          const r = get(i), z = i * C;
          const color = r.type === 'road' ? '#6f6b85' : r.type === 'river' ? '#4dabf7' : i % 2 ? '#8fd46a' : '#83c95f';
          flat.push(Low.face([[-30, 0, z - C / 2], [30, 0, z - C / 2], [30, 0, z + C / 2], [-30, 0, z + C / 2]], color));
        }
        for (let i = Math.max(0, base - 5); i <= base + 17; i++) {
          const r = get(i), z = i * C;
          for (const c of r.trees) { Low.box(solid, c * C, 0, z, .7, 1, .7, '#8a5a3b'); Low.cone(solid, c * C, 1, z, 1.3, 2.6, '#2f9e55', 5, c); }
          if (r.star !== null) { Low.cone(solid, r.star * C, 1, z, .7, .9, '#ffd43b', 4, t * 3); Low.cone(solid, r.star * C, 1, z, .7, -.8, '#fab005', 4, t * 3); }
          for (const it of r.items) {
            const x = xOf(r, it);
            if (Math.abs(x - cam.x) > 22) continue;
            if (r.type === 'river') Low.box(flat, x, 0, z, it.w, .5, 2.2, '#a0673f');
            else {
              Low.box(solid, x, .4, z, it.w, 1.1, 2, it.color);
              Low.box(solid, x - Math.sign(r.speed) * .4, 1.5, z, it.w * .5, .8, 1.8, '#e7f5ff');
              for (const s of [-1, 1]) Low.box(solid, x + s * it.w * .3, 0, z, .8, .7, 2.3, '#33304a');
            }
          }
        }
        if (safe <= 0 || Math.floor(safe * 10) % 2) {
          const k = Math.max(0, hopT / .13), x = px + (fromX - px) * k, z = (row + (fromRow - row) * k) * C, y = Math.sin(k * Math.PI) * 1.6 + .5;
          Low.box(solid, x, y, z, 1.7, 1.3, 1.6, '#ffd43b');
          Low.box(solid, x, y + 1.3, z + .2, 1.2, .9, 1.1, '#ffe066');
          Low.box(solid, x, y + 1.4, z + 1, .7, .35, .5, '#ff922b');
        }
        Low.scene(ctx, cam, { sky: '#a5d8ff', ground: '#83c95f', flat, solid });
        Low.label(ctx, far + (far === 1 ? ' hop' : ' hops'), 210, 28, 22);
      },
    };
  },
});

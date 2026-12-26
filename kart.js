// Turbo Critters: original low-poly kart racer. 3-lap races until the clock runs out.
Arcade.register({
  id: 'kart',
  name: 'Turbo Critters',
  blurb: '3D kart racing. Drift, grab items, beat five rivals.',
  help: 'Your kart drives itself. Hold left or right side (or arrow keys) to steer.\nHold a turn, then let go for a drift boost.\nTap the round button or press Space to use an item.\nRace as many 3-lap races as you can.',
  create(a) {
    const N = 200, HALF = 8, LAPS = 3, BTN = { x: 210, y: 505, r: 36 };
    const PLACE = [1000, 700, 500, 350, 200, 100], SUF = ['st', 'nd', 'rd', 'th', 'th', 'th'];
    const TRACKS = [
      { name: 'Meadow Loop', sky: '#a9e4ff', ground: '#8fd46a', tree: '#2f9e55', k: 2, amp: .18, ph: 0 },
      { name: 'Sunset Dunes', sky: '#ffc49b', ground: '#f2d27a', tree: '#d9734e', k: 3, amp: .2, ph: 1 },
      { name: 'Frost Ring', sky: '#cbd9ff', ground: '#eef6ff', tree: '#3d8f8a', k: 4, amp: .13, ph: 2 },
    ];
    const RIVALS = [['Moss', '#3fcf6a'], ['Ziggy', '#ffb11f'], ['Nori', '#2fb8ff'], ['Bubbles', '#ff7ac0'], ['Pip', '#9b5cff']];
    const places = [];
    let race = 0, T, pts, scenery, me, foes, boxes, coins, traps, count, banner = 0, result = '', steer = 0, pointer = null, held = {};

    const mod = i => ((i % N) + N) % N;
    // Position on the track: progress s (in samples) and sideways offset.
    function at(s, off = 0) {
      const i = Math.floor(s), t = s - i, p = pts[mod(i)], q = pts[mod(i + 1)];
      return { x: p.x + (q.x - p.x) * t + p.nx * off, z: p.z + (q.z - p.z) * t + p.nz * off, yaw: p.yaw };
    }

    function build() {
      T = TRACKS[race % TRACKS.length];
      const raw = Array.from({ length: N }, (_, i) => {
        const th = i / N * Math.PI * 2, r = 90 * (1 + T.amp * Math.sin(T.k * th + T.ph));
        return { x: Math.cos(th) * r, z: Math.sin(th) * r };
      });
      pts = raw.map((p, i) => {
        const q = raw[mod(i + 1)], o = raw[mod(i - 1)], dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz);
        return { ...p, yaw: Math.atan2(dx, dz), nx: dz / l, nz: -dx / l, len: Math.hypot(q.x - p.x, q.z - p.z) };
      });
      scenery = [];
      for (let i = 0; i < N; i += 3) for (const side of [-1, 1]) {
        const p = at(i + (side > 0 ? 1 : 0), side * (HALF + 7 + (i * 7 % 11))), faces = [];
        Low.box(faces, p.x, 0, p.z, .9, 1.4, .9, '#8a5a3b');
        Low.cone(faces, p.x, 1.2, p.z, 2.4, 4 + i % 4, T.tree, 5, i);
        scenery.push({ x: p.x, z: p.z, faces });
      }
      for (const side of [-1, 1]) {
        const p = at(0, side * (HALF + 1)), faces = [];
        Low.box(faces, p.x, 0, p.z, 1, 7, 1, '#6c3df4', p.yaw);
        const m = at(0);
        if (side > 0) Low.box(faces, m.x, 7, m.z, HALF * 2 + 3, 1.3, .6, '#ff4f6d', m.yaw);
        scenery.push({ x: p.x, z: p.z, faces });
      }
      const s0 = at(-3);
      me = { x: s0.x, z: s0.z, yaw: s0.yaw, idx: N - 3, s: -3, off: 0, v: 0, boost: 0, spin: 0, shield: 0, item: null, drift: 0 };
      foes = RIVALS.map(([name, color], i) => ({ name, color, s: -1 - i * 1.6, off: (i % 2 ? -1 : 1) * 4, lane: (i - 2) * 2.4, v: 0, top: 28 + i * .8, spin: 0 }));
      boxes = [35, 95, 155].flatMap(s => [-4, 0, 4].map(off => ({ s, off, wait: 0 })));
      coins = [15, 60, 120, 180].flatMap((s, g) => [0, 2.5, 5].map(d => ({ s: s + d, off: (g % 2 ? -3 : 3), wait: 0 })));
      traps = []; count = 3; result = '';
    }
    build();

    function useItem() {
      if (!me.item || count > 0 || banner > 0) return;
      if (me.item === 'BOOST') me.boost = 1.6;
      if (me.item === 'SHIELD') me.shield = 7;
      if (me.item === 'BUBBLE') traps.push({ s: me.s - 3, off: me.off });
      me.item = null; a.beep(760, .15);
    }

    const near = (o, s, off) => { let d = (o.s - s) % N; if (d > N / 2) d -= N; if (d < -N / 2) d += N; return Math.abs(d) < .9 && Math.abs(o.off - off) < 2.4; };

    function drive(dt) {
      const input = held.ArrowLeft || held.a ? -1 : held.ArrowRight || held.d ? 1 : steer;
      if (input) me.drift += dt;
      else {
        if (me.drift > .9) { me.boost = Math.max(me.boost, .8); a.pop(210, 380, 'Drift boost!', '#e8590c'); a.beep(700, .2); }
        me.drift = 0;
        // Gentle steering help toward the road direction, for all ages.
        const ahead = pts[mod(me.idx + 4)].yaw - me.off * .02;
        me.yaw += Math.atan2(Math.sin(ahead - me.yaw), Math.cos(ahead - me.yaw)) * Math.min(1, dt * .7);
      }
      me.yaw += input * 1.7 * dt;
      // Never let the kart turn around and drive the wrong way.
      const road = pts[mod(me.idx + 2)].yaw, err = Math.atan2(Math.sin(me.yaw - road), Math.cos(me.yaw - road));
      if (Math.abs(err) > 1.25) me.yaw -= err - Math.sign(err) * 1.25;
      const off = Math.abs(me.off) > HALF;
      let top = me.spin > 0 ? 6 : me.boost > 0 ? 44 : off ? 17 : 31;
      me.v += (top - me.v) * Math.min(1, dt * (me.v < top ? 1.6 : 3));
      me.x += Math.sin(me.yaw) * me.v * dt; me.z += Math.cos(me.yaw) * me.v * dt;
      let best = me.idx, bd = 1e9;
      for (let i = me.idx - 8; i <= me.idx + 8; i++) {
        const p = pts[mod(i)], d = (p.x - me.x) ** 2 + (p.z - me.z) ** 2;
        if (d < bd) { bd = d; best = mod(i); }
      }
      let step = best - me.idx; if (step > N / 2) step -= N; if (step < -N / 2) step += N;
      me.idx = best;
      const p = pts[best], along = ((me.x - p.x) * -p.nz + (me.z - p.z) * p.nx) / p.len;
      const whole = Math.round(me.s - (me.frac || 0)) + step;
      me.frac = Math.max(-.5, Math.min(.5, along)); me.s = whole + me.frac;
      me.off = (me.x - p.x) * p.nx + (me.z - p.z) * p.nz;
      const lim = HALF + 5;
      if (Math.abs(me.off) > lim) {
        const push = me.off - Math.sign(me.off) * lim;
        me.x -= p.nx * push; me.z -= p.nz * push; me.off -= push; me.v *= .96;
      }
    }

    function hurt() {
      if (me.spin > 0) return;
      if (me.shield > 0) { me.shield = 0; a.pop(210, 380, 'Blocked!', '#1971c2'); return; }
      me.spin = 1.1; a.add(-50); a.pop(210, 380, 'Splat! -50', '#d6204a'); a.beep(120, .3, 'sawtooth');
    }

    function kartMesh(out, x, z, yaw, color) {
      const f = (d, side) => [x + Math.sin(yaw) * d + Math.cos(yaw) * side, z + Math.cos(yaw) * d - Math.sin(yaw) * side];
      for (const [d, s] of [[1, 1.2], [1, -1.2], [-1, 1.2], [-1, -1.2]]) { const [wx, wz] = f(d, s); Low.box(out, wx, 0, wz, .5, .9, .9, '#33304a', yaw); }
      Low.box(out, x, .35, z, 2, .7, 3, color, yaw);
      const [hx, hz] = f(-.4, 0);
      Low.box(out, hx, 1.05, hz, 1.1, 1, .9, '#ffe3c2', yaw);
      for (const s of [-.4, .4]) { const [ex, ez] = f(-.4, s); Low.cone(out, ex, 2.05, ez, .3, .7, color, 4); }
    }

    const place = () => 1 + foes.filter(f => f.s > me.s).length;

    return {
      get state() { return { me, foes, race, count, pts, places }; },
      key(k, down) {
        if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(k)) held[k] = down;
        if (down && (k === ' ' || k === 'ArrowUp')) useItem();
      },
      down(p) {
        if (Math.hypot(p.x - BTN.x, p.y - BTN.y) < BTN.r + 8) return useItem();
        pointer = p.id; steer = p.x < a.W / 2 ? -1 : 1;
      },
      move(p) { if (p.id === pointer) steer = p.x < a.W / 2 ? -1 : 1; },
      up(p) { if (!p || p.id === pointer) { pointer = null; steer = 0; } },
      release() { held = {}; steer = 0; pointer = null; },
      update(dt) {
        if (banner > 0) { if ((banner -= dt) <= 0) { race++; build(); } return; }
        if (count > 0) { const was = Math.ceil(count); count -= dt; if (Math.ceil(count) !== was) a.beep(count > 0 ? 440 : 880, .15); return; }
        me.boost -= dt; me.spin -= dt; me.shield -= dt;
        const before = place();
        drive(dt);
        for (const f of foes) {
          f.spin -= dt;
          const gap = f.s - me.s, rubber = gap > 14 ? .88 : gap < -14 ? 1.1 : 1;
          f.v += ((f.spin > 0 ? 5 : f.top * rubber) - f.v) * Math.min(1, dt * 1.4);
          f.s += f.v * dt / pts[mod(Math.floor(f.s))].len;
          f.off += (f.lane + Math.sin(f.s / 11 + f.top) * 2 - f.off) * dt;
          if (near(f, me.s, me.off) && me.boost <= 0) { me.v *= .95; const side = Math.sign(me.off - f.off) || 1, p = pts[me.idx]; me.x += p.nx * side * 6 * dt; me.z += p.nz * side * 6 * dt; }
          const t = traps.findIndex(t => near(t, f.s, f.off));
          if (t >= 0) { traps.splice(t, 1); f.spin = 1.4; a.add(100); a.pop(210, 340, 'Got ' + f.name + '! +100', '#2b8a3e'); }
        }
        if (place() < before) { a.add(25); a.pop(210, 300, 'Overtake +25'); }
        for (const b of boxes) {
          b.wait -= dt;
          if (b.wait <= 0 && near(b, me.s, me.off)) {
            b.wait = 4;
            if (!me.item) { me.item = ['BOOST', 'SHIELD', 'BUBBLE'][Math.floor(Math.random() * 3)]; a.beep(660, .15); }
          }
        }
        for (const c of coins) {
          c.wait -= dt;
          if (c.wait <= 0 && near(c, me.s, me.off)) { c.wait = 8; a.add(20); a.beep(1100, .06); }
        }
        const t = traps.findIndex(t => near(t, me.s, me.off));
        if (t >= 0) { traps.splice(t, 1); hurt(); }
        if (me.s >= N * LAPS) {
          places.push(place());
          const pl = place(), pts_ = PLACE[pl - 1];
          a.add(pts_); a.beep(990, .4);
          result = `${pl}${SUF[pl - 1]} place!  +${pts_}`; banner = 3.5;
        }
      },
      draw(ctx) {
        const cam = { x: me.x - Math.sin(me.yaw) * 10, y: 5.6, z: me.z - Math.cos(me.yaw) * 10, yaw: me.yaw, pitch: .24 };
        const flat = [], solid = [];
        const visible = (x, z) => (x - me.x) * Math.sin(me.yaw) + (z - me.z) * Math.cos(me.yaw) > -14 && Math.hypot(x - me.x, z - me.z) < 160;
        for (let i = 0; i < N; i += 2) {
          if (!visible(pts[i].x, pts[i].z)) continue;
          const quad = (l, r, color) => {
            const v = (j, o) => [pts[mod(j)].x + pts[mod(j)].nx * o, 0, pts[mod(j)].z + pts[mod(j)].nz * o];
            flat.push(Low.face([v(i, l), v(i, r), v(i + 2, r), v(i + 2, l)], color));
          };
          quad(-HALF, HALF, i === 0 ? '#ffffff' : i % 4 ? '#6f6b85' : '#77738d');
          const curb = i % 4 ? '#ff4f6d' : '#ffffff';
          quad(-HALF - 1.2, -HALF, curb); quad(HALF, HALF + 1.2, curb);
        }
        for (const s of scenery) if (visible(s.x, s.z)) solid.push(...s.faces);
        const spin = performance.now() / 400;
        for (const b of boxes) if (b.wait <= 0) { const p = at(b.s, b.off); if (visible(p.x, p.z)) Low.box(solid, p.x, .8, p.z, 1.5, 1.5, 1.5, '#ffd43b', spin); }
        for (const c of coins) if (c.wait <= 0) { const p = at(c.s, c.off); if (visible(p.x, p.z)) Low.box(solid, p.x, .6, p.z, 1, 1, .25, '#ffab00', spin); }
        for (const t of traps) { const p = at(t.s, t.off); if (visible(p.x, p.z)) Low.cone(solid, p.x, 0, p.z, 1.3, 1.6, '#4dd4ff', 7); }
        for (const f of foes) { const p = at(f.s, f.off); if (visible(p.x, p.z)) kartMesh(solid, p.x, p.z, p.yaw + (f.spin > 0 ? f.spin * 12 : 0), f.color); }
        const lean = held.ArrowLeft || held.a ? -.18 : held.ArrowRight || held.d ? .18 : steer * .18;
        kartMesh(solid, me.x, me.z, me.yaw + lean + (me.spin > 0 ? me.spin * 12 : 0), '#ff4f6d');
        if (me.boost > 0) Low.box(solid, me.x - Math.sin(me.yaw) * 2.2, .5, me.z - Math.cos(me.yaw) * 2.2, .9, .6, 1.2, '#ffe14d', me.yaw);
        Low.scene(ctx, cam, { sky: T.sky, ground: T.ground, flat, solid });

        const lap = Math.max(1, Math.min(LAPS, Math.floor(me.s / N) + 1)), pl = place();
        Low.label(ctx, `${pl}${SUF[pl - 1]}`, 50, 34, 34);
        Low.label(ctx, `Lap ${lap}/${LAPS}`, 355, 28);
        Low.label(ctx, T.name, 355, 52, 13);
        if (me.shield > 0) Low.label(ctx, 'Shielded', 210, 450, 15, '#1971c2');
        ctx.fillStyle = me.item ? '#6c3df4' : '#ffffffaa'; ctx.beginPath(); ctx.arc(BTN.x, BTN.y, BTN.r, 0, 7); ctx.fill();
        Low.label(ctx, me.item || 'ITEM', BTN.x, BTN.y, 13);
        if (me.drift > .9) Low.label(ctx, 'Let go to boost!', 210, 420, 16, '#e8590c');
        if (count > 0) Low.label(ctx, Math.ceil(count), 210, 200, 80);
        if (banner > 0) { Low.label(ctx, result, 210, 200, 32); Low.label(ctx, 'Next race coming up...', 210, 240, 16); }
      },
    };
  },
});

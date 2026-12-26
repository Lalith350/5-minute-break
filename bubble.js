// Bubble Burst: aim, shoot, match three.
Arcade.register({
  id: 'bubble',
  name: 'Bubble Burst',
  blurb: 'Aim, shoot and pop groups of three.',
  help: 'Touch and drag to aim, let go to shoot.\nKeys: left/right to aim, Space to shoot.\nDrop hanging bubbles for big points.',
  create(a) {
    const R = 20, COLS = 10, RH = R * 1.73, SX = 210, SY = 520, LINE = 450;
    const COLORS = ['#ff4f6d', '#2fb8ff', '#3fcf6a', '#ffb11f', '#9b5cff'];
    let rows, flip = false, shot = null, next, after, angle = 0, misses = 0, aiming = null, held = {}, falling = [];
    const rnd = () => Math.random() * COLORS.length | 0;
    const newRow = () => { flip = !flip; const row = { off: flip ? R : 0, c: [] }; for (let i = 0; i < COLS; i++) row.c.push(i && Math.random() < .45 ? row.c[i - 1] : rnd()); return row; };
    const pos = (r, c) => ({ x: R + c * 2 * R + rows[r].off, y: R + r * RH });
    const all = () => rows.flatMap((row, r) => row.c.flatMap((k, c) => k === null ? [] : [{ r, c, k, ...pos(r, c) }]));
    function reset() { rows = []; for (let i = 0; i < 6; i++) rows.unshift(newRow()); misses = 0; }
    const pick = () => { const present = [...new Set(all().map(b => b.k))]; return present.length ? present[Math.random() * present.length | 0] : rnd(); };
    reset(); next = pick(); after = pick();

    const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < R * 2.2;
    function connected(seeds, list, test) {
      const out = [...seeds], seen = new Set(seeds);
      for (let i = 0; i < out.length; i++) for (const b of list) if (!seen.has(b) && near(out[i], b) && test(b)) { seen.add(b); out.push(b); }
      return out;
    }
    function fire() {
      if (shot) return;
      shot = { x: SX, y: SY, vx: Math.sin(angle) * 620, vy: -Math.cos(angle) * 620, k: next };
      next = after; after = pick(); a.beep(500, .08);
    }
    function stick() {
      // Snap to the nearest free slot.
      let best = null, bd = 1e9;
      for (let r = 0; r <= rows.length; r++) {
        const off = r < rows.length ? rows[r].off : (rows.length && rows[rows.length - 1].off ? 0 : R);
        for (let c = 0; c < COLS; c++) {
          if (rows[r] && rows[r].c[c] !== null) continue;
          const d = Math.hypot(R + c * 2 * R + off - shot.x, R + r * RH - shot.y);
          if (d < bd) { bd = d; best = { r, c, off }; }
        }
      }
      if (best.r === rows.length) rows.push({ off: best.off, c: Array(COLS).fill(null) });
      rows[best.r].c[best.c] = shot.k; shot = null;
      let list = all();
      const me = list.find(b => b.r === best.r && b.c === best.c);
      const group = connected([me], list, b => b.k === me.k);
      if (group.length >= 3) {
        group.forEach(b => { rows[b.r].c[b.c] = null; falling.push({ ...b, v: -80 }); });
        list = all();
        const held_ = connected(list.filter(b => b.r === 0), list, () => true), keep = new Set(held_);
        const loose = list.filter(b => !keep.has(b));
        loose.forEach(b => { rows[b.r].c[b.c] = null; falling.push({ ...b, v: 0 }); });
        const pts = group.length * 20 + loose.length * 60;
        a.add(pts); a.pop(me.x, me.y + 30, '+' + pts); a.beep(600 + group.length * 60, .2);
      } else if (++misses >= 5) { misses = 0; rows.unshift(newRow()); a.beep(150, .2); }
      while (rows.length && rows[rows.length - 1].c.every(k => k === null)) rows.pop();
      if (!rows.length) { a.add(2000); a.pop(210, 250, 'All clear! +2000', '#6c3df4'); reset(); }
      else if (all().some(b => b.y > LINE - R)) { a.add(-500); a.pop(210, 300, 'Too low! -500', '#d6204a'); a.beep(100, .4, 'sawtooth'); reset(); }
      const present = new Set(all().map(b => b.k));
      if (!present.has(next)) next = pick();
      if (!present.has(after)) after = pick();
    }
    const point = p => { angle = Math.max(-1.35, Math.min(1.35, Math.atan2(p.x - SX, Math.max(20, SY - p.y)))); };

    return {
      get state() { return { rows, shot }; },
      key(k, down) { if (k === 'ArrowLeft' || k === 'ArrowRight') held[k] = down; if (down && k === ' ') fire(); },
      down(p) { aiming = p.id; point(p); },
      move(p) { if (p.id === aiming) point(p); },
      up(p) { if (aiming !== null && (!p || p.id === aiming)) { aiming = null; fire(); } },
      release() { aiming = null; held = {}; },
      update(dt) {
        angle = Math.max(-1.35, Math.min(1.35, angle + ((held.ArrowRight ? 1 : 0) - (held.ArrowLeft ? 1 : 0)) * 1.3 * dt));
        for (const f of falling) { f.v += 900 * dt; f.y += f.v * dt; }
        falling = falling.filter(f => f.y < a.H + R);
        for (let i = 0; i < 6 && shot; i++) {
          shot.x += shot.vx * dt / 6; shot.y += shot.vy * dt / 6;
          if (shot.x < R || shot.x > a.W - R) { shot.x = Math.max(R, Math.min(a.W - R, shot.x)); shot.vx *= -1; }
          if (shot.y <= R || all().some(b => Math.hypot(b.x - shot.x, b.y - shot.y) < R * 1.8)) stick();
        }
      },
      draw(ctx) {
        ctx.fillStyle = '#e7f5ff'; ctx.fillRect(0, 0, a.W, a.H);
        const ball = (x, y, k, r = R - 1) => {
          ctx.fillStyle = COLORS[k]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff9'; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .35, r * .25, 0, 7); ctx.fill();
          // A shape per colour, so colour is not the only clue.
          Low.label(ctx, '●■▲★◆'[k], x, y + 1, r * .6);
        };
        ctx.strokeStyle = '#d6204a55'; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(0, LINE); ctx.lineTo(a.W, LINE); ctx.stroke();
        ctx.strokeStyle = '#2b1d4e88'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(SX, SY); ctx.lineTo(SX + Math.sin(angle) * 130, SY - Math.cos(angle) * 130); ctx.stroke(); ctx.setLineDash([]);
        for (const b of all()) ball(b.x, b.y, b.k);
        for (const f of falling) ball(f.x, f.y, f.k);
        if (shot) ball(shot.x, shot.y, shot.k);
        ball(SX, SY, next); ball(SX + 70, SY + 10, after, 12);
        Low.label(ctx, 'New row in ' + (5 - misses), 80, 530, 13);
      },
    };
  },
});

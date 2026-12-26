// Blob Chain: drag through 3+ touching blobs of one kind.
Arcade.register({
  id: 'chain',
  name: 'Blob Chain',
  blurb: 'Link matching blobs. Longer chains, bigger points.',
  help: 'Drag across 3 or more matching blobs (diagonals count).\nChains of 6+ leave a bomb. Include a bomb in a chain to blast its neighbors.',
  create(a) {
    const N = 7, S = a.W / N, TOP = a.H - N * S - 10;
    const COLORS = ['#ff4f6d', '#2fb8ff', '#3fcf6a', '#ffb11f', '#9b5cff'];
    const rnd = () => Math.floor(Math.random() * COLORS.length);
    const make = (r) => ({ k: rnd(), bomb: false, y: TOP + r * S });
    const grid = Array.from({ length: N }, (_, r) => Array.from({ length: N }, () => make(r)));
    let path = [], combo = 0, comboT = 0;

    const cellAt = p => {
      const c = Math.floor(p.x / S), r = Math.floor((p.y - TOP) / S);
      if (r < 0 || r >= N || c < 0 || c >= N) return null;
      // Only the middle of a cell counts, which makes diagonal drags easy.
      if (Math.hypot(p.x - (c + .5) * S, p.y - TOP - (r + .5) * S) > S * .42) return null;
      return { r, c };
    };
    const near = (p, q) => Math.max(Math.abs(p.r - q.r), Math.abs(p.c - q.c)) === 1;

    function hasMove() {
      const seen = new Set();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (seen.has(r * N + c)) continue;
        const k = grid[r][c].k, stack = [[r, c]]; let n = 0; seen.add(r * N + c);
        while (stack.length) {
          const [y, x] = stack.pop(); n++;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const ny = y + dy, nx = x + dx;
            if (grid[ny]?.[nx]?.k === k && !seen.has(ny * N + nx)) { seen.add(ny * N + nx); stack.push([ny, nx]); }
          }
        }
        if (n >= 3) return true;
      }
      return false;
    }
    function ensureMove() { while (!hasMove()) grid.forEach(row => row.forEach(b => b.k = rnd())); }
    ensureMove();

    function clear() {
      const n = path.length;
      const gone = new Set(path.map(p => p.r * N + p.c));
      const queue = path.filter(p => grid[p.r][p.c].bomb);
      while (queue.length) {
        const b = queue.pop();
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const r = b.r + dy, c = b.c + dx, id = r * N + c;
          if (grid[r]?.[c] && !gone.has(id)) { gone.add(id); if (grid[r][c].bomb) queue.push({ r, c }); }
        }
      }
      combo = comboT > 0 ? Math.min(combo + 1, 5) : 1; comboT = 3;
      const pts = (n * n * 5 + (gone.size - n) * 20) * combo;
      const end = path[n - 1];
      a.add(pts);
      a.pop((end.c + .5) * S, TOP + end.r * S, '+' + pts + (combo > 1 ? ' x' + combo : ''));
      a.beep(300 + n * 70, 0.15);
      const bombAt = n >= 6 ? end : null;
      if (bombAt) { gone.delete(end.r * N + end.c); grid[end.r][end.c].bomb = true; }
      for (let c = 0; c < N; c++) {
        const keep = [];
        for (let r = N - 1; r >= 0; r--) if (!gone.has(r * N + c)) keep.push(grid[r][c]);
        let spawned = 0;
        for (let r = N - 1; r >= 0; r--) grid[r][c] = keep.shift() || make(-(++spawned));
      }
      ensureMove();
    }

    function shape(ctx, k, x, y, s) {
      ctx.beginPath();
      if (k === 0) ctx.arc(x, y, s, 0, 7);
      else if (k === 1) ctx.rect(x - s * .85, y - s * .85, s * 1.7, s * 1.7);
      else {
        const pts = k === 2 ? 3 : k === 3 ? 10 : 4;
        for (let i = 0; i < pts; i++) {
          const rad = k === 3 && i % 2 ? s * .55 : s * 1.15, ang = -Math.PI / 2 + i * Math.PI * 2 / pts;
          ctx.lineTo(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
        }
      }
      ctx.closePath(); ctx.fill();
    }

    return {
      grid,
      down(p) { const c = cellAt(p); path = c ? [c] : []; },
      move(p) {
        if (!path.length) return;
        const c = cellAt(p); if (!c) return;
        const last = path[path.length - 1], prev = path[path.length - 2];
        if (prev && prev.r === c.r && prev.c === c.c) { path.pop(); return; }
        if (near(last, c) && grid[c.r][c.c].k === grid[last.r][last.c].k && !path.some(q => q.r === c.r && q.c === c.c)) {
          path.push(c); a.beep(300 + path.length * 60, 0.05);
        }
      },
      up() { if (path.length >= 3) clear(); path = []; },
      release() { path = []; },
      update(dt) {
        comboT -= dt;
        grid.forEach((row, r) => row.forEach(b => { b.y = Math.min(TOP + r * S, b.y + 700 * dt); }));
      },
      draw(ctx) {
        ctx.fillStyle = '#f3eefe'; ctx.fillRect(0, 0, a.W, a.H);
        ctx.fillStyle = '#2b1d4e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 22px system-ui';
        const msg = path.length ? (path.length < 3 ? 'Keep going...' : path.length >= 6 ? 'Bomb chain!' : path.length + ' linked')
          : comboT > 0 && combo > 1 ? 'Combo x' + combo : 'Link 3 or more';
        ctx.fillText(msg, a.W / 2, TOP / 2);
        ctx.save(); ctx.beginPath(); ctx.rect(0, TOP, a.W, N * S); ctx.clip();
        grid.forEach((row, r) => row.forEach((b, c) => {
          const x = (c + .5) * S, y = b.y + S / 2, sel = path.some(q => q.r === r && q.c === c);
          ctx.fillStyle = COLORS[b.k]; shape(ctx, b.k, x, y, S * (sel ? .41 : .33));
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 6, y - 3, 3, 0, 7); ctx.arc(x + 6, y - 3, 3, 0, 7); ctx.fill();
          if (b.bomb) { ctx.strokeStyle = '#2b1d4e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, S * .44, 0, 7); ctx.stroke(); }
        }));
        ctx.restore();
        if (path.length > 1) {
          ctx.strokeStyle = '#2b1d4eaa'; ctx.lineWidth = 7; ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath();
          path.forEach(p => ctx.lineTo((p.c + .5) * S, TOP + (p.r + .5) * S)); ctx.stroke();
        }
      },
    };
  },
});

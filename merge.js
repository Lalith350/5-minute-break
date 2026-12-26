// Merge Meadow: plant, match three, grow.
Arcade.register({
  id: 'merge',
  name: 'Merge Meadow',
  blurb: 'Plant seeds, match three, grow a garden.',
  help: 'Tap an empty square to plant the next piece.\n3 or more touching matches merge into something bigger.\nDon’t let the meadow fill up.',
  create(a) {
    const N = 6, S = 66, LEFT = (a.W - N * S) / 2, TOP = 135;
    const KINDS = [['🌱', '#d3f9d8'], ['🌷', '#ffdeeb'], ['🌳', '#b2f2bb'], ['🏡', '#ffe8cc'], ['🏰', '#e5dbff'], ['🌈', '#fff3bf']];
    let grid, next, after, cur = { r: 2, c: 2 }, flash = [];
    const draw1 = () => Math.random() < .82 ? 0 : Math.random() < .85 ? 1 : 2;
    function reset() { grid = Array.from({ length: N }, () => Array(N).fill(-1)); for (let i = 0; i < 7; i++) grid[Math.random() * N | 0][Math.random() * N | 0] = draw1(); }
    reset(); next = draw1(); after = draw1();

    function group(r, c) {
      const k = grid[r][c], seen = [[r, c]];
      for (let i = 0; i < seen.length; i++) for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const y = seen[i][0] + dr, x = seen[i][1] + dc;
        if (grid[y]?.[x] === k && !seen.some(p => p[0] === y && p[1] === x)) seen.push([y, x]);
      }
      return seen;
    }
    function plant(r, c) {
      if (grid[r]?.[c] !== -1) return a.beep(160, .05);
      grid[r][c] = next; next = after; after = draw1();
      a.add(5); a.beep(400, .05);
      let chain = 0, g;
      while (grid[r][c] < KINDS.length - 1 && (g = group(r, c)).length >= 3) {
        const k = grid[r][c]; chain++;
        g.forEach(([y, x]) => { grid[y][x] = -1; });
        grid[r][c] = k + 1;
        const pts = 40 * 3 ** k * (g.length - 2) * chain;
        a.add(pts); a.pop(LEFT + (c + .5) * S, TOP + r * S, '+' + pts + (chain > 1 ? ' chain!' : ''), '#2b8a3e'); a.beep(500 + k * 120 + chain * 60, .2);
        flash = [{ r, c, t: .3 }];
      }
      // Rainbows are the top prize: they pay out and float away.
      if (grid[r][c] === KINDS.length - 1) { grid[r][c] = -1; a.add(2000); a.pop(210, 100, 'Rainbow! +2000', '#6c3df4'); }
      if (grid.every(row => row.every(v => v >= 0))) {
        grid = grid.map(row => row.map(v => v <= 1 ? -1 : v));
        if (grid.every(row => row.every(v => v >= 0))) reset();
        a.add(-500); a.pop(210, 300, 'Meadow full! -500', '#d6204a'); a.beep(110, .4, 'sawtooth');
      }
    }

    return {
      get state() { return { grid }; },
      down(p) {
        const c = Math.floor((p.x - LEFT) / S), r = Math.floor((p.y - TOP) / S);
        if (r >= 0 && r < N && c >= 0 && c < N) { cur = { r, c }; plant(r, c); }
      },
      key(k, down) {
        if (!down) return;
        const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
        if (d) { cur = { r: (cur.r + d[0] + N) % N, c: (cur.c + d[1] + N) % N }; this.keys = true; }
        if (k === ' ' || k === 'Enter') plant(cur.r, cur.c);
      },
      update(dt) { flash.forEach(f => { f.t -= dt; }); flash = flash.filter(f => f.t > 0); },
      draw(ctx) {
        ctx.fillStyle = '#ebfbee'; ctx.fillRect(0, 0, a.W, a.H);
        const icon = (k, x, y, size) => { ctx.font = size + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(KINDS[k][0], x, y); };
        const tile = (x, y, w, color) => { ctx.fillStyle = color; ctx.fillRect(x + 3, y + 3, w - 6, w - 6); };
        Low.label(ctx, 'Next', 165, 40, 16);
        tile(195, 10, 62, KINDS[next][1]); icon(next, 226, 42, 34);
        tile(262, 22, 40, KINDS[after][1]); icon(after, 282, 43, 20);
        KINDS.forEach(([, color], k) => { const x = 24 + k * 66; tile(x, 82, 42, color); icon(k, x + 21, 104, 22); if (k < 5) Low.label(ctx, '›', x + 54, 102, 18); });
        grid.forEach((row, r) => row.forEach((v, c) => {
          const x = LEFT + c * S, y = TOP + r * S, f = flash.find(f => f.r === r && f.c === c);
          tile(x, y, S, v < 0 ? '#c0eb75' : KINDS[v][1]);
          if (v >= 0) icon(v, x + S / 2, y + S / 2 + 2, f ? 38 + f.t * 60 : 38);
        }));
        if (this.keys) { ctx.strokeStyle = '#6c3df4'; ctx.lineWidth = 4; ctx.strokeRect(LEFT + cur.c * S + 3, TOP + cur.r * S + 3, S - 6, S - 6); }
      },
    };
  },
});

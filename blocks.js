// Block Nest: fit shapes, clear rows and columns.
Arcade.register({
  id: 'blocks',
  name: 'Block Nest',
  blurb: 'Fit the shapes. Clear rows and columns.',
  help: 'Drag a shape onto the board.\nFill a row or column to clear it. Several at once pays more.\nKeys: 1-3 pick, arrows move, Enter place.',
  create(a) {
    const N = 8, S = 48, LEFT = (a.W - N * S) / 2, TOP = 54, TRAY = 500;
    const SHAPES = ['#', '##', '#/#', '###', '#/#/#', '##/##', '##/#.', '##/.#', '#./##', '.#/##', '###/.#.', '####', '#/#/#/#', '##./.##', '.##/##.', '###/###'];
    const COLORS = ['#ff6b6b', '#ff922b', '#fab005', '#40c057', '#228be6', '#7950f2', '#e64980'];
    let grid, tray, drag = null, sel = 0, cur = { r: 3, c: 3 }, keys = false, streak = 0;
    const piece = () => ({ cells: SHAPES[Math.random() * SHAPES.length | 0].split('/').flatMap((row, r) => [...row].flatMap((ch, c) => ch === '#' ? [[r, c]] : [])), color: COLORS[Math.random() * COLORS.length | 0] });
    const empty = () => Array.from({ length: N }, () => Array(N).fill(null));
    const size = p => [Math.max(...p.cells.map(c => c[0])) + 1, Math.max(...p.cells.map(c => c[1])) + 1];
    const fits = (p, r, c) => p.cells.every(([y, x]) => grid[r + y]?.[c + x] === null);
    const anyFit = () => tray.some(p => p && grid.some((row, r) => row.some((_, c) => fits(p, r, c))));
    grid = empty(); tray = [piece(), piece(), piece()];

    function place(i, r, c) {
      const p = tray[i];
      if (!p || !fits(p, r, c)) return a.beep(160, .05);
      p.cells.forEach(([y, x]) => { grid[r + y][c + x] = p.color; });
      tray[i] = null; a.add(p.cells.length * 5); a.beep(380, .06);
      const rows = [], cols = [];
      for (let k = 0; k < N; k++) {
        if (grid[k].every(v => v)) rows.push(k);
        if (grid.every(row => row[k])) cols.push(k);
      }
      const n = rows.length + cols.length;
      if (n) {
        rows.forEach(k => grid[k].fill(null)); cols.forEach(k => grid.forEach(row => { row[k] = null; }));
        streak++;
        const pts = 100 * n * n * Math.min(streak, 5);
        a.add(pts); a.pop(210, 240, `+${pts}${streak > 1 ? '  streak x' + Math.min(streak, 5) : ''}`, '#2b8a3e'); a.beep(600 + n * 150, .25);
      } else if (tray.every(v => !v)) streak = 0;
      if (tray.every(v => !v)) tray = [piece(), piece(), piece()];
      if (!anyFit()) {
        grid = empty(); tray = [piece(), piece(), piece()]; streak = 0;
        a.add(-300); a.pop(210, 240, 'No room! -300', '#d6204a'); a.beep(110, .4, 'sawtooth');
      }
    }
    // The dragged shape floats above the finger so it stays visible.
    function spot(d) {
      const [h, w] = size(tray[d.i]);
      return { r: Math.round((d.y - 70 - h * S / 2 - TOP) / S), c: Math.round((d.x - w * S / 2 - LEFT) / S) };
    }

    return {
      get state() { return { grid, tray }; },
      down(p) {
        const i = Math.floor(p.x / 140);
        if (p.y > TRAY - 55 && tray[i]) { drag = { id: p.id, i, x: p.x, y: p.y }; keys = false; }
      },
      move(p) { if (drag && p.id === drag.id) { drag.x = p.x; drag.y = p.y; } },
      up(p) {
        if (!drag || (p && p.id !== drag.id)) return;
        const d = drag, at = spot(d); drag = null;
        if (d.y < TRAY - 55) place(d.i, at.r, at.c);
      },
      release() { drag = null; },
      key(k, down) {
        if (!down) return;
        if ('123'.includes(k)) { sel = +k - 1; keys = true; }
        const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
        if (d) { cur = { r: Math.max(0, Math.min(N - 1, cur.r + d[0])), c: Math.max(0, Math.min(N - 1, cur.c + d[1])) }; keys = true; }
        if (k === 'Enter' || k === ' ') { if (!tray[sel]) sel = tray.findIndex(v => v); place(sel, cur.r, cur.c); }
      },
      update() {},
      draw(ctx) {
        ctx.fillStyle = '#f3f0ff'; ctx.fillRect(0, 0, a.W, a.H);
        const sq = (x, y, s, color) => { ctx.fillStyle = color; ctx.fillRect(x + 2, y + 2, s - 4, s - 4); };
        grid.forEach((row, r) => row.forEach((v, c) => sq(LEFT + c * S, TOP + r * S, S, v || '#ddd6fe')));
        const ghost = (p, r, c) => { ctx.globalAlpha = .45; p.cells.forEach(([y, x]) => { if (r + y >= 0 && r + y < N && c + x >= 0 && c + x < N) sq(LEFT + (c + x) * S, TOP + (r + y) * S, S, fits(p, r, c) ? p.color : '#868e96'); }); ctx.globalAlpha = 1; };
        if (drag && drag.y < TRAY - 55) { const at = spot(drag); ghost(tray[drag.i], at.r, at.c); }
        if (keys && tray[sel]) ghost(tray[sel], cur.r, cur.c);
        tray.forEach((p, i) => {
          if (!p || drag?.i === i) return;
          const [h, w] = size(p);
          p.cells.forEach(([y, x]) => sq(70 + i * 140 - w * 12 + x * 24, TRAY - h * 12 + y * 24, 24, p.color));
          if (keys && sel === i) { ctx.strokeStyle = '#6c3df4'; ctx.lineWidth = 3; ctx.strokeRect(12 + i * 140, TRAY - 55, 116, 110); }
        });
        if (drag) { const p = tray[drag.i], [h, w] = size(p); p.cells.forEach(([y, x]) => sq(drag.x - w * S / 2 + x * S, drag.y - 70 - h * S / 2 + y * S, S, p.color)); }
        Low.label(ctx, streak > 1 ? 'Streak x' + Math.min(streak, 5) : 'Fill a row or column', 210, 28, 16);
      },
    };
  },
});

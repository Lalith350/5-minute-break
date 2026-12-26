// Berry Trail: a growing caterpillar. Crashes cost points, not the game.
Arcade.register({
  id: 'trail',
  name: 'Berry Trail',
  blurb: 'Gobble berries, grow long, don’t tie yourself in a knot.',
  help: 'Swipe or use arrow keys / WASD to steer.\nEat again quickly to build a multiplier. Gold berries are worth 5x but vanish.\nCrashing costs points and length.',
  create(a) {
    const N = 15, M = 19, S = 28, TOP = a.H - M * S;
    let body, dir, queue, grow, food, gold = null, acc = 0, stun = 1, mult = 1, multT = 0, touch = null;

    function spawn() {
      body = [{ x: 4, y: 9 }, { x: 3, y: 9 }, { x: 2, y: 9 }];
      dir = { x: 1, y: 0 }; queue = []; grow = 0;
    }
    function empty() {
      const free = [];
      for (let x = 0; x < N; x++) for (let y = 0; y < M; y++)
        if (!body.some(b => b.x === x && b.y === y) && !(food && food.x === x && food.y === y) && !(gold && gold.x === x && gold.y === y))
          free.push({ x, y });
      return free[Math.floor(Math.random() * free.length)];
    }
    spawn(); food = empty();

    function turn(x, y) {
      const from = queue[queue.length - 1] || dir;
      if (queue.length < 3 && x * from.x + y * from.y === 0) queue.push({ x, y });
    }

    function step() {
      dir = queue.shift() || dir;
      const h = { x: body[0].x + dir.x, y: body[0].y + dir.y };
      const tail = grow > 0 ? body : body.slice(0, -1);
      if (h.x < 0 || h.y < 0 || h.x >= N || h.y >= M || tail.some(b => b.x === h.x && b.y === h.y)) {
        const lost = 100 + body.length * 5;
        a.add(-lost); a.pop(a.W / 2, a.H / 2, 'Bonk! -' + lost, '#d6204a'); a.beep(110, 0.3, 'sawtooth');
        mult = 1; multT = 0; stun = 1.2; spawn();
        if (body.some(b => b.x === food.x && b.y === food.y)) food = empty();
        gold = null;
        return;
      }
      body.unshift(h);
      const ateFood = h.x === food.x && h.y === food.y;
      const ateGold = gold && h.x === gold.x && h.y === gold.y;
      if (ateFood || ateGold) {
        mult = multT > 0 ? Math.min(mult + 1, 5) : 1; multT = 5;
        const pts = (ateGold ? 250 : 50) * mult;
        a.add(pts); a.pop((h.x + .5) * S, TOP + h.y * S, '+' + pts); a.beep(ateGold ? 900 : 500 + mult * 60);
        grow += ateGold ? 2 : 1;
        if (ateGold) gold = null;
        else {
          food = empty();
          if (!gold && Math.random() < .18) { gold = empty(); gold.t = 6; }
        }
      }
      if (grow > 0) grow--; else body.pop();
    }

    function dot(ctx, p, r, color) {
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc((p.x + .5) * S, TOP + (p.y + .5) * S, r, 0, 7); ctx.fill();
    }

    return {
      key(k, down) {
        if (!down) return;
        const d = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] }[k];
        if (d) turn(...d);
      },
      down(p) { touch = p; },
      move(p) {
        if (!touch) return;
        const dx = p.x - touch.x, dy = p.y - touch.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
        if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy));
        touch = p;
      },
      up() { touch = null; },
      release() { touch = null; },
      update(dt) {
        multT -= dt;
        if (gold && (gold.t -= dt) <= 0) gold = null;
        if (stun > 0) { stun -= dt; return; }
        acc += dt;
        const speed = 0.17 - 0.07 * (1 - a.left / 300); // speeds up over the 5 minutes
        while (acc >= speed && stun <= 0) { acc -= speed; step(); }
      },
      draw(ctx) {
        ctx.fillStyle = '#2b1d4e'; ctx.fillRect(0, 0, a.W, TOP);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 15px system-ui';
        ctx.fillText('Length ' + body.length + (multT > 0 && mult > 1 ? '   •   x' + mult : ''), a.W / 2, TOP / 2);
        for (let x = 0; x < N; x++) for (let y = 0; y < M; y++) {
          ctx.fillStyle = (x + y) % 2 ? '#c9f27b' : '#bdea6b'; ctx.fillRect(x * S, TOP + y * S, S, S);
        }
        dot(ctx, food, 11, '#ff3d6e');
        if (gold && (gold.t > 2 || Math.floor(gold.t * 8) % 2)) { dot(ctx, gold, 13, '#ff9500'); dot(ctx, gold, 7, '#ffe14d'); }
        for (let i = body.length - 1; i >= 0; i--) dot(ctx, body[i], i ? 12 : 14, i ? (i % 2 ? '#6c3df4' : '#9b6bff') : '#4a22c9');
        const h = body[0];
        for (const side of [-1, 1]) {
          const e = { x: h.x + dir.x * .15 - dir.y * side * .2, y: h.y + dir.y * .15 + dir.x * side * .2 };
          dot(ctx, e, 4.5, '#fff'); dot(ctx, e, 2, '#000');
        }
      },
    };
  },
});

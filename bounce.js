// Brick Party: paddle, ball, bricks, falling power-ups.
Arcade.register({
  id: 'bounce',
  name: 'Brick Party',
  blurb: 'Smash every brick. Catch the party power-ups.',
  help: 'Drag, move the mouse, or use arrow keys. Tap or press Space to launch.\nCatch W (wide), M (multiball) and F (fireball).\nDropping your last ball costs 200 points.',
  create(a) {
    const COLS = 8, BW = a.W / COLS, BH = 24, R = 8, PY = a.H - 34;
    const COLORS = ['#ff4f6d', '#ffb11f', '#3fcf6a', '#2fb8ff', '#9b5cff'];
    let px = a.W / 2, balls, bricks, drops = [], wide = 0, fire = 0, level = 0, streak = 0, held = {};
    const pw = () => wide > 0 ? 130 : 84;
    const stuck = () => ({ x: px, y: PY - R - 1, vx: 0, vy: 0, stuck: true, wait: 2.5 });

    function build() {
      level++;
      bricks = [];
      const rows = Math.min(4 + level, 8), pattern = level % 3;
      for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
        if (pattern === 2 && (r + c) % 2 && r % 2) continue;
        if (pattern === 0 && (c === 3 || c === 4) && r % 3 === 1) continue;
        bricks.push({ x: c * BW, y: 40 + r * BH, hp: level > 1 && r === 0 ? 2 : 1, color: COLORS[r % COLORS.length] });
      }
      balls = [stuck()]; drops = []; fire = 0;
    }
    build();

    const speed = () => Math.min(330 + level * 25, 460);
    function launch() {
      for (const b of balls) if (b.stuck) {
        const ang = -Math.PI / 2 + (Math.random() - .5) * .8;
        b.vx = Math.cos(ang) * speed(); b.vy = Math.sin(ang) * speed(); b.stuck = false; a.beep(520);
      }
    }

    function hit(br) {
      br.hp--; streak++;
      const pts = 10 * Math.min(1 + Math.floor(streak / 4), 5);
      a.add(pts); a.beep(350 + Math.min(streak, 20) * 30, 0.05);
      if (br.hp > 0 && fire <= 0) return;
      br.hp = 0;
      if (Math.random() < .13) drops.push({ x: br.x + BW / 2, y: br.y, type: 'WMF'[Math.floor(Math.random() * 3)] });
    }

    function power(type) {
      a.beep(900, 0.2);
      if (type === 'W') wide = 12;
      if (type === 'F') fire = 7;
      if (type === 'M') {
        const src = balls.find(b => !b.stuck);
        if (!src) { launch(); return power('M'); }
        for (const t of [-.45, .45]) if (balls.length < 9) {
          const c = Math.cos(t), s = Math.sin(t);
          balls.push({ ...src, vx: src.vx * c - src.vy * s, vy: src.vx * s + src.vy * c });
        }
      }
    }

    function moveBall(b, dt) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); }
      if (b.x > a.W - R) { b.x = a.W - R; b.vx = -Math.abs(b.vx); }
      if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }
      if (b.vy > 0 && b.y + R >= PY && b.y - R < PY + 12 && Math.abs(b.x - px) <= pw() / 2 + R) {
        const off = Math.max(-1, Math.min(1, (b.x - px) / (pw() / 2)));
        const ang = -Math.PI / 2 + off * 1.1;
        b.vx = Math.cos(ang) * speed(); b.vy = Math.sin(ang) * speed(); b.y = PY - R;
        streak = 0; a.beep(220, 0.05);
      }
      for (const br of bricks) {
        if (br.hp <= 0) continue;
        const nx = Math.max(br.x, Math.min(b.x, br.x + BW)), ny = Math.max(br.y, Math.min(b.y, br.y + BH));
        if ((b.x - nx) ** 2 + (b.y - ny) ** 2 > R * R) continue;
        hit(br);
        if (fire > 0) continue;
        if (b.x >= br.x && b.x <= br.x + BW) b.vy = b.y < br.y + BH / 2 ? -Math.abs(b.vy) : Math.abs(b.vy);
        else b.vx = b.x < br.x + BW / 2 ? -Math.abs(b.vx) : Math.abs(b.vx);
        break;
      }
    }

    const clamp = () => { px = Math.max(pw() / 2, Math.min(a.W - pw() / 2, px)); };

    return {
      key(k, down) { if (k === 'ArrowLeft' || k === 'ArrowRight') held[k] = down; if (k === ' ' && down) launch(); },
      down(p) { px = p.x; clamp(); },
      move(p) { px = p.x; clamp(); },
      up() { launch(); },
      release() { held = {}; },
      update(dt) {
        wide -= dt; fire -= dt;
        px += ((held.ArrowRight ? 1 : 0) - (held.ArrowLeft ? 1 : 0)) * 520 * dt; clamp();
        for (const b of balls) {
          if (b.stuck) { b.x = px; b.y = PY - R - 1; if ((b.wait -= dt) <= 0) launch(); continue; }
          for (let i = 0; i < 4; i++) moveBall(b, dt / 4);
        }
        balls = balls.filter(b => b.y < a.H + R);
        bricks = bricks.filter(b => b.hp > 0);
        for (const d of drops) {
          d.y += 140 * dt;
          if (d.y > PY - 8 && d.y < PY + 16 && Math.abs(d.x - px) < pw() / 2 + 10) { d.done = true; power(d.type); }
        }
        drops = drops.filter(d => !d.done && d.y < a.H + 20);
        if (!bricks.length) {
          const bonus = 500 * level;
          a.add(bonus); a.pop(a.W / 2, a.H / 2, 'Level clear! +' + bonus); a.beep(1000, 0.4); build();
        } else if (!balls.length) {
          a.add(-200); a.pop(a.W / 2, PY - 60, '-200', '#d6204a'); a.beep(110, 0.3, 'sawtooth');
          streak = 0; wide = 0; fire = 0; balls = [stuck()];
        }
      },
      draw(ctx) {
        ctx.fillStyle = '#fff7e6'; ctx.fillRect(0, 0, a.W, a.H);
        ctx.fillStyle = '#2b1d4e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 16px system-ui';
        ctx.fillText('Level ' + level, a.W / 2, 20);
        for (const b of bricks) {
          ctx.fillStyle = b.color; ctx.fillRect(b.x + 2, b.y + 2, BW - 4, BH - 4);
          if (b.hp > 1) { ctx.strokeStyle = '#2b1d4e'; ctx.lineWidth = 3; ctx.strokeRect(b.x + 4, b.y + 4, BW - 8, BH - 8); }
        }
        for (const d of drops) {
          ctx.fillStyle = '#2b1d4e'; ctx.beginPath(); ctx.arc(d.x, d.y, 13, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = '900 15px system-ui'; ctx.fillText(d.type, d.x, d.y + 1);
        }
        ctx.fillStyle = '#6c3df4'; ctx.fillRect(px - pw() / 2, PY, pw(), 12);
        ctx.fillStyle = fire > 0 ? '#ff5a1f' : '#2b1d4e';
        for (const b of balls) { ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 7); ctx.fill(); }
      },
    };
  },
});

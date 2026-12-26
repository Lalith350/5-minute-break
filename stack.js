// Sky Stack: one-tap low-poly tower building.
Arcade.register({
  id: 'stack',
  name: 'Sky Stack',
  blurb: 'One tap. Stack blocks as high as you dare.',
  help: 'Tap or press Space to drop the sliding block.\nAnything hanging over is sliced off.\nPerfect drops build a combo and widen the block.',
  create(a) {
    const BASE = 7, H = 1.2;
    let tower, cur, combo = 0, best = 0, camY = 0, bits = [], t = 0;
    const hue = i => ['#ff6b6b', '#ff922b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa', '#f783ac'][i % 7];
    function next() {
      const top = tower[tower.length - 1], axis = tower.length % 2 ? 'x' : 'z';
      cur = { ...top, y: top.y + H, axis, dir: 1, color: hue(tower.length) };
      cur[axis] = -9;
    }
    function reset() { tower = [{ x: 0, z: 0, w: BASE, d: BASE, y: 0, color: hue(0) }]; combo = 0; next(); }
    reset();

    function drop() {
      const top = tower[tower.length - 1], k = cur.axis, size = k === 'x' ? 'w' : 'd';
      const off = cur[k] - top[k], over = cur[size] - Math.abs(off);
      if (over <= .15) {
        bits.push({ ...cur, v: 0 });
        a.add(-200); a.pop(210, 200, 'Toppled! -200', '#d6204a'); a.beep(110, .4, 'sawtooth'); return reset();
      }
      if (Math.abs(off) < .3) {
        combo++; cur[k] = top[k];
        if (combo >= 3) cur[size] = Math.min(BASE, cur[size] + .5);
        a.add(30 + combo * 20); a.pop(210, 200, 'Perfect x' + combo, '#e8590c'); a.beep(500 + combo * 60, .2);
      } else {
        combo = 0;
        bits.push({ ...cur, [size]: Math.abs(off), [k]: top[k] + Math.sign(off) * (top[size] / 2 + Math.abs(off) / 2), v: 0 });
        cur[size] = over; cur[k] = top[k] + off / 2;
        a.add(20); a.beep(330, .1);
      }
      tower.push({ ...cur }); best = Math.max(best, tower.length - 1); next();
    }

    function faces(b) {
      const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, y0 = b.y, y1 = b.y + H;
      return [
        Low.face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], b.color),
        Low.face([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], b.color),
        Low.face([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], b.color),
      ];
    }

    return {
      get state() { return { tower, cur, best }; },
      key(k, down) { if (down && (k === ' ' || k === 'Enter')) drop(); },
      down() { drop(); },
      update(dt) {
        t += dt;
        const speed = 8 + Math.min(tower.length, 40) * .17;
        cur[cur.axis] += cur.dir * speed * dt;
        if (Math.abs(cur[cur.axis]) > 9) { cur.dir = -Math.sign(cur[cur.axis]); cur[cur.axis] = Math.sign(cur[cur.axis]) * 9; }
        for (const b of bits) { b.v += 30 * dt; b.y -= b.v * dt; }
        bits = bits.filter(b => b.y > camY - 30);
        camY += (cur.y - camY) * Math.min(1, dt * 5);
      },
      draw(ctx) {
        const pitch = .55, yaw = Math.PI / 4, D = 24, f = Math.cos(pitch) * D;
        const cam = { x: -Math.sin(yaw) * f, y: camY + Math.sin(pitch) * D, z: -Math.cos(yaw) * f, yaw, pitch };
        const g = ctx.createLinearGradient(0, 0, 0, a.H);
        g.addColorStop(0, tower.length > 30 ? '#2b2b6b' : '#8fd3ff'); g.addColorStop(1, '#ffd6e8');
        ctx.fillStyle = g; ctx.fillRect(0, 0, a.W, a.H);
        // Painted bottom to top so upper blocks always cover lower ones.
        for (const b of tower.slice(-18)) Low.paint(ctx, cam, faces(b), '#ffd6e8');
        for (const b of [...bits, cur]) Low.paint(ctx, cam, faces(b), '#ffd6e8');
        Low.label(ctx, tower.length - 1, 210, 60, 54);
        Low.label(ctx, 'Tallest: ' + best, 210, 104, 14);
      },
    };
  },
});

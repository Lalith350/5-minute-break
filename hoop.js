// Hoop Hero: flick low-poly basketballs.
Arcade.register({
  id: 'hoop',
  name: 'Hoop Hero',
  blurb: 'Flick to shoot. Sink streaks to catch fire.',
  help: 'Swipe up to shoot. Longer swipes throw farther.\nKeys: left/right to aim, hold Space for power.\nThe hoop starts moving once you get hot.',
  create(a) {
    const HY = 7, HZ = 14, G = 20;
    let ball = null, made = 0, streak = 0, hx = 0, t = 0, start = null, aim = 0, power = 0, charging = false, held = {};
    function shoot(side, p) {
      if (ball) return;
      // A little forgiveness around the perfect strength.
      if (Math.abs(p - 1) < .03) p = 1;
      ball = { x: 0, y: 2, z: 0, vx: side, vy: 16.17 * p, vz: 11.67 * p, scored: false, rim: false, t: 0 };
      a.beep(330, .1);
    }
    function end() {
      if (!ball.scored) { streak = 0; a.pop(210, 220, 'Miss', '#868e96'); }
      ball = null;
    }
    return {
      get state() { return { ball, made, hx }; },
      key(k, down) {
        if (k === 'ArrowLeft' || k === 'ArrowRight') held[k] = down;
        if (k === ' ') { if (down && !ball) charging = true; else if (!down && charging) { charging = false; shoot(aim, .55 + power * .7); power = 0; } }
      },
      down(p) { start = { id: p.id, x: p.x, y: p.y }; },
      up(p) {
        if (!start || (p && p.id !== start.id)) return;
        const s = start; start = null;
        if (!p || s.y - p.y < 50) return;
        const len = Math.hypot(p.x - s.x, p.y - s.y);
        shoot((p.x - s.x) / (s.y - p.y) * 7, 1 + (Math.min(len, 420) - 220) * .0008);
      },
      release() { start = null; charging = false; power = 0; held = {}; },
      update(dt) {
        t += dt;
        hx = made >= 5 ? Math.sin(t * (made >= 12 ? 1.5 : .9)) * 4 : 0;
        aim += ((held.ArrowRight ? 1 : 0) - (held.ArrowLeft ? 1 : 0)) * 3 * dt;
        if (charging) power = Math.min(1, power + dt * .7);
        if (!ball) return;
        for (let i = 0; i < 4 && ball; i++) {
          const h = dt / 4, was = ball.y;
          ball.vy -= G * h; ball.x += ball.vx * h; ball.y += ball.vy * h; ball.z += ball.vz * h; ball.t += h;
          if (ball.z > HZ + 1.6 && Math.abs(ball.x - hx) < 3 && ball.y > HY - 1 && ball.y < HY + 4 && ball.vz > 0) { ball.vz *= -.45; a.beep(180, .1); }
          if (!ball.scored && was >= HY && ball.y < HY && ball.vy < 0) {
            const dx = ball.x - hx, dz = ball.z - HZ, d = Math.hypot(dx, dz);
            if (d < .85) {
              ball.scored = true; made++; streak++;
              const swish = d < .4, pts = (swish ? 150 : 100) * Math.min(streak, 5);
              a.add(pts); a.pop(210, 200, (swish ? 'Swish! +' : '+') + pts, '#e8590c'); a.beep(700 + streak * 60, .3);
              ball.vx = ball.vz = 0;
            } else if (d < 1.5) { ball.y = HY; ball.vy = Math.abs(ball.vy) * .45; ball.vx = dx / d * 4; ball.vz = dz / d * 4; a.beep(260, .12, 'square'); }
          }
          if (ball.y < .5 || ball.t > 4) end();
        }
      },
      draw(ctx) {
        const flat = [], solid = [];
        for (let z = -4; z < 30; z += 4) for (let x = -14; x < 14; x += 4)
          flat.push(Low.face([[x, 0, z], [x + 4, 0, z], [x + 4, 0, z + 4], [x, 0, z + 4]], (x + z) / 4 % 2 ? '#e8a95f' : '#dd9a4e'));
        Low.box(solid, hx, HY - .6, HZ + 1.8, 6, 3.8, .2, '#e7f5ff');
        Low.box(solid, 0, 0, HZ + 3, .6, HY, .6, '#495057');
        const rim = [];
        for (let i = 0; i < 12; i++) {
          const p = (j, r, y) => [hx + Math.cos(j * Math.PI / 6) * r, y, HZ + Math.sin(j * Math.PI / 6) * r];
          rim.push(Low.face([p(i, 1.25, HY), p(i + 1, 1.25, HY), p(i + 1, 1.25, HY - .25), p(i, 1.25, HY - .25)], '#ff5a1f'));
          if (i % 2) rim.push(Low.face([p(i, 1.2, HY - .2), p(i + 1, 1.2, HY - .2), p(i + .5, .7, HY - 1.5)], '#ffffff'));
        }
        solid.push(...rim);
        const b = ball || { x: 0, y: 2, z: 0 }, color = streak >= 3 ? '#ff4f1f' : '#ff922b';
        Low.cone(solid, b.x, b.y, b.z, .7, .75, color, 8, b.z); Low.cone(solid, b.x, b.y, b.z, .7, -.75, '#d9480f', 8, b.z);
        Low.scene(ctx, { x: 0, y: 6, z: -9, yaw: 0, pitch: 0 }, { sky: '#4c3a8a', ground: '#c98a48', flat, solid });
        Low.label(ctx, made + (made === 1 ? ' basket' : ' baskets'), 210, 30, 20);
        if (streak >= 3) Low.label(ctx, 'On fire!', 210, 58, 16, '#d9480f');
        if (charging) { ctx.fillStyle = '#fff6'; ctx.fillRect(110, 510, 200, 14); ctx.fillStyle = '#ffd43b'; ctx.fillRect(110, 510, 200 * power, 14); ctx.fillStyle = '#fff'; ctx.fillRect(110 + 200 * .643, 506, 3, 22); }
        else if (!ball) Low.label(ctx, 'Swipe up to shoot', 210, 525, 14);
      },
    };
  },
});

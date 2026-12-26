// Pin Party: low-poly bowling.
Arcade.register({
  id: 'bowl',
  name: 'Pin Party',
  blurb: 'Swipe to bowl. Chase strikes and spares.',
  help: 'Drag sideways to line up, then swipe up to bowl.\nThe angle of your swipe steers the ball.\nKeys: left/right to move, A/D to angle, Space to bowl.',
  create(a) {
    const HALF = 3, BR = .6, PR = .29;
    let pins, ball, ballNo, frame = 0, angle = 0, pos = 0, rolling = false, timer = 0, start = null, held = {}, msg = '', msgT = 0, strikes = 0;
    function rack() {
      pins = [];
      for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) pins.push({ x: (i - r / 2) * 1.55, z: 20 + r * 1.34, vx: 0, vz: 0, down: false });
      ballNo = 1; frame++;
    }
    function ready() { ball = { x: pos, z: 0, vx: 0, vz: 0, gutter: false }; rolling = false; timer = 0; }
    rack(); ready();
    const clampPos = () => { pos = Math.max(-2.4, Math.min(2.4, pos)); if (!rolling) ball.x = pos; };

    function bowl(ang) {
      if (rolling) return;
      ang = Math.max(-.16, Math.min(.16, ang));
      rolling = true; ball.vx = Math.sin(ang) * 20; ball.vz = Math.cos(ang) * 20; a.beep(100, .5, 'sawtooth');
    }
    function collide(p, q, rp, rq, mp, mq) {
      const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (!d || d >= rp + rq) return;
      const nx = dx / d, nz = dz / d, rel = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz;
      const push = rp + rq - d; q.x += nx * push; q.z += nz * push;
      if (rel <= 0) return;
      const j = 1.5 * rel / (1 / mp + 1 / mq);
      p.vx -= j / mp * nx; p.vz -= j / mp * nz; q.vx += j / mq * nx; q.vz += j / mq * nz;
      if (q.down === false) { q.down = true; a.beep(600 + Math.random() * 500, .05, 'square'); }
      if (p.down === false) p.down = true;
    }
    function score() {
      const fell = pins.filter(p => p.down).length;
      pins = pins.filter(p => !p.down);
      let pts = fell * 10, text = fell ? fell + (fell === 1 ? ' pin' : ' pins') : (ball.gutter ? 'Gutter ball' : 'Miss');
      if (!pins.length) {
        const strike = ballNo === 1;
        strikes = strike ? strikes + 1 : 0;
        pts += strike ? 200 * Math.min(strikes, 3) : 100;
        text = strike ? (strikes > 1 ? 'Strike x' + strikes + '!' : 'STRIKE!') : 'Spare!';
        a.beep(990, .4);
      } else if (ballNo === 2) strikes = 0;
      a.add(pts); msg = text + '  +' + pts; msgT = 1.8;
      if (!pins.length || ballNo === 2) rack(); else ballNo = 2;
      ready();
    }

    return {
      get state() { return { pins, rolling, frame }; },
      key(k, down) {
        if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(k)) held[k] = down;
        if (down && k === ' ') bowl(angle);
      },
      down(p) { if (!rolling) start = { id: p.id, x: p.x, y: p.y, pos }; },
      move(p) {
        if (!start || p.id !== start.id || rolling) return;
        if (start.y - p.y < 30) { pos = start.pos + (p.x - start.x) / 50; clampPos(); }
        angle = start.y - p.y > 30 ? Math.atan((p.x - start.x) / (start.y - p.y)) * .4 : 0;
      },
      up(p) {
        if (start && (!p || p.id === start.id)) { if (p && start.y - p.y > 60) bowl(Math.atan((p.x - start.x) / (start.y - p.y)) * .4); start = null; }
      },
      release() { start = null; held = {}; },
      update(dt) {
        msgT -= dt;
        if (!rolling) {
          pos += ((held.ArrowRight ? 1 : 0) - (held.ArrowLeft ? 1 : 0)) * 2.5 * dt; clampPos();
          angle += ((held.d ? 1 : 0) - (held.a ? 1 : 0)) * .15 * dt; angle = Math.max(-.16, Math.min(.16, angle));
          return;
        }
        timer += dt;
        for (let s = 0; s < 6; s++) {
          const h = dt / 6;
          ball.x += ball.vx * h; ball.z += ball.vz * h;
          if (!ball.gutter && Math.abs(ball.x) > HALF) { ball.gutter = true; ball.x = Math.sign(ball.x) * (HALF + .5); ball.vx = 0; }
          for (const p of pins) {
            p.x += p.vx * h; p.z += p.vz * h;
            const k = Math.max(0, 1 - 3.2 * h); p.vx *= k; p.vz *= k;
            if (!ball.gutter) collide(ball, p, BR, PR, 3, 1);
          }
          for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) collide(pins[i], pins[j], PR + (pins[i].down ? .2 : 0), PR, 1, 1);
        }
        if (timer > 2.6) score();
      },
      draw(ctx) {
        const camZ = Math.min(11, Math.max(0, ball.z - 2)) - 7;
        const flat = [], solid = [];
        const strip = (x0, x1, z0, z1, color) => flat.push(Low.face([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], color));
        for (let z = -4; z < 28; z += 4) {
          for (let i = 0; i < 6; i++) strip(-HALF + i, -HALF + i + 1, z, z + 4, i % 2 ? '#e8b878' : '#dfab68');
          strip(-HALF - 1, -HALF, z, z + 4, '#495057'); strip(HALF, HALF + 1, z, z + 4, '#495057');
        }
        for (const x of [-1.5, 0, 1.5]) flat.push(Low.face([[x - .2, 0, 7], [x + .2, 0, 7], [x, 0, 8.4]], '#6c3df4'));
        Low.box(solid, 0, 0, 27, 9, 4, .5, '#ff6b9d');
        for (const p of pins) {
          if (p.down && rolling) { Low.box(solid, p.x, 0, p.z, 1.2, .4, .4, '#ffffff', p.x * 2 + p.z); continue; }
          Low.cone(solid, p.x, 0, p.z, .42, 1.1, '#ffffff', 6); Low.box(solid, p.x, .65, p.z, .32, .2, .32, '#ff4f6d'); Low.box(solid, p.x, .85, p.z, .38, .5, .38, '#ffffff');
        }
        Low.cone(solid, ball.x, BR, ball.z, BR, BR, '#6c3df4', 8, ball.z); Low.cone(solid, ball.x, BR, ball.z, BR, -BR, '#4a22c9', 8, ball.z);
        if (!rolling) for (let i = 1; i < 6; i++) Low.box(solid, ball.x + Math.sin(angle) * i * 1.8, .05, Math.cos(angle) * i * 1.8, .15, .15, .4, '#ffffff', angle);
        Low.scene(ctx, { x: ball.x * .3, y: 5.5, z: camZ, yaw: 0, pitch: .33 }, { sky: '#3b2463', ground: '#2b1d4e', flat, solid });
        Low.label(ctx, `Frame ${frame}  •  Ball ${ballNo}`, 210, 28, 18);
        if (msgT > 0) Low.label(ctx, msg, 210, 80, 28);
        else if (!rolling) Low.label(ctx, 'Swipe up to bowl', 210, 535, 14);
      },
    };
  },
});

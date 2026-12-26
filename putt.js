// Putt Pals: low-poly mini golf. As many holes as you can in 5 minutes.
Arcade.register({
  id: 'putt',
  name: 'Putt Pals',
  blurb: 'Mini golf with bumpers, sand and water.',
  help: 'Drag back and let go to putt, like a slingshot.\nKeys: left/right to aim, hold Space for power.\nFewer strokes means more points.',
  create(a) {
    const W = 10, L = 36, R = .55, PTS = [1000, 600, 400, 250, 150, 50, 50, 50];
    const NAMES = ['Hole in one!', 'Great putt!', 'Nice!', 'In!', 'In!'];
    // [x, z, half width, half depth] blocks; sand and water are flat areas.
    const HOLES = [
      { walls: [], sand: [], water: [] },
      { walls: [[0, 18, 4, 1]], sand: [], water: [] },
      { walls: [[-4, 13, 6, .8], [4, 24, 6, .8]], sand: [], water: [] },
      { walls: [], sand: [[0, 20, 5, 3]], water: [] },
      { walls: [], sand: [], water: [[-5.5, 19, 4.5, 2.5], [5.5, 19, 4.5, 2.5]] },
      { walls: [[0, 14, 1.5, 1.5], [-5, 22, 1.5, 1.5], [5, 22, 1.5, 1.5]], sand: [[0, 27, 3, 1.5]], water: [] },
      { walls: [[0, 18, 3, .7]], sand: [], water: [], mover: 18 },
      { walls: [[-3, 17, .7, 8]], sand: [[5, 27, 3, 2]], water: [[3.5, 14, 2.5, 2]] },
    ];
    let n = 0, hole, ball, cup, strokes, drag = null, aim = 0, power = 0, charging = false, held = {}, wait = 0, t = 0, last;

    function build() {
      hole = HOLES[n < HOLES.length ? n : 1 + Math.floor(Math.random() * (HOLES.length - 1))];
      n++; strokes = 0; aim = 0; power = 0; charging = false; drag = null;
      ball = { x: 0, z: 3, vx: 0, vz: 0 };
      cup = { x: Math.random() * 12 - 6, z: 32 };
      last = { x: ball.x, z: ball.z };
    }
    build();

    const moving = () => Math.hypot(ball.vx, ball.vz) > .25;
    const inside = (areas, x, z) => areas.some(([cx, cz, w, d]) => Math.abs(x - cx) < w && Math.abs(z - cz) < d);
    function hit(ang, pw) {
      if (moving() || wait > 0 || pw < .06) return;
      last = { x: ball.x, z: ball.z };
      ball.vx = Math.sin(ang) * pw * 36; ball.vz = Math.cos(ang) * pw * 36; strokes++; a.beep(380, .08);
    }
    function blocks() {
      return hole.mover ? [...hole.walls.slice(1), [Math.sin(t * 1.3) * 6, hole.mover, 3, .7]] : hole.walls;
    }
    function step(dt) {
      ball.x += ball.vx * dt; ball.z += ball.vz * dt;
      if (Math.abs(ball.x) > W - R) { ball.x = Math.sign(ball.x) * (W - R); ball.vx *= -.8; a.beep(200, .04); }
      if (ball.z < R) { ball.z = R; ball.vz *= -.8; }
      if (ball.z > L - R) { ball.z = L - R; ball.vz *= -.8; }
      for (const [cx, cz, w, d] of blocks()) {
        const dx = ball.x - cx, dz = ball.z - cz, ox = w + R - Math.abs(dx), oz = d + R - Math.abs(dz);
        if (ox <= 0 || oz <= 0) continue;
        if (ox < oz) { ball.x += Math.sign(dx) * ox; ball.vx = Math.sign(dx) * Math.abs(ball.vx) * .8; }
        else { ball.z += Math.sign(dz) * oz; ball.vz = Math.sign(dz) * Math.abs(ball.vz) * .8; }
        a.beep(240, .04);
      }
      const sp = Math.hypot(ball.vx, ball.vz), drop = (inside(hole.sand, ball.x, ball.z) ? 40 : 9) * dt, k = sp ? Math.max(0, sp - drop - sp * .5 * dt) / sp : 0;
      ball.vx *= k; ball.vz *= k;
    }
    function finish(made) {
      const pts = made ? PTS[Math.min(strokes, 8) - 1] : 0;
      a.add(pts); a.pop(210, 200, made ? `${NAMES[Math.min(strokes, 5) - 1]} +${pts}` : 'Next hole!', '#2b8a3e'); a.beep(made ? 990 : 300, .35);
      wait = 1.2;
    }

    return {
      get state() { return { ball, cup, strokes, n, wait, moving: moving() }; },
      key(k, down) {
        if (k === 'ArrowLeft' || k === 'ArrowRight') held[k] = down;
        if (k === ' ') { if (down && !moving()) charging = true; else if (!down && charging) { charging = false; hit(aim, power); power = 0; } }
      },
      down(p) { if (!moving()) drag = { id: p.id, x0: p.x, y0: p.y }; },
      move(p) {
        if (!drag || p.id !== drag.id) return;
        const dx = drag.x0 - p.x, dy = p.y - drag.y0;
        aim = Math.atan2(dx, dy); power = Math.min(1, Math.hypot(dx, dy) / 170);
      },
      up(p) { if (drag && (!p || p.id === drag.id)) { drag = null; hit(aim, power); power = 0; } },
      release() { drag = null; held = {}; charging = false; power = 0; },
      update(dt) {
        t += dt;
        if (wait > 0) { if ((wait -= dt) <= 0) build(); return; }
        aim += ((held.ArrowRight ? 1 : 0) - (held.ArrowLeft ? 1 : 0)) * 1.4 * dt;
        if (charging) power = Math.min(1, power + dt * .8);
        const was = moving();
        for (let i = 0; i < 4; i++) {
          if (!moving()) break;
          step(dt / 4);
          if (Math.hypot(ball.x - cup.x, ball.z - cup.z) < 1.1 && Math.hypot(ball.vx, ball.vz) < 17) { ball.x = cup.x; ball.z = cup.z; ball.vx = ball.vz = 0; return finish(true); }
          if (inside(hole.water, ball.x, ball.z)) { Object.assign(ball, last, { vx: 0, vz: 0 }); strokes++; a.pop(210, 260, 'Splash! +1 stroke', '#1971c2'); a.beep(130, .3); }
        }
        if (was && !moving()) { ball.vx = ball.vz = 0; if (strokes >= 8) finish(false); }
      },
      draw(ctx) {
        const flat = [], solid = [];
        const rect = (cx, cz, w, d, color) => flat.push(Low.face([[cx - w, 0, cz - d], [cx + w, 0, cz - d], [cx + w, 0, cz + d], [cx - w, 0, cz + d]], color));
        for (let i = 0; i < 9; i++) rect(0, i * 4 + 2, W, 2, i % 2 ? '#69c96a' : '#5cbd60');
        for (const s of hole.sand) rect(...s, '#f4d58d');
        for (const w of hole.water) rect(...w, '#4dabf7');
        rect(cup.x, cup.z, .9, .9, '#1b3a2a');
        const wall = (cx, cz, w, d, color) => {
          const nx = Math.ceil(w), nz = Math.ceil(d);
          for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) Low.box(solid, cx - w + (i + .5) * 2 * w / nx, 0, cz - d + (j + .5) * 2 * d / nz, 2 * w / nx, 1.1, 2 * d / nz, color);
        };
        for (const s of [-1, 1]) wall(s * (W + .5), L / 2, .5, L / 2, '#b97a56');
        wall(0, -.5, W + 1, .5, '#b97a56'); wall(0, L + .5, W + 1, .5, '#b97a56');
        for (const b of blocks()) wall(...b, '#ff6b9d');
        Low.box(solid, cup.x, 0, cup.z + .3, .15, 4, .15, '#eeeeee');
        solid.push(Low.face([[cup.x, 4, cup.z + .3], [cup.x + 2, 3.4, cup.z + .3], [cup.x, 2.8, cup.z + .3]], '#ff4f6d'));
        if (wait <= 0 || ball.x !== cup.x) { Low.cone(solid, ball.x, R, ball.z, R * 1.2, R * 1.2, '#ffffff', 8); Low.cone(solid, ball.x, R, ball.z, R * 1.2, -R, '#dddddd', 8); }
        if (power > 0) for (let i = 1; i <= 1 + Math.round(power * 7); i++) Low.box(solid, ball.x + Math.sin(aim) * i * 1.4, .4, ball.z + Math.cos(aim) * i * 1.4, .4, .4, .4, power > .75 ? '#ff4f6d' : '#ffd43b');
        else if (!moving()) Low.box(solid, ball.x + Math.sin(aim) * 1.8, .4, ball.z + Math.cos(aim) * 1.8, .35, .35, .35, '#ffd43b');
        Low.scene(ctx, { x: 0, y: 28, z: -6, yaw: 0, pitch: .95 }, { sky: '#a5d8ff', ground: '#3f9b55', flat, solid });
        Low.label(ctx, 'Hole ' + n, 210, 30, 24);
        Low.label(ctx, 'Strokes ' + strokes, 210, 58, 15);
        Low.label(ctx, 'Drag back, then let go', 210, 525, 14);
      },
    };
  },
});

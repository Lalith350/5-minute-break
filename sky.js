// Sky Rings: fly a low-poly paper plane through hoops.
Arcade.register({
  id: 'sky',
  name: 'Sky Rings',
  blurb: 'Fly through hoops and dodge the balloons.',
  help: 'Drag to fly, or use arrow keys.\nFly through rings in a row for a combo. Dead center scores extra. Avoid balloons.',
  create(a) {
    let x = 0, y = 8, z = 0, combo = 0, safe = 0, next = 45, n = 0, lx = 0, ly = 8, drag = null, held = {}, things = [];
    const rand = (lo, hi) => lo + Math.random() * (hi - lo);
    const hills = new Map();
    function fill() {
      while (next < z + 160) {
        n++;
        lx = Math.max(-11, Math.min(11, lx + rand(-9, 9))); ly = Math.max(4, Math.min(14, ly + rand(-4, 4)));
        things.push({ type: 'ring', x: lx, y: ly, z: next });
        if (n % 2 === 0) things.push({ type: 'balloon', x: lx + rand(3.5, 7) * (Math.random() < .5 ? -1 : 1), y: ly + rand(-3, 3), z: next + 14 });
        next += 30;
      }
    }
    fill();
    const clamp = () => { x = Math.max(-13, Math.min(13, x)); y = Math.max(2, Math.min(17, y)); };
    function mesh(out, t) {
      if (t.type === 'balloon') {
        Low.cone(out, t.x, t.y, t.z, 1.5, 2, '#ff4f6d', 7); Low.cone(out, t.x, t.y, t.z, 1.5, -1.8, '#d6336c', 7);
        return;
      }
      const color = t.done ? '#ffffff' : '#ffb11f';
      for (let i = 0; i < 10; i++) {
        const p = (j, r) => [t.x + Math.cos(j * Math.PI / 5) * r, t.y + Math.sin(j * Math.PI / 5) * r, t.z];
        out.push(Low.face([p(i, 3), p(i + 1, 3), p(i + 1, 3.8), p(i, 3.8)], i % 2 ? color : (t.done ? '#dddddd' : '#ff7a1f')));
      }
    }

    return {
      key(k, down) { if (k.startsWith('Arrow') || 'wasd'.includes(k)) held[k] = down; },
      down(p) { drag = p; },
      move(p) { if (drag && p.id === drag.id) { x += (p.x - drag.x) * .08; y -= (p.y - drag.y) * .06; drag = p; clamp(); } },
      up() { drag = null; },
      release() { drag = null; held = {}; },
      update(dt) {
        const before = z;
        z += (22 + 16 * (1 - a.left / 300)) * dt; safe -= dt;
        const on = (k, l) => held[k] || held[l] ? 1 : 0;
        x += (on('ArrowRight', 'd') - on('ArrowLeft', 'a')) * 14 * dt;
        y += (on('ArrowUp', 'w') - on('ArrowDown', 's')) * 11 * dt; clamp();
        for (const t of things) {
          if (t.done || t.z > z || t.z <= before - 1) continue;
          t.done = true;
          const d = Math.hypot(t.x - x, t.y - y);
          if (t.type === 'ring') {
            if (d < 3) {
              combo = Math.min(combo + 1, 5);
              const pts = (d < 1.2 ? 150 : 100) * combo;
              a.add(pts); a.pop(210, 200, (d < 1.2 ? 'Bullseye +' : '+') + pts); a.beep(500 + combo * 90, .12);
            } else { combo = 0; a.pop(210, 200, 'Missed', '#868e96'); }
          } else if (d < 2 && safe <= 0) { safe = 1.5; combo = 0; a.add(-150); a.pop(210, 200, 'Pop! -150', '#d6204a'); a.beep(120, .3, 'sawtooth'); t.gone = true; }
        }
        things = things.filter(t => t.z > z - 10 && !t.gone);
        fill();
      },
      draw(ctx) {
        const cam = { x: x * .85, y: y + 2.6, z: z - 10, yaw: 0, pitch: .14 };
        const flat = [], solid = [];
        for (let i = Math.floor(z / 20); i < Math.floor(z / 20) + 9; i++) {
          if (!hills.has(i)) {
            const f = [];
            for (const s of [-1, 1]) Low.cone(f, s * rand(20, 34), -14, i * 20 + rand(0, 15), rand(9, 14), rand(12, 22), Math.random() < .5 ? '#51b46d' : '#74c365', 6);
            hills.set(i, f);
          }
          solid.push(...hills.get(i));
          flat.push(Low.face([[-7, -14, i * 20], [7, -14, i * 20], [7, -14, i * 20 + 20], [-7, -14, i * 20 + 20]], '#4dabf7'));
        }
        for (const t of things) mesh(solid, t);
        if (safe <= 0 || Math.floor(safe * 10) % 2) {
          solid.push(
            Low.face([[x, y, z + 2.2], [x - 2.2, y + .2, z - .8], [x, y + .1, z - .4]], '#ffffff'),
            Low.face([[x, y, z + 2.2], [x + 2.2, y + .2, z - .8], [x, y + .1, z - .4]], '#e5dbff'),
            Low.face([[x, y, z + 2.2], [x, y - .8, z - .6], [x, y + .1, z - .4]], '#9775fa'));
        }
        Low.scene(ctx, cam, { sky: '#a5d8ff', ground: '#8ccf7e', flat, solid });
        if (combo > 1) Low.label(ctx, 'Ring combo x' + combo, 210, 28, 16);
      },
    };
  },
});

// Snow Slide: low-poly downhill sledding.
Arcade.register({
  id: 'sled',
  name: 'Snow Slide',
  blurb: 'Sled downhill through flags, ramps and presents.',
  help: 'Drag left and right, or use arrow keys.\nPass between flags to build a combo. Grab presents, fly off ramps, dodge trees and rocks.',
  create(a) {
    let x = 0, z = 0, v = 20, air = 0, safe = 0, combo = 0, next = 30, row = 0, things = [], drag = null, held = {};
    const rand = (lo, hi) => lo + Math.random() * (hi - lo);
    function add(type, tx, tz) {
      const faces = [];
      if (type === 'tree') { Low.box(faces, tx, 0, tz, .7, 1, .7, '#8a5a3b'); Low.cone(faces, tx, .8, tz, 1.8, 4.2, '#2f8f6a', 6); }
      if (type === 'rock') Low.cone(faces, tx, 0, tz, 1.4, 1.5, '#7d7a96', 5, tz);
      if (type === 'gift') { Low.box(faces, tx, .2, tz, 1.3, 1.3, 1.3, '#ff4f6d', .6); Low.box(faces, tx, 1.5, tz, .4, .4, 1.4, '#ffd43b', .6); }
      if (type === 'gate') for (const s of [-2.8, 2.8]) { Low.box(faces, tx + s, 0, tz, .3, 3.6, .3, '#33304a'); Low.box(faces, tx + s + .7, 2.4, tz, 1.2, 1, .15, s < 0 ? '#ff4f6d' : '#2fb8ff'); }
      if (type === 'ramp') faces.push(Low.face([[tx - 2.5, 0, tz - 2], [tx + 2.5, 0, tz - 2], [tx + 2.5, 1.6, tz + 2], [tx - 2.5, 1.6, tz + 2]], '#9b5cff'));
      things.push({ type, x: tx, z: tz, faces });
    }
    function fill() {
      while (next < z + 170) {
        row++;
        const lane = rand(-12, 12), kind = row % 4;
        if (kind === 0) add('gate', lane, next);
        else if (kind === 2) add(Math.random() < .25 ? 'ramp' : 'gift', lane, next);
        for (let i = 0; i < 2; i++) {
          const ox = rand(-15, 15);
          if (Math.abs(ox - lane) > 6) add(Math.random() < .7 ? 'tree' : 'rock', ox, next + rand(-4, 4));
        }
        // Now and then, something right in your path, so you can't just sit still.
        if (row % 4 === 1 && Math.abs(x - lane) > 5) add('rock', x, next);
        for (const s of [-1, 1]) add('tree', s * rand(18, 24), next + rand(-5, 5));
        next += 13;
      }
    }
    fill();
    const clamp = () => { x = Math.max(-15, Math.min(15, x)); };

    return {
      key(k, down) { if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(k)) held[k] = down; },
      down(p) { drag = p; },
      move(p) { if (drag && p.id === drag.id) { x += (p.x - drag.x) * .09; drag = p; clamp(); } },
      up() { drag = null; },
      release() { drag = null; held = {}; },
      update(dt) {
        const top = 24 + 18 * (1 - a.left / 300);
        v += (top - v) * Math.min(1, dt * .8);
        const before = z;
        z += v * dt; air -= dt; safe -= dt;
        x += ((held.ArrowRight || held.d ? 1 : 0) - (held.ArrowLeft || held.a ? 1 : 0)) * 17 * dt; clamp();
        a.add(Math.floor(z / 5) - Math.floor(before / 5));
        for (const t of things) {
          if (t.done || t.z > z || t.z < before - 1) continue;
          t.done = true;
          const dx = Math.abs(t.x - x);
          if (t.type === 'gate') {
            if (dx < 2.8) { combo = Math.min(combo + 1, 5); a.add(100 * combo); a.pop(210, 300, 'Gate +' + 100 * combo); a.beep(500 + combo * 80); }
            else combo = 0;
          } else if (t.type === 'gift' && dx < 2) { a.add(150); a.pop(210, 300, 'Present +150', '#2b8a3e'); a.beep(1000, .12); t.faces = []; }
          else if (t.type === 'ramp' && dx < 3) { air = 1.1; a.add(200); a.pop(210, 260, 'Big air +200', '#6c3df4'); a.beep(800, .3); }
          else if ((t.type === 'tree' || t.type === 'rock') && dx < 1.7 && air <= 0 && safe <= 0) {
            v = 8; safe = 1.5; combo = 0; a.add(-150); a.pop(210, 300, 'Crash! -150', '#d6204a'); a.beep(110, .3, 'sawtooth');
          }
        }
        things = things.filter(t => t.z > z - 12);
        fill();
      },
      draw(ctx) {
        const h = air > 0 ? Math.sin((1.1 - air) / 1.1 * Math.PI) * 3.5 : 0;
        const cam = { x: x * .8, y: 6.5 + h * .5, z: z - 11, yaw: 0, pitch: .27 };
        const flat = [], solid = [];
        for (let i = Math.floor(z / 8) - 1; i < Math.floor(z / 8) + 18; i++)
          flat.push(Low.face([[-16, 0, i * 8], [16, 0, i * 8], [16, 0, i * 8 + 8], [-16, 0, i * 8 + 8]], i % 2 ? '#f4f9ff' : '#e6f0ff'));
        for (const t of things) (t.type === 'ramp' ? flat : solid).push(...t.faces);
        if (safe <= 0 || Math.floor(safe * 10) % 2) {
          Low.box(solid, x, h + .15, z, 2, .5, 2.8, '#d9480f');
          Low.box(solid, x, h + .65, z - .3, 1.2, 1.2, 1, '#6c3df4');
          Low.box(solid, x, h + 1.85, z - .3, .9, .8, .8, '#ffe3c2');
          Low.cone(solid, x, h + 2.65, z - .3, .6, 1, '#ff4f6d');
        }
        Low.scene(ctx, cam, { sky: '#b9d4ff', ground: '#dbe8ff', flat, solid });
        Low.label(ctx, Math.floor(z) + ' m', 210, 28);
        if (combo > 1) Low.label(ctx, 'Gate combo x' + combo, 210, 54, 15);
      },
    };
  },
});

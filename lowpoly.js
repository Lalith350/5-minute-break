// Tiny flat-shaded 3D renderer on a 2D canvas. No libraries.
const Low = (() => {
  const W = 420, H = 560, F = 360, NEAR = 0.6, FAR = 170;
  const cache = new Map();
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function tint(color, light, fog, sky) {
    const l = Math.round(light * 10), f = Math.round(fog * 8), key = color + l + ',' + f + sky;
    let v = cache.get(key);
    if (!v) {
      const c = rgb(color), s = rgb(sky);
      v = 'rgb(' + c.map((n, i) => Math.round(Math.min(255, n * l / 10) * (1 - f / 8) + s[i] * f / 8)).join() + ')';
      cache.set(key, v);
    }
    return v;
  }
  function face(pts, color) {
    const [a, b, c] = pts;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1;
    const light = .68 + .38 * Math.abs((n[0] * .4 + n[1] * .85 + n[2] * .33) / len);
    return { pts, color, light };
  }
  // Box sitting on height y, rotated by yaw around its centre.
  function box(out, x, y, z, w, h, d, color, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const p = (i, j, k) => [x + i * w / 2 * c + k * d / 2 * s, y + j * h, z - i * w / 2 * s + k * d / 2 * c];
    out.push(
      face([p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)], color),
      face([p(-1, 0, -1), p(1, 0, -1), p(1, 1, -1), p(-1, 1, -1)], color),
      face([p(1, 0, 1), p(-1, 0, 1), p(-1, 1, 1), p(1, 1, 1)], color),
      face([p(-1, 0, 1), p(-1, 0, -1), p(-1, 1, -1), p(-1, 1, 1)], color),
      face([p(1, 0, -1), p(1, 0, 1), p(1, 1, 1), p(1, 1, -1)], color));
  }
  function cone(out, x, y, z, r, h, color, sides = 5, spin = 0) {
    const top = [x, y + h, z];
    const p = i => [x + r * Math.cos(spin + i * 2 * Math.PI / sides), y, z + r * Math.sin(spin + i * 2 * Math.PI / sides)];
    for (let i = 0; i < sides; i++) out.push(face([p(i), p(i + 1), top], color));
  }
  function view(cam) {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    return p => {
      const dx = p[0] - cam.x, dy = p[1] - cam.y, dz = p[2] - cam.z;
      const x = dx * cy - dz * sy, z = dx * sy + dz * cy;
      return [x, dy * cp + z * sp, z * cp - dy * sp];
    };
  }
  function clip(pts) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], ain = a[2] > NEAR, bin = b[2] > NEAR;
      if (ain) out.push(a);
      if (ain !== bin) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
    }
    return out;
  }
  function paint(ctx, cam, faces, sky) {
    const tr = view(cam), list = [];
    for (const f of faces) {
      const v = f.pts.map(tr);
      const depth = v.reduce((s, p) => s + p[2], 0) / v.length;
      if (depth > FAR) continue;
      const c = clip(v);
      if (c.length > 2) list.push({ c, depth, f });
    }
    list.sort((a, b) => b.depth - a.depth);
    for (const { c, depth, f } of list) {
      ctx.fillStyle = ctx.strokeStyle = tint(f.color, f.light, Math.max(0, Math.min(1, (depth - 80) / (FAR - 80))), sky);
      ctx.beginPath();
      for (const p of c) ctx.lineTo(W / 2 + F * p[0] / p[2], H * .5 - F * p[1] / p[2]);
      ctx.closePath(); ctx.fill(); ctx.lineWidth = .7; ctx.stroke();
    }
  }
  // sky, ground, then flat things (roads, markings), then solid objects.
  function scene(ctx, cam, { sky, ground, flat = [], solid = [], backdrop }) {
    const horizon = H * .5 - F * Math.tan(cam.pitch);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = ground; ctx.fillRect(0, horizon, W, H - horizon);
    backdrop?.(ctx);
    paint(ctx, cam, flat, sky); paint(ctx, cam, solid, sky);
  }
  function label(ctx, text, x, y, size = 18, color = '#2b1d4e') {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${size}px system-ui`;
    ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  return { face, box, cone, paint, scene, label };
})();

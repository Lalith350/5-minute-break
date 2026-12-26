// Shared shell: menu, 5-minute timer, scores, pause, sound, input.
const Arcade = (() => {
  const W = 420, H = 560, DURATION = 300;
  const games = [];
  const TYPES = { 'All': null, '3D': ['kart', 'sled', 'sky', 'comet', 'goo', 'putt', 'hop', 'stack', 'bowl', 'hoop'], 'Puzzle': ['chain', 'merge', 'blocks', 'bubble'], 'Arcade': ['trail', 'bounce', 'beat'] };
  let filter = 'All';
  const $ = id => document.getElementById(id);
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  let def = null, game = null, state = 'menu', left = DURATION, score = 0, last = 0;
  let pops = [], muted = load('muted') === '1', audio = null;

  function load(k) { try { return localStorage.getItem('fmf:' + k); } catch { return null; } }
  function save(k, v) { try { localStorage.setItem('fmf:' + k, v); } catch {} }
  const best = id => Number(load('best:' + id)) || 0;

  function beep(freq = 440, dur = 0.08, type = 'triangle') {
    if (muted) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
    } catch {}
  }

  const api = {
    W, H, ctx, beep,
    add(n) { score = Math.max(0, score + Math.round(n)); $('score').textContent = score; },
    pop(x, y, text, color = '#2b1d4e') { pops.push({ x, y, text, color, t: 1 }); },
    get left() { return left; },
  };

  function fmt(s) { s = Math.ceil(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function hud() { $('time').textContent = fmt(left); $('fill').style.width = (left / DURATION * 100) + '%'; }

  function fit() {
    const availW = Math.min(window.innerWidth, 460) - 24;
    const availH = window.innerHeight - 100;
    const s = Math.max(0.4, Math.min(availW / W, availH / H));
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = W * s + 'px'; canvas.style.height = H * s + 'px';
    canvas.width = Math.round(W * s * dpr); canvas.height = Math.round(H * s * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }

  function overlay(title, text, button) {
    $('ov-title').textContent = title; $('ov-text').textContent = text;
    $('ov-go').textContent = button; $('overlay').hidden = false; $('ov-go').focus();
  }

  function menu() {
    state = 'menu'; game = null;
    $('game').hidden = true; $('menu').hidden = false;
    $('mute').textContent = muted ? 'Sound: off' : 'Sound: on';
    $('filters').replaceChildren(...Object.keys(TYPES).map(name => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', name === filter);
      b.onclick = () => { filter = name; menu(); };
      return b;
    }));
    $('cards').replaceChildren(...games.filter(g => !TYPES[filter] || TYPES[filter].includes(g.id)).map(g => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'card'; b.dataset.id = g.id;
      b.innerHTML = `<strong>${g.name}</strong><span>${g.blurb}</span><em>Best: ${best(g.id)}</em>`;
      b.onclick = () => open(g);
      return b;
    }));
  }

  function open(g) {
    def = g; $('menu').hidden = true; $('game').hidden = false;
    fit(); reset(); state = 'ready';
    overlay(g.name, g.help, 'Play');
  }

  function reset() {
    left = DURATION; score = 0; pops = [];
    game = def.create(api);
    $('score').textContent = 0; $('best').textContent = best(def.id); hud();
  }

  function go() {
    if (state === 'over') reset();
    state = 'play'; $('overlay').hidden = true; beep(660);
    document.activeElement.blur();
  }

  function pause() {
    if (state !== 'play') return;
    state = 'paused'; game.release?.();
    overlay('Paused', 'The clock is stopped.', 'Resume');
  }

  function finish() {
    state = 'over'; left = 0; hud(); game.release?.();
    const old = best(def.id), isNew = score > old;
    if (isNew) save('best:' + def.id, score);
    $('best').textContent = Math.max(old, score);
    beep(880, 0.4);
    overlay(isNew ? 'New best!' : "Time's up!", `You scored ${score}.`, 'Play again');
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000 || 0, 0.05);
    // The clock uses real elapsed time so slow devices still get exactly 5 minutes.
    const real = Math.min((now - last) / 1000 || 0, 1);
    last = now;
    if (game) {
      if (state === 'play') {
        left -= real; game.update(dt);
        pops.forEach(p => { p.t -= dt; p.y -= 40 * dt; });
        pops = pops.filter(p => p.t > 0);
        if (left <= 0) finish(); else hud();
      }
      ctx.clearRect(0, 0, W, H);
      game.draw(ctx);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '900 22px system-ui';
      for (const p of pops) {
        ctx.globalAlpha = Math.min(1, p.t * 2); ctx.fillStyle = p.color;
        ctx.fillText(p.text, Math.max(50, Math.min(W - 50, p.x)), p.y);
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  }

  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { id: e.pointerId, x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }

  function start() {
    canvas.addEventListener('pointerdown', e => {
      if (state !== 'play') return;
      canvas.setPointerCapture(e.pointerId); game.down?.(point(e));
    });
    canvas.addEventListener('pointermove', e => { if (state === 'play') game.move?.(point(e)); });
    canvas.addEventListener('pointerup', e => { if (state === 'play') game.up?.(point(e)); });
    canvas.addEventListener('pointercancel', () => game?.release?.());
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' || e.key === 'p') return pause();
      if (state !== 'play') return;
      if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
      game.key?.(e.key, true);
    });
    window.addEventListener('keyup', e => game?.key?.(e.key, false));
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    window.addEventListener('resize', fit);
    $('ov-go').onclick = go;
    $('ov-menu').onclick = menu;
    $('back').onclick = menu;
    $('pause').onclick = pause;
    $('mute').onclick = () => { muted = !muted; save('muted', muted ? '1' : '0'); menu(); beep(); };
    menu();
    requestAnimationFrame(frame);
  }

  return { register: g => games.push(g), start };
})();

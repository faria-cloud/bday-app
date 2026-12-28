// The "pick your team" page: three cocktails in neon-lit frames, one per team, in a glitching cyberpunk back room.
// Everything is laid out in the 1920x1080 picture the page was designed in (teampage/bg.jpg + one picture per frame),
// and brought to life with:
//   - a canvas behind the frames: data rain and glitch blocks along the edges, pixel embers, low drifting fog
//   - a canvas in front: smoke rising between the frames and off their feet, glints on the glass, and
//     slices of each frame that tear sideways and snap back
//   - the lettering: titles and names decode in like a terminal, then glitch now and then with split colours
//   - CSS: frames that slide in with a glitch, float, breathe light, and a scanline sweeping down the whole screen.
// The effects live in an engine that the "choose your game" page shares (window.TpEngine); this file also builds the team page itself.
(function () {
  'use strict';
  const DIR = 'teampage/';
  // The names under the three drinks. Change them here.
  const TEAM_NAMES = ['Crimson Coupe', 'Chrome Martini', 'Cherry Bombs'];
  const CARDS = [[153, 203, 459, 644], [735, 203, 459, 644], [1313, 203, 459, 644]];   // left, top, width, height
  const TINT = [[255, 70, 100], [170, 215, 255], [255, 140, 70]];                     // the colour of each drink
  const GLOW = ['255,60,110', '120,200,255', '255,130,60'];
  const SPARKS = [[466, 358], [962, 532], [958, 742], [1585, 425], [385, 690], [1470, 560]];
  const TEAM_CFG = { CARDS, TINT, GLOW, SPARKS };
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@$<>/\\';
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pct = (n, of) => `${(n / of * 100).toFixed(3)}%`;
  const box = ([x, y, w, h]) => `left:${pct(x, 1920)};top:${pct(y, 1080)};width:${pct(w, 1920)};height:${pct(h, 1080)}`;
  const rnd = (a, b) => a + Math.random() * (b - a);

  let root, badges = [], countEl, prevCount = -1, badgesInit;

  function markup() {
    const team = i => {
      const [x, y, w, h] = CARDS[i], cx = x + w / 2;
      return `<div class="tp-team" style="--i:${i};--glow:${GLOW[i]}">
        <h3 class="tp-title" style="${box([cx - 330, 96, 660, 100])}" data-text="TEAM ${i + 1}">TEAM ${i + 1}</h3>
        <div class="tp-card" style="${box(CARDS[i])}">
          <img class="tp-pic" src="${DIR}c${i + 1}.jpg" alt="" draggable="false">
          <i class="tp-glint"></i><i class="tp-ring"></i>
          <span class="tp-badge"><b></b><em>AWAITING SIGNAL</em></span>
        </div>
        <div class="tp-name" style="${box([cx - 280, 872, 560, 150])}" data-text="${TEAM_NAMES[i]}">${TEAM_NAMES[i]}</div>
      </div>`;
    };
    return `<div class="tp" role="group" aria-label="Pick your team: three cocktails, one for each team">
      <img class="tp-bg" src="${DIR}bg.jpg" alt="">
      <canvas class="tp-fx" data-layer="back" width="960" height="540" aria-hidden="true"></canvas>
      <div class="tp-hud" style="${box([660, 30, 600, 60])}"><span>SQUADS LINKED</span><b class="tp-count">0 / 3</b></div>
      ${[0, 1, 2].map(team).join('')}
      <canvas class="tp-fx" data-layer="front" width="960" height="540" aria-hidden="true"></canvas>
      <div class="tp-sweep" aria-hidden="true"></div>
      <div class="tp-flash" aria-hidden="true"></div>
    </div>`;
  }

  // The moving parts, shared by the team page and the game page. cfg: CARDS [x,y,w,h], TINT, GLOW, SPARKS.
  function TpEngine(cfg) {
  const N = cfg.CARDS.length;                         // how many frames (3 on the team page)
  // ---------------------------------------------------------------- what moves
  let root, back, front, gb, gf, imgs = [], titles = [], names = [];
  let sprites = [], puffs = [], motes = [], rain = [], blocks = [], slices = [];
  let raf = 0, running = false, last = 0, t = 0, nextPuff = 0, nextBlock = 0, nextSlice = 3, nextDecode = 9;
  let timers = [];

  function makeSprites() {
    const mk = ([r, g, b]) => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `rgba(${r},${g},${b},.95)`); gr.addColorStop(.45, `rgba(${r},${g},${b},.34)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c;
    };
    // 0-2: the drinks' colours, 3: violet haze, 4: cyan haze
    sprites = [...cfg.TINT, [150, 90, 230], [60, 200, 230]].map(mk);
  }

  function init(el) {
    root = el;
    const cv = el.querySelectorAll('.tp-fx');
    back = cv[0]; front = cv[1]; gb = back.getContext('2d'); gf = front.getContext('2d');
    imgs = [...el.querySelectorAll('.tp-pic')];
    titles = [...el.querySelectorAll('.tp-title')]; names = [...el.querySelectorAll('.tp-name')];
    makeSprites();
    const edgeX = () => Math.random() < .5 ? rnd(8, 150) : rnd(1770, 1912);
    for (let i = 0; i < 46; i++) motes.push({ x: rnd(0, 1920), y: rnd(0, 1080), v: rnd(8, 30), p: rnd(0, 7), s: Math.random() < .3 ? 6 : 4, k: i % 3 });
    for (let i = 0; i < 14; i++) rain.push({ x: Math.round(edgeX() / 6) * 6, y: rnd(-300, 1080), v: rnd(120, 340), len: rnd(50, 150), c: Math.random() < .5 ? '40,220,240' : '255,70,190' });
    frame(0);
  }

  const color = (rgb, a) => `rgba(${rgb},${a.toFixed(3)})`;

  function frame() {
    // ---- behind the frames
    gb.clearRect(0, 0, 960, 540);
    gb.save(); gb.scale(.5, .5); gb.globalCompositeOperation = 'lighter';
    // low fog banks sliding sideways along the floor
    for (let i = 0; i < 5; i++) {
      const w = 760 + i * 90, x = ((t * (9 + i * 4) + i * 520) % (1920 + w)) - w * .75, y = 960 + (i % 2) * 40;
      gb.globalAlpha = .1 + .03 * Math.sin(t * .4 + i);
      gb.drawImage(sprites[i % 2 ? N : N + 1], x, y - 120, w, 260);
    }
    // data rain falling beside the screen edges
    for (const r of rain) {
      const g = gb.createLinearGradient(0, r.y - r.len, 0, r.y);
      g.addColorStop(0, `rgba(${r.c},0)`); g.addColorStop(1, `rgba(${r.c},.65)`);
      gb.globalAlpha = 1; gb.fillStyle = g; gb.fillRect(r.x, r.y - r.len, 3, r.len);
      gb.fillStyle = `rgba(255,255,255,.8)`; gb.fillRect(r.x - 1, r.y, 5, 5);
    }
    // pixel embers rising
    for (const m of motes) {
      const a = .15 + .55 * Math.max(0, Math.sin(t * 1.6 + m.p));
      gb.globalAlpha = 1; gb.fillStyle = color(m.k === 0 ? '255,110,150' : m.k === 1 ? '90,225,255' : '255,170,90', a);
      gb.fillRect(m.x, m.y, m.s, m.s);
    }
    // glitch blocks snapped to a grid, like the broken pixels at the edges of the picture
    for (const b of blocks) {
      const k = b.age / b.life, on = (Math.floor(b.age * 22) % 3) !== 0;
      if (!on) continue;
      gb.globalAlpha = 1; gb.fillStyle = color(b.rgb, .55 * (1 - k)); gb.fillRect(b.x, b.y, b.w, b.h);
    }
    gb.restore();

    // ---- in front of the frames
    gf.clearRect(0, 0, 960, 540);
    gf.save(); gf.scale(.5, .5); gf.globalCompositeOperation = 'lighter';
    // smoke
    for (const p of puffs) {
      const k = p.age / p.life, r = p.r0 + k * p.grow, a = Math.sin(Math.PI * Math.min(1, k * 1.04)) * p.a;
      gf.globalAlpha = Math.max(0, a); gf.drawImage(sprites[p.s], p.x - r, p.y - r, r * 2, r * 2);
    }
    gf.globalAlpha = 1;
    // glints on the glass: four-point stars that swell and fade
    cfg.SPARKS.forEach(([x, y], i) => {
      const s = Math.pow(Math.max(0, Math.sin(t * 1.15 + i * 2.3)), 8);
      if (s < .02) return;
      const L = 12 + 34 * s, g = gf.createRadialGradient(x, y, 0, x, y, L * .5);
      g.addColorStop(0, `rgba(255,248,235,${(.9 * s).toFixed(3)})`); g.addColorStop(1, 'rgba(255,200,220,0)');
      gf.fillStyle = g; gf.fillRect(x - L, y - L, L * 2, L * 2);
      gf.fillStyle = `rgba(255,250,240,${(.85 * s).toFixed(3)})`;
      gf.fillRect(x - L, y - 1, L * 2, 2); gf.fillRect(x - 1, y - L, 2, L * 2);
    });
    gf.restore();
    // slices of a frame tearing sideways and snapping back
    gf.save(); gf.scale(.5, .5);
    for (const s of slices) {
      const img = imgs[s.card]; if (!img || !img.complete || !img.naturalWidth) continue;
      const [cx, cy, cw, ch] = cfg.CARDS[s.card], sh = (Math.floor(s.age * 30) % 2 ? 1 : -1) * s.dx * (1 - s.age / s.life);
      gf.save(); gf.beginPath(); gf.rect(cx + 6, cy + 6, cw - 12, ch - 12); gf.clip();
      gf.drawImage(img, 0, s.y, img.naturalWidth, s.h, cx + sh, cy + s.y, cw, s.h);
      gf.globalCompositeOperation = 'lighter'; gf.fillStyle = `rgba(${cfg.GLOW[s.card]},.18)`; gf.fillRect(cx + sh, cy + s.y, cw, s.h);
      gf.restore();
    }
    gf.restore();
  }

  function step(dt) {
    t += dt;
    for (const m of motes) { m.y -= m.v * dt; m.x += Math.sin(t * .5 + m.p) * 6 * dt; if (m.y < -8) { m.y = 1088; m.x = rnd(0, 1920); } }
    for (const r of rain) { r.y += r.v * dt; if (r.y - r.len > 1080) { r.y = rnd(-200, 0); r.v = rnd(120, 340); } }
    nextBlock -= dt;
    if (nextBlock <= 0) {
      const left = Math.random() < .5, x = Math.round((left ? rnd(0, 150) : rnd(1760, 1900)) / 14) * 14;
      for (let i = 0, n = 1 + Math.floor(rnd(0, 4)); i < n; i++)
        blocks.push({ x: x + (i % 2) * 14, y: Math.round(rnd(0, 1050) / 14) * 14 + i * 14, w: 14 * (1 + Math.floor(rnd(0, 3))), h: 14 * (1 + Math.floor(rnd(0, 4))), age: 0, life: rnd(.25, .8), rgb: Math.random() < .7 ? '255,150,110' : '255,70,190' });
      nextBlock = rnd(.25, .9);
    }
    for (const b of blocks) b.age += dt;
    blocks = blocks.filter(b => b.age < b.life);
    // smoke rises from the foot of each frame and from the gaps between them
    nextPuff -= dt;
    if (nextPuff <= 0) {
      const C = cfg.CARDS, i = Math.floor(rnd(0, 2 * N - 1)), gap = i >= N, g = i - N;
      const x = gap ? (C[g][0] + C[g][2] + C[g + 1][0]) / 2 + rnd(-30, 30) : C[i][0] + C[i][2] / 2 + rnd(-.46, .46) * C[i][2];
      const base = C[0][1] + C[0][3] + 12;
      puffs.push({ x0: x, x, y: gap ? base + 20 : base, age: 0, life: rnd(7, 11), ph: rnd(0, 6), sw: rnd(14, 34), r0: rnd(50, 80), grow: rnd(90, 150), a: rnd(.14, .24), s: gap ? N + (g % 2) : i, v: rnd(22, 36) });
      nextPuff = rnd(.28, .5);
    }
    for (const p of puffs) { p.age += dt; p.y -= (p.v + p.age * 2) * dt; p.x = p.x0 + Math.sin(p.age * .8 + p.ph) * p.sw * (p.age / p.life + .3); }
    puffs = puffs.filter(p => p.age < p.life);
    nextSlice -= dt;
    if (nextSlice <= 0) {
      const card = Math.floor(rnd(0, N));
      for (let i = 0, n = 1 + Math.floor(rnd(0, 3)); i < n; i++) slices.push({ card, y: rnd(20, 600), h: rnd(6, 34), dx: rnd(14, 46), age: 0, life: rnd(.18, .4) });
      nextSlice = rnd(1.6, 4.2);
    }
    for (const s of slices) s.age += dt;
    slices = slices.filter(s => s.age < s.life);
    nextDecode -= dt;
    if (nextDecode <= 0) { const k = Math.floor(rnd(0, N)); decode(titles[k], 0, 500); decode(names[k], 0, 700); nextDecode = rnd(7, 13); }
  }

  function loop(ms) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (ms - last < 33) return;
    const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    step(dt); frame();
  }

  // ---------------------------------------------------------------- lettering that decodes like a terminal
  function decode(el, delay, ms) {
    if (!el) return;
    const text = el.dataset.text, len = text.length;
    let t0 = 0;
    const go = () => {
      t0 = performance.now();
      const id = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        el.textContent = [...text].map((ch, i) => ch === ' ' || i < k * len ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join('');
        if (k >= 1) { clearInterval(id); el.textContent = text; }
      }, 45);
      timers.push(id);
    };
    timers.push(setTimeout(go, delay));
  }
  function settle() { timers.forEach(id => { clearTimeout(id); clearInterval(id); }); timers = []; [...titles, ...names].forEach(el => { el.textContent = el.dataset.text; }); }

  function start() {
    if (running || !root) return;
    settle();
    if (reduced()) { frame(); return; }
    titles.forEach((el, i) => decode(el, 700 + i * 350, 900));
    names.forEach((el, i) => decode(el, 1000 + i * 350, 1100));
    running = true; last = performance.now(); nextDecode = 9; raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; cancelAnimationFrame(raf); settle(); }
  return { init, start, stop, advance(sec) { for (let k = 0; k < sec * 30; k++) step(1 / 30); frame(); }, root: () => root };
}
window.TpEngine = TpEngine;

  // ---------------------------------------------------------------- who has arrived
  function setTeams(teams) {
    if (!root) return;
    let n = 0;
    badges.forEach((b, i) => {
      const here = !!(teams || {})['t' + (i + 1)];
      if (here) n++;
      b.classList.toggle('on', here);
      b.querySelector('em').textContent = here ? 'SQUAD LINKED' : 'AWAITING SIGNAL';
    });
    countEl.textContent = n === 3 ? '3 / 3 · ALL IN' : `${n} / 3`;
    // the moment the third phone joins, every badge flares together and the screen flashes once
    if (n === 3 && prevCount < 3 && prevCount !== -1) { root.classList.remove('all'); void root.offsetWidth; root.classList.add('all'); }
    if (n < 3) root.classList.remove('all');
    prevCount = n;
  }

  const fx = TpEngine(TEAM_CFG);
  badgesInit = () => { badges = [...fx.root().querySelectorAll('.tp-badge')]; countEl = fx.root().querySelector('.tp-count'); };
  window.TeamPage = { markup, init(el) { fx.init(el); root = el; badgesInit(); }, start: fx.start, stop: fx.stop, setTeams, advance: fx.advance };
})();

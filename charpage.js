// The "meet the characters" page: the art-deco bar at night (charpage/bg.jpg), brought to life.
// Every character is a layered slide on top of the same room:
//   - the neon sign has an unlit twin, so the whole sign can flicker on together like a real tube sign and buzz now and then
//   - the portrait is its own picture inside the frame, so it can drift slowly and catch the light
//   - one canvas over everything draws what moves in the room: smoke, the searchlight, moonlight and clouds,
//     stars, the lamp's glow, lit windows going on and off, and dust floating in the light.
// Positions are all in the 1920x1080 picture the room was designed in.
(function () {
  'use strict';
  const DIR = 'charpage/';
  const SIGN = [680, 390, 800, 310];               // the neon sign and its glow: left, top, width, height
  const ART = [119, 128, 543, 797];                // the inside of the portrait frame
  const NAMES = ['Laura Faria', 'Fee Welman', 'Eugenia Lampiri', 'Milo Biekart', 'Sol Kramer', 'Patrick Prijs',
    'Javi Belmonte', 'Anika Mishra', 'Afonso Mendes', 'Pedro Schicchi', 'Emre Coskun', 'Lia Mendeszoon'];
  const COUNT = NAMES.length;
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pct = (n, of) => `${(n / of * 100).toFixed(3)}%`;
  const box = ([x, y, w, h]) => `left:${pct(x, 1920)};top:${pct(y, 1080)};width:${pct(w, 1920)};height:${pct(h, 1080)}`;

  function markup() {
    const slide = n => {
      const line = (cls, clip) => `<div class="cp-l ${cls}" style="clip-path:${clip}">
          <img class="cp-lit" src="${DIR}t${n}.jpg" alt="">
          <img class="cp-unlit" src="${DIR}u${n}.jpg" alt="">
          <img class="cp-halo" src="${DIR}g${n}.webp" alt="">
          <img class="cp-glow" src="${DIR}g${n}.webp" alt="">
        </div>`;
      return `<div class="cp-s" data-n="${n}" aria-label="Character ${n}: ${NAMES[n - 1]}">
        <div class="cp-art" style="${box(ART)}"><img class="cp-pic" src="${DIR}p${n}.jpg" alt="${NAMES[n - 1]}"><i class="cp-glint"></i></div>
        <div class="cp-sign" style="${box(SIGN)}">
          ${line('', 'none')}
        </div>
      </div>`;
    };
    return `<div class="cp" role="img" aria-label="An art-deco bar at night: the city outside, a neon sign and a framed portrait">
      <img class="cp-bg" src="${DIR}bg.jpg" alt="">
      ${Array.from({ length: COUNT }, (_, i) => slide(i + 1)).join('')}
      <canvas class="cp-fx" width="960" height="540" aria-hidden="true"></canvas>
    </div>`;
  }

  // ---------------------------------------------------------------- what moves in the room
  const rnd = (a, b) => a + Math.random() * (b - a);
  let root, slides = [], cv, g, windows = [], stars = [], motes = [], puffs = [], sprite, cloudSprite;
  let raf = 0, running = false, last = 0, t = 0, nextPuff = 0;
  let cur = -1, outTimer = 0;

  function makeSprites() {
    // a soft round puff for smoke, and a long soft cloud
    const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
    sprite = mk(64, 64, (x, w, h) => {
      const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.45, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
    });
    cloudSprite = mk(256, 64, (x, w, h) => {
      x.scale(1, h / w * 2); const gr = x.createRadialGradient(w / 2, w / 4, 0, w / 2, w / 4, w / 2);
      gr.addColorStop(0, 'rgba(14,8,22,.95)'); gr.addColorStop(.6, 'rgba(14,8,22,.4)'); gr.addColorStop(1, 'rgba(14,8,22,0)');
      x.fillStyle = gr; x.fillRect(0, 0, w, w);
    });
  }

  function init(el) {
    root = el;
    slides = [...el.querySelectorAll('.cp-s')];
    cv = el.querySelector('.cp-fx'); g = cv.getContext('2d');
    makeSprites();
    windows = (window.CP_WINDOWS || []).map(([x, y, w, h]) => ({ x, y, w, h, off: false, at: rnd(1, 8) }));
    // stars in the sky, clear of the moon
    for (let i = 0; i < 46; i++) {
      const x = rnd(790, 1680), y = rnd(26, 250);
      if (Math.hypot(x - 1413, y - 142) < 80) { i--; continue; }
      stars.push({ x, y, p: rnd(0, 7), s: rnd(.6, 1.6), r: rnd(.6, 1.6) });
    }
    for (let i = 0; i < 30; i++) motes.push({ x: rnd(0, 1920), y: rnd(0, 1080), v: rnd(6, 16), p: rnd(0, 7), a: rnd(.12, .4), r: rnd(.8, 1.7) });
    el.classList.add('is-ready');
    frame(0, true);
  }

  function frame(dt, still) {
    g.clearRect(0, 0, 960, 540);
    g.save(); g.scale(.5, .5);                       // from here on, everything is in 1920x1080
    g.globalCompositeOperation = 'lighter';

    // twinkling stars
    for (const s of stars) {
      const a = .22 + .5 * Math.max(0, Math.sin(t * s.s * 1.4 + s.p));
      g.fillStyle = `rgba(255,245,225,${a.toFixed(3)})`; g.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6);
    }
    // the moon breathes
    const mb = .1 + .06 * Math.sin(t * .5) + .02 * Math.sin(t * 1.7);
    const mg = g.createRadialGradient(1413, 142, 20, 1413, 142, 150);
    mg.addColorStop(0, `rgba(255,224,150,${(mb * 1.6).toFixed(3)})`); mg.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = mg; g.fillRect(1240, 0, 360, 320);

    // the searchlight sweeping across the sky from behind the rooftops
    {
      const ox = 1008, oy = 470, base = Math.atan2(67, 318), a = base + Math.sin(t * .32) * .2;
      const L = 470, spread = .045, tx = ox + Math.sin(a) * L, ty = oy - Math.cos(a) * L;
      const lg = g.createLinearGradient(ox, oy, tx, ty);
      lg.addColorStop(0, 'rgba(255,205,170,.34)'); lg.addColorStop(.6, 'rgba(255,215,190,.12)'); lg.addColorStop(1, 'rgba(255,230,210,0)');
      g.save(); g.beginPath(); g.rect(770, 0, 920, 470); g.clip();
      g.fillStyle = lg; g.beginPath(); g.moveTo(ox, oy);
      g.lineTo(ox + Math.sin(a - spread) * L * 1.1, oy - Math.cos(a - spread) * L * 1.1);
      g.lineTo(ox + Math.sin(a + spread) * L * 1.1, oy - Math.cos(a + spread) * L * 1.1); g.closePath(); g.fill();
      g.restore();
    }
    // the table lamp
    const fl = .72 + .2 * Math.sin(t * 2.1) * Math.sin(t * .7) + .08 * Math.sin(t * 9.3 + 1);
    const lg2 = g.createRadialGradient(1625, 540, 10, 1625, 540, 220);
    lg2.addColorStop(0, `rgba(255,176,96,${(.2 * fl).toFixed(3)})`); lg2.addColorStop(1, 'rgba(255,150,80,0)');
    g.fillStyle = lg2; g.fillRect(1380, 300, 500, 480);
    // and the shine it throws onto the glossy floor and the table
    for (let i = 0; i < 5; i++) {
      const x = 1250 + i * 95 + Math.sin(t * .6 + i * 1.7) * 14, a = (.05 + .04 * Math.sin(t * .9 + i * 2.2)) * fl;
      const sg = g.createLinearGradient(0, 880, 0, 1080); sg.addColorStop(0, `rgba(255,190,120,${a})`); sg.addColorStop(1, 'rgba(255,190,120,0)');
      g.fillStyle = sg; g.fillRect(x, 880, 9 + (i % 2) * 5, 200);
    }
    g.save(); g.beginPath(); g.ellipse(930, 1012, 390, 62, 0, 0, 7); g.clip();
    for (let i = 0; i < 3; i++) {
      const x = ((t * (14 + i * 5) + i * 300) % 900) + 480, sg = g.createLinearGradient(x - 90, 0, x + 90, 0);
      sg.addColorStop(0, 'rgba(255,225,190,0)'); sg.addColorStop(.5, 'rgba(255,225,190,.12)'); sg.addColorStop(1, 'rgba(255,225,190,0)');
      g.fillStyle = sg; g.fillRect(x - 90, 960 + i * 18, 180, 5);
    }
    g.restore();
    g.restore(); g.save(); g.scale(.5, .5);

    // clouds drift across the moon and thin out again
    for (let i = 0; i < 2; i++) {
      const k = ((t * (.018 + i * .007) + i * .5) % 1), cx = 1170 + k * 430, cy = 128 + i * 50, w = 260 + i * 80;
      g.globalAlpha = .55 * Math.sin(Math.PI * k) * (1 - i * .25);
      g.save(); g.beginPath(); g.rect(1180, 60, 330, 220); g.clip();
      g.drawImage(cloudSprite, cx - w / 2, cy - 22, w, 44); g.restore();
    }
    g.globalAlpha = 1;
    // windows of the city go dark and light again (dark patches over the lit ones)
    g.fillStyle = 'rgba(8,5,12,.9)';
    for (const w of windows) if (w.off) g.fillRect(w.x - 1, w.y - 1, w.w + 2, w.h + 2);

    // smoke curling up from the ashtray
    g.globalCompositeOperation = 'lighter';
    for (const p of puffs) {
      const k = p.age / p.life, r = 7 + k * 34, a = Math.sin(Math.PI * Math.min(1, k * 1.05)) * .16;
      g.globalAlpha = Math.max(0, a); g.drawImage(sprite, p.x - r, p.y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
    // dust floating in the light
    for (const m of motes) {
      const a = m.a * (.5 + .5 * Math.sin(t * .8 + m.p));
      g.fillStyle = `rgba(255,214,150,${a.toFixed(3)})`; g.fillRect(m.x, m.y, m.r, m.r);
    }
    g.restore();
  }

  function step(dt) {
    t += dt;
    for (const w of windows) { w.at -= dt; if (w.at <= 0) { w.off = !w.off; w.at = w.off ? rnd(1.5, 5) : rnd(3, 11); } }
    nextPuff -= dt;
    if (nextPuff <= 0) { puffs.push({ x0: 876 + rnd(-3, 3), x: 876, y: 905, age: 0, life: rnd(6, 9), ph: rnd(0, 6), sw: rnd(10, 22) }); nextPuff = rnd(.35, .6); }
    for (const p of puffs) { p.age += dt; p.y -= (30 + p.age * 3) * dt; p.x = p.x0 + Math.sin(p.age * .9 + p.ph) * p.sw * (p.age / p.life + .25); }
    puffs = puffs.filter(p => p.age < p.life);
    for (const m of motes) { m.y -= m.v * dt; m.x += Math.sin(t * .4 + m.p) * 4 * dt; if (m.y < -4) { m.y = 1084; m.x = rnd(0, 1920); } }
  }

  function loop(ms) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (ms - last < 33) return;                       // about 30 pictures a second is plenty for smoke and glow
    const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    step(dt); frame(dt);
  }

  // ---------------------------------------------------------------- showing a character
  function show(i, dir) {
    clearTimeout(outTimer);
    root.style.setProperty('--dir', dir < 0 ? -1 : 1);
    slides.forEach((el, n) => {
      if (n === i) { el.classList.remove('out'); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); el.setAttribute('aria-hidden', 'false'); }
      else if (n === cur) { el.classList.remove('in'); el.classList.add('out'); el.setAttribute('aria-hidden', 'true'); }
      else { el.classList.remove('in', 'out'); el.setAttribute('aria-hidden', 'true'); }
    });
    outTimer = setTimeout(() => slides.forEach(el => el.classList.remove('out')), 700);
    cur = i;
  }
  function start() {
    if (running || !g) return;
    if (reduced()) { frame(0, true); return; }       // reduced motion: one still frame, no loop
    running = true; last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function hide() { slides.forEach(el => el.classList.remove('in', 'out')); cur = -1; }

  window.CharPage = { markup, init, show, start, stop, hide, count: COUNT, names: NAMES, advance(sec) { for (let k = 0; k < sec * 30; k++) step(1 / 30); frame(0); }, state: () => ({ running, t: +t.toFixed(2), puffs: puffs.length }) };
})();

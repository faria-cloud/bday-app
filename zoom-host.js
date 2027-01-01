// "Zoom", host side (the TV). The picture zooms out; the first team to buzz stops it; you press Right or Wrong.
(function () {
  'use strict';
  const { NAME, TOTAL, ZOOM_MS } = ZOOM;

  // In playing order. Change the order by moving lines.
  // rect = where the close-up sits inside the full photo: [left, top, width] in the photo's own pixels.
  const PICS = [
    { file: '01', country: 'Peru', rect: [462, 1016, 328] },
    { file: '02', country: 'England', rect: [710, 1086, 214] },
    { file: '03', country: 'China', rect: [606, 1124, 325] },
    { file: '04', country: 'Greece', rect: [814, 688, 346] },
    { file: '05', country: 'Brazil', rect: [308, 988, 430] },
    { file: '06', country: 'India', rect: [550, 1074, 316] },
    { file: '07', country: 'France', rect: [594, 1174, 322] },
    { file: '08', country: 'Egypt', rect: [766, 718, 403] },
    { file: '09', country: 'Italy', rect: [628, 1180, 250] }
  ];
  const IW = 1414, IH = 2000;

  const H = () => window.HostAPI;
  const ZG = () => H().G().zoom || {};
  const S = () => ZG().state || {};
  const phaseOf = () => S().phase || 'idle';
  const idx = () => Math.min(S().pic || 0, TOTAL - 1);
  const db = () => H().db();

  // how far the zoom has got: 0 = the close-up, 1 = the whole photo
  function progress() {
    const s = S();
    const ms = (s.elapsed || 0) + (s.phase === 'zooming' ? db().now() - s.startAt : 0);
    return Math.max(0, Math.min(1, ms / ZOOM_MS));
  }

  // ----- pictures -----
  const cache = {};
  function img(name) {
    if (!cache[name]) { cache[name] = new Image(); cache[name].onload = () => { drawn = ''; }; cache[name].src = 'zoom/' + name + '.jpg'; }
    return cache[name];
  }
  let preloaded = false;
  const preload = () => { if (!preloaded) { preloaded = true; PICS.forEach(p => { img(p.file); img(p.file + 'c'); }); } };

  // ----- sounds (made in the browser) -----
  let ac = null;
  const wake = () => { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); };
  function tone(freq, at, len, type, vol) {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.setValueAtTime(vol, t + len * .7); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.start(t); o.stop(t + len + .05);
  }
  function sound(kind) {
    wake();
    if (kind === 'buzz') { tone(220, 0, .5, 'square', .25); tone(227, 0, .5, 'sawtooth', .2); }
    else if (kind === 'right') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .35, 'triangle', .35));
    else { tone(196, 0, .3, 'sawtooth', .25); tone(147, .28, .6, 'sawtooth', .25); }
  }

  // ----- buttons -----
  const go = extra => db().update(Object.assign({ 'zoom/state/phase': 'zooming', 'zoom/state/startAt': db().now(), 'zoom/state/token': String(Math.round(db().now())), 'zoom/state/buzz': null }, extra));
  const fresh = pic => { wake(); go({ 'zoom/state/pic': pic, 'zoom/state/elapsed': 0, 'zoom/state/locked': null, 'zoom/state/winner': null }); };
  window.zmStart = () => fresh(idx());
  window.zmNext = () => fresh(idx() + 1);
  window.zmResume = () => { wake(); go({}); };
  window.zmRight = () => {
    if (phaseOf() !== 'guessing') return;
    const n = S().buzz, pts = { t1: 0, t2: 0, t3: 0 };
    pts['t' + n] = 1;
    sound('right');
    db().update({ ['zoom/points/p' + idx()]: pts, 'zoom/state/winner': n, 'zoom/state/phase': 'revealed' });
  };
  window.zmWrong = () => {
    if (phaseOf() !== 'guessing') return;
    sound('wrong');
    db().update({ ['zoom/state/locked/t' + S().buzz]: true, 'zoom/state/phase': 'wrong' });
  };
  window.zmReveal = () => db().update({ 'zoom/state/phase': 'revealed', 'zoom/state/winner': null });
  window.zmFinal = () => db().set('zoom/state/phase', 'final');
  window.zmRestart = () => {
    db().update({ ['zoom/points/p' + idx()]: null, 'zoom/state': { pic: idx(), phase: 'idle' } });
  };

  // has someone buzzed? stop the zoom where it is
  function checkBuzz() {
    const s = S();
    if (s.phase !== 'zooming') return;
    const n = (ZG().buzz || {})[s.token];
    if (!n || (s.locked || {})['t' + n]) return;
    const elapsed = Math.round(progress() * ZOOM_MS);
    sound('buzz');
    db().update({ 'zoom/state/phase': 'guessing', 'zoom/state/buzz': n, 'zoom/state/elapsed': elapsed });
  }

  // ----- the screen -----
  let root = null, drawn = '', lastUi = '', raf = 0;
  function build() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'zm';
    root.innerHTML = `<header><h1>${NAME}</h1><span class="zm-count"></span></header>
      <div class="zm-stage"><div class="zm-frame"><canvas width="${IW}" height="${IH}" aria-label="Mystery photo"></canvas><div class="zm-mark" role="status"></div></div></div>
      <aside></aside><div class="zm-msg" role="status"></div><nav></nav>`;
    document.body.appendChild(root);
  }

  // the part of the photo on screen grows from the close-up to the whole thing, at a steady-looking speed
  function draw() {
    const p = phaseOf() === 'revealed' ? 1 : phaseOf() === 'idle' ? 0 : progress();
    const pic = PICS[idx()], full = img(pic.file), close = img(pic.file + 'c');
    const key = pic.file + ':' + p.toFixed(5);
    if (key === drawn || !full.complete || !close.complete || !full.naturalWidth) return;
    drawn = key;
    const c = root.querySelector('canvas').getContext('2d');
    const [x0, y0, w0] = pic.rect, w = w0 * Math.pow(IW / w0, p), k = (IW - w) / (IW - w0);
    const x = x0 * k, y = y0 * k, z = IW / w;
    c.imageSmoothingQuality = 'high';
    c.clearRect(0, 0, IW, IH);
    c.drawImage(full, x, y, w, w * IH / IW, 0, 0, IW, IH);
    const a = Math.max(0, 1 - p / .2);         // the sharper close-up picture fades into the full photo at the start
    if (a > 0) { c.globalAlpha = a; c.drawImage(close, (x0 - x) * z, (y0 - y) * z, w0 * z, w0 * z * IH / IW); c.globalAlpha = 1; }
  }

  function ui() {
    const s = S(), phase = phaseOf(), n = idx(), locked = s.locked || {}, joined = H().joined();
    const done = phase === 'zooming' && progress() >= 1;
    const allOut = [1, 2, 3].every(t => locked['t' + t]);
    const pts = { 1: 0, 2: 0, 3: 0 };
    Object.values(ZG().points || {}).forEach(p => [1, 2, 3].forEach(t => { pts[t] += (p || {})['t' + t] || 0; }));
    const sig = JSON.stringify([phase, n, s.buzz, s.winner, locked, done, joined, pts]);
    if (sig === lastUi) return;
    lastUi = sig;
    const $ = q => root.querySelector(q);

    $('.zm-count').textContent = `Picture ${n + 1} of ${TOTAL}`;
    $('aside').innerHTML = [1, 2, 3].map(t => {
      const here = joined.includes(t);
      const state = s.buzz === t && phase === 'guessing' ? 'BUZZED FIRST' : s.winner === t && phase === 'revealed' ? 'CORRECT +1' : locked['t' + t] ? 'LOCKED OUT' : here ? 'READY' : 'NO PHONE';
      const cls = (s.buzz === t && phase === 'guessing') || (s.winner === t && phase === 'revealed') ? ' hit' : locked['t' + t] || !here ? ' out' : '';
      return `<div class="zm-team t${t}${cls}"><b>TEAM ${t}</b><span>${state}</span><em>${pts[t]} pts</em></div>`;
    }).join('');

    let msg = '', mark = '';
    if (phase === 'idle') msg = 'Which country is this? Buzz when you know!';
    else if (phase === 'guessing') msg = `<strong class="t${s.buzz}">TEAM ${s.buzz}</strong> buzzed first! Say the country`;
    else if (phase === 'wrong') { msg = `Team ${s.buzz} is locked out`; mark = '<i class="no">✘<small>WRONG</small></i>'; }
    else if (phase === 'revealed') {
      msg = `<strong>${PICS[n].country.toUpperCase()}</strong>${s.winner ? `Team ${s.winner} gets 1 point` : 'Nobody got it'}`;
      if (s.winner) mark = '<i class="yes">✔<small>RIGHT</small></i>';
    }
    $('.zm-frame').classList.toggle('secret', phase === 'idle');     // no peeking before Start
    $('.zm-msg').innerHTML = msg;
    $('.zm-mark').innerHTML = mark;

    const btn = (label, fn, cls) => `<button type="button" class="${cls || ''}" onclick="${fn}()">${label}</button>`;
    let b = '';
    if (phase === 'idle') b = btn(`Start picture ${n + 1}`, 'zmStart', 'main');
    else if (phase === 'guessing') b = btn('✔ Right', 'zmRight', 'yes') + btn('✘ Wrong', 'zmWrong', 'no');
    else if (phase === 'wrong') b = allOut ? btn('Reveal answer', 'zmReveal', 'main') : btn('Start zooming again', 'zmResume', 'main');
    else if (phase === 'zooming' && done) b = btn('Reveal answer', 'zmReveal', 'main');
    else if (phase === 'revealed') b = n < TOTAL - 1 ? btn('Next picture', 'zmNext', 'main') : btn('Show scoreboard', 'zmFinal', 'main');
    if (phase !== 'idle') b += btn('Restart picture', 'zmRestart');
    $('nav').innerHTML = b + btn('Back to menu', 'backToMenu') + '<span></span>' + btn('Reset game', 'resetGame');
  }

  function frame() {
    raf = 0;
    if (!root || !root.classList.contains('on')) return;
    draw(); ui();
    raf = requestAnimationFrame(frame);
  }

  function hide() {
    if (!root) return;
    root.classList.remove('on'); document.body.classList.remove('zm-on'); cancelAnimationFrame(raf); raf = 0;
  }
  function render() {
    preload(); build();
    if (phaseOf() === 'final') { hide(); return; }      // the shared winner / scoreboard pages take over
    root.classList.add('on'); document.body.classList.add('zm-on');
    checkBuzz();
    if (!raf) frame();
  }

  window.ZoomHost = { render, hide, tick: checkBuzz };
})();

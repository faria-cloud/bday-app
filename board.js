// The scoreboard that appears when a game is finished (Design/Copy of Character Design.gif plays behind it).
// It shows every team's TOTAL points. The points the team just won in this game float up and are added on, one team after the other.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const X = [379, 955, 1529];                        // where each team's column sits in the 1920x1080 picture
  const NAMES = { rolltapes: () => 'Roll the Tapes', laura: () => (window.LAURA || {}).NAME || 'Laura', food: () => (window.FOOD || {}).NAME || 'Taste the Country', zoom: () => 'Zoom', tester: () => (window.TESTER || {}).NAME || 'Tester', tester2: () => (window.TESTER2 || {}).NAME || 'Tester 2', tester3: () => (window.TESTER3 || {}).NAME || 'Tester 3' };
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shown = null, timers = [], raf = 0;
  new Image().src = 'scoreboard.gif';
  setTimeout(() => ['winner.mp4', 'winner2.mp4', 'winner3.mp4'].forEach(s => { const v = document.createElement('video'); v.preload = 'auto'; v.src = s; }), 3000);   // warm the cache                // start loading the picture early so it is ready when a game ends

  function markup(game, before, add) {
    return `<div class="bd">
      <img class="bd-vid" src="scoreboard.gif" alt="">
      ${[1, 2, 3].map(n => `<div class="bd-col" style="--x:${X[n - 1]}" data-n="${n}">
          <div class="bd-add" data-v="${add[n]}">+${add[n]}</div>
          <div class="bd-num" data-from="${before[n]}" data-to="${before[n] + add[n]}">${before[n]}</div>
        </div>`).join('')}
      <div class="bd-cap">${(NAMES[game] || (() => ''))()} // COMPLETE</div>
      <button class="bd-back" onclick="backToMenu()">BACK TO MENU</button>
    </div>`;
  }

  // the winner page comes first: the team(s) with the most points in the game that just finished
  function winnerMarkup(game, ws, variant) {
    const nums = ws.length === 1 ? '' + ws[0] : ws.slice(0, -1).join(', ') + ' &amp; ' + ws[ws.length - 1];
    const cap = `<div class="bd-cap">${(NAMES[game] || (() => ''))()} // COMPLETE</div>`;
    const btn = `<button class="bd-back" onclick="Board.next()">SEE PUNISHMENTS</button>`;
    if (variant >= 2) {               // 2nd and 3rd game: the video plays once and stays on its last frame; "TEAM X" fades in at the middle of the picture
      const size = Math.min(105, Math.floor(1100 / (('TEAM ' + nums.replace('&amp;', '&')).length * 0.98)));
      return `<div class="bd bd-win bd-v2 bd-v${variant}"><div class="bd-stage">
        <video class="bd-vid" src="${variant === 3 ? 'winner3.mp4' : 'winner2.mp4'}" muted playsinline preload="auto"></video>
        <div class="bd-who bd-mid" role="status" style="--f:${size}"><span>Team ${nums}</span></div>
        <div class="bd-wait"></div>
      </div>${cap}${btn}</div>`;
    }
    return `<div class="bd bd-win">
      <video class="bd-vid" src="winner.mp4" autoplay muted loop playsinline></video>
      <div class="bd-who" role="status"><span>Team<br>${nums}</span></div>
      ${cap}
      <div class="bd-wait"></div>
      ${btn}
    </div>`;
  }
  const GIF_MS = 12570, DET_EARLY = 2, WIN2_CUT = 2;       // DET_EARLY: seconds before the shots video ends that the DETONATION box appears; WIN2_CUT: seconds cut off the end of the 2nd game's winner video (it freezes that much earlier)
  let variant = 1, args = null, stage = '', ws = [], picks = {}, targets = [];
  const fetchVideo = () => { const v = document.createElement('video'); v.preload = 'auto'; v.src = 'shots' + variant + '.mp4'; };   // warm the cache
  function show(game, before, add, style) {
    if (shown === game) return;
    hide();
    shown = game; args = [game, before, add]; variant = style === 3 ? 3 : style === 2 ? 2 : 1;
    const best = Math.max(add[1], add[2], add[3]);
    ws = best > 0 ? [1, 2, 3].filter(n => add[n] === best) : [];
    if (!ws.length) { showScores(game, before, add); return; }
    stage = 'winner';
    const root = $('board');
    root.innerHTML = winnerMarkup(game, ws, variant);
    root.classList.add('on'); document.body.classList.add('board-on');
    setPicks(picks);
    // the name only appears for the last 8 seconds of the video (12.57 s long), counted from when it starts playing
    const vid = root.querySelector('.bd-vid'), who = root.querySelector('.bd-who');
    if (variant >= 2) {                        // the name appears when the video ends; the video then stays on its last frame
      const freeze = () => { if (who.classList.contains('on')) return; vid.pause(); who.classList.add('on'); };   // stop on this frame and show the name
      vid.addEventListener('ended', freeze);
      vid.addEventListener('error', freeze);
      vid.addEventListener('timeupdate', () => { if (vid.duration && vid.currentTime >= vid.duration - (variant === 2 ? WIN2_CUT : 0)) freeze(); });
      const p = vid.play();
      if (p && p.catch) p.catch(() => who.classList.add('on'));
    } else {
      const arm = () => timers.push(setTimeout(() => who.classList.add('on'), reduced() ? 0 : GIF_MS - 8000));
      vid.addEventListener('playing', arm, { once: true });
      vid.addEventListener('error', () => who.classList.add('on'), { once: true });
      const p = vid.play(); if (p && p.catch) p.catch(() => {});
    }
    fetchVideo();
  }

  // the winners pick their punishments on their phones: the winner page says who is still choosing
  function setPicks(p) {
    picks = p || {};
    const el = document.querySelector('#board .bd-wait');
    if (!el || stage !== 'winner') return;
    const left = ws.filter(n => !picks['t' + n]);
    el.textContent = left.length ? 'WAITING FOR TEAM ' + left.join(' & ') + ' TO PICK A PUNISHMENT' : 'ALL PUNISHMENTS CHOSEN';
    el.classList.toggle('done', !left.length);
  }

  // the host's button: winner page -> the shots video (one detonation for everyone punished) -> scoreboard
  function next() {
    try { nextStep(); } catch (e) {                    // never fail silently: say what went wrong on the screen
      console.error(e);
      const el = document.querySelector('#board .bd-wait') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'bd-wait' }));
      el.textContent = 'ERROR: ' + e.message;
    }
  }
  function nextStep() {
    if (shown === null || !args) { const el = document.querySelector('#board .bd-wait'); if (el) el.textContent = 'ERROR: scoreboard state lost, reload the page'; return; }
    if (stage === 'winner') {
      targets = [...new Set(ws.filter(n => picks['t' + n]).map(n => Number(picks['t' + n])))].sort();
      if (targets.length) { playShot(); return; }
    }
    showScores(...args);
  }

  // the shots video; when it ends it stays on its last frame (a freeze frame) and a red, lagging DETONATION box
  // appears in the middle of the picture, with the punished team(s) under it
  function playShot() {
    stage = 'shot';
    timers.forEach(clearTimeout); timers = [];
    const root = $('board');
    const who = targets.length === 1 ? String(targets[0]) : targets.slice(0, -1).join(', ') + ' &amp; ' + targets[targets.length - 1];
    const size = Math.min(104, Math.floor(540 / (('TEAM ' + who.replace('&amp;', '&')).length * 0.98)));   // long lines get smaller so they fit the box
    root.innerHTML = `<div class="bd bd-shot">
      <div class="bd-stage">
        <video class="bd-vid" src="shots${variant}.mp4" muted playsinline preload="auto"></video>
        <div class="bd-det${variant === 2 ? ' mid' : variant === 3 ? ' right' : ''}" role="status"><i data-t="ATTENTION: DETONATION">ATTENTION: DETONATION</i><b style="--f:${size}">TEAM ${who}</b></div>
      </div>
      <div class="bd-cap">${(NAMES[args[0]] || (() => ''))()} // PUNISHMENT</div>
      <button class="bd-back" onclick="Board.next()">SEE SCOREBOARD</button>
    </div>`;
    const v = root.querySelector('video'), det = root.querySelector('.bd-det');
    const done = () => det.classList.add('on');
    v.addEventListener('ended', done); v.addEventListener('error', done);
    if (variant !== 3) v.addEventListener('timeupdate', () => { if (v.duration && v.currentTime >= v.duration - DET_EARLY) done(); });   // the box comes in a little before the end
    const p = v.play();
    if (p && p.catch) p.catch(done);
  }

  function showScores(game, before, add) {
    stage = 'scores';
    const root = $('board');
    timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
    root.innerHTML = markup(game, before, add);
    root.classList.add('on'); document.body.classList.add('board-on');
    const cols = [...root.querySelectorAll('.bd-col')];
    const finish = () => {
      cols.forEach(c => { const n = c.querySelector('.bd-num'); n.textContent = n.dataset.to; c.classList.remove('counting'); });
      const best = Math.max(...cols.map(c => +c.querySelector('.bd-num').dataset.to));
      cols.forEach(c => c.classList.toggle('lead', best > 0 && +c.querySelector('.bd-num').dataset.to === best));
    };
    if (reduced()) { finish(); return; }
    const START = 1600, GAP = 750, DUR = 1700;
    cols.forEach((c, i) => {
      timers.push(setTimeout(() => {
        const num = c.querySelector('.bd-num'), from = +num.dataset.from, to = +num.dataset.to, t0 = performance.now();
        c.classList.add('counting', 'gain');
        const tick = now => {
          const k = Math.max(0, Math.min(1, (now - t0) / DUR)), e = 1 - Math.pow(1 - k, 3);
          num.textContent = Math.round(from + (to - from) * e);
          if (k < 1) raf = requestAnimationFrame(tick); else c.classList.remove('counting');
        };
        raf = requestAnimationFrame(tick);
      }, START + i * GAP));
    });
    timers.push(setTimeout(finish, START + 2 * GAP + DUR + 200));
  }

  function hide() {
    if (shown === null) return;
    shown = null; args = null; stage = ''; targets = [];
    timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
    const root = $('board');
    root.classList.remove('on'); root.innerHTML = ''; document.body.classList.remove('board-on');
  }

  window.Board = { show, hide, next, setPicks };
})();

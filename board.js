// The scoreboard that appears when a game is finished (Design/Copy of Character Design.gif plays behind it).
// It shows every team's TOTAL points. The points the team just won in this game float up and are added on, one team after the other.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const X = [379, 955, 1529];                        // where each team's column sits in the 1920x1080 picture
  const NAMES = { rolltapes: () => 'Roll the Tapes', laura: () => (window.LAURA || {}).NAME || 'Laura', food: () => (window.FOOD || {}).NAME || 'Taste the Country', tester: () => (window.TESTER || {}).NAME || 'Tester' };
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shown = null, timers = [], raf = 0;
  new Image().src = 'scoreboard.gif';
  setTimeout(() => { const v = document.createElement('video'); v.preload = 'auto'; v.src = 'winner.mp4'; }, 3000);   // warm the cache                // start loading the picture early so it is ready when a game ends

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
  function winnerMarkup(game, ws) {
    const nums = ws.length === 1 ? '' + ws[0] : ws.slice(0, -1).join(', ') + ' &amp; ' + ws[ws.length - 1];
    const label = 'Team<br>' + nums;                 // the number sits on its own line under the word "Team"
    return `<div class="bd bd-win">
      <video class="bd-vid" src="winner.mp4" autoplay muted loop playsinline></video>
      <div class="bd-who" role="status"><span>${label}</span></div>
      <div class="bd-cap">${(NAMES[game] || (() => ''))()} // COMPLETE</div>
      <div class="bd-wait"></div>
      <button class="bd-back" onclick="Board.next()">SEE PUNISHMENTS</button>
    </div>`;
  }
  const GIF_MS = 12570;
  let args = null, stage = '', ws = [], picks = {}, queue = [], qi = 0;
  const fetchVideo = () => { const v = document.createElement('video'); v.preload = 'auto'; v.src = 'shots1.mp4'; };   // warm the cache
  function show(game, before, add) {
    if (shown === game) return;
    hide();
    shown = game; args = [game, before, add];
    const best = Math.max(add[1], add[2], add[3]);
    ws = best > 0 ? [1, 2, 3].filter(n => add[n] === best) : [];
    if (!ws.length) { showScores(game, before, add); return; }
    stage = 'winner';
    const root = $('board');
    root.innerHTML = winnerMarkup(game, ws);
    root.classList.add('on'); document.body.classList.add('board-on');
    setPicks(picks);
    // the name only appears for the last 8 seconds of the video (12.57 s long), counted from when it starts playing
    const vid = root.querySelector('.bd-vid'), who = root.querySelector('.bd-who');
    const arm = () => timers.push(setTimeout(() => who.classList.add('on'), reduced() ? 0 : GIF_MS - 8000));
    vid.addEventListener('playing', arm, { once: true });
    vid.addEventListener('error', () => who.classList.add('on'), { once: true });
    const p = vid.play(); if (p && p.catch) p.catch(() => {});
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

  // the host's button: winner page -> one shots video per punishment -> scoreboard
  function next() {
    if (shown === null || !args) return;
    if (stage === 'winner') {
      queue = ws.filter(n => picks['t' + n]).map(n => ({ from: n, to: Number(picks['t' + n]) })); qi = 0;
      if (queue.length) { playShot(); return; }
    } else if (stage === 'shot' && ++qi < queue.length) { playShot(); return; }
    showScores(...args);
  }

  // the shots video; when it ends it stays on its last frame (a freeze frame) and the punished team's name appears on the right
  function playShot() {
    stage = 'shot';
    timers.forEach(clearTimeout); timers = [];
    const q = queue[qi], last = qi === queue.length - 1, root = $('board');
    root.innerHTML = `<div class="bd bd-shot">
      <video class="bd-vid" src="shots1.mp4" playsinline preload="auto"></video>
      <div class="bd-who bd-right" role="status"><span>Team<br>${q.to}</span></div>
      <div class="bd-cap">${(NAMES[args[0]] || (() => ''))()} // TEAM ${q.from}'S PUNISHMENT</div>
      <button class="bd-back" onclick="Board.next()">${last ? 'SEE SCOREBOARD' : 'NEXT PUNISHMENT'}</button>
    </div>`;
    const v = root.querySelector('video'), who = root.querySelector('.bd-who');
    const done = () => who.classList.add('on');
    v.addEventListener('ended', done); v.addEventListener('error', done);
    const p = v.play();
    if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(done); });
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
    shown = null; args = null; stage = ''; queue = [];
    timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
    const root = $('board');
    root.classList.remove('on'); root.innerHTML = ''; document.body.classList.remove('board-on');
  }

  window.Board = { show, hide, next, setPicks };
})();

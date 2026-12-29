// The host screen (your computer, on the TV). You press every button; nothing is revealed automatically.
(function () {
  'use strict';
  const { CLUES, TOTAL, STAGE_MS, GRACE_MS, fmt, esc } = RTT;
  const { TITLES, matches } = RTT_ANSWERS;
  const $ = id => document.getElementById(id);
  let db, G = {};
  const evaluated = new Set();
  let lastConfetti = '', lastHtml = '';

  const S = () => G.state || {};
  const cur = () => ({ round: S().round || 1, stage: S().stage || 'clue', phase: S().phase || 'idle' });
  const answersFor = (r, st) => ((G.answers || {})['r' + r] || {})[st] || {};
  const joined = () => [1, 2, 3].filter(n => (G.teams || {})['t' + n]);
  const game = () => (G.lobby || {}).game;                     // which game is open (none = the menu)
  const inGame = () => game() === 'rolltapes';
  // what the other games' host files use to reach this page
  window.HostAPI = { $, esc, fmt, joined, db: () => db, G: () => G, header, side, hud, reveal };

  // top-left tag: the game's name, and (once it's running) which round we are in
  function header(name, round, extra) {
    $('roundLabel').innerHTML = `<span class="gname">${esc(name)}</span>` +
      (round ? `<span class="rnd">ROUND ${round}${extra ? ' <i>//</i> ' + esc(extra) : ''}</span>` : '');
  }
  // "Show results": THE CORRECT ANSWER IS... -> the answer -> each team's answer -> the winner (all timed by CSS delays)
  // "Show results": everything is on screen first; one click anywhere plays the answer, then CORRECT / WRONG, then the winner.
  const goKeys = new Set();
  function applyGo() {
    const rv = document.querySelector('.reveal');
    const on = !!rv && goKeys.has(rv.dataset.key);
    if (rv) rv.classList.toggle('go', on);
    document.body.classList.toggle('rv-go', on);
  }
  document.addEventListener('click', e => {
    if (e.target.closest('#controls, button, a')) return;
    const rv = document.querySelector('.reveal:not(.go)');
    if (!rv) return;
    goKeys.add(rv.dataset.key); applyGo();
    if (rv.dataset.win === '1') setTimeout(() => RTT.confetti(40), 4200);
  });
  window.addEventListener('DOMContentLoaded', () => new MutationObserver(applyGo).observe($('main'), { childList: true }));
  function reveal(o) {
    const w = o.winners || [];
        const rows = o.rows.map((r, i) => `<div class="rv-row" style="--k:${i}">
        <div class="guessrow t${r.n} ${r.ok ? 'right' : 'wrong'}">
          <b><small>TEAM ${r.n} GUESSED</small>${r.text ? esc(r.text) : '<i>(no answer)</i>'}</b>
          <span class="${r.ok ? 'ok' : 'no'}">${r.ok ? 'CORRECT' + (r.pts ? ' +' + r.pts : '') : 'WRONG'}</span></div>
        ${w.includes(r.n) ? `<div class="rv-badge" ><svg viewBox="0 0 24 24"><path d="M3 18 2 6l5 4 5-7 5 7 5-4-1 12z"/><rect x="4" y="20" width="16" height="2"/></svg><small>${w.length > 1 ? 'WINNERS' : 'WINNER'}</small></div>` : '<div></div>'}
      </div>`).join('');
    return `<div class="reveal" data-key="${esc(o.key)}" data-win="${w.length ? 1 : 0}">
      <div class="rv-lead">THE CORRECT ANSWER IS<span>.</span><span>.</span><span>.</span></div>
      <div class="rv-ans"><b>${esc(o.answer)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</div>
      ${rows}
      ${w.length ? '' : `<div class="rv-none">NOBODY GOT IT</div>`}
      ${o.extra || ''}<div class="rv-hint">CLICK ANYWHERE TO REVEAL</div></div>`;
  }
  // the team cards on the right: who has answered, and the points each team won THIS round
  // `path` = where this round's points live in the database; when given, the cards get - / + buttons after the results
  function side(a, phase, pts, path) {
    if (phase !== 'revealed') document.body.classList.remove('pts-adj');
    return [1, 2, 3].map(n => {
      const here = (G.teams || {})['t' + n];
      const st = !here ? ['NO PHONE', 'off'] : phase === 'open' ? (a['t' + n] ? ['ANSWERED', 'yes'] : ['THINKING', 'wait']) : ['READY', 'rdy'];
      const p = phase === 'revealed' ? (pts || {})['t' + n] || 0 : '-';
      return `<div class="tc t${n} ${st[1]}"><div class="tname">TEAM ${n}<span>${st[0]}</span></div>
        <div class="tpts">POINTS WON THIS ROUND <b data-p="${p}"></b></div>
        ${phase === 'revealed' && path ? `<div class="adj"><button onclick="adjPts('${path}',${n},-1)" aria-label="Take 1 point from team ${n}">&minus;</button><button onclick="adjPts('${path}',${n},1)" aria-label="Give team ${n} 1 point">+</button></div>` : ''}</div>`;
    }).join('');
  }
  // the host fixes a mistake by hand: +1 / -1 on this round's points for one team (totals and the scoreboard follow)
  window.adjPts = (path, n, d) => {
    let v = G; path.split('/').forEach(k => { v = (v || {})[k]; });
    const now = Number((v || {})['t' + n]) || 0;
    document.body.classList.add('pts-adj');             // stops the reveal animations replaying on every click
    db.set(path + '/t' + n, now + d);
  };
  // the countdown: big number, health bar that drains, and the broken-TV warning for the last `warnMs`
  function hud(left, total, warnMs) {
    left = Math.max(0, left);
    const t = $('timer'), bar = $('bar'), det = $('det');
    if (t) t.textContent = fmt(left);
    const f = Math.max(0, Math.min(1, left / total));
    if (bar) { bar.style.setProperty('--f', f); bar.dataset.lvl = f > .5 ? 'hi' : f > .25 ? 'mid' : 'low'; }
    if (t) t.classList.toggle('urgent', f <= .25);
    if (det) {
      const on = left > 0 && left <= warnMs;
      det.classList.toggle('on', on);
      if (on) { const s = Math.ceil(left / 1000), b = det.querySelector('b'); if (b.dataset.s !== String(s)) { b.dataset.s = s; b.textContent = b.dataset.t = 'DETONATION IN ' + s + ' SECONDS'; } }
    }
  }

  function totals() {
    const t = { 1: 0, 2: 0, 3: 0 };
    for (let r = 1; r <= TOTAL; r++) {
      const p = (G.points || {})['r' + r] || {};
      [1, 2, 3].forEach(n => { t[n] += p['t' + n] || 0; });
    }
    return t;
  }

  // each team's points across every game played so far
  function allTotals() {
    const t = { 1: 0, 2: 0, 3: 0 };
    const add = pts => Object.values(pts || {}).forEach(p => [1, 2, 3].forEach(n => { t[n] += Number((p || {})['t' + n]) || 0; }));
    add(G.points); add((G.laura || {}).points); add((G.food || {}).points);
    return t;
  }

  // Who answered what this stage, and whether it was right.
  function evalRound() {
    const { round, stage } = cur();
    const a = answersFor(round, stage);
    const end = S().endsAt || Infinity;
    const out = {};
    [1, 2, 3].forEach(n => {
      const x = a['t' + n];
      out[n] = {
        text: x ? x.text : '',
        ts: x ? x.ts : null,
        ok: !!x && x.ts <= end + 2000 && matches(round, x.text)
      };
    });
    return out;
  }

  // ----- the clock: checks new answers, starts the 60 seconds, closes the round -----
  function tick() {
    if (game() === 'laura') { LauraHost.tick(); return; }
    if (game() === 'food') { FoodHost.tick(); return; }
    if (game() === 'tester') { TesterHost.tick(); return; }
    if (game() === 'tester2') { Tester2Host.tick(); return; }
    if (game() === 'tester3') { Tester3Host.tick(); return; }
    const { round, stage, phase } = cur();
    if (db && inGame() && phase === 'open') {
      const a = answersFor(round, stage);
      let first = S().firstCorrectAt || null;
      [1, 2, 3].forEach(n => {
        const x = a['t' + n];
        const key = round + stage + n;
        if (!x || evaluated.has(key)) return;
        evaluated.add(key);
        const ok = matches(round, x.text);
        db.set(`eval/r${round}/${stage}/t${n}`, ok);
        if (ok && (first === null || x.ts < first)) {
          first = x.ts;
          db.update({ 'state/firstCorrectAt': x.ts, 'state/endsAt': x.ts + GRACE_MS });
        }
      });
      const endsAt = first !== null ? first + GRACE_MS : S().endsAt;
      const answered = [1, 2, 3].filter(n => a['t' + n]).length;
      const here = joined().length;
      if (db.now() >= endsAt || (here > 0 && answered >= here)) db.set('state/phase', 'closed');
    }
    updateTimer();
  }

  function updateTimer() {
    if (!$('timer') || !db) return;
    hud((S().endsAt || 0) - db.now(), S().firstCorrectAt ? GRACE_MS : STAGE_MS, 60000);
    $('timerlabel').textContent = S().firstCorrectAt ? 'SOMEONE GOT IT // 60 SECONDS FOR THE REST' : 'TIME LEFT';
  }

  // ----- buttons -----
  window.startRound = n => {
    const now = db.now();
    db.set('state', { round: n, stage: 'clue', phase: 'open', openAt: now, endsAt: now + STAGE_MS, firstCorrectAt: null });
  };
  window.showHint = () => {
    const now = db.now();
    db.update({ 'state/stage': 'hint', 'state/phase': 'open', 'state/openAt': now, 'state/endsAt': now + STAGE_MS, 'state/firstCorrectAt': null });
  };
  window.openGame = name => db.set('lobby/game', name);   // every phone switches to this game
  window.backToMenu = () => {
    if (confirm('Go back to the game menu? Phones return to the waiting screen. Your scores are kept.')) db.set('lobby/game', null);
  };
  window.endEarly = () => db.set('state/phase', 'closed');
  // Throw away everything from this round (answers, results, points) and go back to "Ready for round N?"
  window.restartRound = () => {
    const { round } = cur();
    if (!confirm('Restart round ' + round + ' from the beginning? Its answers and points will be erased.')) return;
    evaluated.clear();
    db.update({
      ['answers/r' + round]: null,
      ['eval/r' + round]: null,
      ['result/r' + round]: null,
      ['points/r' + round]: null,
      state: { round, stage: 'clue', phase: 'idle' }
    });
  };
  window.showResults = () => {
    const { round, stage } = cur();
    const e = evalRound();
    const correct = [1, 2, 3].filter(n => e[n].ok).sort((a, b) => e[a].ts - e[b].ts);
    const pts = { t1: 0, t2: 0, t3: 0 };
    correct.forEach((n, i) => { pts['t' + n] = 3 - i; });
    const guess = {}, ok = {};
    [1, 2, 3].forEach(n => { guess['t' + n] = e[n].text; ok['t' + n] = e[n].ok; });
    db.update({
      ['points/r' + round]: pts,
      ['result/r' + round]: { stage, guess, ok, winner: correct.length ? 't' + correct[0] : null },
      'state/phase': 'revealed'
    });
  };
  window.showFinal = () => db.set('state/phase', 'final');
  window.resetGame = () => {
    if (confirm('Reset the whole game? All scores and teams will be cleared.')) { evaluated.clear(); Party.restart(); db.set('', { epoch: db.now() }); }   // the new epoch tells every phone to forget its team
  };

  // ----- the scoreboard after a finished game -----
  function gamePoints(g) {
    const src = g === 'rolltapes' ? G.points : (G[g] || {}).points;
    const t = { 1: 0, 2: 0, 3: 0 };
    Object.values(src || {}).forEach(p => [1, 2, 3].forEach(n => { t[n] += ((p || {})['t' + n]) || 0; }));
    return t;
  }
  function boardFor(g) {
    // games are added up in the order they were finished: before = the games finished earlier, add = this game
    const order = ((G.board || {}).order || '').split(',').filter(Boolean);
    let i = order.indexOf(g);
    if (i < 0) { i = order.length; db.set('board/order', order.concat(g).join(',')); }
    const before = { 1: 0, 2: 0, 3: 0 };
    order.slice(0, i).forEach(o => { const p = gamePoints(o); [1, 2, 3].forEach(n => { before[n] += p[n]; }); });
    // 1st game: the first set of winner/punishment pages, 2nd game: the second set, 3rd game: the third set, then they repeat
    const style = (i % 3) + 1;
    Board.show(g, before, gamePoints(g), style);
    Board.setPicks(Punish.picks(G, g));
  }

  // ----- drawing the screen -----
  function render() {
    // no game open: intro.js shows the welcome page / category picker instead
    const menu = !['rolltapes', 'laura', 'food', 'tester', 'tester2', 'tester3'].includes(game());
    // a team counts as linked only while its phone has the page open
    const live = {};
    [1, 2, 3].forEach(n => { if ((G.teams || {})['t' + n] && (G.presence || {})['t' + n]) live['t' + n] = G.teams['t' + n]; });
    Party.update(menu, live, allTotals());
    const g = game();
    const ph = g === 'rolltapes' ? S().phase : ['laura', 'food', 'tester', 'tester2', 'tester3'].includes(g) ? ((G[g] || {}).state || {}).phase : null;
    if (ph === 'final') boardFor(g); else Board.hide();
    if (menu) return;
    if (game() === 'laura') { LauraHost.render(); return; }
    if (game() === 'food') { FoodHost.render(); return; }
    if (game() === 'tester') { TesterHost.render(); return; }
    if (game() === 'tester2') { Tester2Host.render(); return; }
    if (game() === 'tester3') { Tester3Host.render(); return; }
    const { round, stage, phase } = cur();
    const c = CLUES[round - 1];
    const tot = totals();
    header('Roll the Tapes', phase === 'idle' || phase === 'final' ? 0 : round, stage === 'hint' ? 'Hint' : 'First clue');

    let main = '';
    if (phase === 'idle') {
      main = `<div class="big">Ready for round ${round}?</div>
              <div class="sub">${joined().length} of 3 teams have joined. Press start when you're ready.</div>`;
    } else if (phase === 'open' || phase === 'closed') {
      main = `<div class="cluetext"><b>Clue</b>${esc(c.clue)}</div>
              ${stage === 'hint' ? `<div class="hinttext"><b>Hint</b>${esc(c.hint)}</div>` : ''}
              ${phase === 'open'
                ? `<div class="hud"><div id="det"><i>ATTENTION</i><b></b></div><div id="timerlabel"></div><div id="timer"></div><div class="bar" id="bar"><i></i></div></div>`
                : `<div class="big" style="margin-top:24px">Time's up!</div>`}`;
    } else if (phase === 'revealed') {
      const r = (G.result || {})['r' + round] || { guess: {}, ok: {}, winner: null };
      const pts = (G.points || {})['r' + round] || {};
      main = reveal({ key: 'r' + round + stage + (S().openAt || 0), answer: TITLES[round - 1], fast: true, winners: r.winner ? [Number(r.winner.slice(1))] : [],
        rows: [1, 2, 3].map(n => ({ n, text: r.guess['t' + n], ok: r.ok['t' + n], pts: pts['t' + n] })) });
    } else {
      const order = [1, 2, 3].sort((a, b) => tot[b] - tot[a]);
      main = `<div class="big">Final scores</div>
        ${order.map((n, i) => `<div class="guessrow t${n}">${['1ST', '2ND', '3RD'][i]} Team ${n}: <b>${tot[n]} points</b></div>`).join('')}
        <div class="winner">${tot[order[0]] === tot[order[1]] ? "It's a tie at the top!" : 'Team ' + order[0] + ' wins!'}</div>`;
    }
    if (main !== lastHtml) { $('main').innerHTML = main; lastHtml = main; }
    // confetti once per reveal (only if someone won) and for the final scores
    const confettiKey = phase === 'final' ? 'final' : '';
    if (confettiKey && confettiKey !== lastConfetti) {
      lastConfetti = confettiKey;
      const res = (G.result || {})['r' + round];
      if (phase === 'final' || (res && res.winner)) setTimeout(() => RTT.confetti(phase === 'final' ? 70 : 40), phase === 'final' ? 0 : 8500);
    }

    const a = answersFor(round, stage);
    $('side').innerHTML = side(a, phase, (G.points || {})['r' + round], 'points/r' + round);

    let btns = '';
    if (phase === 'idle') {
      btns = `<button class="main" onclick="startRound(${round})">Start round ${round}</button>`;
    } else if (phase === 'open') {
      btns = `<button class="ghost" onclick="endEarly()">End round now</button>`;
    } else if (phase === 'closed') {
      const e = evalRound();
      const anyCorrect = [1, 2, 3].some(n => e[n].ok);
      btns = (anyCorrect || stage === 'hint')
        ? `<button class="main" onclick="showResults()">Show results</button>`
        : `<button class="main" onclick="showHint()">Nobody got it: show the hint</button>`;
    } else if (phase === 'revealed') {
      btns = round < TOTAL
        ? `<button class="main" onclick="startRound(${round + 1})">Start round ${round + 1}</button>`
        : `<button class="main" onclick="showFinal()">Show scoreboard</button>`;
    }
    const restart = (phase === 'open' || phase === 'closed' || phase === 'revealed')
      ? `<button class="ghost" onclick="restartRound()">Restart round ${round}</button>` : '';
    $('controls').innerHTML = `${btns}${restart}<button class="ghost" onclick="backToMenu()">Back to menu</button><div class="spacer"></div><button class="ghost" onclick="resetGame()">Reset game</button>`;
    updateTimer();
  }

  // quiet glitch in the background: a few pixel blocks flickering along the edges, and thin slices that jump now and then
  (function () {
    const fx = $('bgfx'); if (!fx) return;
    const r = (a, b) => a + Math.random() * (b - a);
    const cols = ['255,79,163', '111,163,176', '228,114,255', '47,184,240'];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('i'), left = Math.random() < .5;
      s.className = 'px';
      s.style.cssText = `top:${r(2, 96)}%;${left ? 'left' : 'right'}:${r(0, 7)}vw;width:${r(8, 34)}px;height:${r(8, 34)}px;--c:${cols[i % cols.length]};--t:${r(4, 11)}s;--dl:${-r(0, 11)}s`;
      fx.appendChild(s);
    }
    for (let i = 0; i < 7; i++) {      // short bars that tear sideways, mostly near the edges
      const s = document.createElement('u'), left = Math.random() < .5;
      s.style.cssText = `top:${r(3, 97)}%;${left ? 'left' : 'right'}:${r(0, 12)}vw;width:${r(40, 150)}px;height:${r(3, 9)}px;--c:${cols[i % cols.length]};--t:${r(5, 12)}s;--dl:${-r(0, 12)}s`;
      fx.appendChild(s);
    }
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('b');
      s.className = 'sl';
      s.style.cssText = `top:${r(8, 92)}%;height:${r(2, 7)}px;--t:${r(8, 15)}s;--dl:${-r(0, 15)}s`;
      fx.appendChild(s);
    }
  })();

  RTT.connect().then(d => {
    db = d;
    if (db.mode === 'test') $('badge').textContent = 'TEST MODE';
    db.listen(g => { G = g || {}; render(); });
    setInterval(tick, 250);
  });
})();

// The host screen (your computer, on the TV). You press every button; nothing is revealed automatically.
(function () {
  'use strict';
  const { CLUES, TOTAL, STAGE_MS, GRACE_MS, fmt, esc } = RTT;
  const { TITLES, matches } = RTT_ANSWERS;
  const $ = id => document.getElementById(id);
  let db, G = {};
  const evaluated = new Set();
  let lastConfetti = '';

  const S = () => G.state || {};
  const cur = () => ({ round: S().round || 1, stage: S().stage || 'clue', phase: S().phase || 'idle' });
  const answersFor = (r, st) => ((G.answers || {})['r' + r] || {})[st] || {};
  const joined = () => [1, 2, 3].filter(n => (G.teams || {})['t' + n]);
  const game = () => (G.lobby || {}).game;                     // which game is open (none = the menu)
  const inGame = () => game() === 'rolltapes';
  // what the other games' host files use to reach this page
  window.HostAPI = { $, esc, fmt, joined, db: () => db, G: () => G };

  function totals() {
    const t = { 1: 0, 2: 0, 3: 0 };
    for (let r = 1; r <= TOTAL; r++) {
      const p = (G.points || {})['r' + r] || {};
      [1, 2, 3].forEach(n => { t[n] += p['t' + n] || 0; });
    }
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
    const t = $('timer');
    if (!t || !db) return;
    t.textContent = fmt((S().endsAt || 0) - db.now());
    t.classList.toggle('urgent', !!S().firstCorrectAt);
    RTT.setBar(((S().endsAt || 0) - db.now()) / (S().firstCorrectAt ? GRACE_MS : STAGE_MS), !!S().firstCorrectAt);
    $('timerlabel').textContent = S().firstCorrectAt ? '⏰ Someone got it! 60 seconds for the others!' : 'Time left';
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
    if (confirm('Reset the whole game? All scores and teams will be cleared.')) { evaluated.clear(); db.set('', null); }
  };

  // ----- drawing the screen -----
  // The game menu: you pick, and every phone follows.
  function renderMenu() {
    $('roundLabel').textContent = '';
    $('main').innerHTML = `
      <div class="big">Pick a game! 🎉</div>
      <div class="sub">${joined().length} of 3 teams are waiting on their phones.</div>
      <div style="margin-top:28px;display:grid;gap:14px;max-width:520px">
        <button class="main" style="font-size:1.6rem;padding:22px" onclick="openGame('rolltapes')">🎬 Roll the Tapes<br><small style="font-weight:400">Guess the movie</small></button>
        <button class="main" style="font-size:1.6rem;padding:22px" onclick="openGame('laura')">💜 All about that Laura<br><small style="font-weight:400">5 questions about me</small></button>
      </div>`;
    $('side').innerHTML = `
      <div class="block"><h3>Teams</h3>${[1, 2, 3].map(n => {
        const here = (G.teams || {})['t' + n];
        return `<div class="chip t${n}">Team ${n}<span>${here ? 'joined ✅' : 'no phone yet'}</span></div>`;
      }).join('')}</div>`;
    $('controls').innerHTML = `<div class="spacer"></div><button class="ghost" onclick="resetGame()">Reset game</button>`;
  }

  function render() {
    if (game() === 'laura') { LauraHost.render(); return; }
    if (!inGame()) { renderMenu(); return; }
    const { round, stage, phase } = cur();
    const c = CLUES[round - 1];
    const tot = totals();
    $('roundLabel').textContent = phase === 'idle' || phase === 'final' ? '' :
      `Round ${round} of ${TOTAL} • ${stage === 'hint' ? 'Hint round' : 'First clue'}`;

    let main = '';
    if (phase === 'idle') {
      main = `<div class="big">Ready for round ${round}?</div>
              <div class="sub">${joined().length} of 3 teams have joined. Press start when you're ready.</div>`;
    } else if (phase === 'open' || phase === 'closed') {
      main = `<div class="cluetext"><b>Clue</b>${esc(c.clue)}</div>
              ${stage === 'hint' ? `<div class="hinttext"><b>Hint</b>${esc(c.hint)}</div>` : ''}
              ${phase === 'open'
                ? `<div id="timerlabel"></div><div id="timer"></div><div class="bar" id="bar"><i></i></div>`
                : `<div class="big" style="margin-top:24px">⏱️ Time's up!</div>`}`;
    } else if (phase === 'revealed') {
      const r = (G.result || {})['r' + round] || { guess: {}, ok: {}, winner: null };
      const pts = (G.points || {})['r' + round] || {};
      main = `${[1, 2, 3].map(n => {
        const g = r.guess['t' + n];
        return `<div class="guessrow t${n}">Team ${n} guessed: <b>${g ? esc(g) : '<i>(blank)</i>'}</b>
                 <span class="${r.ok['t' + n] ? 'ok' : 'no'}">${r.ok['t' + n] ? '✔ +' + (pts['t' + n] || 0) : '✘'}</span></div>`;
      }).join('')}
        <div class="answerline">The correct answer is… <b>${esc(TITLES[round - 1])}</b></div>
        <div class="winner">${r.winner ? 'The winner is: Team ' + r.winner.slice(1) + ' 🎉' : 'Nobody got it this time 😅'}</div>`;
    } else {
      const order = [1, 2, 3].sort((a, b) => tot[b] - tot[a]);
      main = `<div class="big">🏆 Final scores</div>
        ${order.map((n, i) => `<div class="guessrow t${n}">${['🥇', '🥈', '🥉'][i]} Team ${n}: <b>${tot[n]} points</b></div>`).join('')}
        <div class="winner">${tot[order[0]] === tot[order[1]] ? "It's a tie at the top! 🎉" : 'Team ' + order[0] + ' wins! 🎉'}</div>`;
    }
    $('main').innerHTML = main;
    // confetti once per reveal (only if someone won) and for the final scores
    const confettiKey = phase === 'revealed' ? 'r' + round + stage : phase === 'final' ? 'final' : '';
    if (confettiKey && confettiKey !== lastConfetti) {
      lastConfetti = confettiKey;
      const res = (G.result || {})['r' + round];
      if (phase === 'final' || (res && res.winner)) RTT.confetti(phase === 'final' ? 70 : 40);
    }

    const a = answersFor(round, stage);
    $('side').innerHTML = `
      <div class="block"><h3>Teams</h3>${[1, 2, 3].map(n => {
        const here = (G.teams || {})['t' + n];
        const st = !here ? 'no phone yet' : phase === 'open' ? (a['t' + n] ? '✅ answered' : '✍️ thinking') : 'ready';
        return `<div class="chip t${n}">Team ${n}<span>${st}</span></div>`;
      }).join('')}</div>
      <div class="block"><h3>Scores</h3>${[1, 2, 3].map(n =>
        `<div class="score t${n}"><span>Team ${n}</span><b>${tot[n]}</b></div>`).join('')}</div>`;

    let btns = '';
    if (phase === 'idle') {
      btns = `<button class="main" onclick="startRound(${round})">▶ Start round ${round}</button>`;
    } else if (phase === 'open') {
      btns = `<button class="ghost" onclick="endEarly()">End round now</button>`;
    } else if (phase === 'closed') {
      const e = evalRound();
      const anyCorrect = [1, 2, 3].some(n => e[n].ok);
      btns = (anyCorrect || stage === 'hint')
        ? `<button class="main" onclick="showResults()">👀 Show results</button>`
        : `<button class="main" onclick="showHint()">💡 Nobody got it: show the hint</button>`;
    } else if (phase === 'revealed') {
      btns = round < TOTAL
        ? `<button class="main" onclick="startRound(${round + 1})">▶ Start round ${round + 1}</button>`
        : `<button class="main" onclick="showFinal()">🏆 Show final scores</button>`;
    }
    const restart = (phase === 'open' || phase === 'closed' || phase === 'revealed')
      ? `<button class="ghost" onclick="restartRound()">↩ Restart round ${round}</button>` : '';
    $('controls').innerHTML = `${btns}${restart}<button class="ghost" onclick="backToMenu()">☰ Back to menu</button><div class="spacer"></div><button class="ghost" onclick="resetGame()">Reset game</button>`;
    updateTimer();
  }

  RTT.connect().then(d => {
    db = d;
    if (db.mode === 'test') $('badge').textContent = 'TEST MODE';
    db.listen(g => { G = g || {}; render(); });
    setInterval(tick, 250);
  });
})();

// "All about that Laura", host side: answers, scoring and the TV screen. Only the host page loads this.
(function () {
  'use strict';
  const { NAME, QUESTIONS, TOTAL, ANSWER_MS } = LAURA;
  const { close, norm } = RTT_ANSWERS;

  // ---- the answers (change them here) ----
  const CORRECT_CHOICE = { 1: 0, 4: 0 };         // question number -> index in that question's options list (The Sopranos, Victory)
  const HURRICANE_KMH = 240;
  const PLANT = 'laurel';
  const SONGS = [{ title: 'Laura', artist: 'Jan Smit' }, { title: 'Dona Laura', artist: 'Miguel Araújo' }];
  const FUN_FACT = 'Laura comes from the Latin word "laurus". Both cultures of Ancient Greece and Rome gave laurel wreaths to winners and poets as a sign of victory and honour. Especially for winners of the "Pythian Games" at Delphi, held for the god Apollo';

  const H = () => window.HostAPI;
  const LG = () => H().G().laura || {};
  const S = () => LG().state || {};
  const cur = () => ({ q: S().q || 1, phase: S().phase || 'idle' });
  const ans = q => (LG().answers || {})['q' + q] || {};
  const orderOf = () => (S().order ? String(S().order).split(',').map(Number) : null);
  const LETTERS = 'ABCD';
  let lastConfetti = '';

  function totals() {
    const t = { 1: 0, 2: 0, 3: 0 };
    for (let q = 1; q <= TOTAL; q++) {
      const p = (LG().points || {})['q' + q] || {};
      [1, 2, 3].forEach(n => { t[n] += p['t' + n] || 0; });
    }
    return t;
  }

  function parseNumber(text) {
    const m = String(text).match(/\d+(?:[.,]\d+)?/);
    return m ? parseFloat(m[0].replace(',', '.')) : null;
  }

  // Works out what each team typed or chose, and the points they earn.
  function score(q) {
    const Q = QUESTIONS[q - 1], a = ans(q), end = (S().endsAt || Infinity) + 2000;
    const pts = { t1: 0, t2: 0, t3: 0 }, shown = { t1: '', t2: '', t3: '' };
    const valid = n => { const x = a['t' + n]; return x && x.ts <= end ? x : null; };

    if (Q.type === 'choice') {
      [1, 2, 3].forEach(n => {
        const x = valid(n);
        if (x && typeof x.choice === 'number') {
          shown['t' + n] = Q.options[x.choice];
          if (x.choice === CORRECT_CHOICE[q]) pts['t' + n] = 1;
        }
      });
    } else if (Q.type === 'number') {
      const list = [];
      [1, 2, 3].forEach(n => {
        const x = valid(n);
        if (!x) return;
        shown['t' + n] = x.text;
        const v = parseNumber(x.text);
        if (v !== null) list.push({ n, d: Math.abs(v - HURRICANE_KMH) });
      });
      // Closest gets 3, next 2, next 1. Ties share the better points (3, 3, 1).
      list.forEach(e => {
        const rank = 1 + list.filter(o => o.d < e.d).length;
        pts['t' + e.n] = Math.max(0, 4 - rank);
      });
    } else if (Q.type === 'text') {
      [1, 2, 3].forEach(n => {
        const x = valid(n);
        if (!x) return;
        shown['t' + n] = x.text;
        if (norm(x.text) === norm(PLANT)) pts['t' + n] = 1;
      });
    } else if (Q.type === 'song') {
      [1, 2, 3].forEach(n => {
        const x = valid(n);
        if (!x) return;
        shown['t' + n] = [x.title, x.artist].filter(Boolean).join(' – ');
        // 1 point for the title, 1 for the artist, both counted against the SAME song
        pts['t' + n] = Math.max(...SONGS.map(s => (close(x.title || '', s.title) ? 1 : 0) + (close(x.artist || '', s.artist) ? 1 : 0)));
      });
    }
    return { pts, shown };
  }

  function correctAnswerText(q) {
    const Q = QUESTIONS[q - 1];
    if (Q.type === 'choice') return Q.options[CORRECT_CHOICE[q]];
    if (Q.type === 'number') return HURRICANE_KMH + ' km/h';
    if (Q.type === 'text') return 'Laurel (the bay tree)';
    return SONGS.map(s => `${s.title} – ${s.artist}`).join('   •   ');
  }

  // ---- buttons ----
  function shuffled(n) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  window.laStart = q => {
    const db = H().db(), now = db.now(), Q = QUESTIONS[q - 1];
    const state = { q, phase: 'open', openAt: now, endsAt: now + ANSWER_MS };
    if (Q.type === 'choice') state.order = shuffled(Q.options.length).join(',');   // random order, same on every screen
    db.set('laura/state', state);
  };
  window.laEndNow = () => H().db().set('laura/state/phase', 'closed');
  window.laShow = () => {
    const { q } = cur();
    const r = score(q);
    H().db().update({
      ['laura/points/q' + q]: r.pts,
      ['laura/result/q' + q]: { shown: r.shown },
      'laura/state/phase': 'revealed'
    });
  };
  window.laFinal = () => H().db().set('laura/state/phase', 'final');
  window.laRestart = () => {
    const { q } = cur();
    if (!confirm('Restart question ' + q + ' from the beginning? Its answers and points will be erased.')) return;
    H().db().update({
      ['laura/answers/q' + q]: null, ['laura/points/q' + q]: null, ['laura/result/q' + q]: null,
      'laura/state': { q, phase: 'idle' }
    });
  };

  // ---- the clock ----
  function tick() {
    const h = H();
    if (!h || !h.db()) return;
    const { q, phase } = cur();
    if (phase === 'open') {
      const answered = [1, 2, 3].filter(n => ans(q)['t' + n]).length, here = h.joined().length;
      if (h.db().now() >= (S().endsAt || 0) || (here > 0 && answered >= here)) h.db().set('laura/state/phase', 'closed');
    }
    const t = h.$('timer');
    const left = (S().endsAt || 0) - h.db().now();
    if (t) t.textContent = h.fmt(left);
    RTT.setBar(left / ANSWER_MS, left < 10000);
  }

  // ---- the screen ----
  function render() {
    const h = H(), $ = h.$, esc = h.esc;
    const { q, phase } = cur(), Q = QUESTIONS[q - 1], tot = totals();
    $('roundLabel').textContent = phase === 'idle' || phase === 'final' ? NAME : `${NAME} • Question ${q} of ${TOTAL}`;

    const optionsHtml = () => {
      if (Q.type !== 'choice') return '';
      const order = orderOf() || Q.options.map((_, i) => i);
      return order.map((idx, i) => `<div class="optrow"><b>${LETTERS[i]}</b>${esc(Q.options[idx])}</div>`).join('');
    };
    const hint = { choice: '', number: `<div class="sub">Type a number (km/h). Closest wins!</div>`, text: '',
                   song: `<div class="sub">1 point for the song title, 1 point for the artist.</div>` }[Q.type];

    let main;
    if (phase === 'idle') {
      main = `<div class="big">Ready for question ${q}?</div>
              <div class="sub">${h.joined().length} of 3 teams have joined. You have 60 seconds per question.</div>`;
    } else if (phase === 'open' || phase === 'closed') {
      main = `<div class="cluetext"><b>Question ${q}</b>${esc(Q.text)}</div>${optionsHtml()}${hint}
              ${phase === 'open'
                ? `<div id="timerlabel">Time left</div><div id="timer"></div><div class="bar" id="bar"><i></i></div>`
                : `<div class="big" style="margin-top:24px">⏱️ Time's up!</div>`}`;
    } else if (phase === 'revealed') {
      const r = (LG().result || {})['q' + q] || { shown: {} };
      const p = (LG().points || {})['q' + q] || {};
      main = `<div class="cluetext" style="font-size:1.3rem;opacity:.8">${esc(Q.text)}</div>
        ${[1, 2, 3].map(n => {
          const g = r.shown['t' + n], pt = p['t' + n] || 0;
          return `<div class="guessrow t${n}">Team ${n}: <b>${g ? esc(g) : '<i>(blank)</i>'}</b>
                  <span class="${pt ? 'ok' : 'no'}">${pt ? '✔ +' + pt : '✘ 0'}</span></div>`;
        }).join('')}
        <div class="answerline">The correct answer is… <b>${esc(correctAnswerText(q))}</b></div>
        ${q === 4 ? `<div class="fact"><b>Fun fact</b>${esc(FUN_FACT)}</div>` : ''}`;
    } else {
      const order = [1, 2, 3].sort((a, b) => tot[b] - tot[a]);
      main = `<div class="big">🏆 ${NAME}: final scores</div>
        ${order.map((n, i) => `<div class="guessrow t${n}">${['🥇', '🥈', '🥉'][i]} Team ${n}: <b>${tot[n]} points</b></div>`).join('')}
        <div class="winner">${tot[order[0]] === tot[order[1]] ? "It's a tie at the top! 🎉" : 'Team ' + order[0] + ' wins! 🎉'}</div>`;
    }
    $('main').innerHTML = main;
    // confetti once when a question's results show (if anyone scored) and for the final scores
    const key = phase === 'revealed' ? 'q' + q : phase === 'final' ? 'final' : '';
    if (key && key !== lastConfetti) {
      lastConfetti = key;
      const p = (LG().points || {})['q' + q] || {};
      if (phase === 'final' || [1, 2, 3].some(n => p['t' + n] > 0)) RTT.confetti(phase === 'final' ? 70 : 40);
    }

    const a = ans(q);
    $('side').innerHTML = `
      <div class="block"><h3>Teams</h3>${[1, 2, 3].map(n => {
        const here = (h.G().teams || {})['t' + n];
        const st = !here ? 'no phone yet' : phase === 'open' ? (a['t' + n] ? '✅ answered' : '✍️ thinking') : 'ready';
        return `<div class="chip t${n}">Team ${n}<span>${st}</span></div>`;
      }).join('')}</div>
      <div class="block"><h3>Scores</h3>${[1, 2, 3].map(n =>
        `<div class="score t${n}"><span>Team ${n}</span><b>${tot[n]}</b></div>`).join('')}</div>`;

    let btns = '';
    if (phase === 'idle') btns = `<button class="main" onclick="laStart(${q})">▶ Start question ${q}</button>`;
    else if (phase === 'open') btns = `<button class="ghost" onclick="laEndNow()">End question now</button>`;
    else if (phase === 'closed') btns = `<button class="main" onclick="laShow()">👀 Show results</button>`;
    else if (phase === 'revealed') btns = q < TOTAL
      ? `<button class="main" onclick="laStart(${q + 1})">▶ Start question ${q + 1}</button>`
      : `<button class="main" onclick="laFinal()">🏆 Show final scores</button>`;
    const restart = ['open', 'closed', 'revealed'].includes(phase)
      ? `<button class="ghost" onclick="laRestart()">↩ Restart question ${q}</button>` : '';
    $('controls').innerHTML = `${btns}${restart}<button class="ghost" onclick="backToMenu()">☰ Back to menu</button><div class="spacer"></div><button class="ghost" onclick="resetGame()">Reset game</button>`;
    tick();
  }

  window.LauraHost = { render, tick };
})();

// "Tester 2" (a copy of Tester), host side: one question, "test"; the correct answer is "test". Only the host page loads this.
(function () {
  'use strict';
  const { NAME, QUESTION, ANSWER_MS } = TESTER2;
  const { norm } = RTT_ANSWERS;
  const ANSWER = 'test';                      // the correct answer (change it here)

  const H = () => window.HostAPI;
  const TG = () => H().G().tester2 || {};
  const S = () => TG().state || {};
  const phaseOf = () => S().phase || 'idle';
  const ans = () => (TG().answers || {}).q1 || {};
  let lastHtml = '';

  // First correct team gets 3 points, second 2, third 1. Wrong or too late: 0.
  function score() {
    const a = ans(), end = (S().endsAt || Infinity) + 2000;
    const pts = { t1: 0, t2: 0, t3: 0 }, shown = { t1: '', t2: '', t3: '' }, correct = [];
    [1, 2, 3].forEach(n => {
      const x = a['t' + n];
      if (!x || x.ts > end) return;
      shown['t' + n] = x.text;
      if (norm(x.text) === norm(ANSWER)) correct.push({ n, ts: x.ts });
    });
    correct.sort((x, y) => x.ts - y.ts).forEach((c, i) => { pts['t' + c.n] = 3 - i; });
    return { pts, shown };
  }

  window.te2Start = () => { const db = H().db(), now = db.now(); db.set('tester2/state', { phase: 'open', openAt: now, endsAt: now + ANSWER_MS }); };
  window.te2EndNow = () => H().db().set('tester2/state/phase', 'closed');
  window.te2Show = () => {
    const r = score();
    H().db().update({ 'tester2/points/q1': r.pts, 'tester2/result/q1': { shown: r.shown }, 'tester2/state/phase': 'revealed' });
  };
  window.te2Final = () => H().db().set('tester2/state/phase', 'final');
  window.te2Restart = () => {
    if (!confirm('Restart the question from the beginning? Its answers and points will be erased.')) return;
    H().db().update({ 'tester2/answers/q1': null, 'tester2/points/q1': null, 'tester2/result/q1': null, 'tester2/state': { phase: 'idle' } });
  };

  function tick() {
    const h = H();
    if (!h || !h.db()) return;
    if (phaseOf() === 'open') {
      const answered = [1, 2, 3].filter(n => ans()['t' + n]).length, here = h.joined().length;
      if (h.db().now() >= (S().endsAt || 0) || (here > 0 && answered >= here)) h.db().set('tester2/state/phase', 'closed');
    }
    h.hud((S().endsAt || 0) - h.db().now(), ANSWER_MS, 10000);
  }

  function render() {
    const h = H(), $ = h.$, esc = h.esc, phase = phaseOf();
    const p = (TG().points || {}).q1 || {}, tot = { 1: p.t1 || 0, 2: p.t2 || 0, 3: p.t3 || 0 };
    h.header(NAME, phase === 'idle' || phase === 'final' ? 0 : 1);
    let main;
    if (phase === 'idle') {
      main = `<div class="big">Ready for the test question?</div>
              <div class="sub">${h.joined().length} of 3 teams have joined. You have 60 seconds.</div>`;
    } else if (phase === 'open' || phase === 'closed') {
      main = `<div class="cluetext"><b>Question 1</b>${esc(QUESTION)}</div><div class="sub">Type the answer on your phone.</div>
              ${phase === 'open'
                ? `<div class="hud"><div id="det"><i>ATTENTION</i><b></b></div><div id="timerlabel">TIME LEFT</div><div id="timer"></div><div class="bar" id="bar"><i></i></div></div>`
                : `<div class="big" style="margin-top:24px">Time's up!</div>`}`;
    } else if (phase === 'revealed') {
      const r = (TG().result || {}).q1 || { shown: {} };
      main = `<div class="cluetext rvq">${esc(QUESTION)}</div>` + h.reveal({ key: 'te' + (S().openAt || 0), answer: ANSWER,
        winners: [1, 2, 3].filter(n => (p['t' + n] || 0) === 3),
        rows: [1, 2, 3].map(n => ({ n, text: r.shown['t' + n], ok: (p['t' + n] || 0) > 0, pts: p['t' + n] || 0 })) });
    } else {
      const order = [1, 2, 3].sort((a, b) => tot[b] - tot[a]);
      main = `<div class="big">${NAME}: final scores</div>
        ${order.map((n, i) => `<div class="guessrow t${n}">${['1ST', '2ND', '3RD'][i]} Team ${n}: <b>${tot[n]} points</b></div>`).join('')}
        <div class="winner">${tot[order[0]] === tot[order[1]] ? "It's a tie at the top!" : 'Team ' + order[0] + ' wins!'}</div>`;
    }
    if (main !== lastHtml) { $('main').innerHTML = main; lastHtml = main; }

    $('side').innerHTML = h.side(ans(), phase, p, 'tester2/points/q1');

    let btns = '';
    if (phase === 'idle') btns = `<button class="main" onclick="te2Start()">Start question</button>`;
    else if (phase === 'open') btns = `<button class="ghost" onclick="te2EndNow()">End question now</button>`;
    else if (phase === 'closed') btns = `<button class="main" onclick="te2Show()">Show results</button>`;
    else if (phase === 'revealed') btns = `<button class="main" onclick="te2Final()">Show scoreboard</button>`;
    const restart = ['open', 'closed', 'revealed'].includes(phase) ? `<button class="ghost" onclick="te2Restart()">Restart question</button>` : '';
    $('controls').innerHTML = `${btns}${restart}<button class="ghost" onclick="backToMenu()">Back to menu</button><div class="spacer"></div><button class="ghost" onclick="resetGame()">Reset game</button>`;
    tick();
  }

  window.Tester2Host = { render, tick };
})();

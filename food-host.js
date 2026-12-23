// "Taste the Country", host side: photos, answers, scoring and the TV screen. Only the host page loads this.
(function () {
  'use strict';
  const { NAME, OPTIONS, ANSWER_MS } = FOOD;

  // ---- the answers (change them here): country, dish, photo file in the "Food Game" folder ----
  const DISHES = {
    1: ['Vietnam', 'Banh Mi', 'vietnam.jpg'],
    2: ['Japan', 'Takoyaki', 'japan.jpg'],
    3: ['Philippines', 'Adobo', 'philippines.jpg'],
    4: ['Thailand', 'Mango Sticky Rice', 'thailand.webp'],
    5: ['India', 'Masala Dosa', 'india.jpg'],
    6: ['Peru', 'Ceviche', 'peru.jpg'],
    7: ['Brazil', 'Feijoada', 'brazil.jpg'],
    8: ['Argentina', 'Milanesa', 'argentina.jpg'],
    9: ['Venezuela', 'Arepas', 'venezuela.jpg'],
    10: ['Curaçao', 'Keshi Yena', 'curcao.png'],
    11: ['Nigeria', 'Jollof Rice', 'nigeria.jpg'],
    12: ['Hungary', 'Goulash', 'hungary.jpg'],
    13: ['Belgium', 'Moules Frites', 'belgium.jpg'],
    14: ['Portugal', 'Bacalhau à Brás', 'portugal.webp'],
    15: ['Greece', 'Moussaka', 'greece.jpg'],
    16: ['Netherlands', 'Erwtensoep', 'netherlands.avif'],
    17: ['Spain', 'Arroz Negro', 'spain.avif'],
    18: ['Turkey', 'Turkish Delight', 'turkey.jpg'],
    19: ['Albania', 'Byrek', 'albania.jpg']
  };

  const H = () => window.HostAPI;
  const FD = () => H().G().food || {};
  const S = () => FD().state || {};
  const cur = () => ({ n: S().n || 1, phase: S().phase || 'idle', id: S().id });
  const ans = n => (FD().answers || {})['q' + n] || {};
  const list = text => String(text).split(',').map(Number);
  const photo = id => 'Food%20Game/' + DISHES[id][2];
  const LETTERS = 'ABCDE';
  let lastConfetti = '', lastHtml = '';

  // Load every photo up front. A dish whose photo is missing is left out, so the TV never shows a broken picture.
  const found = {};
  let checking = Object.keys(DISHES).length;
  Object.keys(DISHES).forEach(id => {
    const img = new Image();
    const done = ok => {
      found[id] = ok;
      if (--checking === 0 && H() && (H().G().lobby || {}).game === 'food') render();
    };
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = photo(id);
  });
  const playable = () => Object.keys(DISHES).filter(id => found[id]).map(Number);
  const rounds = () => (FD().order ? list(FD().order).length : playable().length);

  function shuffled(items) {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function totals() {
    const t = { 1: 0, 2: 0, 3: 0 };
    Object.values(FD().points || {}).forEach(p => { [1, 2, 3].forEach(n => { t[n] += p['t' + n] || 0; }); });
    return t;
  }

  // First correct team gets 3 points, second 2, third 1. Wrong or too late: 0.
  function score() {
    const { n, id } = cur(), a = ans(n), end = (S().endsAt || Infinity) + 2000;
    const pts = { t1: 0, t2: 0, t3: 0 }, shown = { t1: '', t2: '', t3: '' };
    const correct = [];
    [1, 2, 3].forEach(t => {
      const x = a['t' + t];
      if (!x || x.ts > end) return;
      shown['t' + t] = OPTIONS[id][x.choice] || '';
      if (shown['t' + t] === DISHES[id][0]) correct.push({ t, ts: x.ts });
    });
    correct.sort((x, y) => x.ts - y.ts).forEach((c, i) => { pts['t' + c.t] = 3 - i; });
    return { pts, shown };
  }

  // ---- buttons ----
  // The dishes are put in a random order when question 1 starts, and that order is kept until the game is reset.
  window.fdStart = n => {
    if (checking) return;
    const order = FD().order ? list(FD().order) : shuffled(playable());
    const id = order[n - 1];
    if (!id) return;
    const db = H().db(), now = db.now();
    db.update({
      'food/order': order.join(','),
      'food/state': { n, id, phase: 'open', openAt: now, endsAt: now + ANSWER_MS,
                      options: shuffled(OPTIONS[id].map((_, i) => i)).join(',') }
    });
  };
  window.fdEndNow = () => H().db().set('food/state/phase', 'closed');
  window.fdShow = () => {
    const { n } = cur();
    const r = score();
    H().db().update({
      ['food/points/q' + n]: r.pts,
      ['food/result/q' + n]: { shown: r.shown },
      'food/state/phase': 'revealed'
    });
  };
  window.fdFinal = () => H().db().set('food/state/phase', 'final');
  window.fdRestart = () => {
    const { n } = cur();
    if (!confirm('Restart question ' + n + ' from the beginning? Its answers and points will be erased.')) return;
    H().db().update({
      ['food/answers/q' + n]: null, ['food/points/q' + n]: null, ['food/result/q' + n]: null,
      'food/state': { n, phase: 'idle' }
    });
  };

  // ---- the clock ----
  function tick() {
    const h = H();
    if (!h || !h.db()) return;
    const { n, phase } = cur();
    if (phase === 'open') {
      const answered = [1, 2, 3].filter(t => ans(n)['t' + t]).length, here = h.joined().length;
      if (h.db().now() >= (S().endsAt || 0) || (here > 0 && answered >= here)) { h.db().set('food/state/phase', 'closed'); return; }
    }
    const left = (S().endsAt || 0) - h.db().now();
    const t = h.$('timer');
    if (t) t.textContent = h.fmt(left);
    RTT.setBar(left / ANSWER_MS, left < 10000);
  }

  // ---- the screen ----
  function render() {
    const h = H(), $ = h.$, esc = h.esc;
    const { n, phase, id } = cur(), tot = totals(), total = rounds();
    $('roundLabel').textContent = phase === 'idle' || phase === 'final' ? NAME : `${NAME} • Question ${n} of ${total}`;

    const missing = Object.keys(DISHES).filter(k => found[k] === false);
    let main;
    if (phase === 'idle') {
      main = `<div class="big">Ready for question ${n}?</div>
              <div class="sub">${h.joined().length} of 3 teams have joined. You have 60 seconds per question.</div>
              ${missing.length ? `<div class="sub">⚠️ Left out, photo missing: ${missing.map(k => esc(DISHES[k][2])).join(', ')}</div>` : ''}`;
    } else if (phase === 'open' || phase === 'closed') {
      main = `<div class="foodgrid">
          <img class="foodpic" src="${photo(id)}" alt="Mystery dish">
          <div>
            <div class="sub">Which country is this dish from?</div>
            ${list(S().options).map((idx, i) => `<div class="optrow"><b>${LETTERS[i]}</b>${esc(OPTIONS[id][idx])}</div>`).join('')}
            ${phase === 'open'
              ? `<div id="timer"></div><div class="bar" id="bar"><i></i></div>`
              : `<div class="big" style="margin-top:24px">⏱️ Time's up!</div>`}
          </div>
        </div>`;
    } else if (phase === 'revealed') {
      const r = (FD().result || {})['q' + n] || { shown: {} };
      const p = (FD().points || {})['q' + n] || {};
      main = `<div class="foodgrid">
          <img class="foodpic" src="${photo(id)}" alt="${esc(DISHES[id][1])}">
          <div>
            ${[1, 2, 3].map(t => {
              const g = r.shown['t' + t], pt = p['t' + t] || 0;
              return `<div class="guessrow t${t}">Team ${t}: <b>${g ? esc(g) : '<i>(blank)</i>'}</b>
                      <span class="${pt ? 'ok' : 'no'}">${pt ? '✔ +' + pt : '✘ 0'}</span></div>`;
            }).join('')}
            <div class="answerline">The correct answer is… <b>${esc(DISHES[id][0])}</b></div>
            <div class="winner">${esc(DISHES[id][1])}</div>
          </div>
        </div>`;
    } else {
      const order = [1, 2, 3].sort((a, b) => tot[b] - tot[a]);
      main = `<div class="big">🏆 ${NAME}: final scores</div>
        ${order.map((t, i) => `<div class="guessrow t${t}">${['🥇', '🥈', '🥉'][i]} Team ${t}: <b>${tot[t]} points</b></div>`).join('')}
        <div class="winner">${tot[order[0]] === tot[order[1]] ? "It's a tie at the top! 🎉" : 'Team ' + order[0] + ' wins! 🎉'}</div>`;
    }
    // only redraw when something changed, so the photo doesn't flicker when a team answers
    if (main !== lastHtml || !$('main').querySelector('.foodgrid')) { $('main').innerHTML = main; lastHtml = main; }

    const key = phase === 'revealed' ? 'q' + n : phase === 'final' ? 'final' : '';
    if (key && key !== lastConfetti) {
      lastConfetti = key;
      const p = (FD().points || {})['q' + n] || {};
      if (phase === 'final' || [1, 2, 3].some(t => p['t' + t] > 0)) RTT.confetti(phase === 'final' ? 70 : 40);
    }

    const a = ans(n);
    $('side').innerHTML = `
      <div class="block"><h3>Teams</h3>${[1, 2, 3].map(t => {
        const here = (h.G().teams || {})['t' + t];
        const st = !here ? 'no phone yet' : phase === 'open' ? (a['t' + t] ? '✅ answered' : '✍️ thinking') : 'ready';
        return `<div class="chip t${t}">Team ${t}<span>${st}</span></div>`;
      }).join('')}</div>
      <div class="block"><h3>Scores</h3>${[1, 2, 3].map(t =>
        `<div class="score t${t}"><span>Team ${t}</span><b>${tot[t]}</b></div>`).join('')}</div>`;

    let btns = '';
    if (phase === 'idle') btns = `<button class="main" ${checking ? 'disabled' : ''} onclick="fdStart(${n})">▶ Start question ${n}</button>`;
    else if (phase === 'open') btns = `<button class="ghost" onclick="fdEndNow()">End question now</button>`;
    else if (phase === 'closed') btns = `<button class="main" onclick="fdShow()">👀 Show results</button>`;
    else if (phase === 'revealed') btns = n < total
      ? `<button class="main" onclick="fdStart(${n + 1})">▶ Start question ${n + 1}</button>`
      : `<button class="main" onclick="fdFinal()">🏆 Show final scores</button>`;
    const restart = ['open', 'closed', 'revealed'].includes(phase)
      ? `<button class="ghost" onclick="fdRestart()">↩ Restart question ${n}</button>` : '';
    $('controls').innerHTML = `${btns}${restart}<button class="ghost" onclick="backToMenu()">☰ Back to menu</button><div class="spacer"></div><button class="ghost" onclick="resetGame()">Reset game</button>`;
    tick();
  }

  window.FoodHost = { render, tick };
})();

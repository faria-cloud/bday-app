// "Taste the Country", phone side. The photo is only shown on the TV.
(function () {
  'use strict';
  const { NAME, OPTIONS } = FOOD;
  const { fmt, esc } = RTT;
  let ctx = null, lastSig = null;

  const FD = () => ctx.G.food || {};
  const S = () => FD().state || {};
  const cur = () => ({ n: S().n || 1, phase: S().phase || 'idle', id: S().id });
  const mine = () => ((FD().answers || {})['q' + cur().n] || {})['t' + ctx.myTeam];
  const LETTERS = 'ABCDE';

  window.fdChoose = idx => {
    const { n, id } = cur();
    if (!confirm('Send "' + OPTIONS[id][idx] + '" as your answer?')) return;
    // check again: time may have run out while the question box was open
    if (cur().n !== n || cur().phase !== 'open' || mine() || ctx.db.now() >= S().endsAt) return;
    ctx.db.set(`food/answers/q${n}/t${ctx.myTeam}`, { choice: idx, ts: ctx.db.now() });
  };

  function render(c) {
    ctx = c;
    const { n, phase, id } = cur(), answered = !!mine();
    const sig = JSON.stringify([c.myTeam, n, id, phase, answered, S().options]);
    if (sig === lastSig) return;
    lastSig = sig;

    const opts = String(S().options).split(',').map(Number);
    let o;
    if (phase === 'idle') o = { status: { title: 'Get ready', sub: 'Waiting for question ' + n } };
    else if (phase === 'open' && answered) o = { status: { title: 'Your answer has been submitted', sub: 'Eyes on the TV' } };
    else if (phase === 'open') o = { timerId: 'ftimer', choices: opts.map((idx, i) => ({ letter: LETTERS[i], text: OPTIONS[id][idx], onclick: `fdChoose(${idx})` })) };
    else o = { status: { title: "Time's up", sub: 'Eyes on the TV' } };
    c.view.innerHTML = AU.screen(Object.assign({ team: c.myTeam }, o));
    tick();
  }

  function tick() {
    const t = document.getElementById('ftimer');
    if (!t || !ctx) return;
    const left = (S().endsAt || 0) - ctx.db.now();
    t.textContent = fmt(left);
    RTT.setBar(left / FOOD.ANSWER_MS, left < 10000);
    if (left <= 0) document.querySelectorAll('#view button.au-opt').forEach(b => { b.disabled = true; });
  }

  window.FoodTeam = { render, tick, reset() { lastSig = null; } };
})();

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

    let body;
    if (phase === 'idle') {
      body = `<p class="info">Get ready! 🍽️<br>Waiting for the host to start question ${n}.</p>`;
    } else if (phase === 'open') {
      const inputs = answered
        ? `<p class="info">✅ Answer sent!<br>Now look at the TV.</p>`
        : String(S().options).split(',').map(Number).map((idx, i) =>
            `<button class="opt" onclick="fdChoose(${idx})"><b>${LETTERS[i]}</b>&nbsp; ${esc(OPTIONS[id][idx])}</button>`).join('');
      body = `<div class="cluebox">Look at the dish on the TV 📺<br>Which country is it from?</div>
              <div><div id="ftimer"></div><div class="bar" id="bar"><i></i></div></div><div>${inputs}</div>`;
    } else {
      body = `<p class="info">⏱️ Time's up!<br>Eyes on the TV 📺</p>`;
    }

    c.view.innerHTML = `
      <div class="t${c.myTeam}"><div class="teamhead">Team ${c.myTeam}</div></div>
      ${phase === 'open' ? `<div class="roundlbl">${NAME} • Question ${n}</div>` : ''}
      ${body}
      <button class="link" onclick="leaveTeam()">Not Team ${c.myTeam}? Change team</button>`;
    tick();
  }

  function tick() {
    const t = document.getElementById('ftimer');
    if (!t || !ctx) return;
    const left = (S().endsAt || 0) - ctx.db.now();
    t.textContent = fmt(left);
    RTT.setBar(left / FOOD.ANSWER_MS, left < 10000);
    if (left <= 0) document.querySelectorAll('#view button.opt').forEach(b => { b.disabled = true; });
  }

  window.FoodTeam = { render, tick, reset() { lastSig = null; } };
})();

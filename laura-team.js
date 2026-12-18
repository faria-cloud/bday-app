// "All about that Laura", phone side.
(function () {
  'use strict';
  const { NAME, QUESTIONS, TOTAL } = LAURA;
  const { fmt, esc } = RTT;
  let ctx = null, lastSig = null;

  const LG = () => ctx.G.laura || {};
  const S = () => LG().state || {};
  const cur = () => ({ q: S().q || 1, phase: S().phase || 'idle' });
  const mine = () => ((LG().answers || {})['q' + cur().q] || {})['t' + ctx.myTeam];
  const LETTERS = 'ABCD';

  function save(payload) {
    const { q, phase } = cur();
    if (phase !== 'open' || mine()) return;
    if (ctx.db.now() >= S().endsAt) return;
    ctx.db.set(`laura/answers/q${q}/t${ctx.myTeam}`, Object.assign({ ts: ctx.db.now() }, payload));
  }

  window.laChoose = idx => {
    const Q = QUESTIONS[cur().q - 1];
    if (confirm('Send "' + Q.options[idx] + '" as your answer?')) save({ choice: idx });
  };

  window.laSubmit = ev => {
    ev.preventDefault();
    const Q = QUESTIONS[cur().q - 1];
    const val = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
    if (Q.type === 'song') {
      const title = val('la_title'), artist = val('la_artist');
      if (!title && !artist) return;
      if (confirm(`Send "${title}" by "${artist}" as your answer?`)) save({ title, artist });
    } else {
      const text = val('la_text');
      if (!text) return;
      if (Q.type === 'number' && !/\d/.test(text)) { alert('Please type a number.'); return; }
      if (confirm('Send "' + text + '" as your answer?')) save({ text });
    }
  };

  function render(c) {
    ctx = c;
    const { q, phase } = cur(), Q = QUESTIONS[q - 1], answered = !!mine();
    const sig = JSON.stringify([c.myTeam, q, phase, answered, S().order]);
    if (sig === lastSig) return;
    lastSig = sig;

    let body;
    if (phase === 'idle') {
      body = `<p class="info">Get ready! 🎉<br>Waiting for the host to start question ${q}.</p>`;
    } else if (phase === 'open') {
      let inputs;
      if (answered) {
        inputs = `<p class="info">✅ Answer sent!<br>Now look at the TV.</p>`;
      } else if (Q.type === 'choice') {
        const order = (S().order ? String(S().order).split(',').map(Number) : Q.options.map((_, i) => i));
        inputs = order.map((idx, i) => `<button class="opt" onclick="laChoose(${idx})"><b>${LETTERS[i]}</b>&nbsp; ${esc(Q.options[idx])}</button>`).join('');
      } else {
        const field = Q.type === 'song'
          ? `<input type="text" id="la_title" placeholder="Song title" autocomplete="off" maxlength="80"><p></p>
             <input type="text" id="la_artist" placeholder="Artist" autocomplete="off" maxlength="80">`
          : Q.type === 'number'
            ? `<input type="text" id="la_text" inputmode="decimal" placeholder="Your number (${esc(Q.unit)})" autocomplete="off" maxlength="12">`
            : `<input type="text" id="la_text" placeholder="Your answer" autocomplete="off" maxlength="60">`;
        inputs = `<form onsubmit="laSubmit(event)">${field}<p></p><button type="submit" style="width:100%">Send my answer</button></form>`;
      }
      body = `<div class="cluebox">${esc(Q.text)}</div><div><div id="ltimer"></div><div class="bar" id="bar"><i></i></div></div>${inputs}`;
    } else {
      body = `<p class="info">⏱️ Time's up!<br>Eyes on the TV 📺</p>`;
    }

    c.view.innerHTML = `
      <div class="t${c.myTeam}"><div class="teamhead">Team ${c.myTeam}</div></div>
      ${phase === 'open' ? `<div class="roundlbl">${NAME} • Question ${q} of ${TOTAL}</div>` : ''}
      ${body}
      <button class="link" onclick="leaveTeam()">Not Team ${c.myTeam}? Change team</button>`;
    tick(c.db);
  }

  function tick() {
    const t = document.getElementById('ltimer');
    if (!t || !ctx) return;
    const left = (S().endsAt || 0) - ctx.db.now();
    t.textContent = fmt(left);
    RTT.setBar(left / LAURA.ANSWER_MS, left < 10000);
    if (left <= 0) document.querySelectorAll('#view button.opt, #view form button').forEach(b => { b.disabled = true; });
  }

  window.LauraTeam = { render, tick, reset() { lastSig = null; } };
})();

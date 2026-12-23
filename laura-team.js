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

    let o;
    if (phase === 'idle') o = { status: { title: 'Get ready', sub: 'Waiting for question ' + q } };
    else if (phase === 'open' && answered) o = { status: { title: 'Your answer has been submitted', sub: 'Eyes on the TV' } };
    else if (phase === 'open' && Q.type === 'choice') {
      const order = (S().order ? String(S().order).split(',').map(Number) : Q.options.map((_, i) => i));
      o = { timerId: 'ltimer', choices: order.map((idx, i) => ({ letter: LETTERS[i], text: Q.options[idx], onclick: `laChoose(${idx})` })) };
    } else if (phase === 'open') {
      const field = Q.type === 'song'
        ? `<input type="text" id="la_title" placeholder="Song title" autocomplete="off" maxlength="80">
           <input type="text" id="la_artist" placeholder="Artist" autocomplete="off" maxlength="80">`
        : Q.type === 'number'
          ? `<input type="text" id="la_text" inputmode="decimal" placeholder="Your number (${esc(Q.unit)})" autocomplete="off" maxlength="12">`
          : `<input type="text" id="la_text" placeholder="Your answer" autocomplete="off" maxlength="60">`;
      o = { timerId: 'ltimer', form: `<form onsubmit="laSubmit(event)">${field}<button type="submit">Send my answer</button></form>` };
    } else o = { status: { title: "Time's up", sub: 'Eyes on the TV' } };
    c.view.innerHTML = AU.screen(Object.assign({ team: c.myTeam }, o));
    tick(c.db);
  }

  function tick() {
    const t = document.getElementById('ltimer');
    if (!t || !ctx) return;
    const left = (S().endsAt || 0) - ctx.db.now();
    t.textContent = fmt(left);
    RTT.setBar(left / LAURA.ANSWER_MS, left < 10000);
    if (left <= 0) document.querySelectorAll('#view button.au-opt, #view form button').forEach(b => { b.disabled = true; });
  }

  window.LauraTeam = { render, tick, reset() { lastSig = null; } };
})();

// "Tester 2" (a copy of Tester), phone side: type your answer and send it.
(function () {
  'use strict';
  const { fmt } = RTT;
  let ctx = null, lastSig = null;

  const TG = () => ctx.G.tester2 || {};
  const S = () => TG().state || {};
  const phaseOf = () => S().phase || 'idle';
  const mine = () => ((TG().answers || {}).q1 || {})['t' + ctx.myTeam];

  window.te2Submit = ev => {
    ev.preventDefault();
    const el = document.getElementById('te2_text'), text = el ? el.value.trim() : '';
    if (!text || phaseOf() !== 'open' || mine() || ctx.db.now() >= S().endsAt) return;
    if (confirm('Send "' + text + '" as your answer?')) ctx.db.set(`tester2/answers/q1/t${ctx.myTeam}`, { text, ts: ctx.db.now() });
  };

  function render(c) {
    ctx = c;
    const phase = phaseOf(), answered = !!mine();
    const sig = JSON.stringify([c.myTeam, phase, answered]);
    if (sig === lastSig) return;
    lastSig = sig;
    let o;
    if (phase === 'idle') o = { status: { title: 'Get ready', sub: 'Waiting for the question' } };
    else if (phase === 'open' && answered) o = { status: { title: 'Your answer has been submitted', sub: 'Eyes on the TV' } };
    else if (phase === 'open') o = { timerId: 't2timer', form: `<form onsubmit="te2Submit(event)"><input type="text" id="te2_text" placeholder="Your answer" autocomplete="off" maxlength="60"><button type="submit">Send my answer</button></form>` };
    else o = { status: { title: "Time's up", sub: 'Eyes on the TV' } };
    c.view.innerHTML = AU.screen(Object.assign({ team: c.myTeam }, o));
    tick();
  }

  function tick() {
    const t = document.getElementById('t2timer');
    if (!t || !ctx) return;
    const left = (S().endsAt || 0) - ctx.db.now();
    t.textContent = fmt(left);
    RTT.setBar(left / TESTER2.ANSWER_MS, left < 10000);
    if (left <= 0) document.querySelectorAll('#view form button').forEach(b => { b.disabled = true; });
  }

  window.Tester2Team = { render, tick, reset() { lastSig = null; } };
})();

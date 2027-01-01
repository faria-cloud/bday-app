// "Zoom", phone side: one big buzzer. The answer is said out loud, not typed.
(function () {
  'use strict';
  let ctx = null, lastSig = null, pressed = '';

  const S = () => (ctx.G.zoom || {}).state || {};
  const phaseOf = () => S().phase || 'idle';

  window.zmBuzz = () => {
    const s = S(), n = ctx.myTeam;
    if (phaseOf() !== 'zooming' || (s.locked || {})['t' + n] || pressed === s.token) return;
    pressed = s.token;
    // only the first press to reach the database is kept
    ctx.db.claim('zoom/buzz/' + s.token, n);
    const b = document.querySelector('.zm-buzz');
    if (b) { b.disabled = true; b.textContent = 'Pressed!'; }
  };

  function render(c) {
    ctx = c;
    const s = S(), phase = phaseOf(), locked = !!(s.locked || {})['t' + c.myTeam];
    const sig = JSON.stringify([c.myTeam, phase, s.pic, s.token, s.buzz, locked]);
    if (sig === lastSig) return;
    lastSig = sig;
    let o;
    const status = (title, sub) => ({ status: { title, sub } });
    if (phase === 'idle') o = status('Get ready', 'Eyes on the TV');
    else if (phase === 'guessing' && s.buzz === c.myTeam) o = status('You buzzed first!', 'Say the country out loud');
    else if (phase === 'revealed') o = status(s.winner === c.myTeam ? 'Correct! +1' : 'Round over', 'Eyes on the TV');
    else if (phase === 'final') o = status("That's all, folks", 'Eyes on the TV');
    else if (locked) o = status('Locked out', 'Wait for the next picture');
    else if (phase === 'guessing') o = status('Team ' + s.buzz + ' buzzed', 'Wait and listen');
    else if (phase === 'wrong') o = status('Get ready', 'The zoom is about to start again');
    else o = { form: '<form onsubmit="return false"><button type="button" class="zm-buzz" onclick="zmBuzz()">BUZZ!</button></form>' };
    c.view.innerHTML = AU.screen(Object.assign({ team: c.myTeam }, o));
  }

  window.ZoomTeam = { render, reset() { lastSig = null; } };
})();

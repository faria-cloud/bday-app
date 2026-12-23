// The phone's "pick your answer" screen, shared by all three games.
// The painted picture already says PICK YOUR ANSWER; this adds a dock at the bottom left with either the choices,
// an input box, or a short status message. The question itself is read on the TV.
(function () {
  'use strict';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // opts: team, timerId, labelId (optional urgent message), choices [{ letter, text, onclick }], form (html), status { title, sub }
  function screen(o) {
    let dock;
    if (o.status) {
      dock = `<div class="au-status"><b>${esc(o.status.title)}</b><span>${esc(o.status.sub)}</span></div>`;
    } else {
      const timer = o.timerId
        ? `<div class="au-timer">${o.labelId ? `<em id="${o.labelId}"></em>` : ''}<span id="${o.timerId}"></span><div class="bar" id="bar"><i></i></div></div>` : '';
      const body = o.choices
        ? o.choices.map(c => `<button type="button" class="au-opt" onclick="${c.onclick}"><b>${esc(c.letter)}</b><span>${esc(c.text)}</span></button>`).join('')
        : o.form || '';
      dock = timer + body;
    }
    return `<div class="pk au">
      <div class="pk-sweep"></div>
      <div class="au-team">TEAM ${o.team}</div>
      <div class="au-dock">${dock}</div>
      <button type="button" class="au-leave" onclick="leaveTeam()">Not Team ${o.team}? Change team</button>
    </div>`;
  }

  window.AU = { screen, esc };
})();

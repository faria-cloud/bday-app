// The team phone: pick a team, read the clue, send ONE answer per stage.
(function () {
  'use strict';
  const { CLUES, TOTAL, fmt, esc } = RTT;
  const ID = RTT.clientId();
  const view = document.getElementById('view');
  let db, G = {}, myTeam = Number(localStorage.getItem('rtt_team')) || null, notice = '', lastSig = null, punSig = null;

  const S = () => G.state || {};
  const cur = () => ({ round: S().round || 1, stage: S().stage || 'clue', phase: S().phase || 'idle' });
  const owner = n => (G.teams || {})['t' + n];
  const game = () => (G.lobby || {}).game;   // which game the host has opened (none = waiting room)
  const myAnswer = () => {
    const { round, stage } = cur();
    return (((G.answers || {})['r' + round] || {})[stage] || {})['t' + myTeam];
  };

  RTT.connect().then(d => {
    db = d;
    if (db.mode === 'test') document.getElementById('badge').textContent = 'TEST MODE';
    db.listen(g => { G = g || {}; checkClaim(); render(); });
    setInterval(() => { updateTimer(); if (game() === 'laura') LauraTeam.tick(); if (game() === 'food') FoodTeam.tick(); if (game() === 'tester') TesterTeam.tick(); if (game() === 'tester2') Tester2Team.tick(); if (game() === 'tester3') Tester3Team.tick(); }, 250);
  });

  // Every "Reset game" on the TV starts a new epoch. A phone remembers the epoch it joined in; if the TV has reset since,
  // the phone lets go of its team and shows the picker again instead of silently re-claiming it.
  const epoch = () => String(G.epoch || '');
  // while this phone is on a team and the page is open, the TV is told the team is "here"
  let stopPresence = null, presenceFor = null;
  function syncPresence() {
    if (myTeam && presenceFor !== myTeam) { if (stopPresence) stopPresence(); stopPresence = db.presence('presence/t' + myTeam); presenceFor = myTeam; }
    else if (!myTeam && stopPresence) { stopPresence(); stopPresence = null; presenceFor = null; }
  }
  // a team whose phone has gone (page closed) is free for anyone to take
  const here = n => !!(G.presence || {})['t' + n];
  function checkClaim() {
    syncPresence();
    if (!myTeam) return;
    if ((localStorage.getItem('rtt_epoch') || '') !== epoch()) {      // the TV was reset since this phone picked its team
      if (owner(myTeam) === ID) db.set('teams/t' + myTeam, null);
      myTeam = null; localStorage.removeItem('rtt_team'); notice = ''; syncPresence();
      return;
    }
    const o = owner(myTeam);
    if (!o) {                                         // the claim is gone (the TV was reset): forget the team, never quietly take it back
      myTeam = null; localStorage.removeItem('rtt_team'); notice = ''; syncPresence();
    } else if (o !== ID) {                              // someone else grabbed it
      myTeam = null; localStorage.removeItem('rtt_team'); syncPresence();
      notice = 'That team was just taken by another phone. Pick another one.';
    }
  }

  window.pickTeam = n => {
    const o = owner(n);
    if (o && o !== ID && here(n)) return;          // taken, and its phone is still here
    myTeam = n; notice = '';
    localStorage.setItem('rtt_team', n); localStorage.setItem('rtt_epoch', epoch());
    db.set('teams/t' + n, ID);
    syncPresence();
    render(true);
  };

  window.leaveTeam = () => {
    if (!confirm('Are you sure you want to change team?')) return;
    db.set('teams/t' + myTeam, null);
    myTeam = null; localStorage.removeItem('rtt_team'); syncPresence();
    render(true);
  };

  window.sendAnswer = ev => {
    ev.preventDefault();
    const input = document.getElementById('ans');
    const text = input.value.trim();
    const { round, stage, phase } = cur();
    if (!text || phase !== 'open' || myAnswer()) return;
    if (db.now() >= S().endsAt) { render(true); return; }
    db.set(`answers/r${round}/${stage}/t${myTeam}`, { text, ts: db.now() });
  };

  // the pick-your-team page (also the waiting room once a team is chosen): the neon city with live buttons on top
  function pickPage({ joined, note, warn }) {
    return `<div class="pk">
      <div class="pk-glow"></div><div class="pk-sweep"></div>
      <div class="pk-head${joined ? ' ok' : ''}">${joined ? 'Squad linked' : 'Pick your team'}</div>
      ${note ? `<div class="pk-note${warn ? ' warn' : ''}">${esc(note)}</div>` : ''}
      ${[1, 2, 3].map(n => {
        const o = owner(n), taken = o && o !== ID && here(n);
        if (joined) return `<button type="button" class="pk-btn ${n === myTeam ? 'me' : 'off'}" disabled>Team ${n}${n === myTeam ? '<small>YOU</small>' : ''}</button>`;
        return `<button type="button" class="pk-btn" ${taken ? 'disabled' : ''} onclick="pickTeam(${n})">Team ${n}${taken ? '<small>TAKEN</small>' : ''}</button>`;
      }).join('')}
      ${joined ? '<button type="button" class="pk-leave" onclick="leaveTeam()">Not this team? Change team</button>' : ''}
    </div>`;
  }

  // the winners of a finished game each pick a team to punish; everyone else waits
  window.givePunishment = n => {
    const g = game(), mine = Punish.picks(G, g)['t' + myTeam];
    if (mine || !Punish.winners(G, g).includes(myTeam)) return;
    db.set(`punish/${g}/t${myTeam}`, n);
  };
  function punishPage() {
    const g = game(), win = Punish.winners(G, g).includes(myTeam), pick = Punish.picks(G, g)['t' + myTeam];
    const head = win ? (pick ? 'Punishment sent' : 'You won!') : 'We have winners';
    const note = win ? (pick ? 'EYES ON THE TV' : 'PICK A TEAM TO PUNISH') : 'THE WINNERS ARE PICKING // EYES ON THE TV';
    return `<div class="pk"><div class="pk-glow"></div><div class="pk-sweep"></div>
      <div class="pk-head ok">${head}</div><div class="pk-note">${note}</div>
      ${[1, 2, 3].map(n => win && !pick
        ? `<button type="button" class="pk-btn" onclick="givePunishment(${n})">Team ${n}</button>`
        : `<button type="button" class="pk-btn ${pick === n ? 'me' : 'off'}" disabled>Team ${n}${pick === n ? '<small>PUNISHED</small>' : ''}</button>`).join('')}
    </div>`;
  }

  function render(force) {
    document.body.classList.add('pickpage');
    if (myTeam && game() && Punish.active(G, game())) {
      if (window.LauraTeam) LauraTeam.reset(); if (window.FoodTeam) FoodTeam.reset(); if (window.TesterTeam) TesterTeam.reset(); if (window.Tester2Team) Tester2Team.reset(); if (window.Tester3Team) Tester3Team.reset(); if (window.ZoomTeam) ZoomTeam.reset();
      lastSig = null;
      const sig = JSON.stringify(['pun', myTeam, game(), Punish.winners(G, game()), Punish.picks(G, game())['t' + myTeam] || 0]);
      if (sig !== punSig) { punSig = sig; view.innerHTML = punishPage(); }
      return;
    }
    punSig = null;
    if (myTeam && game() === 'zoom') {
      lastSig = null;
      if (window.LauraTeam) LauraTeam.reset(); if (window.FoodTeam) FoodTeam.reset();
      ZoomTeam.render({ db, G, myTeam, view });
      return;
    }
    if (window.ZoomTeam) ZoomTeam.reset();
    if (myTeam && game() === 'laura') {          // a different game: hand the screen over to it
      lastSig = null;
      LauraTeam.render({ db, G, myTeam, ID, view });
      return;
    }
    if (window.LauraTeam) LauraTeam.reset();
    if (myTeam && game() === 'food') {
      lastSig = null;
      FoodTeam.render({ db, G, myTeam, view });
      return;
    }
    if (window.FoodTeam) FoodTeam.reset();
    if (myTeam && game() === 'tester') {
      lastSig = null;
      TesterTeam.render({ db, G, myTeam, view });
      return;
    }
    if (myTeam && game() === 'tester2') {
      lastSig = null;
      Tester2Team.render({ db, G, myTeam, view });
      return;
    }
    if (myTeam && game() === 'tester3') {
      lastSig = null;
      Tester3Team.render({ db, G, myTeam, view });
      return;
    }
    if (window.Tester3Team) Tester3Team.reset();
    if (window.Tester2Team) Tester2Team.reset();
    if (window.TesterTeam) TesterTeam.reset();
    const { round, stage, phase } = cur();
    const answered = myTeam ? !!myAnswer() : false;
    const sig = JSON.stringify([myTeam, game(), round, stage, phase, answered, !!S().firstCorrectAt, notice,
      [1, 2, 3].map(n => { const o = owner(n); return !o ? 0 : o === ID ? 1 : here(n) ? 2 : 0; })]);
    if (!force && sig === lastSig) return;
    lastSig = sig;

    const old = document.getElementById('ans');
    const typed = old ? old.value : '';
    const hadFocus = old && document.activeElement === old;

    if (!myTeam) {
      view.innerHTML = pickPage({ joined: false, note: notice || 'ONE PHONE PER TEAM', warn: !!notice });
      return;
    }

    if (game() !== 'rolltapes') {   // waiting room: the host hasn't picked a game yet
      view.innerHTML = pickPage({ joined: true, note: 'WAITING FOR THE HOST TO PICK A GAME…' });
      return;
    }

    let o;
    if (phase === 'idle') o = { status: { title: 'Get ready', sub: 'Waiting for round ' + round } };
    else if (phase === 'open' && answered) o = { status: { title: 'Your answer has been submitted', sub: 'Eyes on the TV' } };
    else if (phase === 'open') o = { timerId: 'timer', labelId: 'timerlabel',
      form: `<form onsubmit="sendAnswer(event)"><input type="text" id="ans" placeholder="Movie title" autocomplete="off" autocapitalize="words" maxlength="80"><button type="submit">Send my ONE answer</button></form>` };
    else if (phase === 'closed' || phase === 'revealed') o = { status: { title: "Time's up", sub: 'Eyes on the TV' } };
    else o = { status: { title: "That's all, folks", sub: 'Eyes on the TV' } };
    view.innerHTML = AU.screen(Object.assign({ team: myTeam }, o));

    const nu = document.getElementById('ans');
    if (nu && typed) nu.value = typed;
    if (nu && hadFocus) nu.focus();
    updateTimer();
  }

  function updateTimer() {
    const t = document.getElementById('timer');
    if (!t || !db) return;
    const left = (S().endsAt || 0) - db.now();
    t.textContent = fmt(left);
    const urgent = !!S().firstCorrectAt;
    t.classList.toggle('urgent', urgent);
    RTT.setBar(left / (urgent ? RTT.GRACE_MS : RTT.STAGE_MS), urgent);
    const lbl = document.getElementById('timerlabel');
    if (lbl) lbl.textContent = urgent ? 'Someone got it! Hurry up!' : '';
    if (left <= 0 && cur().phase === 'open') {
      const f = document.querySelector('form');
      if (f) f.querySelector('button').disabled = true;
    }
  }
})();

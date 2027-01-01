// Shared by the team pages and the host page: the clues, and the "messenger"
// that lets the phones and the host screen share the game state.
(function () {
  'use strict';

  // Clue first, hint second. The hint only appears if nobody gets it from the clue.
  // The answers are NOT here (phones load this file); they live in roll-answers.js, which only the host loads.
  const CLUES = [
    { // 1 Up
      clue: `The whole world's supply of helium fights against a great evil: landlords`,
      hint: `An old man, a scout boy and a dog try to get a new address` },
    { // 2 Pulp Fiction
      clue: `A twist dance contest; a white shirt and a bob; a bloody nose; an adrenaline shot straight to the heart… just a normal date night`,
      hint: `A hitman takes his boss's wife on a date, it goes horribly wrong. Thank god it's fiction` },
    { // 3 The Wolf of Wall Street
      clue: `On this glorious afternoon, a stock broker comes up with a brilliant strategy, he says: bring me two absolute martinis. And precisely 7 1/2 minutes you're going to bring us two more. Then two more after that every five minutes until one of us passes out.`,
      hint: `thump thump Mm-mm... thump thump Mm-mm-mm-mm...` },
    { // 4 Get Out
      clue: `"Fun" weekend at your in-laws… they really love Oreos… like… reallyyyyy love them. And suddenly, your nicotine addiction is cured? What the fuck is happening?`,
      hint: `Once you go black you never go back….[threat]` },
    { // 5 Fight Club
      clue: `Rules are broken. An anti-psychotic should have been taken… or a nap`,
      hint: `A schizophrenic thinks he made a friend…. he did not. He fights himself about it` },
    { // 6 The Truman Show
      clue: `A man realises that every single morning he sees the same woman with flowers, the same dog, and the same car…?`,
      hint: `Good morning! And in case I don't see you, good afternoon, good evening and good night!` },
    { // 7 The Hangover
      clue: `Everyone loves a bachelor party! Especially one with a tiger, a baby, a stripper and a bunch of photos at the end`,
      hint: `50% of your life at University results in the title of this movie…. except at University you hopefully don't lose any of your teeth` },
    { // 8 Romeo and Juliet
      clue: `Two teens, one late delivery, zero survivors. Should've paid for DHL express delivery.`,
      hint: `Taylor Swift's "Love Story" song is based on this book turned into a movie` },
    { // 9 The Godfather
      clue: `Never ask a favour at a wedding. Actually, always ask a favour at a wedding`,
      hint: `Man sleeps with the fishes…` }
  ];

  const STAGE_MS = 3 * 60 * 1000; // 3 minutes per stage
  const GRACE_MS = 60 * 1000;     // 60 seconds after the first correct answer

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }

  function clientId() {
    let id = localStorage.getItem('rtt_client');
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('rtt_client', id);
    }
    return id;
  }

  function fmt(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ----- TEST MODE: state lives in this browser only (tabs talk through localStorage) -----
  function makeLocal() {
    const KEY = 'rtt_game_local';
    const listeners = new Set();
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    const write = v => localStorage.setItem(KEY, JSON.stringify(v));
    const emit = () => { const v = read(); listeners.forEach(f => f(v)); };
    window.addEventListener('storage', e => { if (e.key === KEY) emit(); });
    function setIn(obj, path, val) {
      const parts = path.split('/').filter(Boolean);
      if (!parts.length) return val;
      let cur = obj;
      for (let i = 0; i < parts.length - 1; i++) {
        if (typeof cur[parts[i]] !== 'object' || cur[parts[i]] === null) cur[parts[i]] = {};
        cur = cur[parts[i]];
      }
      const last = parts[parts.length - 1];
      if (val === null || val === undefined) delete cur[last]; else cur[last] = val;
      return obj;
    }
    return {
      mode: 'test',
      now: () => Date.now(),
      set(path, val) { write(setIn(read(), path, val)); emit(); return Promise.resolve(); },
      // "I'm here": written while this page is open, removed when it closes. Returns a function that stops it.
      presence(path) {
        const on = () => { write(setIn(read(), path, true)); emit(); }, off = () => { write(setIn(read(), path, null)); };
        on(); window.addEventListener('pagehide', off);
        return () => { window.removeEventListener('pagehide', off); off(); emit(); };
      },
      // write only if nobody has written there yet
      claim(path, val) { if (path.split('/').reduce((o, k) => (o || {})[k], read()) == null) { write(setIn(read(), path, val)); emit(); } return Promise.resolve(); },
      update(map) { const g = read(); for (const p in map) setIn(g, p, map[p]); write(g); emit(); return Promise.resolve(); },
      listen(cb) { listeners.add(cb); cb(read()); }
    };
  }

  // ----- ONLINE MODE: Firebase Realtime Database -----
  async function makeFirebase(cfg) {
    await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
    await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js');
    firebase.initializeApp(cfg);
    const root = firebase.database().ref('rolltapes');
    let offset = 0;
    firebase.database().ref('.info/serverTimeOffset').on('value', s => { offset = s.val() || 0; });
    return {
      mode: 'online',
      now: () => Date.now() + offset,
      set: (path, val) => (path ? root.child(path) : root).set(val === undefined ? null : val),
      update: map => root.update(map),
      // write only if nobody has written there yet (the database decides who was first)
      claim: (path, val) => root.child(path).transaction(cur => (cur === null ? val : undefined), undefined, false),
      // "I'm here": written while this page is open, and removed by the database itself when the connection drops
      // (page closed, phone asleep). Comes back by itself when the phone reconnects. Returns a function that stops it.
      presence(path) {
        const ref = root.child(path), conn = firebase.database().ref('.info/connected');
        const h = snap => { if (snap.val()) { ref.onDisconnect().remove(); ref.set(true); } };
        conn.on('value', h);
        return () => { conn.off('value', h); ref.onDisconnect().cancel(); ref.remove(); };
      },
      listen(cb) { root.on('value', s => cb(s.val() || {})); }
    };
  }

  async function connect() {
    const cfg = window.RTT_FIREBASE;
    if (cfg && cfg.databaseURL) {
      try { return await makeFirebase(cfg); }
      catch (e) { alert('Could not connect to Firebase. Check firebase-config.js.'); throw e; }
    }
    return makeLocal();
  }

  // the loading-bar timer: frac is 1 (full) down to 0 (empty)
  function setBar(frac, urgent) {
    const bar = document.getElementById('bar');
    if (!bar) return;
    bar.firstElementChild.style.width = Math.max(0, Math.min(1, frac)) * 100 + '%';
    bar.classList.toggle('urgent', !!urgent);
  }

  // a shower of party emojis
  function confetti(n) {
    const bits = ['■', '◆', '▲', '●'];
    for (let i = 0; i < (n || 40); i++) {
      const s = document.createElement('span');
      s.className = 'confetti';
      s.textContent = bits[Math.floor(Math.random() * bits.length)];
      s.style.left = Math.random() * 100 + 'vw';
      s.style.color = ['#e3ecf7', '#6fa3b0', '#c2406a'][Math.floor(Math.random() * 3)];
      s.style.fontSize = 18 + Math.random() * 22 + 'px';
      s.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
      s.style.animationDelay = Math.random() * 0.8 + 's';
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 6500);
    }
  }

  window.RTT = { CLUES, TOTAL: CLUES.length, STAGE_MS, GRACE_MS, connect, clientId, fmt, esc, setBar, confetti };
})();

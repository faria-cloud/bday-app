// The TV's party screens: the welcome page, then the category picker, painted like a dark still life.
// They are built once and only shown / hidden, so animations don't restart when a team joins.
(function () {
  'use strict';
  const KEY = 'party_started';
  const root = document.getElementById('party');
  // The pages: 0 = intro, 1 = the window of the bar, 2 = the category picker, 3 = meet the characters, 4 = pick your team.
  let stage = Number(sessionStorage.getItem(KEY)) || 0;
  let showing = false;
  // Where the "Pick your characters" button leads: the characters, who then lead on to the game picker (2).
  const AFTER_WINDOW = 3;
  const CHAR_COUNT = CharPage.count;
  let ci = 0;                 // which character is on show

  // the four lines of neon lettering on the intro picture, as [top, bottom] in its 1080 rows: each flickers on its own
  // the host's page navigator (bottom of the screen): the pages in the order the party goes through them
  const PAGES = [[0, 'Intro'], [1, 'Bar'], [3, 'Characters'], [4, 'Teams'], [2, 'Games']];
  const NEON_ROWS = [[70, 315], [315, 540], [540, 800], [800, 1050]];

  // ----- cut-out letters, aged -----
  function ransom(text, offset) {
    let i = offset || 0;
    return text.split(' ').map(word => `<span class="word">${[...word].map(ch => {
      const n = i++;
      const tilt = [-3, 2, -1, 3.5, -2, 1, -3.5, 2.5][n % 8];
      return `<span class="cut c${(n * 5) % 6}" style="--r:${tilt}deg;--d:${(0.4 + ((n * 7) % 23) * 0.09).toFixed(2)}s">${ch}</span>`;
    }).join('')}</span>`).join(' ');
  }

  // ----- little still-life paintings (drawn here, roughened into brushwork by the #brush filter) -----
  const stroke = (d, color, width, opacity) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity || 1}"/>`;
  const cherry = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#cherry)"/>
    ${stroke(`M${x} ${y - r * .8}q${r * .2} ${-r * 1.6} ${r * 1.5} ${-r * 2.1}`, '#5d3a22', 2.5)}
    <ellipse cx="${x - r * .35}" cy="${y - r * .35}" rx="${r * .22}" ry="${r * .15}" fill="#ffd9d0"/>`;

  // a coupe of something dark red
  const coupe = `
    <ellipse cx="150" cy="346" rx="105" ry="20" fill="#000" opacity=".55"/>
    ${stroke('M18 372L300 292', '#d9cfc4', 3, .5)}
    <path d="M52 132Q58 214 150 222Q242 214 248 132Z" fill="url(#wine)"/>
    <ellipse cx="150" cy="132" rx="98" ry="24" fill="#8c1524"/>
    <ellipse cx="150" cy="132" rx="98" ry="24" fill="none" stroke="#f0c9c2" stroke-width="3" opacity=".75"/>
    ${stroke('M150 222V332', '#b9777c', 9)}${stroke('M147 226V328', '#f3d5cf', 2, .8)}
    <ellipse cx="150" cy="340" rx="66" ry="13" fill="#3a0a12" stroke="#d99a9c" stroke-width="3"/>
    ${stroke('M64 146Q72 194 116 210', '#ffb9ad', 7, .55)}${stroke('M232 146Q228 170 214 188', '#fff1e8', 4, .7)}
    ${stroke('M62 112L252 96', '#e8ded0', 3)}${cherry(166, 108, 21)}`;

  // a martini with two olives
  const martini = `
    <ellipse cx="150" cy="350" rx="90" ry="15" fill="#000" opacity=".5"/>
    <path d="M36 90H264L150 228Z" fill="#cfd8d4" opacity=".13"/>
    <path d="M66 128H234L150 228Z" fill="url(#gin)" opacity=".85"/>
    ${stroke('M36 90L150 228L264 90', '#e9eef0', 5, .85)}${stroke('M38 90H262', '#e9eef0', 3, .7)}
    ${stroke('M150 228V336', '#aab4b8', 9)}${stroke('M146 232V330', '#fff', 2.5, .8)}${stroke('M92 345Q150 330 208 345', '#d5dde0', 6)}
    ${stroke('M108 190L218 48', '#c99a45', 4)}
    <ellipse cx="135" cy="164" rx="28" ry="22" fill="url(#olive)" transform="rotate(-28 135 164)"/>
    <ellipse cx="170" cy="134" rx="26" ry="20" fill="url(#olive)" transform="rotate(-35 170 134)"/>
    <circle cx="186" cy="124" r="7" fill="#b3202c"/><circle cx="116" cy="173" r="7" fill="#b3202c"/>
    ${stroke('M58 100L112 166', '#fff', 6, .45)}`;

  // a lit match beside one that has just gone out
  const matches = `
    ${stroke('M108 380L112 214', '#d9b375', 17)}${stroke('M106 372L110 224', '#f6e0ab', 4, .8)}
    <ellipse cx="112" cy="210" rx="13" ry="19" fill="#8c1f1a"/>
    <g class="flame"><path d="M112 68C150 128 166 170 140 204C124 224 96 220 86 200C70 168 92 130 112 68Z" fill="#e8721f"/>
      <path d="M114 112C134 150 140 176 126 196C114 210 100 204 97 190C92 168 104 142 114 112Z" fill="#ffc94d"/>
      <path d="M113 160C123 176 124 190 115 197C106 202 101 192 104 182Z" fill="#fff4d6"/></g>
    ${stroke('M208 380L204 236', '#c29c66', 17)}${stroke('M204 250L202 224', '#2a1f1d', 17)}
    <ellipse cx="201" cy="216" rx="12" ry="15" fill="#8d8580"/>
    ${stroke('M201 200C160 166 244 148 208 112C178 82 226 66 214 24', '#b9b3c9', 11, .75)}
    ${stroke('M203 198C190 160 268 156 236 108C214 76 262 54 248 16', '#8e88a6', 7, .65)}
    ${stroke('M200 196C176 172 222 146 196 116C176 90 204 74 192 44', '#e6e1ee', 3, .7)}`;

  const painting = art => `<svg viewBox="0 0 300 400"><g filter="url(#brush)">${art}</g></svg>`;
  const card = (game, art, title, sub) => `
    <button class="card" onclick="openGame('${game}')">
      <span class="frame"><span class="canvas">${painting(art)}</span></span>
      <span class="title">${title}</span><span class="about">${sub}</span>
    </button>`;

  root.innerHTML = `
    <svg class="defs" width="0" height="0" aria-hidden="true">
      <filter id="brush" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency=".045 .11" numOctaves="3" seed="4" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <radialGradient id="cherry" cx=".38" cy=".35"><stop offset="0" stop-color="#ff5a4d"/><stop offset=".55" stop-color="#b30f22"/><stop offset="1" stop-color="#47040f"/></radialGradient>
      <linearGradient id="wine" x1="0" x2="1"><stop offset="0" stop-color="#7d0f20"/><stop offset=".5" stop-color="#3b0410"/><stop offset="1" stop-color="#9c1c2a"/></linearGradient>
      <linearGradient id="gin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9aa66a"/><stop offset="1" stop-color="#3c4a35"/></linearGradient>
      <radialGradient id="olive" cx=".35" cy=".3"><stop offset="0" stop-color="#c3cc62"/><stop offset="1" stop-color="#3d4a14"/></radialGradient>
    </svg>
    <canvas class="air"></canvas>

    <section class="screen intro">
      <div class="stage">
        <img class="pic p1" src="intro-new-1.jpg" alt="Laura's 28th Birthday Games" draggable="false">
        <img class="pic p2" src="intro-new-2.jpg" alt="" aria-hidden="true" draggable="false">
        ${NEON_ROWS.map(([y0, y1], i) => `<div class="nrow" style="clip-path:inset(${(y0 / 10.8).toFixed(2)}% 0 ${((1080 - y1) / 10.8).toFixed(2)}% 0);--n:${i}">
          <img class="neon dim" src="intro-neon.png" alt="" aria-hidden="true" draggable="false"><img class="neon bloom" src="intro-neon.png" alt="" aria-hidden="true" draggable="false"></div>`).join('')}
      </div>
      <canvas class="air"></canvas>
    </section>

    <section class="screen win">
      <canvas class="bar" width="1920" height="1080" role="img" aria-label="A rainy night seen through the window of Laura's jazz bar"></canvas>
      <button class="pick" type="button">Pick your characters</button>
    </section>

    <section class="screen chars">
      ${CharPage.markup()}
      <button class="cback-btn quiet" type="button">← Bar</button>
      <button class="cnext" type="button">Next</button>
    </section>

    <section class="screen teamsel">
      ${TeamPage.markup()}
      <button class="cnext tnext" type="button">Let's play</button>
    </section>

    <section class="screen menu">
      ${GamePage.markup([
        { id: 'rolltapes', title: 'Roll the Tapes', art: painting(matches) },
        { id: 'laura', title: 'All about that Laura', art: painting(coupe) },
        { id: 'food', title: 'Taste the Country', art: painting(martini) },
        { id: 'tester', title: 'Tester', art: painting(coupe) },
        { id: 'tester2', title: 'Tester 2', art: painting(matches) },
        { id: 'tester3', title: 'Tester 3', art: painting(martini) }])}
    </section>
    <div class="weave"></div>
    <nav class="pnav" aria-label="Go to a page"><button type="button" class="quiet pn-prev">← Back</button>${PAGES.map(([st, name]) => `<button type="button" class="quiet pn" data-st="${st}">${name}</button>`).join('')}<button type="button" class="quiet pn-next">Next →</button><button type="button" class="quiet pn-reset" onclick="resetGame()">Reset game</button></nav>
    <div class="snd"><button class="mute" type="button" aria-label="Mute the music"></button><input class="vol" type="range" min="0" max="1" step=".05" aria-label="Volume"></div>`;

  const $ = sel => root.querySelector(sel);
  const introEl = $('.intro');

  let barTimer = 0;
  function paint() {
    document.body.classList.toggle('party-on', showing);
    root.className = root.className.replace(/\bst\d\b/g, '').trim() + ' st' + stage;
    root.querySelectorAll('.pn').forEach(b => { const on = Number(b.dataset.st) === stage; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
    // hidden screens shouldn't be clickable or reachable with the keyboard
    $('.intro').inert = stage !== 0;
    $('.win').inert = stage !== 1;
    $('.chars').inert = stage !== 3;
    $('.menu').inert = stage !== 2;
    $('.teamsel').inert = stage !== 4;
    // the window scene only runs while it is on screen (plus the second it takes to fade away)
    clearTimeout(barTimer);
    if (showing && stage === 1) Bar.start(); else barTimer = setTimeout(() => Bar.stop(), 2000);
    if (showing && stage === 3) CharPage.start(); else setTimeout(() => !(showing && stage === 3) && CharPage.stop(), 1200);
    if (showing && stage === 2) GamePage.start(); else setTimeout(() => !(showing && stage === 2) && GamePage.stop(), 1200);
    if (showing && stage === 4) TeamPage.start(); else setTimeout(() => !(showing && stage === 4) && TeamPage.stop(), 1200);
    PartyAudio.setDuck(!showing);
  }
  function setStage(n) {
    stage = n;
    sessionStorage.setItem(KEY, String(n));
    paint();
    if (n === 1) setTimeout(() => $('.pick').focus({ preventScroll: true }), 900);
    if (n === 4) setTimeout(() => stage === 4 && $('.tnext').focus({ preventScroll: true }), 1400);
    if (n === 3) { showChar(0, 1); setTimeout(() => stage === 3 && $('.cnext').focus({ preventScroll: true }), 1400); }
    else CharPage.hide();
  }

  // ----- meeting the characters: one framed portrait and neon sign at a time -----
  const cnext = $('.cnext'), cback = $('.cback-btn');
  CharPage.init($('.cp'));
  function showChar(i, dir) {
    ci = i;
    CharPage.show(i, dir);
    cnext.textContent = i >= CHAR_COUNT - 1 ? "Let's play" : 'Next';
    cback.textContent = i === 0 ? '← Bar' : '← Back';
  }
  function nextChar() { PartyAudio.click(); if (ci < CHAR_COUNT - 1) showChar(ci + 1, 1); else setStage(4); }
  function prevChar() { PartyAudio.click(); if (ci > 0) showChar(ci - 1, -1); else setStage(1); }
  cnext.addEventListener('click', nextChar);
  cback.addEventListener('click', prevChar);

  if (stage === 3) showChar(0, 1);       // after a page refresh
  TeamPage.init($('.teamsel .tp'));
  GamePage.init($('.menu .tp'));
  $('.tnext').addEventListener('click', () => { PartyAudio.click(); setStage(2); });
  // one key handler for both pages, so a single key press can never move two pages on
  document.addEventListener('keydown', e => {
    if (!showing || e.repeat) return;
    const right = e.key === 'ArrowRight', left = e.key === 'ArrowLeft';
    if (!right && !left) return;
    if (stage === 3) { if (right) nextChar(); else prevChar(); }
    else if (stage === 4) { PartyAudio.click(); setStage(right ? 2 : 3); }
  });
  // a click anywhere: first the photo becomes the drawing (and the music starts), then the next click moves on
  introEl.addEventListener('click', () => {
    PartyAudio.start();
    if (busy) return;
    if (!morphed) { PartyAudio.click(); morph(); } else setStage(1);
  });
  $('.pick').addEventListener('click', () => { PartyAudio.click(); setStage(AFTER_WINDOW); });
  // the navigator: jump to any page, or step back / forward
  function goPage(st) {
    PartyAudio.start(); PartyAudio.click();
    if (st === stage && st !== 0) return;
    if (st === 0) resetIntro();
    setStage(st);
  }
  root.querySelectorAll('.pn').forEach(b => b.addEventListener('click', () => goPage(Number(b.dataset.st))));
  const stepPage = d => { const i = PAGES.findIndex(p => p[0] === stage), n = PAGES[i + d]; if (n) goPage(n[0]); };
  $('.pn-prev').addEventListener('click', () => stepPage(-1));
  $('.pn-next').addEventListener('click', () => stepPage(1));
  // after a page refresh the browser won't play sound until someone clicks once
  document.addEventListener('pointerdown', () => { if (stage > 0 && showing) PartyAudio.start(); });

  // ----- the sound control -----
  const mute = $('.mute'), vol = $('.vol');
  const icon = m => m ? '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke-width="2"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke-width="2"/></svg>';
  const syncSound = ({ muted, volume }) => { mute.innerHTML = icon(muted); mute.setAttribute('aria-label', muted ? 'Unmute the music' : 'Mute the music'); vol.value = volume; };
  PartyAudio.onChange(syncSound); syncSound(PartyAudio.state());
  mute.addEventListener('click', () => PartyAudio.toggle());
  vol.addEventListener('input', () => { PartyAudio.setVolume(Number(vol.value)); if (PartyAudio.state().muted) PartyAudio.setMuted(false); });

  Bar.init($('.bar'));
  setTimeout(() => Bar.prepare(), 800);        // paint the scene while the intro is on screen, so it is ready on the first click

  // ----- the intro picture: Laura's photo; one click and it glitches into her illustrated self, the next click moves on -----
  const p2 = $('.p2');
  const showP2 = on => { p2.style.opacity = on ? 1 : 0; };
  let morphed = false, busy = false, glitchTimers = [];
  function resetIntro() {
    glitchTimers.forEach(clearTimeout); glitchTimers = [];
    morphed = busy = false;
    showP2(false); introEl.classList.remove('glitching');
  }
  function morph() {
    busy = morphed = true;
    introEl.classList.add('glitching');
    // photo -> drawing: it stutters on and off a few times, like a bad signal, then stays on
    const beats = [90, 70, 110, 60, 130, 80, 90, 150, 70, 400];
    let at = 0, on = false;
    beats.forEach((d, i) => { at += d; glitchTimers.push(setTimeout(() => { on = i === beats.length - 1 ? true : !on; showP2(on); }, at)); });
    glitchTimers.push(setTimeout(() => { introEl.classList.remove('glitching'); busy = false; }, at + 150));
  }

  // ----- the air: ribbons of smoke and the odd drifting ember -----
  const embers = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: .4 + Math.random(), p: Math.random() * 7 }));
  function drawAir(air, t) {
    const ctx = air.getContext('2d');
    const w = air.width = air.clientWidth / 2, h = air.height = air.clientHeight / 2;
    ctx.lineCap = 'round';
    // [where it rises from (share of width), colour, phase]
    [[.04, '185,176,205', 0], [.075, '150,140,172', 2.1], [.94, '170,160,190', 4.2], [.97, '210,200,220', 1.3]].forEach(([at, rgb, ph]) => {
      let px = at * w, py = h * 1.05;
      for (let i = 1; i <= 70; i++) {
        const u = i / 70;
        const x = at * w + Math.sin(u * 7 - t * .7 + ph) * w * .05 * u + Math.sin(u * 17 - t * 1.1 + ph * 2) * w * .014 * u;
        const y = h * 1.05 - u * h * 1.05;
        const fade = Math.sin(u * Math.PI);
        [[w * .03, .025], [w * .011, .06], [w * .002, .2]].forEach(([width, alpha]) => {
          ctx.strokeStyle = `rgba(${rgb},${(alpha * fade).toFixed(3)})`;
          ctx.lineWidth = width * (.4 + u + .3 * Math.sin(u * 11 - t + ph));
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
        });
        px = x; py = y;
      }
    });
    embers.forEach(e => {
      const y = ((e.y - t * .012 * e.s) % 1 + 1) % 1;
      const x = e.x + Math.sin(t * .4 * e.s + e.p) * .015;
      ctx.fillStyle = `rgba(255,190,110,${(.55 * Math.abs(Math.sin(t * e.s + e.p))).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x * w, y * h, e.s * 1.3, 0, Math.PI * 2); ctx.fill();
    });
  }
  const airs = [root.querySelector(':scope > .air'), $('.intro .air')];
  let last = 0;
  requestAnimationFrame(function frame(ms) {
    if (showing && ms - last > 40 && stage !== 1 && stage !== 2 && stage !== 3 && stage !== 4) { last = ms; drawAir(airs[1], ms / 1000); }
    requestAnimationFrame(frame);
  });

  window.Party = {
    // called by host.js on every change: show the party screens only while no game is open
    update(visible, teams, scores) {
      showing = visible;
      TeamPage.setTeams(teams);
      GamePage.setScores(scores);
      paint();
    },
    restart() { resetIntro(); setStage(0); }
  };
})();

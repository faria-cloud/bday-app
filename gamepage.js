// The "choose your game" page: the same neon back room as the team page, with one framed painting per game
// and the teams' running totals along the bottom. The moving parts come from TpEngine (see teampage.js).
(function () {
  'use strict';
  const DIR = 'teampage/';
  const CARDS = [60, 366, 672, 978, 1284, 1590].map(x => [x, 200, 270, 378]);   // six frames in a row   // left, top, width, height
  const TINT = [[255, 150, 70], [255, 70, 100], [140, 235, 200], [120, 170, 255], [200, 120, 255], [255, 210, 90]];
  const GLOW = ['255,140,60', '255,60,110', '110,230,190', '110,160,255', '190,110,255', '255,200,80'];
  const SPARKS = [[195, 300], [500, 330], [810, 300], [1115, 330], [1420, 300], [1720, 330]];
  const pct = (n, of) => `${(n / of * 100).toFixed(3)}%`;
  const box = ([x, y, w, h]) => `left:${pct(x, 1920)};top:${pct(y, 1080)};width:${pct(w, 1920)};height:${pct(h, 1080)}`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let root, scoreEls = [], shown = [0, 0, 0], anim = [0, 0, 0];
  const fx = TpEngine({ CARDS, TINT, GLOW, SPARKS });

  // games: [{ id, title, art }]  (art = the painting's svg)
  function markup(games) {
    const game = (g, i) => {
      const [x, y, w] = CARDS[i], cx = x + w / 2;
      return `<div class="tp-team gp-game" style="--i:${i};--glow:${GLOW[i]}">
        <div class="tp-card gp-card" style="${box(CARDS[i])}">
          <div class="tp-pic gp-art" style="background:radial-gradient(ellipse at 50% 40%, rgba(${GLOW[i]},.34), rgba(0,0,0,.96) 72%), #050308">${g.art}</div>
          <img class="gp-frame" src="${DIR}frame.png" alt="" draggable="false">
          <i class="tp-glint"></i><i class="tp-ring"></i>
          <button class="gp-hit" type="button" onclick="openGame('${g.id}')" aria-label="Play ${esc(g.title)}"></button>
        </div>
        <div class="tp-name" style="${box([cx - 150, 596, 300, 100])}" data-text="${esc(g.title)}">${esc(g.title)}</div>
      </div>`;
    };
    const score = i => {
      const cx = CARDS[i][0] + CARDS[i][2] / 2;
      return `<div class="gp-score" style="${box([cx - 165, 904, 330, 74])};--i:${i}"><span>TEAM ${i + 1}</span><b>0</b><em>PTS</em></div>`;
    };
    return `<div class="tp gp" role="group" aria-label="Choose your game">
      <img class="tp-bg" src="${DIR}bg.jpg" alt="">
      <canvas class="tp-fx" data-layer="back" width="960" height="540" aria-hidden="true"></canvas>
      <h2 class="tp-title gp-title" style="${box([310, 50, 1300, 90])};--i:0" data-text="CHOOSE YOUR GAME">CHOOSE YOUR GAME</h2>
      ${games.map(game).join('')}
      <div class="tp-hud" style="${box([660, 852, 600, 36])}"><span>TEAM SCORES</span></div>
      ${[0, 1, 2].map(score).join('')}
      <canvas class="tp-fx" data-layer="front" width="960" height="540" aria-hidden="true"></canvas>
      <div class="tp-sweep" aria-hidden="true"></div>
    </div>`;
  }

  // the totals count up (or down, after a reset) rather than jumping
  function setScores(tot) {
    if (!root) return;
    [1, 2, 3].forEach((n, i) => {
      const to = Math.max(0, Number(tot && tot[n]) || 0);
      if (to === shown[i]) return;
      const from = shown[i], t0 = performance.now(), dur = 700;
      shown[i] = to; cancelAnimationFrame(anim[i]);
      const tickN = now => {
        const k = Math.max(0, Math.min(1, (now - t0) / dur));
        scoreEls[i].textContent = Math.round(from + (to - from) * k);
        if (k < 1) anim[i] = requestAnimationFrame(tickN);
      };
      anim[i] = requestAnimationFrame(tickN);
      scoreEls[i].parentNode.classList.remove('bump'); void scoreEls[i].offsetWidth; if (to > from) scoreEls[i].parentNode.classList.add('bump');
    });
    const top = Math.max(...shown);
    root.querySelectorAll('.gp-score').forEach((el, i) => el.classList.toggle('lead', top > 0 && shown[i] === top));
  }

  window.GamePage = { markup, init(el) { fx.init(el); root = el; scoreEls = [...el.querySelectorAll('.gp-score b')]; }, start: fx.start, stop: fx.stop, setScores, advance: fx.advance };
})();

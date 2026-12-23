// The window page: Laura's jazz bar at night, seen from inside, with the rain and the street outside.
// Everything is drawn in code on a 1920×1080 canvas (layers are painted once, then only the moving parts are redrawn).
(function () {
  'use strict';
  const W = 1920, H = 1080;
  const WIN = { x: 370, y: 140, w: 1180, h: 690 };          // the glass opening
  const TRANSOM = 290, MULLIONS = [665, 1255];               // bars that divide the panes
  const LAMPS = [{ x: 520, y: 486 }, { x: 1400, y: 478 }];  // street lamps outside
  const LANES = [                                            // far, middle, near
    { s: .62, gy: 712, speed: 46, alpha: .82, gap: [2.2, 4.2], blur: true },
    { s: .92, gy: 752, speed: 80, alpha: 1, gap: [3, 6] },
    { s: 1.32, gy: 806, speed: 120, alpha: 1, gap: [6, 11] }
  ];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let seed = 7; const srnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; // repeatable "random" for the painted layers
  const lin = (x, y0, y1, stops) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };

  // soft round glows, painted once per colour and then stamped
  const glowCache = {};
  function glowSprite(rgb) {
    if (glowCache[rgb]) return glowCache[rgb];
    const c = mk(256, 256), x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(.35, `rgba(${rgb},.35)`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); return (glowCache[rgb] = c);
  }
  function glow(ctx, rgb, cx, cy, r, a) {
    ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.drawImage(glowSprite(rgb), cx - r, cy - r, r * 2, r * 2); ctx.globalAlpha = 1;
  }

  // ================= painted layers =================
  let EXT, INT, GLASS, NEON_ON, NEON_OFF, VIG, MIST, built = false;
  const reflect = [];                                   // lit windows on the far side of the street, for the wet reflections

  function buildExterior() {
    const c = mk(W, H), x = c.getContext('2d'); seed = 11;
    x.fillStyle = lin(x, 100, 720, [[0, '#0c0213'], [.4, '#2b0b35'], [.75, '#5b1a46'], [1, '#7c2c4e']]); x.fillRect(0, 0, W, H);
    x.save(); x.filter = 'blur(38px)';
    for (let i = 0; i < 9; i++) {
      x.fillStyle = `rgba(${120 + srnd() * 40 | 0},${50 + srnd() * 30 | 0},${120 + srnd() * 30 | 0},${.12 + srnd() * .12})`;
      x.beginPath(); x.ellipse(300 + srnd() * 1300, 170 + srnd() * 300, 160 + srnd() * 160, 28 + srnd() * 30, 0, 0, 6.3); x.fill();
    }
    x.restore();
    const skyline = (base, minW, maxW, minH, maxH, fill, prob, ws, rim) => {
      for (let px = WIN.x - 60; px < WIN.x + WIN.w + 60;) {
        const w = minW + srnd() * (maxW - minW), h = minH + srnd() * (maxH - minH);
        x.fillStyle = fill; x.fillRect(px, base - h, w, h + 2);
        x.fillStyle = rim; x.fillRect(px, base - h, w, 2);
        if (srnd() < .3) { x.fillStyle = fill; x.fillRect(px + w * .4, base - h - 26, 3, 26); }             // antenna
        for (let wx = px + 8; wx < px + w - 10; wx += ws * 1.9) for (let wy = base - h + 12; wy < base - 12; wy += ws * 2.4) {
          if (srnd() > prob) continue;
          const warm = srnd() < .8; x.fillStyle = warm ? `rgba(255,${170 + srnd() * 40 | 0},96,${.4 + srnd() * .5})` : `rgba(130,214,226,${.3 + srnd() * .3})`;
          x.fillRect(wx, wy, ws, ws * 1.35);
          if (ws > 8 && srnd() < .25) reflect.push({ x: wx, w: ws, rgb: warm ? '255,170,90' : '120,200,220' });
        }
        px += w + srnd() * 6;
      }
    };
    skyline(640, 40, 110, 120, 300, '#2a0e36', .1, 5, 'rgba(120,70,140,.35)');
    x.fillStyle = lin(x, 470, 680, [[0, 'rgba(160,90,150,0)'], [1, 'rgba(160,90,150,.22)']]); x.fillRect(WIN.x - 60, 470, WIN.w + 120, 210);
    skyline(692, 90, 200, 170, 390, '#1a0824', .2, 9, 'rgba(150,80,150,.4)');
    // the row of shops across the street
    const awn = ['#5a1424', '#1f4a50', '#6a4a18', '#3a1f5a', '#5a1424', '#1f4a50'];
    for (let i = 0; i < 6; i++) {
      const sx = 290 + i * 224, w = 214;
      x.fillStyle = '#21102a'; x.fillRect(sx, 596, w, 106);
      x.fillStyle = lin(x, 628, 692, [[0, '#ffc277'], [1, '#d8742e']]); x.globalAlpha = .88; x.fillRect(sx + 14, 630, w - 28, 62); x.globalAlpha = 1;
      x.fillStyle = 'rgba(20,6,16,.55)';
      if (i % 2 === 0) { x.beginPath(); x.arc(sx + w * .55, 654, 8, 0, 6.3); x.fill(); x.fillRect(sx + w * .55 - 10, 662, 20, 30); }   // a figure inside
      else { x.fillRect(sx + 30, 668, w - 60, 4); x.fillRect(sx + 40, 650, 14, 18); x.fillRect(sx + 90, 646, 14, 22); }
      for (let k = 0; k < 7; k++) { x.fillStyle = k % 2 ? awn[i] : 'rgba(240,225,200,.9)'; x.fillRect(sx + 6 + k * ((w - 12) / 7), 604, (w - 12) / 7, 20); }
      reflect.push({ x: sx + 14, w: w - 28, rgb: '255,170,90', big: true });
    }
    // the pavement, wet
    x.fillStyle = lin(x, 700, 832, [[0, '#2a1230'], [.4, '#3d1b3c'], [1, '#241028']]); x.fillRect(WIN.x - 60, 700, WIN.w + 120, 140);
    x.fillStyle = '#5a2a55'; x.fillRect(WIN.x - 60, 700, WIN.w + 120, 3);
    reflect.forEach(r => {
      const n = r.big ? 14 : 2;
      for (let k = 0; k < n; k++) {
        const rx = r.x + srnd() * r.w, len = 40 + srnd() * 90;
        x.fillStyle = lin(x, 704, 704 + len, [[0, `rgba(${r.rgb},${r.big ? .22 : .14})`], [1, `rgba(${r.rgb},0)`]]);
        x.fillRect(rx, 704, 3 + srnd() * 8, len);
      }
    });
    for (let i = 0; i < 9; i++) {                                               // puddles that hold the sky
      const px = WIN.x + srnd() * WIN.w, py = 735 + srnd() * 85;
      x.fillStyle = 'rgba(130,70,140,.28)'; x.beginPath(); x.ellipse(px, py, 36 + srnd() * 50, 4 + srnd() * 5, 0, 0, 6.3); x.fill();
      x.strokeStyle = 'rgba(255,200,160,.28)'; x.lineWidth = 1.2; x.beginPath(); x.ellipse(px, py - 1, 30, 3, 0, 3.4, 5.9); x.stroke();
    }
    LAMPS.forEach(l => {                                                         // street lamps
      x.fillStyle = '#12060f'; x.fillRect(l.x - 3, l.y + 14, 6, 700 - l.y - 10);
      x.fillRect(l.x - 22, l.y + 8, 44, 5); x.fillRect(l.x - 14, l.y, 28, 10);
      x.fillStyle = '#ffd9a0'; x.beginPath(); x.ellipse(l.x, l.y + 12, 12, 4, 0, 0, 6.3); x.fill();
    });
    x.save(); x.filter = 'blur(2.5px)';                                          // out-of-focus lights
    for (let i = 0; i < 34; i++) {
      const r = 5 + srnd() * 13, col = pick3(srnd());
      x.fillStyle = `rgba(${col},${.12 + srnd() * .18})`; x.beginPath(); x.arc(WIN.x + srnd() * WIN.w, 430 + srnd() * 260, r, 0, 6.3); x.fill();
    }
    x.restore();
    return c;
  }
  const pick3 = v => v < .5 ? '255,180,100' : v < .8 ? '255,100,160' : '110,200,220';

  function bottle(x, bx, base, w, h, col) {
    const neckW = w * .36, bodyH = h * .62;
    x.fillStyle = col; x.beginPath(); x.moveTo(bx, base); x.lineTo(bx, base - bodyH + 8); x.quadraticCurveTo(bx, base - bodyH - 4, bx + w * .32, base - bodyH - 8);
    x.lineTo(bx + w * .5 - neckW / 2, base - h + 6); x.lineTo(bx + w * .5 - neckW / 2, base - h); x.lineTo(bx + w * .5 + neckW / 2, base - h); x.lineTo(bx + w * .5 + neckW / 2, base - h + 6);
    x.lineTo(bx + w * .68, base - bodyH - 8); x.quadraticCurveTo(bx + w, base - bodyH - 4, bx + w, base - bodyH + 8); x.lineTo(bx + w, base); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,255,255,.32)'; x.fillRect(bx + 3, base - bodyH + 4, 3, bodyH - 8);
    x.fillStyle = 'rgba(240,225,190,.75)'; x.fillRect(bx + 2, base - bodyH * .62, w - 4, bodyH * .3);
    x.fillStyle = '#b8914f'; x.fillRect(bx + w * .5 - neckW / 2 - 1, base - h - 3, neckW + 2, 5);
  }
  function person(x, cx, top, w, h, facing, hair) {                              // a seated or standing silhouette, rim lit from the window
    x.save(); x.fillStyle = '#10050b';
    x.beginPath(); x.ellipse(cx, top + 24, 22, 27, 0, 0, 6.3); x.fill();                              // head
    x.fillStyle = hair; x.beginPath(); x.ellipse(cx - facing * 3, top + 18, 23, 24, 0, Math.PI, 6.3); x.fill();
    x.fillStyle = '#10050b'; x.beginPath(); x.moveTo(cx - w / 2, top + h); x.quadraticCurveTo(cx - w / 2, top + 62, cx - 16, top + 52); x.lineTo(cx + 16, top + 52);
    x.quadraticCurveTo(cx + w / 2, top + 62, cx + w / 2, top + h); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,175,105,.95)'; x.lineWidth = 5; x.beginPath();                            // warm rim on the side nearest the window
    x.moveTo(cx - facing * (w / 2), top + h); x.quadraticCurveTo(cx - facing * (w / 2), top + 62, cx - facing * 16, top + 52); x.stroke();
    x.beginPath(); x.arc(cx, top + 24, 26, facing > 0 ? 2.2 : -.3, facing > 0 ? 3.6 : 1.1); x.stroke();
    x.restore();
  }

  function buildInterior() {
    const c = mk(W, H), x = c.getContext('2d'); seed = 23;
    // wall + paper
    x.fillStyle = lin(x, 0, 700, [[0, '#2c0b20'], [1, '#17050f']]); x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,200,160,.035)'; for (let i = 0; i < W; i += 26) x.fillRect(i, 0, 2, 700);
    // lower panelling
    x.fillStyle = '#1d0a0f'; x.fillRect(0, 640, W, 300);
    for (let i = 0; i < W; i += 92) { x.fillStyle = '#12050a'; x.fillRect(i, 656, 3, 250); x.fillStyle = 'rgba(255,190,130,.05)'; x.fillRect(i + 3, 656, 2, 250); }
    x.fillStyle = '#b8914f'; x.fillRect(0, 640, W, 4); x.fillStyle = 'rgba(255,225,160,.5)'; x.fillRect(0, 640, W, 1);
    // brick on the right, where the neon hangs
    for (let r = 0, y = 0; y < 640; y += 26, r++) for (let bx = 1560 - (r % 2) * 30; bx < W; bx += 60) {
      x.fillStyle = `rgb(${52 + srnd() * 30 | 0},${14 + srnd() * 10 | 0},${22 + srnd() * 10 | 0})`; x.fillRect(bx + 2, y + 2, 56, 22);
    }
    const bg = x.createLinearGradient(1530, 0, 1680, 0); bg.addColorStop(0, 'rgba(20,5,14,1)'); bg.addColorStop(1, 'rgba(20,5,14,0)'); x.fillStyle = bg; x.fillRect(1530, 0, 150, 640);
    // back bar on the left
    x.fillStyle = '#12050a'; x.fillRect(16, 150, 336, 560);
    x.fillStyle = lin(x, 150, 710, [[0, 'rgba(255,170,90,.06)'], [1, 'rgba(255,170,90,.2)']]); x.fillRect(16, 150, 336, 560);
    const cols = ['#7a4a14', '#1d5a3a', '#6b1d3a', '#9aa0a6', '#8a2a1c', '#2a3a6a', '#b88a2a', '#4a1f5a'];
    [286, 424, 562, 700].forEach((sy, si) => {
      for (let bx = 26; bx < 330;) { const w = 22 + srnd() * 12, h = 62 + srnd() * 46; bottle(x, bx, sy, w, h, cols[(si * 3 + (bx / 30 | 0)) % cols.length]); bx += w + 6 + srnd() * 6; }
      x.fillStyle = '#4a2a16'; x.fillRect(16, sy, 336, 11); x.fillStyle = '#b8914f'; x.fillRect(16, sy, 336, 2);
    });
    // framed film poster and a record, on the brick
    x.fillStyle = '#b8914f'; x.fillRect(1646, 430, 86, 126); x.fillStyle = '#21081a'; x.fillRect(1652, 436, 74, 114);
    x.fillStyle = '#ff3d8b'; x.fillRect(1658, 442, 62, 8); x.fillStyle = '#e8dcc6'; x.fillRect(1664, 500, 50, 4); x.fillRect(1668, 510, 42, 3); x.fillRect(1668, 518, 42, 3);
    x.fillStyle = '#d8a050'; x.beginPath(); x.arc(1689, 478, 20, 0, 6.3); x.fill(); x.fillStyle = '#21081a'; x.beginPath(); x.arc(1689, 478, 8, 0, 6.3); x.fill();
    x.fillStyle = '#0c0408'; x.beginPath(); x.arc(1810, 480, 50, 0, 6.3); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; for (let r = 14; r < 48; r += 6) { x.beginPath(); x.arc(1810, 480, r, 0, 6.3); x.stroke(); }
    x.fillStyle = '#c8402e'; x.beginPath(); x.arc(1810, 480, 15, 0, 6.3); x.fill(); x.fillStyle = '#0c0408'; x.beginPath(); x.arc(1810, 480, 3, 0, 6.3); x.fill();
    // the people in the bar: a bartender on the left, a patron by the window on the right
    person(x, 212, 508, 112, 380, 1, '#1a0a0e');
    x.strokeStyle = '#10050b'; x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.moveTo(250, 640); x.lineTo(300, 700); x.lineTo(268, 760); x.stroke();                // a raised arm with a glass
    x.fillStyle = 'rgba(240,230,255,.45)'; x.beginPath(); x.moveTo(256, 742); x.lineTo(290, 742); x.lineTo(284, 780); x.lineTo(262, 780); x.closePath(); x.fill();
    person(x, 1660, 560, 130, 330, -1, '#3a1a22');
    // window: cut the panes, then build the frame around them
    const panes = [[WIN.x, WIN.y, MULLIONS[0] - 7 - WIN.x, TRANSOM - 8 - WIN.y], [MULLIONS[0] + 7, WIN.y, MULLIONS[1] - 7 - MULLIONS[0] - 7, TRANSOM - 8 - WIN.y], [MULLIONS[1] + 7, WIN.y, WIN.x + WIN.w - MULLIONS[1] - 7, TRANSOM - 8 - WIN.y],
      [WIN.x, TRANSOM + 8, MULLIONS[0] - 7 - WIN.x, WIN.y + WIN.h - TRANSOM - 8], [MULLIONS[0] + 7, TRANSOM + 8, MULLIONS[1] - 7 - MULLIONS[0] - 7, WIN.y + WIN.h - TRANSOM - 8], [MULLIONS[1] + 7, TRANSOM + 8, WIN.x + WIN.w - MULLIONS[1] - 7, WIN.y + WIN.h - TRANSOM - 8]];
    const frame = (fx, fy, fw, fh) => {
      x.fillStyle = lin(x, fy, fy + fh, [[0, '#5a2c1a'], [1, '#2b120c']]); x.fillRect(fx, fy, fw, fh);
      x.fillStyle = 'rgba(0,0,0,.25)'; for (let g = 0; g < 14; g++) x.fillRect(fx + srnd() * fw, fy + srnd() * fh, 1 + srnd() * 60, 1);
    };
    panes.forEach(p => x.clearRect(p[0], p[1], p[2], p[3]));
    frame(WIN.x - 28, WIN.y - 28, WIN.w + 56, 28); frame(WIN.x - 28, WIN.y + WIN.h, WIN.w + 56, 4);
    frame(WIN.x - 28, WIN.y - 28, 28, WIN.h + 32); frame(WIN.x + WIN.w, WIN.y - 28, 28, WIN.h + 32);
    frame(WIN.x, TRANSOM - 8, WIN.w, 16); MULLIONS.forEach(m => frame(m - 7, WIN.y, 14, WIN.h));
    x.strokeStyle = '#b8914f'; x.lineWidth = 3; panes.forEach(p => x.strokeRect(p[0] + 1, p[1] + 1, p[2] - 2, p[3] - 2));
    x.strokeStyle = 'rgba(255,230,170,.55)'; x.lineWidth = 1; panes.forEach(p => { x.beginPath(); x.moveTo(p[0] + 1, p[1] + p[3] - 1); x.lineTo(p[0] + 1, p[1] + 1); x.lineTo(p[0] + p[2] - 1, p[1] + 1); x.stroke(); });
    x.fillStyle = '#14060b'; x.fillRect(WIN.x - 28, WIN.y - 28, WIN.w + 56, 3);
    // the window counter: the bar runs along the glass
    x.fillStyle = lin(x, 826, 904, [[0, '#4a2214'], [.15, '#6a321c'], [.5, '#2e140d'], [1, '#1c0b09']]); x.fillRect(0, 826, W, 78);
    x.fillStyle = 'rgba(255,220,170,.35)'; x.fillRect(0, 826, W, 2);
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,200,150,${.03 + srnd() * .05})`; x.fillRect(srnd() * W, 830 + srnd() * 60, 40 + srnd() * 220, 1.4); }
    x.fillStyle = '#170709'; x.fillRect(0, 904, W, H - 904);
    for (let i = 0; i < W; i += 76) { x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(i, 904, 3, H - 904); x.fillStyle = 'rgba(255,190,140,.045)'; x.fillRect(i + 3, 904, 2, H - 904); }
    x.fillStyle = '#b8914f'; x.fillRect(0, 1004, W, 12); x.fillStyle = 'rgba(255,240,190,.6)'; x.fillRect(0, 1004, W, 3); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, 1016, W, 6);
    // things on the counter: a cocktail, a rocks glass, a candle and a cup
    const stem = (sx, sy) => { x.strokeStyle = 'rgba(235,225,250,.8)'; x.lineWidth = 3; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx, sy + 56); x.stroke(); x.beginPath(); x.ellipse(sx, sy + 58, 22, 5, 0, 0, 6.3); x.stroke(); };
    x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(1352, 868, 38, 8, 0, 0, 6.3); x.fill();
    stem(1352, 806);
    x.fillStyle = 'rgba(190,40,70,.62)'; x.beginPath(); x.moveTo(1324, 772); x.lineTo(1380, 772); x.lineTo(1352, 806); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(245,235,255,.85)'; x.lineWidth = 3; x.beginPath(); x.moveTo(1316, 768); x.lineTo(1388, 768); x.lineTo(1352, 808); x.closePath(); x.stroke();
    x.fillStyle = '#9d1128'; x.beginPath(); x.arc(1350, 782, 7, 0, 6.3); x.fill(); x.strokeStyle = '#4a2a14'; x.lineWidth = 2; x.beginPath(); x.moveTo(1350, 776); x.quadraticCurveTo(1356, 760, 1368, 756); x.stroke();
    x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(1600, 874, 36, 7, 0, 0, 6.3); x.fill();
    x.fillStyle = 'rgba(230,150,70,.45)'; x.fillRect(1578, 822, 44, 44); x.strokeStyle = 'rgba(245,235,255,.8)'; x.lineWidth = 3; x.strokeRect(1578, 806, 44, 62);
    x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(620, 872, 30, 6, 0, 0, 6.3); x.fill();
    x.fillStyle = '#e8dcc6'; x.fillRect(606, 826, 28, 44); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(624, 826, 10, 44);
    x.fillStyle = '#e8dcc6'; x.beginPath(); x.ellipse(760, 862, 36, 8, 0, 0, 6.3); x.fill(); x.fillRect(730, 826, 60, 36); x.fillStyle = '#2a1209'; x.beginPath(); x.ellipse(760, 826, 30, 6, 0, 0, 6.3); x.fill();
    x.strokeStyle = '#e8dcc6'; x.lineWidth = 6; x.beginPath(); x.arc(794, 842, 12, -1.3, 1.3); x.stroke();
    // pendant lamps
    [250, 1672].forEach(lx => {
      x.strokeStyle = '#0a0306'; x.lineWidth = 3; x.beginPath(); x.moveTo(lx, 0); x.lineTo(lx, 96); x.stroke();
      x.fillStyle = lin(x, 96, 160, [[0, '#8a6226'], [1, '#2a190b']]); x.beginPath(); x.moveTo(lx - 24, 106); x.quadraticCurveTo(lx - 20, 90, lx, 90); x.quadraticCurveTo(lx + 20, 90, lx + 24, 106); x.lineTo(lx + 78, 158); x.lineTo(lx - 78, 158); x.closePath(); x.fill();
      x.fillStyle = '#ffd9a0'; x.beginPath(); x.ellipse(lx, 158, 78, 8, 0, 0, 6.3); x.fill();
      x.strokeStyle = 'rgba(255,230,170,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(lx - 22, 104); x.lineTo(lx - 70, 152); x.stroke();
    });
    // darker edges so the room feels deep (never pure black)
    x.fillStyle = (() => { const g = x.createRadialGradient(W / 2, 470, 360, W / 2, 470, 1180); g.addColorStop(0, 'rgba(14,3,10,0)'); g.addColorStop(1, 'rgba(14,3,10,.7)'); return g; })();
    x.save(); x.globalCompositeOperation = 'source-atop'; x.fillRect(0, 0, W, H); x.restore();
    return c;
  }

  function buildGlass() {
    const c = mk(W, H), x = c.getContext('2d'); seed = 41;
    x.save(); x.beginPath(); x.rect(WIN.x, WIN.y, WIN.w, WIN.h); x.clip();
    x.fillStyle = lin(x, WIN.y, WIN.y + WIN.h, [[0, 'rgba(210,190,240,.05)'], [.5, 'rgba(210,190,240,0)'], [1, 'rgba(210,190,240,.1)']]); x.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
    [[WIN.x, WIN.y + WIN.h], [WIN.x + WIN.w, WIN.y + WIN.h], [WIN.x, WIN.y], [WIN.x + WIN.w, WIN.y]].forEach(([cx, cy]) => {   // condensation in the corners
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, 230); g.addColorStop(0, 'rgba(220,200,235,.2)'); g.addColorStop(1, 'rgba(220,200,235,0)'); x.fillStyle = g; x.fillRect(cx - 230, cy - 230, 460, 460);
    });
    x.fillStyle = 'rgba(255,255,255,.045)'; x.beginPath(); x.moveTo(WIN.x + 120, WIN.y); x.lineTo(WIN.x + 260, WIN.y); x.lineTo(WIN.x + 60, WIN.y + WIN.h); x.lineTo(WIN.x - 40, WIN.y + WIN.h); x.fill();   // a reflection of the room
    x.beginPath(); x.moveTo(WIN.x + 330, WIN.y); x.lineTo(WIN.x + 360, WIN.y); x.lineTo(WIN.x + 160, WIN.y + WIN.h); x.lineTo(WIN.x + 130, WIN.y + WIN.h); x.fill();
    x.globalCompositeOperation = 'lighter';
    x.globalAlpha = .1; x.drawImage(glowSprite('255,150,80'), WIN.x + 30, WIN.y + 20, 240, 240); x.drawImage(glowSprite('255,70,150'), WIN.x + WIN.w - 280, WIN.y + 60, 260, 200); x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 190; i++) {                                                     // little standing drops
      const dx = WIN.x + srnd() * WIN.w, dy = WIN.y + srnd() * WIN.h, r = 1.2 + srnd() * 3.4;
      x.fillStyle = 'rgba(255,225,205,.08)'; x.beginPath(); x.ellipse(dx, dy, r, r * 1.2, 0, 0, 6.3); x.fill();
      x.strokeStyle = 'rgba(255,235,215,.34)'; x.lineWidth = 1; x.beginPath(); x.ellipse(dx, dy, r, r * 1.2, 0, .3, 2.8); x.stroke();
      x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(dx - r * .4, dy - r * .6, 1.3, 1.3);
    }
    x.restore();
    return c;
  }

  function buildNeon(on) {
    const c = mk(700, 230), x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '92px Yellowtail, "Brush Script MT", cursive';
    const draw = (blur, color, lw) => { x.shadowColor = color; x.shadowBlur = blur; x.strokeStyle = color; x.lineWidth = lw; x.strokeText("Laura's Bar", 350, 104); };
    if (on) { draw(46, '#ff3d8b', 9); draw(26, '#ff3d8b', 7); draw(12, '#ff6fa8', 5); x.shadowBlur = 6; x.shadowColor = '#ffd0e6'; x.strokeStyle = '#ffe2f0'; x.lineWidth = 2.6; x.strokeText("Laura's Bar", 350, 104);
      x.shadowColor = '#ff3d8b'; x.shadowBlur = 24; x.strokeStyle = '#ff6fa8'; x.lineWidth = 5; x.beginPath(); x.moveTo(170, 178); x.quadraticCurveTo(350, 198, 530, 172); x.stroke(); x.strokeStyle = '#ffe2f0'; x.lineWidth = 2; x.shadowBlur = 5; x.stroke();
    } else { x.strokeStyle = '#5a2142'; x.lineWidth = 5; x.strokeText("Laura's Bar", 350, 104); x.beginPath(); x.moveTo(170, 178); x.quadraticCurveTo(350, 198, 530, 172); x.stroke(); }
    return c;
  }

  function buildMist() {
    const c = mk(2400, 200), x = c.getContext('2d'); seed = 5;
    for (let i = 0; i < 22; i++) { const cx = srnd() * 2400, g = x.createRadialGradient(cx, 100, 0, cx, 100, 190); g.addColorStop(0, 'rgba(190,150,200,.16)'); g.addColorStop(1, 'rgba(190,150,200,0)'); x.fillStyle = g; x.fillRect(cx - 190, 0, 380, 200); if (cx < 190) { x.save(); x.translate(2400, 0); x.fillRect(cx - 190, 0, 380, 200); x.restore(); } }
    return c;
  }

  // ================= the people outside =================
  const COATS = ['#2b1b3a', '#3a1f2b', '#1f2a3a', '#2f2a22', '#3b2a4a', '#232a2e', '#4a2a2a', '#1c2b2b', '#33223a'];
  const BRELLA = ['#3a1f4a', '#1c2b44', '#4a1a28', '#262026', '#2f4a3a', '#5a3a1a'];
  const BRIGHT = ['#e8c14a', '#e0507a', '#3fb3b0'];
  const HAIR = ['#120a0c', '#2a160f', '#5a3a22', '#8a6a3a', '#7a1d4a', '#b9b6c4'];
  const SKIN = ['#b98266', '#8a5a42', '#d1a085', '#6e4533'];
  let walkers = [], cars = [], ripples = [], drops = [], rain = [], drip = [];
  let quality = 1;

  function newWalker(lane, atRandom) {
    const L = LANES[lane], dir = Math.random() < .5 ? 1 : -1, r = Math.random();
    const type = r < .4 ? 'umbrella' : r < .7 ? 'hood' : 'bare';
    const w = { lane, dir, type, x: atRandom ? rnd(WIN.x, WIN.x + WIN.w) : (dir > 0 ? WIN.x - 90 : WIN.x + WIN.w + 90), speed: L.speed * rnd(.8, 1.25), phase: rnd(0, 6.3),
      coat: pick(COATS), hair: pick(HAIR), skin: pick(SKIN), long: Math.random() < .45, h: rnd(.94, 1.07), pause: 0, paused: false, pauseAt: null,
      brella: Math.random() < .12 ? pick(BRIGHT) : pick(BRELLA), pants: pick(['#140a14', '#1a1424', '#201414']), sway: rnd(0, 6) };
    if (lane === 1 && Math.random() < .22) w.pauseAt = pick(LAMPS).x + rnd(-40, 40);
    return w;
  }

  function drawWalker(c, w, rim) {
    const L = LANES[w.lane], s = L.s * w.h, d = w.dir, moving = !w.paused, ph = w.phase;
    const bob = moving ? Math.abs(Math.sin(ph)) * 3 : 0;
    const warm = 'rgba(255,176,104,.9)', pink = 'rgba(255,90,160,.7)';
    const col = actual => rim ? warm : actual;
    c.save(); c.translate(w.x + (rim ? -d * 2.3 * s : 0), L.gy - bob * s + (rim ? -1.2 * s : 0)); c.scale(s, s);
    c.lineCap = c.lineJoin = 'round';
    const leg = k => {
      const p = ph + (k ? Math.PI : 0), a = moving ? .46 * Math.sin(p) : .04 * (k ? 1 : -1), lift = moving ? Math.max(0, Math.cos(p)) : 0;
      const hx = (k ? 4 : -4), hy = -86, kx = hx + d * Math.sin(a) * 43, ky = hy + Math.cos(a) * 43 - lift * 5, fx = hx + d * Math.sin(a) * 76, fy = -lift * 14;
      c.strokeStyle = col(w.pants); c.lineWidth = 14; c.beginPath(); c.moveTo(hx, hy); c.lineTo(kx, ky); c.lineTo(fx, fy - 3); c.stroke();
      c.fillStyle = col('#0c0610'); c.beginPath(); c.ellipse(fx + d * 5, fy - 2, 12, 5, 0, 0, 6.3); c.fill();
    };
    leg(1); leg(0);
    const sw = moving ? Math.sin(ph) * d * 4 : 0;
    c.fillStyle = col(w.coat);                                                          // coat
    c.beginPath(); c.moveTo(-17, -150); c.quadraticCurveTo(-24, -112, -25 + sw, -66); c.lineTo(25 + sw, -66); c.quadraticCurveTo(24, -112, 17, -150); c.quadraticCurveTo(0, -158, -17, -150); c.fill();
    if (!rim) { c.fillStyle = 'rgba(255,170,110,.10)'; c.beginPath(); c.moveTo(-d * 14, -146); c.quadraticCurveTo(-d * 20, -110, -d * 22 + sw, -70); c.lineTo(-d * 14 + sw, -70); c.quadraticCurveTo(-d * 10, -110, -d * 8, -146); c.fill(); }
    const arm = (k, hold) => {
      const p = ph + (k ? 0 : Math.PI), sx = (k ? 15 : -15), sy = -146;
      c.strokeStyle = col(w.coat); c.lineWidth = 10;
      let hx, hy;
      if (hold === 'up') { hx = d * 22; hy = -168; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(d * 32, -136, hx, hy); c.stroke(); }
      else if (hold === 'pocket') { hx = d * 12; hy = -96; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(d * 24, -122, hx, hy); c.stroke(); }
      else { const b = moving ? -.42 * Math.sin(p) : .05; hx = sx + d * Math.sin(b) * 56; hy = sy + Math.cos(b) * 56; c.beginPath(); c.moveTo(sx, sy); c.lineTo(hx, hy); c.stroke(); }
      c.fillStyle = col(w.skin); c.beginPath(); c.arc(hx, hy, 5, 0, 6.3); c.fill();
      return [hx, hy];
    };
    const front = d > 0 ? 1 : 0;
    let hand = null;
    if (w.type === 'umbrella') { arm(1 - front, 'swing'); hand = arm(front, 'up'); }
    else if (w.type === 'hood') { arm(0, 'pocket'); arm(1, 'pocket'); }
    else { arm(0, 'swing'); arm(1, 'swing'); }
    // head
    c.fillStyle = col(w.skin); c.fillRect(-4, -160, 8, 10);
    if (w.type === 'hood') {
      c.fillStyle = col(w.coat); c.beginPath(); c.ellipse(-d * 2, -171, 20, 22, 0, 0, 6.3); c.fill();
      c.beginPath(); c.moveTo(-18, -152); c.quadraticCurveTo(0, -140, 18, -152); c.lineTo(14, -166); c.lineTo(-14, -166); c.fill();
      if (!rim) { c.fillStyle = 'rgba(10,4,12,.82)'; c.beginPath(); c.ellipse(d * 7, -170, 9, 13, 0, 0, 6.3); c.fill(); c.fillStyle = 'rgba(210,160,130,.35)'; c.beginPath(); c.ellipse(d * 11, -168, 4, 8, 0, 0, 6.3); c.fill(); }
    } else {
      c.fillStyle = col(w.skin); c.beginPath(); c.ellipse(0, -170, 12.5, 14, 0, 0, 6.3); c.fill();
      c.fillStyle = col(w.hair); c.beginPath(); c.ellipse(-d * 2, -174, 14, 14.5, 0, Math.PI * 1.02, Math.PI * 2.04); c.fill();
      if (w.long) { c.beginPath(); c.moveTo(-d * 14, -172); c.quadraticCurveTo(-d * 22 - sw, -150, -d * 14 - sw * 1.6, -128); c.lineTo(-d * 5, -130); c.quadraticCurveTo(-d * 7, -150, -d * 4, -166); c.fill(); }
      else { c.beginPath(); c.arc(-d * 3, -176, 14, Math.PI * .9, Math.PI * 2.1); c.fill(); }
      if (!rim && w.lane > 0) { c.strokeStyle = 'rgba(255,200,150,.35)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-d * 8, -184); c.quadraticCurveTo(0, -190, d * 8, -183); c.stroke(); }
    }
    if (w.type === 'umbrella') {
      const hx = hand ? hand[0] : d * 22, top = -222, r = 66;
      c.strokeStyle = col('#0c0610'); c.lineWidth = 3; c.beginPath(); c.moveTo(hx, -166); c.lineTo(hx, top + 4); c.stroke();
      c.fillStyle = col(w.brella); c.beginPath(); c.moveTo(hx - r, top + 12);
      c.quadraticCurveTo(hx - r * .7, top - 38, hx, top - 40); c.quadraticCurveTo(hx + r * .7, top - 38, hx + r, top + 12);
      for (let k = 3; k >= 0; k--) c.quadraticCurveTo(hx + r * (2 * k - 3) / 4, top + 26, hx + r * (k - 2) / 2, top + 12);
      c.closePath(); c.fill();
      if (!rim) { c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1.5; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(hx, top - 38); c.lineTo(hx + k * r / 2.2, top + 12); c.stroke(); } }
    }
    c.restore();
  }

  function carDraw(c, car, t) {
    const x = car.x, y = 700 + car.lane * 14;
    c.save(); c.globalCompositeOperation = 'lighter';
    glow(c, '255,230,180', x + car.dir * 38, y, 90, .5); glow(c, '255,230,180', x + car.dir * 38, y + 4, 40, .8);
    glow(c, '255,60,60', x - car.dir * 40, y + 2, 40, .35);
    c.fillStyle = 'rgba(255,225,170,.16)'; c.fillRect(Math.min(x, x + car.dir * 190), y + 10, 190, 90);                              // light thrown on the wet road
    c.restore();
    c.fillStyle = 'rgba(8,3,10,.78)'; c.beginPath(); c.roundRect ? c.roundRect(x - 62, y - 22, 124, 34, 10) : c.rect(x - 62, y - 22, 124, 34); c.fill();
    c.fillStyle = 'rgba(8,3,10,.7)'; c.beginPath(); c.moveTo(x - 36, y - 22); c.lineTo(x - 22, y - 40); c.lineTo(x + 26, y - 40); c.lineTo(x + 42, y - 22); c.fill();
  }

  // ================= the loop =================
  let canvas, ctx, raf = 0, last = 0, t = 0, running = false;
  let laneC = [], laneX = [], nextSpawn = [0, 0, 0], nextCar = 6, frames = 0, slow = 0, lowQ = false;
  const glassDrops = [];

  function init(cv) {
    canvas = cv; ctx = cv.getContext('2d');
    laneC = LANES.map(() => mk(WIN.w + 240, WIN.h + 40)); laneX = laneC.map(c => c.getContext('2d'));
  }
  function build() {
    if (built) return; built = true;
    EXT = buildExterior(); INT = buildInterior(); GLASS = buildGlass(); MIST = buildMist();
    NEON_ON = buildNeon(true); NEON_OFF = buildNeon(false);
    if (document.fonts && document.fonts.load) document.fonts.load('92px Yellowtail').then(() => { NEON_ON = buildNeon(true); NEON_OFF = buildNeon(false); });
    for (let i = 0; i < 300; i++) rain.push({ l: i % 3, x: rnd(WIN.x - 200, WIN.x + WIN.w + 60), y: rnd(WIN.y, WIN.y + WIN.h) });
    for (let i = 0; i < 18; i++) glassDrops.push(newDrop(true));
    for (let lane = 0; lane < 3; lane++) { const n = [4, 3, 1][lane]; for (let i = 0; i < n; i++) walkers.push(newWalker(lane, true)); nextSpawn[lane] = rnd(...LANES[lane].gap) * .5; }
  }
  function newDrop(any) {
    return { x: WIN.x + rnd(10, WIN.w - 10), y: any ? WIN.y + rnd(0, WIN.h * .8) : WIN.y + rnd(0, 120), r: rnd(2.2, 5), wait: rnd(.5, 5), v: 0, trail: [] };
  }

  function step(dt) {
    t += dt;
    for (let lane = 0; lane < 3; lane++) {
      nextSpawn[lane] -= dt;
      if (nextSpawn[lane] <= 0) { walkers.push(newWalker(lane)); nextSpawn[lane] = rnd(...LANES[lane].gap); }
    }
    walkers.forEach(w => {
      const L = LANES[w.lane];
      if (w.pauseAt !== null && !w.paused && w.pause === 0 && Math.abs(w.x - w.pauseAt) < 6) { w.paused = true; w.pause = rnd(1.8, 3.6); }
      if (w.paused) { w.pause -= dt; if (w.pause <= 0) { w.paused = false; w.pauseAt = null; } }
      else { w.x += w.dir * w.speed * dt; w.phase += dt * 6.283 * w.speed / (140 * L.s); }
      w.sway += dt;
    });
    walkers = walkers.filter(w => w.x > WIN.x - 140 && w.x < WIN.x + WIN.w + 140);
    walkers.sort((a, b) => a.lane - b.lane);
    nextCar -= dt; if (nextCar <= 0) { const dir = Math.random() < .5 ? 1 : -1; cars.push({ x: dir > 0 ? WIN.x - 150 : WIN.x + WIN.w + 150, dir, lane: Math.random() < .5 ? 0 : 1, speed: rnd(300, 460) }); nextCar = rnd(11, 22); }
    cars.forEach(c => c.x += c.dir * c.speed * dt); cars = cars.filter(c => c.x > WIN.x - 260 && c.x < WIN.x + WIN.w + 260);
    const rate = [620, 980, 1500];
    rain.forEach(d => { const sp = rate[d.l]; d.y += sp * dt; d.x += sp * dt * .16; if (d.y > WIN.y + WIN.h) { d.y = WIN.y - rnd(0, 40); d.x = rnd(WIN.x - 200, WIN.x + WIN.w); } });
    if (Math.random() < dt * 7) ripples.push({ x: rnd(WIN.x + 10, WIN.x + WIN.w - 10), y: rnd(722, 818), age: 0 });
    ripples.forEach(r => r.age += dt); ripples = ripples.filter(r => r.age < .9);
    glassDrops.forEach((g, i) => {
      g.wait -= dt;
      if (g.wait <= 0 && g.v === 0) { g.v = rnd(30, 90); g.dur = rnd(.25, .9); }
      if (g.v > 0) { g.y += g.v * dt; g.trail.push([g.x + rnd(-.4, .4), g.y]); if (g.trail.length > 36) g.trail.shift(); g.dur -= dt; if (g.dur <= 0) { g.v = 0; g.wait = rnd(.6, 4.5); } }
      if (g.y > WIN.y + WIN.h) glassDrops[i] = newDrop(false);
    });
  }

  function render() {
    const c = ctx, sx = Math.sin(t * .27) * 3.2, sy = Math.cos(t * .21) * 1.4;
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#14040f'; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(WIN.x, WIN.y, WIN.w, WIN.h); c.clip();
    c.drawImage(EXT, sx, sy);                                                         // sky, buildings, shops, street (drifts a few pixels)
    c.drawImage(MIST, -((t * 9) % 2400) + 0, 520, 2400, 200); c.drawImage(MIST, 2400 - ((t * 9) % 2400), 520, 2400, 200);
    c.globalCompositeOperation = 'lighter';
    LAMPS.forEach((l, i) => { glow(c, '255,190,110', l.x + sx, l.y + 12 + sy, 140, .5 + .08 * Math.sin(t * 1.7 + i)); glow(c, '255,170,90', l.x + sx, 760, 190, .26 + .04 * Math.sin(t * 1.3 + i)); });
    for (let i = 0; i < 10; i++) glow(c, i % 3 ? '255,180,110' : '255,100,160', WIN.x + (i * 211 + 90) % WIN.w, 450 + (i * 67) % 230, 16 + (i % 4) * 4, .08 + .06 * Math.sin(t * .8 + i * 2));
    c.globalCompositeOperation = 'source-over';
    cars.forEach(car => carDraw(c, car, t));
    // people, far to near; the far lane is a touch out of focus
    for (let lane = 0; lane < 3; lane++) {
      const lx = laneX[lane], L = LANES[lane];
      lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, laneC[lane].width, laneC[lane].height); lx.translate(-WIN.x + 120, -WIN.y + 20);
      walkers.forEach(w => { if (w.lane !== lane) return;
        lx.save(); lx.globalAlpha = .18; lx.translate(0, 2 * L.gy); lx.scale(1, -1); drawWalker(lx, w, false); lx.restore();   // reflection in the wet pavement
        drawWalker(lx, w, true); drawWalker(lx, w, false);
      });
      c.save(); c.globalAlpha = L.alpha; if (L.blur && !lowQ) c.filter = 'blur(1.4px)'; c.drawImage(laneC[lane], WIN.x - 120, WIN.y - 20); c.restore();
    }
    // rain
    ['rgba(190,180,225,.16)', 'rgba(205,195,235,.26)', 'rgba(225,215,250,.4)'].forEach((col, l) => {
      c.strokeStyle = col; c.lineWidth = [1, 1.2, 1.8][l]; c.beginPath();
      const len = [10, 18, 34][l];
      for (let i = l; i < rain.length; i += 3) { if (lowQ && i % 2) continue; const d = rain[i]; c.moveTo(d.x, d.y); c.lineTo(d.x - len * .16, d.y - len); }
      c.stroke();
    });
    ripples.forEach(r => { const k = r.age / .9; c.strokeStyle = `rgba(230,210,255,${.4 * (1 - k)})`; c.lineWidth = 1.2; c.beginPath(); c.ellipse(r.x, r.y, 3 + k * 18, 1 + k * 5, 0, 0, 6.3); c.stroke(); });
    c.restore();
    // glass
    c.drawImage(GLASS, 0, 0);
    c.save(); c.beginPath(); c.rect(WIN.x, WIN.y, WIN.w, WIN.h); c.clip();
    glassDrops.forEach(g => {
      if (g.trail.length > 1) { c.strokeStyle = 'rgba(235,215,255,.16)'; c.lineWidth = g.r * .5; c.beginPath(); c.moveTo(g.trail[0][0], g.trail[0][1]); g.trail.forEach(p => c.lineTo(p[0], p[1])); c.stroke(); }
      c.fillStyle = 'rgba(255,225,205,.09)'; c.beginPath(); c.ellipse(g.x, g.y, g.r, g.r * 1.35, 0, 0, 6.3); c.fill();
      c.strokeStyle = 'rgba(255,235,215,.45)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(g.x, g.y, g.r, g.r * 1.35, 0, .3, 2.8); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(g.x - g.r * .4, g.y - g.r * .7, 1.6, 1.6);
    });
    c.restore();
    // the room on top of the glass
    c.drawImage(INT, 0, 0);
    // warm light and living details in the room
    c.globalCompositeOperation = 'lighter';
    [250, 1672].forEach((lx, i) => { glow(c, '255,185,100', lx, 170, 360, .24 + .035 * Math.sin(t * 1.1 + i * 2)); glow(c, '255,215,160', lx, 160, 70, .55); });
    glow(c, '255,170,90', 180, 420, 300, .14 + .02 * Math.sin(t * .7)); glow(c, '255,170,90', 960, 860, 700, .07 + .015 * Math.sin(t * .9));
    const fl = .8 + .2 * Math.sin(t * 9.1) * Math.sin(t * 5.3);
    glow(c, '255,190,100', 620, 810, 80, .5 * fl); glow(c, '255,200,120', 620, 812, 22, .9 * fl);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#ffb347'; c.beginPath(); c.ellipse(620, 814 + (1 - fl) * 2, 4.5, 11 * fl, 0, 0, 6.3); c.fill(); c.fillStyle = '#fff1c8'; c.beginPath(); c.ellipse(620, 818, 2, 5.5, 0, 0, 6.3); c.fill();
    // steam from the cup, smoke from the patron's cigarette
    const wisp = (bx, by, ph, h, a, rgb) => { for (let k = 0; k < 2; k++) { c.strokeStyle = `rgba(${rgb},${a})`; c.lineWidth = 3 - k; c.beginPath(); for (let i = 0; i <= 24; i++) { const u = i / 24, yy = by - u * h, xx = bx + Math.sin(u * 7 - t * 1.1 + ph + k) * (4 + u * 12); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); } };
    wisp(760, 820, 0, 62, .16, '235,225,245'); wisp(748, 820, 2, 56, .12, '235,225,245'); wisp(1630, 728, 1, 120, .16, '200,190,215'); wisp(1636, 728, 3, 90, .1, '200,190,215');
    // the neon: lit tubes over the dark ones, with an occasional stutter
    const SC = .8, nw = 700 * SC, nh = 230 * SC, nx = 1744 - nw / 2, ny = 250 - nh / 2, stutter = (Math.sin(t * 17) > .985 || (t % 9 > 8.55 && Math.sin(t * 40) > 0)) ? .35 : 1;
    c.drawImage(NEON_OFF, nx, ny, nw, nh); c.globalCompositeOperation = 'lighter';
    c.globalAlpha = (.9 + .05 * Math.sin(t * 2.2)) * stutter; c.drawImage(NEON_ON, nx, ny, nw, nh); c.globalAlpha = 1;
    glow(c, '255,61,139', 1744, 250, 330, .22 * stutter);
    glow(c, '255,61,139', WIN.x + WIN.w - 140, WIN.y + 250, 200, .06 * stutter);
    c.globalCompositeOperation = 'source-over';
    // a soft dark frame around everything, kept above pure black so TVs don't crush it
    if (!VIG) { VIG = mk(W, H); const v = VIG.getContext('2d'), g = v.createRadialGradient(W / 2, H * .46, H * .42, W / 2, H * .46, H * 1.05); g.addColorStop(0, 'rgba(14,3,10,0)'); g.addColorStop(1, 'rgba(14,3,10,.55)'); v.fillStyle = g; v.fillRect(0, 0, W, H); }
    c.drawImage(VIG, 0, 0);
  }

  function frame(ms) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (ms - (last || ms)) / 1000); last = ms;
    if (dt <= 0) return;
    step(dt); render();
    frames++;
    if (frames > 30 && frames < 240) { if (dt > .03) slow++; if (slow > 40 && !lowQ) lowQ = true; }   // an older laptop: lighter rain, no blur
  }

  window.Bar = {
    init,
    prepare() { build(); },
    start() { if (running) return; build(); running = true; last = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); }
  };
})();

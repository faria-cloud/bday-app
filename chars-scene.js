// The backdrop of the "meet the characters" page: a pixel-art jazz bar at night.
// Brick wall, a big window onto a rainy street where silhouettes with umbrellas walk by,
// and a hanging lamp whose glow flickers. Drawn at 480x270 and scaled up so the pixels stay crisp.
(function () {
  'use strict';
  const W = 480, H = 270;
  const WIN = { x: 190, y: 50, w: 200, h: 114, cut: 12 };    // the window, in scene pixels
  const LAMP = { x: 290, y: 30 };                              // centre of the lamp glow
  const FRAME_MS = 100;                                        // ~10 pictures a second: stepped, like pixel animation

  // a small fixed-seed random generator, so the brick wall looks the same every time
  const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rect = (g, col, x, y, w, h) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  // ---------- the wall (with the window cut out of it) ----------
  function buildWall() {
    const c = make(W, H), g = c.getContext('2d'), r = rng(7);
    rect(g, '#190c22', 0, 0, W, H);
    const tones = ['#2b1636', '#321a3e', '#3a2047', '#27132f', '#2f1a3a'];
    for (let row = 0; row * 10 < H; row++) {
      for (let x = -(row % 2) * 12; x < W; x += 24) {
        const y = row * 10;
        // bricks near the lamp are warmer and lighter, far ones fall into shadow
        const d = Math.hypot(x + 12 - LAMP.x, y - LAMP.y) / 190;
        g.fillStyle = tones[(r() * tones.length) | 0];
        g.fillRect(x + 1, y + 1, 22, 9);
        if (r() < .25) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x + 1, y + 1, 22, 2); }
        if (d < 1) { g.fillStyle = `rgba(255,140,70,${(1 - d) * .16})`; g.fillRect(x + 1, y + 1, 22, 9); }
      }
    }
    // the window opening (chamfered corners), cut out so the street shows through
    g.save(); g.globalCompositeOperation = 'destination-out';
    windowPath(g, WIN.x, WIN.y, WIN.w, WIN.h, WIN.cut); g.fill(); g.restore();
    // frame: a dark edge, a bevel, and the warm light along the top
    g.lineJoin = 'miter';
    windowPath(g, WIN.x - 2, WIN.y - 2, WIN.w + 4, WIN.h + 4, WIN.cut + 2); g.lineWidth = 3; g.strokeStyle = '#0f0618'; g.stroke();
    windowPath(g, WIN.x - 1, WIN.y - 1, WIN.w + 2, WIN.h + 2, WIN.cut + 1); g.lineWidth = 1; g.strokeStyle = '#4d3a6a'; g.stroke();
    rect(g, '#f0b45a', WIN.x + WIN.cut, WIN.y - 3, WIN.w - 2 * WIN.cut, 2);
    rect(g, '#7a4a2a', WIN.x + WIN.cut, WIN.y - 1, WIN.w - 2 * WIN.cut, 1);
    // the table / sill under the window
    rect(g, '#0f0618', 172, 164, 236, 3);
    rect(g, '#5a3f78', 172, 166, 236, 2);
    rect(g, '#2a1838', 172, 168, 236, 7);
    rect(g, '#1c0f27', 172, 175, 236, 3);
    // a cup and a little table lamp on the sill
    rect(g, '#d9c9b4', 212, 159, 8, 6); rect(g, '#a08f7c', 212, 163, 8, 2); rect(g, '#d9c9b4', 220, 160, 2, 3);
    rect(g, '#3a2850', 352, 160, 10, 5); rect(g, '#3a2850', 356, 152, 2, 8); rect(g, '#f5b25a', 350, 146, 14, 8); rect(g, '#ffd98a', 352, 148, 10, 3);
    // the wall around it: a poster, a clock, a fuse box and wall sockets
    poster(g, 414, 66);
    clock(g, 436, 22);
    rect(g, '#1b0e26', 18, 24, 34, 44); rect(g, '#2c1a3a', 20, 26, 30, 40); rect(g, '#120a1a', 24, 30, 10, 14); rect(g, '#120a1a', 36, 30, 10, 14); rect(g, '#6a2a3a', 24, 52, 4, 4);
    for (const x of [160]) { rect(g, '#120a1a', x, 222, 10, 14); rect(g, '#3a2850', x + 1, 223, 8, 12); rect(g, '#120a1a', x + 3, 226, 1, 2); rect(g, '#120a1a', x + 6, 226, 1, 2); rect(g, '#120a1a', x + 3, 231, 1, 2); rect(g, '#120a1a', x + 6, 231, 1, 2); }
    // floor: a dark skirting and tiles
    rect(g, '#120a1a', 0, 246, W, 24); rect(g, '#3b2250', 0, 246, W, 2); rect(g, '#241335', 0, 248, W, 4);
    for (let x = 0; x < W; x += 40) rect(g, '#190d25', x, 252, 1, 18);
    return c;
  }
  function windowPath(g, x, y, w, h, c) {
    g.beginPath();
    g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h - c);
    g.lineTo(x + w - c, y + h); g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c); g.closePath();
  }
  function poster(g, x, y) {
    rect(g, '#0f0618', x - 1, y - 1, 38, 64); rect(g, '#46486a', x, y, 36, 62);
    rect(g, '#2d2f4c', x + 2, y + 2, 32, 58);
    for (let i = 0; i < 3; i++) rect(g, '#a9b0cc', x + 6, y + 6 + i * 6, 24 - i * 4, 3);     // headline
    rect(g, '#7e86a8', x + 12, y + 28, 12, 12); rect(g, '#2d2f4c', x + 15, y + 31, 6, 6);     // emblem
    for (let i = 0; i < 4; i++) rect(g, '#7e86a8', x + 6, y + 46 + i * 3, 24 - (i % 2) * 6, 1);
  }
  function clock(g, cx, cy) {
    for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) {
      const d = Math.hypot(x, y);
      if (d <= 13) { g.fillStyle = d > 11 ? '#6a7fa0' : '#162036'; g.fillRect(cx + x, cy + y, 1, 1); }
    }
    rect(g, '#9fb4d0', cx, cy - 8, 1, 8); rect(g, '#9fb4d0', cx, cy, 6, 1);
  }

  // ---------- the street behind the glass ----------
  function buildStreet() {
    const c = make(WIN.w, WIN.h), g = c.getContext('2d'), r = rng(21);
    const sky = g.createLinearGradient(0, 0, 0, WIN.h); sky.addColorStop(0, '#17283f'); sky.addColorStop(.6, '#25496a'); sky.addColorStop(1, '#2b5a78');
    g.fillStyle = sky; g.fillRect(0, 0, WIN.w, WIN.h);
    // two rows of buildings: far (hazy) and near (darker) with lit windows
    const row = (col, lit, minH, maxH, wMin, wMax) => {
      for (let x = -6; x < WIN.w;) {
        const bw = wMin + ((r() * (wMax - wMin)) | 0), bh = minH + ((r() * (maxH - minH)) | 0);
        rect(g, col, x, WIN.h - 16 - bh, bw, bh);
        for (let wy = WIN.h - 16 - bh + 5; wy < WIN.h - 24; wy += 9) for (let wx = x + 4; wx < x + bw - 6; wx += 9)
          if (r() < .45) rect(g, lit[(r() * lit.length) | 0], wx, wy, 5, 4);
        x += bw + 1;
      }
    };
    row('#2f5f7c', ['#7d8a78', '#8a7a78', '#5f7f8c'], 36, 76, 22, 38);
    row('#1b3a56', ['#d0a35c', '#a86a78', '#6e8aa0'], 20, 52, 18, 34);
    // pavement, wet and shiny
    rect(g, '#13253a', 0, WIN.h - 16, WIN.w, 16); rect(g, '#2a4e6c', 0, WIN.h - 16, WIN.w, 1);
    for (let i = 0; i < 18; i++) rect(g, 'rgba(240,190,120,.22)', (r() * WIN.w) | 0, WIN.h - 14 + ((r() * 12) | 0), 6 + ((r() * 10) | 0), 1);
    return c;
  }

  // ---------- people (pixel silhouettes) ----------
  // type: 0 = umbrella, 1 = hood, 2 = bare-headed.  k: size (1 = near, smaller = further away)
  function person(g, x, fy, k, type, step, near) {
    const R = v => Math.max(1, Math.round(v * k));
    const body = near ? '#0c1d30' : '#18344f', edge = near ? '#2d5878' : '#3f6c8c';
    const sw = step ? R(2) : -R(2);
    const top = fy - R(46);
    // legs
    rect(g, body, x - R(3) + sw, fy - R(18), R(3), R(18)); rect(g, body, x + R(1) - sw, fy - R(18), R(3), R(18));
    // coat
    rect(g, body, x - R(5), top + R(9), R(11), R(22)); rect(g, body, x - R(6), top + R(24), R(13), R(8));
    rect(g, edge, x - R(5), top + R(9), 1, R(20));
    // head
    if (type === 1) { rect(g, body, x - R(4), top + R(1), R(9), R(9)); rect(g, body, x - R(2), top - R(2), R(5), R(3)); rect(g, edge, x - R(4), top + R(1), 1, R(8)); }
    else { rect(g, body, x - R(2), top + R(2), R(5), R(6)); rect(g, edge, x - R(2), top + R(2), 1, R(5)); }
    if (type === 0) {
      rect(g, body, x - R(1), top - R(10), 1, R(14));                         // handle
      rect(g, body, x - R(13), top - R(7), R(26), R(3)); rect(g, body, x - R(10), top - R(10), R(20), R(3)); rect(g, body, x - R(6), top - R(12), R(12), R(2));
      rect(g, edge, x - R(10), top - R(10), R(20), 1);
    }
  }
  function spawn(first, r) {
    const near = r() < .5, dir = r() < .5 ? 1 : -1;
    return {
      near, dir, type: (r() * 3) | 0, seed: (r() * 10) | 0,
      k: near ? 1 : .72, v: (near ? 30 : 20) + r() * 10,
      x: first ? r() * WIN.w : (dir > 0 ? -24 : WIN.w + 24)
    };
  }

  let ctx, wall, street, glow, timer = 0, last = 0, walkers = [], drops = [], r2 = rng(99), t0 = 0, running = false;

  function init(canvas) {
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    wall = buildWall(); street = buildStreet();
    walkers = Array.from({ length: 5 }, () => spawn(true, r2));
    drops = Array.from({ length: 46 }, () => ({ x: r2() * (WIN.w + 40), y: r2() * WIN.h, v: 90 + r2() * 60 }));
    draw(0, 0);
  }

  function draw(t, dt) {
    const g = ctx;
    g.clearRect(0, 0, W, H);
    // 1. the street, its people and the rain — clipped to the window
    g.save(); g.translate(WIN.x, WIN.y);
    g.drawImage(street, 0, 0);
    const fy = WIN.h - 8;
    for (const w of walkers) {
      w.x += w.dir * w.v * dt;
      const step = ((t * 5 + w.seed) | 0) % 2;
      person(g, w.x, fy - (w.near ? 0 : 5), w.k, w.type, step, w.near);
      if (w.x < -30 || w.x > WIN.w + 30) Object.assign(w, spawn(false, r2));
    }
    // the rain, falling at a slant
    g.fillStyle = 'rgba(175,210,235,.55)';
    for (const d of drops) {
      d.y += d.v * dt; d.x -= d.v * .22 * dt;
      if (d.y > WIN.h) { d.y = -6; d.x = r2() * (WIN.w + 40); }
      g.fillRect(Math.round(d.x), Math.round(d.y), 1, 4);
    }
    // a faint sheen across the glass
    g.fillStyle = 'rgba(190,225,255,.05)';
    g.beginPath(); g.moveTo(40, 0); g.lineTo(74, 0); g.lineTo(34, WIN.h); g.lineTo(0, WIN.h); g.lineTo(0, WIN.h - 20); g.closePath(); g.fill();
    g.restore();
    // 2. the wall and its window frame on top
    g.drawImage(wall, 0, 0);
    // 3. the hanging lamps, with a warm glow that flickers a little
    const fl = .88 + .12 * Math.sin(t * 7) * Math.sin(t * 3.1) + (((t * 10) | 0) % 13 === 0 ? -.06 : 0);
    g.save(); g.globalCompositeOperation = 'screen';
    [[78, .045], [58, .06], [40, .07], [24, .09]].forEach(([rad, a]) => {
      g.fillStyle = `rgba(255,150,60,${a * fl})`;
      g.beginPath(); g.arc(LAMP.x, LAMP.y, rad, 0, 7); g.fill();
    });
    g.restore();
    for (const [lx, ly, lh] of [[262, 0, 12], [290, 0, 4], [318, 0, 12]]) {
      rect(g, '#0a0510', lx, ly, 1, ly + lh + 2);
    }
    // lamp shades: gold with vertical slats
    for (const [lx, ly, sh] of [[258, 14, 12], [284, 6, 20], [314, 14, 12]]) {
      rect(g, '#0f0618', lx - 1, ly - 1, 10 + (sh > 12 ? 2 : 0), sh + 2);
      for (let i = 0; i < 8; i++) rect(g, i % 2 ? '#e0a050' : '#ffd88a', lx + i * (sh > 12 ? 1.5 : 1), ly, 1, sh);
    }
    // 4. a soft dark edge so the eye stays in the middle
    const v = g.createRadialGradient(W / 2, H * .45, H * .3, W / 2, H * .5, W * .62);
    v.addColorStop(0, 'rgba(8,2,14,0)'); v.addColorStop(1, 'rgba(8,2,14,.62)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  }

  function loop(ms) {
    if (!running) return;
    timer = requestAnimationFrame(loop);
    if (ms - last < FRAME_MS) return;
    const dt = Math.min(.25, (ms - last) / 1000); last = ms;
    draw((ms - t0) / 1000, dt);
  }
  window.CharScene = {
    init,
    start() { if (running || !ctx) return; running = true; t0 = performance.now(); last = t0; timer = requestAnimationFrame(loop); },
    stop() { running = false; cancelAnimationFrame(timer); }
  };
})();

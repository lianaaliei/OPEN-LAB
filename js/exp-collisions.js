/* OPEN LAB — Collisions (1D & 2D, coefficient of restitution) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var WM = 10, H = 1 / 1000, ARROW = 0.6, VMAX = 6; // world width (m), step, arrow seconds, max speed
  var COLORS = ['#5b9bff', '#ffb547', '#ff6fae'];

  var PRESETS = {
    '1d-2': [[2.5, 0, 2.5, 0], [7.5, 0, -1, 0]],
    '1d-3': [[1.8, 0, 2.5, 0], [5, 0, 0, 0], [8.2, 0, -1, 0]],
    '2d-2': [[2, 0.4, 2.6, 0.5], [6, 0.9, 0, 0]],
    '2d-3': [[1.6, 0.25, 2.6, 0.6], [5.4, 0.85, 0, 0], [7.4, -1.6, -0.6, 1.4]]
  };

  OL.register({
    id: 'collisions',
    section: 'Mechanics',
    title: 'Collisions',
    level: 'Intermediate',
    desc: 'Elastic and inelastic collisions with momentum and energy meters.',

    init: function (stage, ui) {
      var S = { mode: '1d', n: 2, e: 1, mass: [1, 1, 2], setup: [], balls: [], t: 0, acc: 0, running: false, hits: 0, drag: null, before: null, trails: [] };

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Drag a ball to place it. Drag the tip of its arrow to set its velocity. Then press Play.');

      ui.group('Run');
      var tr = ui.transport({
        playing: false,
        onPlay: function () { if (S.t === 0) S.before = totals(S.setup); S.running = true; },
        onPause: function () { S.running = false; },
        onReset: function () { reset(); }
      });

      ui.group('Setup');
      ui.select({ label: 'Dimensions', value: '1d', options: [{ value: '1d', label: '1D — on a track' }, { value: '2d', label: '2D — on a table' }], onChange: function (v) { S.mode = v; preset(); } });
      ui.select({ label: 'Balls', value: '2', options: [{ value: '2', label: 'Two balls' }, { value: '3', label: 'Three balls' }], onChange: function (v) { S.n = +v; sM[2].setDisabled(S.n < 3); preset(); } });
      var sM = [0, 1, 2].map(function (i) {
        return ui.slider({ label: 'Mass ' + 'ABC'[i], min: 0.5, max: 5, step: 0.1, value: S.mass[i], decimals: 1, unit: 'kg', onInput: function (v) { S.mass[i] = v; reset(); } });
      });
      sM[2].setDisabled(true);
      ui.slider({ label: 'Elasticity e', min: 0, max: 1, step: 0.05, value: 1, decimals: 2, onInput: function (v) { S.e = v; reset(); } });
      ui.note('e = 1 is perfectly elastic (bouncy). e = 0 is perfectly inelastic: the balls stick together.');

      ui.group('System totals');
      var R = ui.readouts([
        { key: 'p0', label: 'Momentum before', unit: 'kg·m/s', decimals: 2 },
        { key: 'p1', label: 'Momentum now', unit: 'kg·m/s', decimals: 2 },
        { key: 'k0', label: 'KE before', unit: 'J', decimals: 2 },
        { key: 'k1', label: 'KE now', unit: 'J', decimals: 2 }
      ]);
      var vNote = ui.note('');

      ui.group('Results');
      ui.table({
        filename: 'collisions-results',
        columns: [
          { key: 'mode', label: 'Mode' }, { key: 'e', label: 'e' },
          { key: 'px0', label: 'pₓ before', unit: 'kg·m/s' }, { key: 'px1', label: 'pₓ after', unit: 'kg·m/s' },
          { key: 'py0', label: 'p_y before', unit: 'kg·m/s' }, { key: 'py1', label: 'p_y after', unit: 'kg·m/s' },
          { key: 'k0', label: 'KE before', unit: 'J' }, { key: 'k1', label: 'KE after', unit: 'J' }, { key: 'loss', label: 'KE lost', unit: '%', decimals: 1 }
        ],
        record: function () {
          if (!S.hits) { OL.toast('Play until the balls collide'); return null; }
          var b = S.before, a = totals(S.balls);
          return { mode: S.mode.toUpperCase() + ' · ' + S.n + ' balls', e: S.e, px0: b.px, px1: a.px, py0: b.py, py1: a.py, k0: b.ke, k1: a.ke, loss: b.ke > 0 ? (1 - a.ke / b.ke) * 100 : 0 };
        }
      });

      ui.learn({
        title: 'Momentum and collisions',
        theory: [
          'Momentum is mass times velocity. It is a vector, so direction matters: in 2D it has an x part and a y part.',
          { f: 'p = m·v' },
          { h: 'Conservation of momentum' },
          'When balls collide, the forces they exert on each other are equal and opposite (Newton’s third law). So the total momentum of the system is the same before and after, in every collision.',
          { f: 'm₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′' },
          { h: 'Kinetic energy' },
          { f: 'KE = ½·m·v²' },
          { ul: ['Elastic (e = 1): kinetic energy is also conserved.', 'Inelastic (0 < e < 1): some kinetic energy becomes heat, sound and deformation.', 'Perfectly inelastic (e = 0): the objects move off together and the most KE is lost.', 'e = (speed of separation) ÷ (speed of approach).'] }
        ],
        quiz: [
          { q: 'Which quantity is conserved in every collision (with no outside forces)?', options: ['Kinetic energy', 'Total momentum', 'Speed of each ball', 'Velocity of each ball'], answer: 1, why: 'Momentum is always conserved; KE only in elastic collisions.' },
          { q: 'A 2 kg ball at 3 m/s sticks to a resting 1 kg ball. Their speed afterwards is…', options: ['1 m/s', '2 m/s', '3 m/s', '1.5 m/s'], answer: 1, why: '6 kg·m/s ÷ 3 kg = 2 m/s.' },
          { q: 'Two equal masses collide head-on elastically; one was at rest. Afterwards…', options: ['They move together', 'The moving ball stops and the other moves off', 'Both bounce back', 'Both stop'], answer: 1, why: 'Equal masses in an elastic head-on collision swap velocities.' }
        ]
      });

      /* physics */
      function radius(m) { return 0.18 + 0.17 * Math.cbrt(m); }
      function preset() {
        var key = S.mode + '-' + S.n;
        S.setup = PRESETS[key].map(function (p) { return { x: p[0], y: p[1], vx: p[2], vy: S.mode === '1d' ? 0 : p[3] }; });
        reset();
      }
      function reset() {
        S.balls = S.setup.map(function (b, i) { return { x: b.x, y: b.y, vx: b.vx, vy: b.vy, m: S.mass[i] }; });
        S.setup.forEach(function (b, i) { b.m = S.mass[i]; });
        S.t = 0; S.acc = 0; S.hits = 0; S.running = false; S.before = totals(S.setup);
        S.trails = S.balls.map(function () { return []; });
        tr.setPlaying(false); show(); draw();
      }
      function totals(list) {
        var o = { px: 0, py: 0, ke: 0 };
        list.forEach(function (b, i) { var m = S.mass[i]; o.px += m * b.vx; o.py += m * b.vy; o.ke += 0.5 * m * (b.vx * b.vx + b.vy * b.vy); });
        o.p = Math.hypot(o.px, o.py);
        return o;
      }
      function step() {
        var B = S.balls;
        B.forEach(function (b) { b.x += b.vx * H; b.y += b.vy * H; });
        for (var i = 0; i < B.length; i++) for (var j = i + 1; j < B.length; j++) {
          var a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), rr = radius(a.m) + radius(b.m);
          if (d >= rr || d < 1e-9) continue;
          var nx = dx / d, ny = dy / d, vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          var ia = 1 / a.m, ib = 1 / b.m, push = (rr - d) / (ia + ib);
          a.x -= nx * push * ia; a.y -= ny * push * ia; b.x += nx * push * ib; b.y += ny * push * ib;
          if (vn >= 0) continue;
          var J = -(1 + S.e) * vn / (ia + ib);
          a.vx -= J * nx * ia; a.vy -= J * ny * ia; b.vx += J * nx * ib; b.vy += J * ny * ib;
          S.hits++;
        }
        S.t += H;
      }
      function show() {
        var b = S.before || totals(S.setup), a = totals(S.balls);
        R.p0(b.p); R.p1(a.p); R.k0(b.ke); R.k1(a.ke);
        vNote.textContent = S.balls.map(function (x, i) {
          return 'ABC'[i] + ': v = ' + (S.mode === '1d' ? OL.fmt(x.vx, 2) : '(' + OL.fmt(x.vx, 2) + ', ' + OL.fmt(x.vy, 2) + ')') + ' m/s';
        }).join('   ');
      }

      ui.loop(function (dt) {
        if (S.running) {
          S.acc += dt; var n = 0;
          while (S.acc >= H && n < 100) { step(); S.acc -= H; n++; }
          S.balls.forEach(function (b, i) { var t = S.trails[i]; t.push([b.x, b.y]); if (t.length > 240) t.shift(); });
          var Ly = L(), out = S.balls.every(function (b) { return b.x < -1 || b.x > WM + 1 || Math.abs(b.y) > Ly.hm / 2 + 1; });
          if (out || S.t > 30) { S.running = false; tr.setPlaying(false); }
          show();
        }
        draw();
      });

      /* layout & interaction */
      function L() { var sc = cv.w / WM; return { sc: sc, hm: cv.h / sc, cy: cv.h * (S.mode === '1d' ? 0.45 : 0.5) }; }
      function P(Ly, x, y) { return { x: x * Ly.sc, y: Ly.cy - y * Ly.sc }; }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), Ly = L();
        if (S.t > 0) reset();
        for (var pass = 0; pass < 2 && !S.drag; pass++) S.setup.forEach(function (b, i) {
          if (S.drag) return;
          var c = P(Ly, b.x, b.y), tip = P(Ly, b.x + b.vx * ARROW, b.y + b.vy * ARROW);
          if (pass === 0 && Math.hypot(p.x - tip.x, p.y - tip.y) < 18) S.drag = { i: i, kind: 'v' };
          if (pass === 1 && Math.hypot(p.x - c.x, p.y - c.y) < radius(S.mass[i]) * Ly.sc + 8) S.drag = { i: i, kind: 'pos', ox: p.x - c.x, oy: p.y - c.y };
        });
        if (S.drag) cv.cv.setPointerCapture(e.pointerId);
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return;
        var p = ptr(e), Ly = L(), b = S.setup[S.drag.i];
        if (S.drag.kind === 'v') {
          var vx = (p.x / Ly.sc - b.x) / ARROW, vy = ((Ly.cy - p.y) / Ly.sc - b.y) / ARROW;
          if (S.mode === '1d') vy = 0;
          var s = Math.hypot(vx, vy); if (s > VMAX) { vx *= VMAX / s; vy *= VMAX / s; }
          b.vx = Math.round(vx * 10) / 10; b.vy = Math.round(vy * 10) / 10;
        } else {
          var r = radius(S.mass[S.drag.i]);
          b.x = OL.clamp((p.x - S.drag.ox) / Ly.sc, r, WM - r);
          if (S.mode === '2d') b.y = OL.clamp((Ly.cy - p.y + S.drag.oy) / Ly.sc, -Ly.hm / 2 + r, Ly.hm / 2 - r);
        }
        reset();
      });
      function end() { S.drag = null; }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);

      /* drawing */
      function arrow(c, x0, y0, x1, y1, col, w) {
        var a = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
        if (len < 4) return;
        c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w || 3;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - Math.cos(a) * 8, y1 - Math.sin(a) * 8); c.stroke();
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - 12 * Math.cos(a - 0.4), y1 - 12 * Math.sin(a - 0.4)); c.lineTo(x1 - 12 * Math.cos(a + 0.4), y1 - 12 * Math.sin(a + 0.4)); c.fill();
      }
      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h, Ly = L();
        var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0e1530'); bg.addColorStop(1, '#0b1020');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(147,160,196,0.08)'; c.lineWidth = 1;
        for (var gx = 0; gx <= WM; gx++) { c.beginPath(); c.moveTo(gx * Ly.sc, 0); c.lineTo(gx * Ly.sc, h); c.stroke(); }
        for (var gy = Ly.cy % Ly.sc; gy < h; gy += Ly.sc) { c.beginPath(); c.moveTo(0, gy); c.lineTo(w, gy); c.stroke(); }
        if (S.mode === '1d') {
          c.fillStyle = '#1b2547'; c.fillRect(0, Ly.cy + 0.5 * Ly.sc, w, 8);
          c.fillStyle = '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
          for (gx = 0; gx <= WM; gx++) c.fillText(gx + ' m', gx * Ly.sc, Ly.cy + 0.5 * Ly.sc + 22);
        }
        // trails
        S.trails.forEach(function (t, i) {
          if (t.length < 2) return;
          c.strokeStyle = COLORS[i]; c.globalAlpha = 0.35; c.lineWidth = 2; c.beginPath();
          t.forEach(function (q, k) { var pp = P(Ly, q[0], q[1]); if (k) c.lineTo(pp.x, pp.y); else c.moveTo(pp.x, pp.y); });
          c.stroke(); c.globalAlpha = 1;
        });
        var list = S.t === 0 ? S.setup : S.balls;
        list.forEach(function (b, i) {
          var m = S.mass[i], r = radius(m) * Ly.sc, q = P(Ly, b.x, b.y);
          var g = c.createRadialGradient(q.x - r / 3, q.y - r / 3, 1, q.x, q.y, r);
          g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, COLORS[i]); g.addColorStop(1, '#0b1020');
          c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.fill();
          c.fillStyle = '#0b1020'; c.font = '700 12px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillText('ABC'[i], q.x, q.y - 1); c.font = '10px system-ui, sans-serif'; c.fillText(OL.fmt(m, 1) + ' kg', q.x, q.y + 11);
          var tip = P(Ly, b.x + b.vx * ARROW, b.y + b.vy * ARROW);
          arrow(c, q.x, q.y, tip.x, tip.y, '#e6ecff', 3);
          if (S.t === 0) { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.beginPath(); c.arc(tip.x, tip.y, 9, 0, 7); c.stroke(); }
        });
        // centre of mass
        var M = 0, cx = 0, cy = 0;
        list.forEach(function (b, i) { M += S.mass[i]; cx += S.mass[i] * b.x; cy += S.mass[i] * b.y; });
        var cm = P(Ly, cx / M, cy / M);
        c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.beginPath(); c.moveTo(cm.x - 6, cm.y - 6); c.lineTo(cm.x + 6, cm.y + 6); c.moveTo(cm.x + 6, cm.y - 6); c.lineTo(cm.x - 6, cm.y + 6); c.stroke();
        // momentum vectors panel
        var bx = 12, by = h - 92, b0 = S.before || totals(S.setup), a0 = totals(list), ps = 8;
        c.fillStyle = 'rgba(20,28,54,0.85)'; c.fillRect(bx, by, 210, 80);
        c.fillStyle = '#93a0c4'; c.font = '11px system-ui, sans-serif'; c.textAlign = 'left';
        c.fillText('Total momentum  (before / now)', bx + 8, by + 16);
        arrow(c, bx + 105, by + 46, bx + 105 + b0.px * ps, by + 46 - b0.py * ps, 'rgba(230,236,255,0.45)', 6);
        arrow(c, bx + 105, by + 46, bx + 105 + a0.px * ps, by + 46 - a0.py * ps, '#4fe0c6', 2);
        c.fillText('× = centre of mass', bx + 8, by + 74);
        c.fillStyle = 'rgba(230,236,255,0.7)'; c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'right';
        c.fillText('e = ' + OL.fmt(S.e, 2) + '   collisions: ' + S.hits, w - 14, 22);
      }

      preset();
    },
    destroy: function () {}
  });
})();

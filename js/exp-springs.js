/* OPEN LAB — Springs & Hooke's Law (mass on a spring, damped SHM) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var G = 9.81, H = 1 / 1000, MAXY = 0.75; // ruler covers 0–75 cm

  OL.register({
    id: 'springs',
    section: 'Mechanics',
    title: 'Springs & Hooke’s Law',
    level: 'Beginner',
    desc: 'Hang masses on springs and find the spring constant from stretch.',

    init: function (stage, ui) {
      var mystery = Math.round(90 + Math.random() * 220); // grams, hidden
      var WEIGHTS = [50, 100, 150, 200, 250, 'm'].map(function (g, i) {
        return { id: i, g: g === 'm' ? mystery : g, label: g === 'm' ? '?' : g + ' g', mystery: g === 'm' };
      });
      var S = {
        k: 25, b: 0.1, hung: null, y: 0, v: 0, t: 0, acc: 0, running: true, eqLine: true, ruler: true,
        drag: null, lastCross: null, period: null, hist: [], gTick: 0
      };
      function m() { return S.hung ? S.hung.g / 1000 : 0; }
      function yEq() { return m() * G / S.k; }
      function Tth() { return S.hung ? 2 * Math.PI * Math.sqrt(m() / S.k) : null; }

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Drag a weight from the tray onto the hook. Pull the hanging weight down and let go to make it bounce.');

      ui.group('Run');
      var tr = ui.transport({
        playing: true,
        onPlay: function () { S.running = true; },
        onPause: function () { S.running = false; },
        onReset: function () { S.y = yEq(); S.v = 0; restart(); draw(); }
      });
      ui.button('Remove weight', function () { S.hung = null; S.y = 0; S.v = 0; restart(); }, '', ui.row());

      ui.group('Spring');
      ui.slider({ label: 'Spring constant k', min: 10, max: 100, step: 1, value: S.k, unit: 'N/m', onInput: function (v) { S.k = v; S.lastCross = null; S.period = null; show(); } });
      ui.slider({ label: 'Damping', min: 0, max: 2, step: 0.02, value: S.b, decimals: 2, unit: 'kg/s', onInput: function (v) { S.b = v; } });
      ui.toggle({ label: 'Equilibrium line', value: true, onChange: function (v) { S.eqLine = v; } });
      ui.toggle({ label: 'Ruler', value: true, onChange: function (v) { S.ruler = v; } });

      ui.group('Measurements');
      var R = ui.readouts([
        { key: 'm', label: 'Mass', unit: 'g', decimals: 0 },
        { key: 'x', label: 'Stretch now', unit: 'cm', decimals: 1 },
        { key: 'xe', label: 'Equilibrium stretch', unit: 'cm', decimals: 1 },
        { key: 'F', label: 'Spring force k·x', unit: 'N', decimals: 2 },
        { key: 'T', label: 'Period (measured)', unit: 's', decimals: 3 },
        { key: 'T0', label: '2π√(m/k)', unit: 's', decimals: 3 }
      ]);
      ui.note('The mystery mass shows “?”. Hang it, read the equilibrium stretch and use m = k·x / g to find it.');

      ui.group('Displacement vs time');
      var graph = ui.graph({ series: [{ color: '#5b9bff' }], xLabel: 't (s)', yLabel: 'x − x_eq (cm)', height: 130, xMin: 8 });

      ui.group('Results');
      ui.table({
        filename: 'springs-results',
        columns: [
          { key: 'm', label: 'Mass', unit: 'g' }, { key: 'k', label: 'k', unit: 'N/m', decimals: 0 },
          { key: 'x', label: 'Stretch', unit: 'cm', decimals: 1 }, { key: 'F', label: 'Weight', unit: 'N', decimals: 3 },
          { key: 'T', label: 'T meas.', unit: 's', decimals: 3 }, { key: 'T0', label: '2π√(m/k)', unit: 's', decimals: 3 }
        ],
        record: function () {
          if (!S.hung) { OL.toast('Hang a weight first'); return null; }
          return {
            m: S.hung.mystery ? '?' : S.hung.g, k: S.k, x: yEq() * 100,
            F: S.hung.mystery ? '?' : m() * G, T: S.period, T0: S.hung.mystery ? '?' : Tth()
          };
        }
      });

      ui.learn({
        title: 'Hooke’s law and oscillations',
        theory: [
          'A spring pulls back with a force proportional to how far it is stretched. Hang a mass and the spring stretches until its pull upward equals the weight.',
          { f: 'F = k·x' },
          { f: 'At equilibrium: k·x = m·g  →  k = m·g / x' },
          { h: 'Simple harmonic motion' },
          'Pull the mass below equilibrium and release it: the extra spring force always points back toward the equilibrium line, so it oscillates.',
          { f: 'T = 2π·√(m / k)' },
          { ul: ['A stiffer spring (bigger k) oscillates faster.', 'A heavier mass oscillates more slowly.', 'The period does not depend on how far you pull it (the amplitude).', 'Damping removes energy so the bounce dies away.'] }
        ],
        quiz: [
          { q: 'A 200 g mass stretches a spring by 4 cm. What is k? (g ≈ 10 m/s²)', options: ['5 N/m', '50 N/m', '0.5 N/m', '500 N/m'], answer: 1, why: 'k = mg/x = 2 N / 0.04 m = 50 N/m.' },
          { q: 'You make the mass four times larger. The period…', options: ['Doubles', 'Quadruples', 'Halves', 'Stays the same'], answer: 0, why: 'T ∝ √m, and √4 = 2.' },
          { q: 'Pulling the mass further down before release changes…', options: ['The period', 'The spring constant', 'The amplitude only', 'The equilibrium position'], answer: 2, why: 'For an ideal spring the period is independent of amplitude.' }
        ]
      });

      /* physics */
      function restart() { S.t = 0; S.acc = 0; S.lastCross = null; S.period = null; S.hist = []; graph.clear(); show(); }
      function step() {
        var mm = m();
        if (!mm) { S.y += (0 - S.y) * 0.02; S.v = 0; return; }
        var prev = S.y - yEq();
        var a = G - (S.k * S.y + S.b * S.v) / mm;
        S.v += a * H; S.y += S.v * H; S.t += H;
        var now = S.y - yEq();
        if (prev < 0 && now >= 0) {
          var tc = S.t - H + H * (-prev / (now - prev));
          if (S.lastCross != null) S.period = tc - S.lastCross;
          S.lastCross = tc;
        }
      }
      function show() {
        R.m(S.hung ? (S.hung.mystery ? '?' : S.hung.g) : 0);
        R.x(S.y * 100); R.xe(yEq() * 100); R.F(S.k * S.y); R.T(S.period); R.T0(Tth());
      }

      ui.loop(function (dt) {
        if (S.running && !(S.drag && S.drag.hung)) {
          S.acc += dt; var n = 0;
          while (S.acc >= H && n < 200) { step(); S.acc -= H; n++; }
          if (S.hung) {
            S.hist.push([S.t, (S.y - yEq()) * 100]);
            if (S.hist.length > 1000) S.hist.shift();
            if (++S.gTick % 3 === 0) {
              var t0 = Math.max(0, S.t - 8); graph.clear();
              S.hist.forEach(function (p) { if (p[0] >= t0) graph.add(0, p[0] - t0, p[1]); });
              graph.draw();
            }
          }
          show();
        }
        draw();
      });

      /* layout */
      function L() {
        var w = cv.w, h = cv.h, top = 40, trayY = h - 46;
        var sc = Math.max(120, (trayY - top - 110) / MAXY);
        return { w: w, h: h, sx: Math.max(130, w * 0.38), top: top, sc: sc, L0: 70, trayY: trayY };
      }
      function hookY(Ly) { return Ly.top + Ly.L0 + S.y * Ly.sc; }
      function wSize(g) { var s = 18 + Math.sqrt(g) * 1.6; return { w: s * 1.25, h: s }; }
      function trayPos(Ly, i) {
        var gap = Math.min(78, (Ly.w - 40) / 6);
        return { x: 20 + gap * (i + 0.5), y: Ly.trayY };
      }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), Ly = L();
        if (S.hung) {
          var sz = wSize(S.hung.g), hy = hookY(Ly) + 10;
          if (Math.abs(p.x - Ly.sx) < sz.w / 2 + 16 && p.y > hy - 12 && p.y < hy + sz.h + 16) {
            S.drag = { hung: true, x: p.x, y: p.y, oy: p.y - hookY(Ly) }; cv.cv.setPointerCapture(e.pointerId); return;
          }
        }
        WEIGHTS.forEach(function (wt, i) {
          if (S.drag || wt === S.hung) return;
          var tp = trayPos(Ly, i), sz = wSize(wt.g);
          if (Math.abs(p.x - tp.x) < sz.w / 2 + 10 && Math.abs(p.y - (tp.y - sz.h / 2)) < sz.h / 2 + 14) {
            S.drag = { wt: wt, x: p.x, y: p.y }; cv.cv.setPointerCapture(e.pointerId);
          }
        });
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return;
        var p = ptr(e), Ly = L(); S.drag.x = p.x; S.drag.y = p.y;
        if (S.drag.hung) { S.y = OL.clamp((p.y - S.drag.oy - Ly.top - Ly.L0) / Ly.sc, 0, MAXY); S.v = 0; show(); }
      });
      function end() {
        var d = S.drag; if (!d) return; S.drag = null;
        var Ly = L();
        if (d.hung) {
          if (Math.abs(d.x - Ly.sx) > 110) { S.hung = null; S.y = 0; }
          S.v = 0; restart(); return;
        }
        if (Math.abs(d.x - Ly.sx) < 70 && Math.abs(d.y - hookY(Ly)) < 110) {
          S.hung = d.wt; S.v = 0; restart(); OL.toast((d.wt.mystery ? 'Mystery mass' : d.wt.label) + ' hung on the spring');
        }
      }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);

      /* drawing */
      function drawWeight(c, x, y, wt, lift) { // x centre, y = top of hook loop
        var sz = wSize(wt.g), top = y + 10;
        c.strokeStyle = '#c9d2f0'; c.lineWidth = 2; c.beginPath(); c.arc(x, y + 5, 5, Math.PI, 0); c.lineTo(x + 5, top); c.moveTo(x - 5, y + 5); c.lineTo(x - 5, top); c.stroke();
        var gr = c.createLinearGradient(x - sz.w / 2, 0, x + sz.w / 2, 0);
        if (wt.mystery) { gr.addColorStop(0, '#5a2f8a'); gr.addColorStop(0.5, '#b98bff'); gr.addColorStop(1, '#4a2470'); }
        else { gr.addColorStop(0, '#6b7593'); gr.addColorStop(0.5, '#d6dcf0'); gr.addColorStop(1, '#5b6480'); }
        c.fillStyle = gr; c.fillRect(x - sz.w / 2, top, sz.w, sz.h);
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x - sz.w / 2, top + sz.h * 0.3, sz.w, 2);
        c.fillStyle = wt.mystery ? '#fff' : '#141c36'; c.font = '600 11px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText(wt.label, x, top + sz.h * 0.72);
        if (lift) { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.strokeRect(x - sz.w / 2 - 4, top - 4, sz.w + 8, sz.h + 8); }
        return top + sz.h;
      }
      function draw() {
        var c = cv.ctx, Ly = L(), w = Ly.w, h = Ly.h, hy = hookY(Ly);
        var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0e1530'); bg.addColorStop(1, '#0b1020');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        // support
        c.fillStyle = '#2a3560'; c.fillRect(Ly.sx - 80, Ly.top - 14, 160, 12);
        c.strokeStyle = 'rgba(147,160,196,0.35)'; c.lineWidth = 1;
        for (var k = -80; k < 80; k += 10) { c.beginPath(); c.moveTo(Ly.sx + k, Ly.top - 14); c.lineTo(Ly.sx + k + 8, Ly.top - 22); c.stroke(); }
        // ruler (0 at the natural hook position)
        var rx = Ly.sx + 70, r0 = Ly.top + Ly.L0;
        if (S.ruler) {
          c.fillStyle = 'rgba(255,216,77,0.13)'; c.fillRect(rx, r0 - 8, 34, MAXY * Ly.sc + 16);
          c.strokeStyle = '#ffd84d'; c.fillStyle = '#ffd84d'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'left';
          for (var cm = 0; cm <= MAXY * 100; cm++) {
            var yy = r0 + cm / 100 * Ly.sc, len = cm % 10 === 0 ? 12 : cm % 5 === 0 ? 8 : 4;
            c.globalAlpha = cm % 5 === 0 ? 0.9 : 0.45; c.beginPath(); c.moveTo(rx, yy); c.lineTo(rx + len, yy); c.stroke();
            if (cm % 10 === 0) c.fillText(cm + '', rx + 14, yy + 3);
          }
          c.globalAlpha = 1; c.fillText('cm', rx + 2, r0 - 12);
          // pointer from hook to ruler
          c.strokeStyle = 'rgba(79,224,198,0.7)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(Ly.sx + 8, hy); c.lineTo(rx, hy); c.stroke(); c.setLineDash([]);
        }
        // equilibrium line
        if (S.eqLine && S.hung) {
          var ey = r0 + yEq() * Ly.sc;
          c.strokeStyle = 'rgba(91,155,255,0.8)'; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(Ly.sx - 90, ey); c.lineTo(rx + 40, ey); c.stroke(); c.setLineDash([]);
          c.fillStyle = '#5b9bff'; c.font = '11px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText('equilibrium', Ly.sx - 92, ey + 4);
        }
        // spring coil
        var coils = 16, s0 = Ly.top - 2, s1 = hy - 8, cw = 14;
        c.strokeStyle = '#c9d2f0'; c.lineWidth = 2; c.beginPath(); c.moveTo(Ly.sx, s0); c.lineTo(Ly.sx, s0 + 8);
        for (var i = 0; i <= coils * 2; i++) {
          var f = i / (coils * 2), py = s0 + 8 + f * (s1 - s0 - 16);
          c.lineTo(Ly.sx + (i === 0 || i === coils * 2 ? 0 : (i % 2 ? cw : -cw)), py);
        }
        c.lineTo(Ly.sx, s1); c.lineTo(Ly.sx, hy); c.stroke();
        c.beginPath(); c.arc(Ly.sx, hy + 4, 4, -Math.PI / 2, Math.PI * 1.2); c.stroke();
        // hung weight + force arrows
        if (S.hung) {
          var bot = drawWeight(c, Ly.sx, hy + 2, S.hung, S.drag && S.drag.hung);
          var fs = 22, Fk = S.k * S.y, W = m() * G;
          arrow(c, Ly.sx - 40, hy + 14, Ly.sx - 40, hy + 14 - Fk * fs, '#4fe0c6', 'kx');
          arrow(c, Ly.sx - 40, bot, Ly.sx - 40, bot + W * fs, '#ff7a59', 'mg');
        }
        // tray
        c.fillStyle = '#1b2547'; c.fillRect(8, Ly.trayY, w - 16, 10);
        c.fillStyle = '#93a0c4'; c.font = '11px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('Weights tray', 12, Ly.trayY + 26);
        WEIGHTS.forEach(function (wt, i) {
          if (wt === S.hung || (S.drag && S.drag.wt === wt)) return;
          var tp = trayPos(Ly, i), sz = wSize(wt.g); drawWeight(c, tp.x, tp.y - sz.h - 10, wt);
        });
        if (S.drag && S.drag.wt) drawWeight(c, S.drag.x, S.drag.y - 10, S.drag.wt, true);
        c.fillStyle = 'rgba(230,236,255,0.7)'; c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'right';
        c.fillText('k = ' + S.k + ' N/m', w - 14, 22);
      }
      function arrow(c, x0, y0, x1, y1, col, lab) {
        if (Math.abs(y1 - y0) < 3) return;
        var d = y1 > y0 ? 1 : -1;
        c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
        c.beginPath(); c.moveTo(x1, y1 + d * 2); c.lineTo(x1 - 6, y1 - d * 8); c.lineTo(x1 + 6, y1 - d * 8); c.fill();
        c.font = '600 11px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(lab, x0 - 8, (y0 + y1) / 2 + 4);
      }

      show(); draw();
    },
    destroy: function () {}
  });
})();

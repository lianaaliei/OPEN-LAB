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

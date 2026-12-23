/* OPEN LAB — Pendulum Lab (RK4 on the full nonlinear equation) */
(function () {
  'use strict';
  var OL = window.OpenLab;

  var WORLDS = {
    earth: { label: 'Earth', g: 9.81 },
    moon: { label: 'Moon', g: 1.62 },
    mars: { label: 'Mars', g: 3.71 },
    venus: { label: 'Venus', g: 8.87 },
    jupiter: { label: 'Jupiter', g: 24.79 }
  };
  var DEG = Math.PI / 180, H = 1 / 1000; // fixed 1 ms physics step

  OL.register({
    id: 'pendulum',
    section: 'Mechanics',
    title: 'Pendulum Lab',
    level: 'Beginner',
    desc: 'Change length, mass and gravity to see what sets a pendulum’s period.',

    init: function (stage, ui) {
      var S = {
        L: 1.0, m: 1.0, amp: 20, b: 0, world: 'earth',
        th: 20 * DEG, w: 0, t: 0, acc: 0, running: false, slow: false,
        E0: 0, thermal: 0, lastCross: null, crosses: 0, period: null,
        watch: { on: false, t: 0 }, dragging: false, hist: [], gTick: 0
      };
      function g() { return WORLDS[S.world].g; }

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Drag the bob to set the starting angle, then let go.');

      /* Controls */
      ui.group('Run');
      var tr = ui.transport({
        playing: false,
        onPlay: function () { S.running = true; },
        onPause: function () { S.running = false; },
        onReset: function () { release(S.amp * DEG); S.running = false; tr.setPlaying(false); draw(); }
      });
      ui.toggle({ label: 'Slow motion (¼ speed)', value: false, onChange: function (v) { S.slow = v; } });

      ui.group('Pendulum');
      ui.slider({ label: 'Length', min: 0.1, max: 2, step: 0.05, value: 1, decimals: 2, unit: 'm', onInput: function (v) { S.L = v; rebase(); } });
      ui.slider({ label: 'Mass', min: 0.1, max: 2, step: 0.05, value: 1, decimals: 2, unit: 'kg', onInput: function (v) { S.m = v; rebase(); } });
      var sAmp = ui.slider({ label: 'Starting angle', min: 1, max: 170, step: 1, value: 20, unit: '°', onInput: function (v) { S.amp = v; release(v * DEG); } });
      ui.slider({ label: 'Damping (friction)', min: 0, max: 1, step: 0.01, value: 0, decimals: 2, unit: 'kg/s', onInput: function (v) { S.b = v; } });
      ui.select({
        label: 'Gravity', value: 'earth',
        options: Object.keys(WORLDS).map(function (k) { return { value: k, label: WORLDS[k].label + ' — ' + WORLDS[k].g + ' m/s²' }; }),
        onChange: function (v) { S.world = v; rebase(); }
      });

      ui.group('Stopwatch');
      var watchRow = ui.row();
      var bWatch = ui.button('Start', function () {
        S.watch.on = !S.watch.on; bWatch.textContent = S.watch.on ? 'Stop' : 'Start';
      }, 'btn--accent', watchRow);
      ui.button('Zero', function () { S.watch.t = 0; S.watch.on = false; bWatch.textContent = 'Start'; showWatch(); }, '', watchRow);
      var RW = ui.readouts([
        { key: 'watch', label: 'Stopwatch', unit: 's', decimals: 2 },
        { key: 'T', label: 'Period (measured)', unit: 's', decimals: 3 },
        { key: 'T0', label: 'Period (small-angle)', unit: 's', decimals: 3 },
        { key: 'ang', label: 'Angle now', unit: '°', decimals: 1 }
      ]);
      ui.note('Tip: time 10 swings with the stopwatch and divide by 10 for an accurate period.');

      ui.group('Angle vs time');
      var graph = ui.graph({ series: [{ color: '#5b9bff' }], xLabel: 't (s)', yLabel: 'θ (°)', height: 130, xMin: 10 });

      ui.group('Results');
      ui.table({
        filename: 'pendulum-results',
        columns: [
          { key: 'L', label: 'Length', unit: 'm' },
          { key: 'm', label: 'Mass', unit: 'kg' },
          { key: 'amp', label: 'θ₀', unit: '°', decimals: 0 },
          { key: 'world', label: 'World' },
          { key: 'b', label: 'Damping', unit: 'kg/s' },
          { key: 'T', label: 'T measured', unit: 's', decimals: 3 },
          { key: 'T0', label: 'T small-angle', unit: 's', decimals: 3 }
        ],
        record: function () {
          if (S.period == null) { OL.toast('Let it swing a full period first'); return null; }
          return { L: S.L, m: S.m, amp: S.amp, world: WORLDS[S.world].label, b: S.b, T: S.period, T0: T0() };
        }
      });

      ui.learn({
        title: 'The simple pendulum',
        theory: [
          'A pendulum swings because gravity pulls the bob back toward the lowest point. The further it swings, the stronger the restoring pull, but the bob overshoots each time, so it oscillates.',
          { h: 'Equation of motion' },
          { f: 'θ″ = −(g / L)·sin θ − (b / m)·θ′' },
          'This lab solves that full nonlinear equation with the Runge–Kutta (RK4) method, so large swings are accurate too.',
          { h: 'Small swings' },
          { f: 'T ≈ 2π·√(L / g)' },
          { ul: ['The period depends on length and gravity, not on mass.', 'Doubling the period needs four times the length.', 'At large angles the true period is longer than 2π√(L/g): about 4% longer at 45° and 18% longer at 90°. Compare the two readouts.', 'Friction (damping) slowly turns mechanical energy into thermal energy.'] },
          { h: 'Energy' },
          { f: 'KE = ½·m·(L·θ′)²     PE = m·g·L·(1 − cos θ)' }
        ],
        quiz: [
          { q: 'You double the mass of the bob. The period…', options: ['Doubles', 'Halves', 'Stays the same', 'Increases by √2'], answer: 2, why: 'Mass cancels out of the equation of motion.' },
          { q: 'To double the period of a pendulum you should make it…', options: ['Twice as long', 'Four times as long', 'Half as long', 'Twice as heavy'], answer: 1, why: 'T is proportional to √L, so 2× T needs 4× L.' },
          { q: 'Where is the bob’s kinetic energy greatest?', options: ['At the ends of the swing', 'At the lowest point', 'Halfway up', 'It is the same everywhere'], answer: 1, why: 'Potential energy is lowest at the bottom, so kinetic energy is highest there.' }
        ]
      });

      /* Physics */
      function T0() { return 2 * Math.PI * Math.sqrt(S.L / g()); }
      function acc(th, w) { return -(g() / S.L) * Math.sin(th) - (S.b / S.m) * w; }
      function rk4(h) {
        var t0 = S.th, w0 = S.w;
        var k1t = w0, k1w = acc(t0, w0);
        var k2t = w0 + 0.5 * h * k1w, k2w = acc(t0 + 0.5 * h * k1t, k2t);
        var k3t = w0 + 0.5 * h * k2w, k3w = acc(t0 + 0.5 * h * k2t, k3t);
        var k4t = w0 + h * k3w, k4w = acc(t0 + h * k3t, k4t);
        S.th = t0 + (h / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
        S.w = w0 + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w);
      }
      function KE() { var v = S.L * S.w; return 0.5 * S.m * v * v; }
      function PE() { return S.m * g() * S.L * (1 - Math.cos(S.th)); }
      function release(th) {
        S.th = th; S.w = 0; S.t = 0; S.acc = 0; S.thermal = 0;
        S.E0 = PE(); S.lastCross = null; S.crosses = 0; S.period = null;
        S.hist = []; graph.clear(); showAll();
      }
      function rebase() { // parameters changed mid-swing: restart energy bookkeeping & period timing
        S.E0 = KE() + PE(); S.thermal = 0; S.lastCross = null; S.period = null; showAll(); draw();
      }
      function step() {
        var prev = S.th;
        rk4(H); S.t += H;
        S.thermal = Math.max(0, S.E0 - KE() - PE());
        // upward zero crossing (θ goes − → +) marks one full period
        if (prev < 0 && S.th >= 0) {
          var tc = S.t - H + H * (-prev / (S.th - prev));
          if (S.lastCross != null) S.period = tc - S.lastCross;
          S.lastCross = tc;
        }
      }

      function showWatch() { RW.watch(S.watch.t); }
      function showAll() {
        showWatch(); RW.T(S.period); RW.T0(T0()); RW.ang(S.th / DEG);
      }

      ui.loop(function (dt) {
        if (S.watch.on) { S.watch.t += dt; showWatch(); }
        if (S.running && !S.dragging) {
          S.acc += dt * (S.slow ? 0.25 : 1);
          var n = 0;
          while (S.acc >= H && n < 200) { step(); S.acc -= H; n++; }
          S.hist.push([S.t, S.th / DEG]);
          if (S.hist.length > 1200) S.hist.shift();
          if (++S.gTick % 3 === 0) redrawGraph();
          RW.T(S.period); RW.ang(S.th / DEG);
        }
        draw();
      });

      function redrawGraph() {
        var t0 = Math.max(0, S.t - 10);
        graph.clear();
        for (var i = 0; i < S.hist.length; i++) if (S.hist[i][0] >= t0) graph.add(0, S.hist[i][0] - t0, S.hist[i][1]);
        graph.draw();
      }

      /* Layout & dragging */
      function layout() {
        var w = cv.w, h = cv.h, px = w / 2 + Math.min(60, w * 0.08), py = 46;
        var sc = Math.min((h - py - 60) / 2.05, (w - 40) / 4.3);
        return { px: px, py: py, sc: sc };
      }
      function bobPos(Ly) { return { x: Ly.px + Math.sin(S.th) * S.L * Ly.sc, y: Ly.py + Math.cos(S.th) * S.L * Ly.sc }; }
      function bobR(Ly) { return Math.max(8, Math.min(26, 12 * Math.cbrt(S.m) * Ly.sc / 160 + 6)); }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), Ly = layout(), b = bobPos(Ly);
        if (Math.hypot(p.x - b.x, p.y - b.y) < bobR(Ly) + 22) {
          S.dragging = true; cv.cv.setPointerCapture(e.pointerId); dragTo(p);
        }
      });
      cv.cv.addEventListener('pointermove', function (e) { if (S.dragging) dragTo(ptr(e)); });
      function endDrag() {
        if (!S.dragging) return;
        S.dragging = false;
        release(S.th);
        S.running = true; tr.setPlaying(true);
      }
      cv.cv.addEventListener('pointerup', endDrag);
      cv.cv.addEventListener('pointercancel', endDrag);
      function dragTo(p) {
        var Ly = layout(), a = Math.atan2(p.x - Ly.px, p.y - Ly.py);
        a = OL.clamp(a, -170 * DEG, 170 * DEG);
        S.th = a; S.w = 0;
        S.amp = Math.max(1, Math.round(Math.abs(a) / DEG)); sAmp.set(S.amp);
        RW.ang(a / DEG); draw();
      }

      /* Drawing */
      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h, Ly = layout(), b = bobPos(Ly), r = bobR(Ly);
        var bg = c.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0e1530'); bg.addColorStop(1, '#0b1020');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        // ceiling mount
        c.fillStyle = '#2a3560'; c.fillRect(Ly.px - 70, Ly.py - 16, 140, 10);
        c.strokeStyle = 'rgba(147,160,196,0.35)'; c.lineWidth = 1;
        for (var k = -70; k < 70; k += 10) { c.beginPath(); c.moveTo(Ly.px + k, Ly.py - 16); c.lineTo(Ly.px + k + 8, Ly.py - 24); c.stroke(); }
        // protractor
        var pr = Math.min(S.L * Ly.sc, 120);
        c.strokeStyle = 'rgba(147,160,196,0.25)'; c.beginPath(); c.arc(Ly.px, Ly.py, pr, 0, Math.PI); c.stroke();
        c.setLineDash([4, 5]); c.beginPath(); c.moveTo(Ly.px, Ly.py); c.lineTo(Ly.px, Ly.py + S.L * Ly.sc + r + 10); c.stroke(); c.setLineDash([]);
        for (var d = -90; d <= 90; d += 10) {
          var a = d * DEG, t1 = d % 30 === 0 ? 10 : 5;
          c.beginPath(); c.moveTo(Ly.px + Math.sin(a) * pr, Ly.py + Math.cos(a) * pr);
          c.lineTo(Ly.px + Math.sin(a) * (pr - t1), Ly.py + Math.cos(a) * (pr - t1)); c.stroke();
        }
        // amplitude marks
        c.strokeStyle = 'rgba(255,181,71,0.5)'; c.setLineDash([2, 4]);
        [-1, 1].forEach(function (sg) {
          var aa = sg * S.amp * DEG;
          c.beginPath(); c.moveTo(Ly.px, Ly.py); c.lineTo(Ly.px + Math.sin(aa) * S.L * Ly.sc, Ly.py + Math.cos(aa) * S.L * Ly.sc); c.stroke();
        });
        c.setLineDash([]);
        // angle arc
        c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.beginPath();
        var ar = Math.min(40, pr * 0.5);
        c.arc(Ly.px, Ly.py, ar, Math.PI / 2, Math.PI / 2 - S.th, S.th > 0); c.stroke();
        c.fillStyle = '#4fe0c6'; c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'left';
        c.fillText(OL.fmt(S.th / DEG, 1) + '°', Ly.px + 8, Ly.py + ar + 16);
        // string
        c.strokeStyle = '#c9d2f0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(Ly.px, Ly.py); c.lineTo(b.x, b.y); c.stroke();
        c.fillStyle = '#e6ecff'; c.beginPath(); c.arc(Ly.px, Ly.py, 4, 0, 7); c.fill();
        // bob
        var grd = c.createRadialGradient(b.x - r / 3, b.y - r / 3, 1, b.x, b.y, r);
        grd.addColorStop(0, '#ffe2a8'); grd.addColorStop(0.5, '#ffb547'); grd.addColorStop(1, '#8a5310');
        c.fillStyle = grd; c.beginPath(); c.arc(b.x, b.y, r, 0, 7); c.fill();
        if (S.dragging) { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.beginPath(); c.arc(b.x, b.y, r + 6, 0, 7); c.stroke(); }
        c.fillStyle = '#1a1206'; c.font = '600 10px system-ui, sans-serif'; c.textAlign = 'center';
        if (r > 13) c.fillText(OL.fmt(S.m, 1) + ' kg', b.x, b.y + 3);
        // length label
        c.fillStyle = 'rgba(230,236,255,0.7)'; c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'right';
        c.fillText('L = ' + OL.fmt(S.L) + ' m', w - 14, 22);
        c.fillText('g = ' + WORLDS[S.world].g + ' m/s² (' + WORLDS[S.world].label + ')', w - 14, 40);
        energyBars(c, h);
      }
      function energyBars(c, h) {
        var ke = KE(), pe = PE(), th = S.thermal, tot = Math.max(1e-9, S.E0, ke + pe + th);
        var x = 16, top = 30, bh = Math.min(170, h - 90), bw = 18, gap = 10;
        c.fillStyle = 'rgba(20,28,54,0.85)'; c.fillRect(x - 8, top - 22, 4 * (bw + gap) + 8, bh + 52);
        c.font = '600 11px system-ui, sans-serif'; c.textAlign = 'left'; c.fillStyle = '#93a0c4';
        c.fillText('Energy', x, top - 8);
        [['KE', ke, '#4fe0c6'], ['PE', pe, '#5b9bff'], ['Th', th, '#ff7a59'], ['Tot', ke + pe + th, '#e6ecff']].forEach(function (e, i) {
          var bx = x + i * (bw + gap), v = OL.clamp(e[1] / tot, 0, 1) * bh;
          c.fillStyle = 'rgba(147,160,196,0.12)'; c.fillRect(bx, top, bw, bh);
          c.fillStyle = e[2]; c.fillRect(bx, top + bh - v, bw, v);
          c.fillStyle = '#93a0c4'; c.textAlign = 'center'; c.font = '10px system-ui, sans-serif';
          c.fillText(e[0], bx + bw / 2, top + bh + 14);
          c.fillText(e[1] < 10 ? e[1].toFixed(2) : e[1].toFixed(1), bx + bw / 2, top + bh + 26);
        });
      }

      release(S.amp * DEG);
      draw();
    },

    destroy: function () {}
  });
})();

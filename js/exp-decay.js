/* OPEN LAB — Radioactive Decay (stochastic per-step decay, p = 1 − 2^(−Δt/T½)) */
(function () {
  'use strict';
  var OL = window.OpenLab;

  var ISO = {
    c14: { label: 'Carbon-14', sym: 'C-14', hl: 5730, unit: 'y', mode: 'β⁻', daughter: 'N-14', col: '#5be38b' },
    i131: { label: 'Iodine-131', sym: 'I-131', hl: 8.02, unit: 'd', mode: 'β⁻', daughter: 'Xe-131', col: '#b98bff' },
    u238: { label: 'Uranium-238', sym: 'U-238', hl: 4.468e9, unit: 'y', mode: 'α', daughter: 'Th-234', col: '#ffd84d' },
    custom: { label: 'Custom', sym: 'X', hl: 10, unit: 's', mode: 'β⁻', daughter: 'Y', col: '#4fe0c6' }
  };

  function fmtT(v) {
    if (v == null || !isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a === 0) return '0';
    if (a >= 1e5) { var e = v.toExponential(3).split('e'); return e[0] + '×10' + sup(+e[1]); }
    return a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2);
  }
  function sup(n) { var m = '⁰¹²³⁴⁵⁶⁷⁸⁹'; return (n < 0 ? '⁻' : '') + String(Math.abs(n)).split('').map(function (d) { return m[+d]; }).join(''); }

  OL.register({
    id: 'radioactive-decay',
    section: 'Modern Physics',
    title: 'Radioactive Decay',
    level: 'Intermediate',
    desc: 'Watch nuclei decay and measure half-life.',

    init: function (stage, ui) {
      var S = {
        iso: 'c14', customHL: 10, side: 20, nuc: [], flash: [], t: 0, steps: 0, perStep: 0.1,
        running: false, rate: 6, acc: 0, hist: [], measHL: null
      };
      function I() { var o = ISO[S.iso]; return S.iso === 'custom' ? { label: o.label, sym: o.sym, hl: S.customHL, unit: o.unit, mode: o.mode, daughter: o.daughter, col: o.col } : o; }
      function N0() { return S.side * S.side; }
      function dt() { return I().hl * S.perStep; }
      function remaining() { var n = 0; for (var i = 0; i < S.nuc.length; i++) if (!S.nuc[i]) n++; return n; }

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Press Play. Each step every undecayed nucleus has the same chance to decay.');

      ui.group('Run');
      var tr = ui.transport({
        playing: false,
        onPlay: function () { S.running = true; }, onPause: function () { S.running = false; },
        onReset: function () { reset(); }
      });
      ui.button('Single step', function () { stepOnce(); }, 'btn--accent', ui.row());
      ui.slider({ label: 'Speed', min: 1, max: 30, step: 1, value: 6, unit: 'steps/s', onInput: function (v) { S.rate = v; } });

      ui.group('Sample');
      ui.select({
        label: 'Isotope', value: 'c14',
        options: [
          { value: 'c14', label: 'Carbon-14 — T½ 5730 y' },
          { value: 'i131', label: 'Iodine-131 — T½ 8.02 d' },
          { value: 'u238', label: 'Uranium-238 — T½ 4.468×10⁹ y' },
          { value: 'custom', label: 'Custom' }
        ],
        onChange: function (v) { S.iso = v; sHL.setDisabled(v !== 'custom'); reset(); }
      });
      var sHL = ui.slider({ label: 'Custom half-life', min: 1, max: 100, step: 1, value: 10, unit: 's', onInput: function (v) { S.customHL = v; reset(); } });
      sHL.setDisabled(true);
      ui.select({
        label: 'Number of nuclei', value: '20',
        options: [{ value: '10', label: '100 (10 × 10)' }, { value: '20', label: '400 (20 × 20)' }, { value: '30', label: '900 (30 × 30)' }],
        onChange: function (v) { S.side = +v; reset(); }
      });
      ui.select({
        label: 'Time per step', value: '0.1',
        options: [{ value: '0.05', label: '0.05 half-lives' }, { value: '0.1', label: '0.1 half-lives' }, { value: '0.25', label: '0.25 half-lives' }, { value: '0.5', label: '0.5 half-lives' }],
        onChange: function (v) { S.perStep = +v; reset(); }
      });

      ui.group('Count');
      var R = ui.readouts([
        { key: 't', label: 'Elapsed', unit: 'y' },
        { key: 'n', label: 'Remaining', decimals: 0 },
        { key: 'd', label: 'Decayed', decimals: 0 },
        { key: 'e', label: 'Expected N₀·2^(−t/T½)', decimals: 1 },
        { key: 'hl', label: 'Half-life (measured)', unit: 'y' },
        { key: 'p', label: 'Decay chance / step', unit: '%', decimals: 2 }
      ]);
      ui.note('The graph shows the count (teal) and the theoretical curve (dashed). Dotted lines mark each half-life.');

      ui.group('Results');
      ui.table({
        filename: 'decay-results',
        columns: [
          { key: 'iso', label: 'Isotope' },
          { key: 'n0', label: 'N₀', decimals: 0 },
          { key: 't', label: 'Time' },
          { key: 'n', label: 'Remaining', decimals: 0 },
          { key: 'e', label: 'Expected', decimals: 1 },
          { key: 'hl', label: 'Measured T½' }
        ],
        record: function () {
          var i = I();
          return { iso: i.sym, n0: N0(), t: fmtT(S.t) + ' ' + i.unit, n: remaining(), e: expected(S.t), hl: S.measHL == null ? '—' : fmtT(S.measHL) + ' ' + i.unit };
        }
      });

      ui.learn({
        title: 'Radioactive decay and half-life',
        theory: [
          'Unstable nuclei decay at random. You can never say when one particular nucleus will decay, but every nucleus has the same chance of decaying in a given time. With many nuclei, that randomness averages out into a smooth, predictable curve.',
          { h: 'Half-life' },
          'The half-life T½ is the time for half of the remaining nuclei to decay. After one half-life ½ remain, after two ¼, after three ⅛, and so on.',
          { f: 'N(t) = N₀ · (½)^(t / T½) = N₀ · e^(−λt)' },
          { f: 'λ = ln 2 / T½      A = λ · N' },
          { ul: ['Carbon-14 (β⁻ → N-14): used for radiocarbon dating of once-living things.', 'Iodine-131 (β⁻ → Xe-131): used in medicine; it is gone within weeks.', 'Uranium-238 (α → Th-234): its half-life is about the age of the Earth.'] },
          'Small samples wander noticeably from the theory curve. Try 100 nuclei, then 900, and compare.'
        ],
        quiz: [
          { q: 'A sample starts with 800 nuclei. How many remain after three half-lives?', options: ['400', '200', '100', '0'], answer: 2, why: '800 → 400 → 200 → 100.' },
          { q: 'Heating a radioactive sample makes its half-life…', options: ['Shorter', 'Longer', 'Unchanged', 'Zero'], answer: 2, why: 'Decay is a nuclear process, unaffected by temperature or chemistry.' },
          { q: 'Why does the count not follow the curve exactly?', options: ['The equation is wrong', 'Decay is random', 'Nuclei interact', 'The clock is slow'], answer: 1, why: 'Each decay is a chance event; fluctuations shrink as N grows.' }
        ]
      });

      function expected(t) { return N0() * Math.pow(0.5, t / I().hl); }
      function reset() {
        S.nuc = new Uint8Array(N0()); S.flash = new Float32Array(N0());
        S.t = 0; S.steps = 0; S.acc = 0; S.measHL = null; S.hist = [[0, N0()]];
        S.running = false; tr.setPlaying(false); show(); draw();
      }
      function stepOnce() {
        var p = 1 - Math.pow(0.5, S.perStep), before = remaining();
        for (var i = 0; i < S.nuc.length; i++) if (!S.nuc[i] && Math.random() < p) { S.nuc[i] = 1; S.flash[i] = 1; }
        S.t += dt(); S.steps++;
        var after = remaining();
        if (S.measHL == null && after <= N0() / 2) {
          var t0 = S.t - dt(), f = (before - N0() / 2) / Math.max(1, before - after);
          S.measHL = t0 + f * dt();
        }
        S.hist.push([S.t, after]);
        if (after === 0) { S.running = false; tr.setPlaying(false); OL.toast('All nuclei have decayed'); }
        show();
      }
      function show() {
        var i = I(), n = remaining();
        R.t(fmtT(S.t), i.unit); R.n(n); R.d(N0() - n); R.e(expected(S.t));
        R.hl(S.measHL == null ? '—' : fmtT(S.measHL), i.unit); R.p((1 - Math.pow(0.5, S.perStep)) * 100);
      }

      ui.loop(function (d) {
        if (S.running) {
          S.acc += d * S.rate;
          while (S.acc >= 1 && S.running) { stepOnce(); S.acc -= 1; }
        }
        for (var k = 0; k < S.flash.length; k++) if (S.flash[k] > 0) S.flash[k] = Math.max(0, S.flash[k] - d * 2.5);
        draw();
      });

      /* Drawing */
      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h;
        c.fillStyle = '#0b1020'; c.fillRect(0, 0, w, h);
        if (!S.nuc.length) return;
        var wide = w > h * 1.25, pad = 16, gs, gx, gy, box;
        if (wide) { gs = Math.min(h - 2 * pad - 30, w * 0.45); gx = pad; gy = (h - gs) / 2 + 10; box = { x: gx + gs + 28, y: pad + 10, w: w - gx - gs - 28 - pad, h: h - 2 * pad - 10 }; }
        else { gs = Math.min(w - 2 * pad, h * 0.5); gx = (w - gs) / 2; gy = pad + 22; box = { x: pad, y: gy + gs + 16, w: w - 2 * pad, h: h - gy - gs - 16 - pad }; }
        drawGrid(c, gx, gy, gs);
        if (box.h > 60 && box.w > 120) drawGraph(c, box);
      }
      function drawGrid(c, gx, gy, gs) {
        var n = S.side, cell = gs / n, r = cell * 0.36, i = I();
        c.fillStyle = '#93a0c4'; c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'left';
        c.fillText(i.sym + ' (' + i.mode + ') → ' + i.daughter, gx, gy - 8);
        for (var k = 0; k < S.nuc.length; k++) {
          var x = gx + (k % n + 0.5) * cell, y = gy + (Math.floor(k / n) + 0.5) * cell;
          if (S.flash[k] > 0) {
            c.fillStyle = 'rgba(255,240,180,' + S.flash[k] * 0.8 + ')';
            c.beginPath(); c.arc(x, y, r * (1 + 1.6 * (1 - S.flash[k])), 0, 7); c.fill();
          }
          c.fillStyle = S.nuc[k] ? '#3a4366' : i.col;
          c.beginPath(); c.arc(x, y, S.nuc[k] ? r * 0.7 : r, 0, 7); c.fill();
        }
        c.fillStyle = i.col; c.beginPath(); c.arc(gx + 6, gy + gs + 16, 5, 0, 7); c.fill();
        c.fillStyle = '#93a0c4'; c.font = '11px system-ui, sans-serif'; c.fillText(i.sym + ' (parent)', gx + 16, gy + gs + 20);
        c.fillStyle = '#3a4366'; c.beginPath(); c.arc(gx + 120, gy + gs + 16, 4, 0, 7); c.fill();
        c.fillStyle = '#93a0c4'; c.fillText(i.daughter + ' (daughter)', gx + 130, gy + gs + 20);
      }
      function drawGraph(c, b) {
        var i = I(), L = 48, B = 26, n0 = N0(), tMax = Math.max(5 * i.hl, S.t * 1.05);
        var x0 = b.x + L, y0 = b.y + b.h - B, gw = b.w - L - 6, gh = b.h - B - 8;
        function X(t) { return x0 + t / tMax * gw; }
        function Y(n) { return y0 - n / n0 * gh; }
        c.fillStyle = '#070b17'; c.fillRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = 'rgba(147,160,196,0.3)'; c.lineWidth = 1; c.strokeRect(x0, y0 - gh, gw, gh);
        c.font = '10px ui-monospace, Menlo, monospace'; c.fillStyle = '#93a0c4';
        // half-life markers
        c.setLineDash([2, 4]);
        for (var k = 1; k * i.hl <= tMax; k++) {
          var xx = X(k * i.hl), yy = Y(n0 / Math.pow(2, k));
          c.strokeStyle = 'rgba(255,216,77,0.35)';
          c.beginPath(); c.moveTo(xx, y0); c.lineTo(xx, yy); c.lineTo(x0, yy); c.stroke();
          c.textAlign = 'center'; c.fillText(k + 'T½', xx, y0 + 12);
          if (k <= 3) { c.textAlign = 'right'; c.fillText(String(Math.round(n0 / Math.pow(2, k))), x0 - 4, yy + 3); }
        }
        c.setLineDash([]);
        c.textAlign = 'right'; c.fillText(String(n0), x0 - 4, y0 - gh + 3); c.fillText('0', x0 - 4, y0 + 3);
        c.textAlign = 'center'; c.fillText('time (' + i.unit + ')  ·  T½ = ' + fmtT(i.hl) + ' ' + i.unit, x0 + gw / 2, y0 + 23);
        // theory curve
        c.strokeStyle = '#ffd84d'; c.setLineDash([6, 4]); c.lineWidth = 1.5; c.beginPath();
        for (var p = 0; p <= 100; p++) { var t = tMax * p / 100; if (p) c.lineTo(X(t), Y(expected(t))); else c.moveTo(X(t), Y(expected(t))); }
        c.stroke(); c.setLineDash([]);
        // measured (stepped)
        c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.beginPath();
        S.hist.forEach(function (q, j) {
          if (!j) c.moveTo(X(q[0]), Y(q[1]));
          else { c.lineTo(X(q[0]), Y(S.hist[j - 1][1])); c.lineTo(X(q[0]), Y(q[1])); }
        });
        c.stroke();
        if (S.measHL != null) {
          c.fillStyle = '#4fe0c6'; c.beginPath(); c.arc(X(S.measHL), Y(n0 / 2), 4, 0, 7); c.fill();
        }
        c.textAlign = 'left'; c.fillStyle = '#93a0c4'; c.fillText('N remaining', x0 + 6, y0 - gh + 14);
      }

      reset();
    },

    destroy: function () {}
  });
})();

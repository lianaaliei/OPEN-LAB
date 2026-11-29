/* OPEN LAB — Blackbody Radiation: Planck curve, Wien peak, star colour */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var H = 6.62607e-34, C = 2.99792e8, K = 1.380649e-23, SIGMA = 5.670374e-8, WIEN = 2.897771955e-3;
  var PRESETS = [['Earth', 300], ['Oven', 500], ['Light bulb', 3000], ['Sun', 5778], ['Sirius', 9940]];
  var SAVE_COLS = ['#ffb547', '#ff6fae', '#5b9bff', '#5be38b'];

  function planck(lnm, T) { // W / (m² · sr · nm)
    var l = lnm * 1e-9, x = H * C / (l * K * T);
    if (x > 700) return 0;
    return 2 * H * C * C / Math.pow(l, 5) / (Math.exp(x) - 1) * 1e-9;
  }
  function starRGB(T) { // blackbody colour approximation, 1000–40000 K, darkened below 1000 K
    var t = Math.max(1000, T) / 100, r, g, b;
    r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
    g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
    b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    var f = T >= 1000 ? 1 : Math.max(0, (T - 500) / 500);
    return [r, g, b].map(function (v) { return Math.round(OL.clamp(v, 0, 255) * f); });
  }
  function wlRGB(l) {
    var r = 0, g = 0, b = 0;
    if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = (645 - l) / 65; } else r = 1;
    var f = l < 420 ? 0.3 + 0.7 * (l - 380) / 40 : l > 700 ? 0.3 + 0.7 * (750 - l) / 50 : 1;
    return [r, g, b].map(function (v) { return Math.round(255 * Math.pow(Math.max(0, v * f), 0.8)); });
  }
  function si(v, unit) {
    var p = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ']];
    for (var i = 0; i < p.length; i++) if (Math.abs(v) >= p[i][0] * 0.999) return (v / p[i][0]).toPrecision(3) + ' ' + p[i][1] + unit;
    return v.toExponential(2) + ' ' + unit;
  }
  function lamStr(nm) { return nm >= 2000 ? (nm / 1000).toFixed(2) + ' µm' : nm.toFixed(0) + ' nm'; }

  OL.register({
    id: 'blackbody',
    section: 'Modern Physics',
    title: 'Blackbody Radiation',
    level: 'Advanced',
    desc: 'Temperature, the Planck curve, Wien’s peak and the colour of hot objects.',

    init: function (stage, ui) {
      var S = { T: 5778, auto: true, band: true, saved: [], ymax: 1, xmax: 3000 };
      var cv = ui.canvas(function () { draw(); });

      ui.group('Temperature');
      var sT = ui.slider({ label: 'Temperature T', min: 300, max: 12000, step: 10, value: S.T, unit: 'K', onInput: function (v) { S.T = v; update(); } });
      var row = ui.row();
      PRESETS.forEach(function (p) { ui.button(p[0], function () { S.T = p[1]; sT.set(p[1]); update(); }, '', row); });
      ui.toggle({ label: 'Auto-scale axes to this curve', value: true, onChange: function (v) { S.auto = v; if (!v) { S.ymaxFix = S.ymax; S.xmaxFix = S.xmax; } update(); } });
      ui.toggle({ label: 'Show visible band', value: true, onChange: function (v) { S.band = v; draw(); } });

      ui.group('Compare curves');
      var row2 = ui.row();
      ui.button('Save curve', function () {
        if (S.saved.length >= 4) S.saved.shift();
        S.saved.push({ T: S.T, col: SAVE_COLS[S.saved.length % 4] }); OL.toast('Saved ' + S.T + ' K curve'); draw();
      }, 'btn--primary', row2);
      ui.button('Clear saved', function () { S.saved = []; draw(); }, '', row2);
      ui.note('Saved curves stay on the graph. Turn off auto-scale to compare their heights fairly.');

      ui.group('Measurements');
      var R = ui.readouts([
        { key: 'peak', label: 'Peak λ (Wien)', unit: '' }, { key: 'pw', label: 'Power σT⁴', unit: '' },
        { key: 'vis', label: 'Visible share', unit: '%', decimals: 1 }, { key: 'c', label: 'Looks', unit: '' }
      ]);

      ui.group('Results');
      ui.table({
        filename: 'blackbody-results',
        columns: [{ key: 'T', label: 'T', unit: 'K', decimals: 0 }, { key: 'lp', label: 'λ peak', unit: 'nm', decimals: 0 }, { key: 'lpT', label: 'λ·T', unit: 'mm·K', decimals: 3 }, { key: 'P', label: 'σT⁴', unit: 'W/m²', decimals: 0 }, { key: 'vis', label: 'Visible', unit: '%', decimals: 1 }],
        record: function () { var lp = WIEN / S.T * 1e9; return { T: S.T, lp: lp, lpT: lp * 1e-6 * S.T, P: SIGMA * Math.pow(S.T, 4), vis: visFrac() * 100 }; }
      });

      ui.learn({
        title: 'Blackbody radiation',
        theory: [
          'Every object glows because its particles jiggle. A perfect absorber and emitter, a blackbody, gives off a spectrum that depends only on its temperature: the Planck curve.',
          { f: 'B(λ,T) = (2hc² / λ⁵) · 1 / (e^(hc/λkT) − 1)' },
          { h: 'Wien’s law' },
          'Hotter objects peak at shorter wavelengths. That is why a heated poker goes from dull red to orange to white.',
          { f: 'λ_peak = 2.898 × 10⁻³ m·K / T' },
          { h: 'Stefan–Boltzmann law' },
          'The total power radiated from each square metre rises steeply with temperature: doubling T gives 16 times the power.',
          { f: 'P / A = σT⁴     (σ = 5.67 × 10⁻⁸ W/m²·K⁴)' },
          { ul: ['Earth (≈ 300 K) glows only in the infrared, near 10 µm.', 'A tungsten bulb (≈ 3000 K) puts most of its energy into infrared, which is why it feels hot.', 'The Sun (5778 K) peaks near 500 nm, right in the visible band.', 'Sirius (≈ 9940 K) peaks in the ultraviolet and looks blue-white.'] },
          'Explaining this curve led Max Planck in 1900 to the idea that energy comes in packets (quanta), the start of quantum physics.'
        ],
        quiz: [
          { q: 'Star A is 6000 K, star B is 3000 K. How does A’s peak wavelength compare?', options: ['Twice as long', 'Half as long', 'The same', 'Four times shorter'], answer: 1, why: 'λ_peak ∝ 1/T, so doubling T halves the peak wavelength.' },
          { q: 'Doubling an object’s temperature multiplies its emitted power by…', options: ['2', '4', '8', '16'], answer: 3, why: 'P ∝ T⁴ and 2⁴ = 16.' },
          { q: 'Why does a red star look red?', options: ['It is hotter than the Sun', 'It is cooler, so its curve peaks in red/infrared', 'It contains more iron', 'It is moving away fast'], answer: 1, why: 'Cooler blackbodies peak at longer wavelengths and emit relatively more red than blue.' }
        ]
      });

      function visFrac() {
        var s = 0; for (var l = 380; l < 750; l += 1) s += planck(l + 0.5, S.T);
        return s / (SIGMA * Math.pow(S.T, 4) / Math.PI);
      }
      function look() {
        var T = S.T;
        return T < 800 ? 'No visible glow' : T < 1300 ? 'Dull red' : T < 2500 ? 'Orange-red' : T < 4000 ? 'Yellow-orange' : T < 5300 ? 'Yellow-white' : T < 7000 ? 'White' : T < 9000 ? 'Blue-white' : 'Blue';
      }
      function update() {
        var lp = WIEN / S.T * 1e9;
        if (S.auto) { S.xmax = Math.min(60000, Math.max(2500, lp * 4.5)); S.ymax = planck(lp, S.T) * 1.12; }
        else { S.xmax = S.xmaxFix || S.xmax; S.ymax = S.ymaxFix || S.ymax; }
        R.peak(lamStr(lp)); R.pw(si(SIGMA * Math.pow(S.T, 4), 'W/m²')); R.vis(visFrac() * 100); R.c(look());
        draw();
      }

      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h, Lm = 64, Rm = 16, T0 = 34, B = 40;
        var pw = w - Lm - Rm, ph = h - T0 - B;
        function X(l) { return Lm + l / S.xmax * pw; }
        function Y(v) { return T0 + ph - v / S.ymax * ph; }
        c.fillStyle = '#070b18'; c.fillRect(0, 0, w, h);
        if (S.band && X(380) < Lm + pw) {
          for (var px = Math.floor(X(380)); px < Math.min(X(750), Lm + pw); px++) {
            var rgb = wlRGB(380 + (px - X(380)) / (X(750) - X(380)) * 370);
            c.fillStyle = 'rgba(' + rgb.join(',') + ',0.22)'; c.fillRect(px, T0, 1, ph);
            c.fillStyle = 'rgb(' + rgb.join(',') + ')'; c.fillRect(px, T0 + ph + 1, 1, 5);
          }
          c.fillStyle = '#93a0c4'; c.font = '10px system-ui, sans-serif'; c.textAlign = 'center';
          if (X(750) - X(380) > 26) c.fillText('visible', (X(380) + X(750)) / 2, T0 + 12);

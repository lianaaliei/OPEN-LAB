/* OPEN LAB — Double-Slit Interference (Young's experiment with single-slit envelope) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var YMAX = 0.02, CELL = 3; // screen view ±20 mm; wave-field pixel size

  function wlRGB(l) {
    var r = 0, g = 0, b = 0;
    if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = (645 - l) / 65; } else r = 1;
    var f = l < 420 ? 0.3 + 0.7 * (l - 380) / 40 : l > 700 ? 0.3 + 0.7 * (780 - l) / 80 : 1;
    return [r, g, b].map(function (v) { return Math.round(255 * Math.pow(v * f, 0.8)); });
  }

  OL.register({
    id: 'double-slit',
    section: 'Optics',
    title: 'Double-Slit Interference',
    level: 'Advanced',
    desc: 'Wavelength, slit spacing and fringe patterns.',

    init: function (stage, ui) {
      var S = { lam: 532, d: 0.25, a: 0.05, L: 1.5, t: 0, running: true, env: true, off: null };
      function rgb() { return wlRGB(S.lam); }
      function css(a) { var c = rgb(); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')'; }
      function inten(y) { // y in metres on the screen
        var s = y / Math.sqrt(y * y + S.L * S.L), lam = S.lam * 1e-9, b = Math.PI * S.a * 1e-3 * s / lam, ph = Math.PI * S.d * 1e-3 * s / lam;
        var sinc = Math.abs(b) < 1e-9 ? 1 : Math.sin(b) / b;
        return { I: Math.cos(ph) * Math.cos(ph) * sinc * sinc, env: sinc * sinc };
      }
      function dy() { return S.lam * 1e-9 * S.L / (S.d * 1e-3); }
      function wEnv() { return 2 * S.lam * 1e-9 * S.L / (S.a * 1e-3); }

      var cv = ui.canvas(function () { draw(); });

      ui.group('Run');
      ui.transport({ playing: true, playLabel: 'Animate', onPlay: function () { S.running = true; }, onPause: function () { S.running = false; }, onReset: function () { S.t = 0; draw(); } });

      ui.group('Light & slits');
      ui.slider({ label: 'Wavelength λ', min: 380, max: 750, step: 1, value: S.lam, unit: 'nm', onInput: function (v) { S.lam = v; update(); } });
      var sD = ui.slider({ label: 'Slit separation d', min: 0.05, max: 1, step: 0.01, value: S.d, decimals: 2, unit: 'mm', onInput: function (v) { S.d = v; if (S.a >= S.d) { S.a = Math.max(0.01, Math.round(S.d * 80) / 100); sA.set(S.a); } update(); } });
      var sA = ui.slider({ label: 'Slit width a', min: 0.01, max: 0.2, step: 0.005, value: S.a, decimals: 3, unit: 'mm', onInput: function (v) { S.a = v; if (S.a >= S.d) { S.d = Math.min(1, Math.round(S.a * 125) / 100); sD.set(S.d); } update(); } });
      ui.slider({ label: 'Screen distance L', min: 0.5, max: 3, step: 0.05, value: S.L, decimals: 2, unit: 'm', onInput: function (v) { S.L = v; update(); } });
      ui.toggle({ label: 'Show single-slit envelope', value: true, onChange: function (v) { S.env = v; update(); } });

      ui.group('Fringes');
      var R = ui.readouts([
        { key: 'dy', label: 'Fringe spacing λL/d', unit: 'mm', decimals: 2 },
        { key: 'w', label: 'Central envelope 2λL/a', unit: 'mm', decimals: 1 },
        { key: 'th', label: 'First bright angle', unit: '°', decimals: 3 },
        { key: 'n', label: 'Fringes in envelope', unit: '', decimals: 0 }
      ]);
      var gGroup = ui.group('Intensity on the screen');
      var box = OL.el('div', 'graph'); box.style.height = '150px'; gGroup.appendChild(box);
      var gc = ui.canvas(function () { drawGraph(); }, box);
      ui.note('The wavefront picture is schematic (wavelength enlarged millions of times). The screen and graph use the real sizes.');

      ui.group('Results');
      ui.table({
        filename: 'double-slit-results',
        columns: [
          { key: 'lam', label: 'λ', unit: 'nm', decimals: 0 }, { key: 'd', label: 'd', unit: 'mm' }, { key: 'a', label: 'a', unit: 'mm', decimals: 3 },
          { key: 'L', label: 'L', unit: 'm' }, { key: 'dy', label: 'Δy', unit: 'mm', decimals: 3 }, { key: 'w', label: 'Envelope', unit: 'mm', decimals: 2 }
        ],
        record: function () { return { lam: S.lam, d: S.d, a: S.a, L: S.L, dy: dy() * 1000, w: wEnv() * 1000 }; }
      });

      ui.learn({
        title: 'Young’s double slit',
        theory: [
          'Light passing through two narrow slits spreads out (diffracts) and the two sets of waves overlap. Where crests meet crests the light is bright; where crests meet troughs it cancels and is dark.',
          { f: 'Bright fringes: d·sin θ = m·λ     (m = 0, ±1, ±2 …)' },
          { f: 'Fringe spacing: Δy = λ·L / d' },
          { ul: ['Longer wavelength (red) → wider fringes than short wavelength (violet).', 'Slits closer together → wider fringes.', 'Moving the screen further away spreads the fringes out.'] },
          { h: 'Single-slit envelope' },
          'Each slit has a width a, so it makes its own diffraction pattern. This envelope sets how bright the fringes are and has its first zeros at sin θ = ±λ / a.',
          { f: 'I(θ) = cos²(π d sin θ / λ) · [sin β / β]²,   β = π a sin θ / λ' },
          'This experiment was the first strong evidence (1801) that light behaves as a wave.'
        ],
        quiz: [
          { q: 'λ = 600 nm, d = 0.3 mm, L = 2 m. The fringe spacing is…', options: ['0.4 mm', '4 mm', '0.04 mm', '40 mm'], answer: 1, why: 'Δy = 600e-9 × 2 / 0.3e-3 = 4e-3 m = 4 mm.' },
          { q: 'Switching from red to blue light makes the fringes…', options: ['Wider', 'Closer together', 'Disappear', 'Unchanged'], answer: 1, why: 'Blue has a shorter wavelength, and Δy ∝ λ.' },
          { q: 'A dark fringe forms where the path difference is…', options: ['A whole number of wavelengths', 'Half a wavelength (or 1½, 2½ …)', 'Zero', 'Equal to the slit width'], answer: 1, why: 'Crest meets trough, so the waves cancel.' }
        ]
      });

      function update() {
        var lam = S.lam * 1e-9, d = S.d * 1e-3;
        R.dy(dy() * 1000); R.w(wEnv() * 1000); R.th(Math.asin(Math.min(1, lam / d)) * 180 / Math.PI);
        R.n(2 * Math.ceil(S.d / S.a - 1e-9) - 1); // orders |m| < d/a fit inside the envelope
        drawGraph(); if (!S.running) draw();
      }

      ui.loop(function (dt) { if (S.running) { S.t += dt; draw(); } });


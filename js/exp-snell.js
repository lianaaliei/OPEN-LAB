/* OPEN LAB — Snell's Law & Refraction (Fresnel intensities, TIR, prism dispersion) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var DEG = Math.PI / 180;
  var MEDIA = {
    air: { label: 'Air', n: 1.000, col: 'rgba(91,155,255,0.03)' },
    water: { label: 'Water', n: 1.333, col: 'rgba(86,200,255,0.16)' },
    glass: { label: 'Glass', n: 1.50, col: 'rgba(160,230,220,0.18)' },
    diamond: { label: 'Diamond', n: 2.42, col: 'rgba(230,236,255,0.24)' },
    custom: { label: 'Custom n', n: null, col: 'rgba(185,139,255,0.18)' }
  };
  var PRISMS = { // Cauchy n(λ) = A + B/λ², λ in µm
    crown: { label: 'Crown glass', A: 1.5046, B: 0.00420 },
    flint: { label: 'Dense flint glass', A: 1.6200, B: 0.01300 },
    diamond: { label: 'Diamond', A: 2.3800, B: 0.01210 },
    water: { label: 'Water', A: 1.3199, B: 0.00310 }
  };

  function wlRGB(l) { // visible wavelength (nm) → css colour
    var r = 0, g = 0, b = 0;
    if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = (645 - l) / 65; } else r = 1;
    var f = l < 420 ? 0.3 + 0.7 * (l - 380) / 40 : l > 700 ? 0.3 + 0.7 * (780 - l) / 80 : 1;
    return 'rgb(' + [r, g, b].map(function (v) { return Math.round(255 * Math.pow(v * f, 0.8)); }).join(',') + ')';
  }
  function fresnel(n1, n2, ci, ct) {
    var rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), rp = (n2 * ci - n1 * ct) / (n2 * ci + n1 * ct);
    return (rs * rs + rp * rp) / 2;
  }

  OL.register({
    id: 'snell',
    section: 'Optics',
    title: 'Snell’s Law & Refraction',
    level: 'Beginner',
    desc: 'Bend light between media and find the critical angle.',

    init: function (stage, ui) {
      var S = { mode: 'refract', m1: 'air', m2: 'water', c1: 1.6, c2: 1.6, th: 40, prot: true, prism: 'flint', beam: 10, rot: 0, drag: false, res: null };
      function n1() { return S.m1 === 'custom' ? S.c1 : MEDIA[S.m1].n; }
      function n2() { return S.m2 === 'custom' ? S.c2 : MEDIA[S.m2].n; }

      var cv = ui.canvas(function () { draw(); });
      var banner = ui.banner();
      ui.hint('Drag the laser to change the angle of incidence.');

      ui.group('Mode');
      ui.select({ label: 'Experiment', value: 'refract', options: [{ value: 'refract', label: 'Refraction at a boundary' }, { value: 'prism', label: 'Prism with white light' }], onChange: function (v) { S.mode = v; draw(); } });

      ui.group('Boundary');
      var mOpts = Object.keys(MEDIA).map(function (k) { return { value: k, label: MEDIA[k].label + (MEDIA[k].n ? ' (n = ' + MEDIA[k].n + ')' : '') }; });
      ui.select({ label: 'Top medium (laser side)', value: S.m1, options: mOpts, onChange: function (v) { S.m1 = v; sc1.setDisabled(v !== 'custom'); draw(); } });
      var sc1 = ui.slider({ label: 'Custom n (top)', min: 1, max: 3, step: 0.01, value: S.c1, decimals: 2, onInput: function (v) { S.c1 = v; draw(); } });
      ui.select({ label: 'Bottom medium', value: S.m2, options: mOpts, onChange: function (v) { S.m2 = v; sc2.setDisabled(v !== 'custom'); draw(); } });
      var sc2 = ui.slider({ label: 'Custom n (bottom)', min: 1, max: 3, step: 0.01, value: S.c2, decimals: 2, onInput: function (v) { S.c2 = v; draw(); } });
      sc1.setDisabled(true); sc2.setDisabled(true);
      var sTh = ui.slider({ label: 'Angle of incidence θ₁', min: 0, max: 89, step: 0.5, value: S.th, decimals: 1, unit: '°', onInput: function (v) { S.th = v; draw(); } });
      ui.toggle({ label: 'Protractor', value: true, onChange: function (v) { S.prot = v; draw(); } });

      ui.group('Prism');
      ui.select({ label: 'Prism material', value: S.prism, options: Object.keys(PRISMS).map(function (k) { return { value: k, label: PRISMS[k].label }; }), onChange: function (v) { S.prism = v; draw(); } });
      ui.slider({ label: 'Beam angle', min: -25, max: 25, step: 0.5, value: S.beam, decimals: 1, unit: '°', onInput: function (v) { S.beam = v; draw(); } });
      ui.slider({ label: 'Prism rotation', min: -30, max: 30, step: 1, value: 0, unit: '°', onInput: function (v) { S.rot = v; draw(); } });

      ui.group('Measurements');
      var R = ui.readouts([
        { key: 'a', label: 'θ₁ / beam in', unit: '°', decimals: 1 },
        { key: 'b', label: 'θ₂ / deviation', unit: '°', decimals: 1 },
        { key: 'c', label: 'Critical angle', unit: '°', decimals: 1 },
        { key: 'r', label: 'Reflected', unit: '%', decimals: 1 }
      ]);
      var info = ui.note('');

      ui.group('Results');
      ui.table({
        filename: 'snell-results',
        columns: [
          { key: 'mode', label: 'Mode' }, { key: 'media', label: 'Media' }, { key: 'a', label: 'θ₁', unit: '°', decimals: 1 },
          { key: 'b', label: 'θ₂ / dev.', unit: '°', decimals: 1 }, { key: 'r', label: 'Reflected', unit: '%', decimals: 1 }, { key: 'note', label: 'Note' }
        ],
        record: function () { return S.res; }
      });

      ui.learn({
        title: 'Refraction and Snell’s law',
        theory: [
          'Light slows down in denser materials. The refractive index n says how much: n = c / v. When light crosses a boundary at an angle, the change of speed bends it.',
          { f: 'n₁ · sin θ₁ = n₂ · sin θ₂' },
          { ul: ['Angles are measured from the normal (the dashed line at 90° to the surface).', 'Into a higher n, light bends toward the normal; into a lower n, away from it.', 'Some light is always reflected. The Fresnel equations give how much — more at steep (grazing) angles.'] },
          { h: 'Total internal reflection' },
          'Going from high n to low n, there is a critical angle beyond which no light gets out: it is all reflected. Optical fibres and diamonds’ sparkle rely on this.',
          { f: 'sin θc = n₂ / n₁' },
          { h: 'Dispersion' },
          'n is slightly larger for violet than for red light, so a prism bends violet more and spreads white light into a spectrum.'
        ],
        quiz: [
          { q: 'Light passes from air into water at 30°. The refracted ray…', options: ['Bends toward the normal', 'Bends away from the normal', 'Goes straight on', 'Is totally reflected'], answer: 0, why: 'Water has the higher index, so θ₂ < θ₁.' },
          { q: 'Total internal reflection can happen when light goes…', options: ['From air into glass', 'From glass into air', 'From air into water', 'Any direction'], answer: 1, why: 'TIR needs light travelling into a lower index.' },
          { q: 'In a glass prism, which colour is bent the most?', options: ['Red', 'Yellow', 'Green', 'Violet'], answer: 3, why: 'Glass has a higher index for shorter wavelengths.' }
        ]
      });

      /* layout & interaction */
      function L() { var w = cv.w, h = cv.h; return { w: w, h: h, px: w / 2, py: h / 2, R: Math.hypot(w, h) }; }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) { if (S.mode !== 'refract') return; var p = ptr(e), Ly = L(); if (p.y < Ly.py - 10) { S.drag = true; cv.cv.setPointerCapture(e.pointerId); aim(p); } });
      cv.cv.addEventListener('pointermove', function (e) { if (S.drag) aim(ptr(e)); });
      function end() { S.drag = false; }
      cv.cv.addEventListener('pointerup', end); cv.cv.addEventListener('pointercancel', end);
      function aim(p) {
        var Ly = L(), a = Math.atan2(Math.abs(Ly.px - p.x), Math.max(1, Ly.py - p.y)) / DEG;
        S.th = Math.round(OL.clamp(a, 0, 89) * 2) / 2; sTh.set(S.th); draw();
      }

      /* drawing */
      function ray(c, x0, y0, x1, y1, col, I) {
        var a = Math.max(0.05, Math.min(1, I));
        c.globalAlpha = a * 0.35; c.strokeStyle = col; c.lineWidth = 9; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
        c.globalAlpha = a; c.lineWidth = 2.5; c.stroke(); c.globalAlpha = 1;
      }
      function bg(c, w, h) {
        var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0e1530'); g.addColorStop(1, '#0b1020');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
      }
      function draw() { banner.hide(); if (S.mode === 'prism') drawPrism(); else drawRefract(); }

      function drawRefract() {
        var c = cv.ctx, Ly = L(), w = Ly.w, h = Ly.h, P = { x: Ly.px, y: Ly.py }, a1 = n1(), a2 = n2();
        bg(c, w, h);
        c.fillStyle = MEDIA[S.m1].col; c.fillRect(0, 0, w, P.y); c.fillStyle = MEDIA[S.m2].col; c.fillRect(0, P.y, w, h - P.y);
        c.strokeStyle = 'rgba(230,236,255,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, P.y); c.lineTo(w, P.y); c.stroke();
        c.fillStyle = '#93a0c4'; c.font = '600 13px system-ui, sans-serif'; c.textAlign = 'left';
        c.fillText(MEDIA[S.m1].label + '  n₁ = ' + a1.toFixed(2), 14, 22); c.fillText(MEDIA[S.m2].label + '  n₂ = ' + a2.toFixed(2), 14, h - 14);
        c.setLineDash([6, 6]); c.strokeStyle = 'rgba(230,236,255,0.4)'; c.beginPath(); c.moveTo(P.x, 0); c.lineTo(P.x, h); c.stroke(); c.setLineDash([]);
        var pr = Math.min(w, h) * 0.32;
        if (S.prot) {
          c.strokeStyle = 'rgba(255,216,77,0.45)'; c.lineWidth = 1; c.beginPath(); c.arc(P.x, P.y, pr, 0, 7); c.stroke();
          c.fillStyle = 'rgba(255,216,77,0.8)'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
          for (var d = 0; d < 360; d += 5) {

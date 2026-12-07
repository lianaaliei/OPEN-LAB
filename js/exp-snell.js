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

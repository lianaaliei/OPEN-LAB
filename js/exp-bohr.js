/* OPEN LAB — Bohr Atom & Spectra (hydrogen, n = 1..6) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var HC = 1239.84, RY = 13.6, NMAX = 6, LMIN = 85, LMAX = 2000, TOL = 0.004;
  var SERIES = { 1: 'Lyman', 2: 'Balmer', 3: 'Paschen', 4: 'Brackett', 5: 'Pfund' };
  function En(n) { return -RY / (n * n); }
  function lamOf(a, b) { return HC / Math.abs(En(a) - En(b)); }
  function wlRGB(l) {
    if (l < 380) return [185, 139, 255];
    if (l > 780) return [255, 107, 107];
    var r = 0, g = 0, b = 0;
    if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = (645 - l) / 65; } else r = 1;
    var f = l < 420 ? 0.3 + 0.7 * (l - 380) / 40 : l > 700 ? 0.3 + 0.7 * (780 - l) / 80 : 1;
    return [r, g, b].map(function (v) { return Math.round(255 * Math.pow(v * f, 0.8)); });
  }
  function col(l, a) { var c = wlRGB(l); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')'; }
  var LINES = [];
  for (var lo = 1; lo < NMAX; lo++) for (var hi = lo + 1; hi <= NMAX; hi++) LINES.push({ lo: lo, hi: hi, lam: lamOf(lo, hi) });

  OL.register({
    id: 'bohr-atom',
    section: 'Modern Physics',
    title: 'Bohr Atom & Spectra',
    level: 'Advanced',
    desc: 'Fire photons at hydrogen, watch electrons jump and read the Lyman, Balmer and Paschen lines.',

    init: function (stage, ui) {
      var S = { mode: 'single', lam: 121.6, beam: false, rate: 4, acc: 0, n: 1, r: 1, ion: 0, life: 0, ang: 0, ph: [], trans: [], emit: {}, abs: {}, last: null, count: 0 };
      var cv = ui.canvas(function () { draw(); });

      ui.group('Photon gun');
      ui.select({ label: 'Light source', value: 'single', options: [{ value: 'single', label: 'Single wavelength' }, { value: 'white', label: 'White light (all wavelengths)' }],
        onChange: function (v) { S.mode = v; sl.setDisabled(v === 'white'); } });
      var sl = ui.slider({ label: 'Wavelength λ', min: 90, max: 1900, step: 0.1, value: S.lam, decimals: 1, unit: 'nm', onInput: function (v) { S.lam = v; info(); } });
      ui.select({ label: 'Tune to a line', value: '', options: [{ value: '', label: 'Choose…' }].concat(LINES.filter(function (l) { return l.lo <= 3; }).map(function (l) {
        return { value: l.lam.toFixed(1), label: SERIES[l.lo] + ' ' + l.lo + '↔' + l.hi + ' (' + l.lam.toFixed(1) + ' nm)' };
      })), onChange: function (v) { if (v) { S.lam = parseFloat(v); sl.set(S.lam); info(); } } });
      var row = ui.row();
      ui.button('Fire one photon', function () { fire(); }, 'btn--primary', row);
      ui.button('Reset atom', function () { reset(); }, '', row);
      ui.toggle({ label: 'Continuous beam', value: false, onChange: function (v) { S.beam = v; } });
      ui.slider({ label: 'Beam rate', min: 1, max: 15, step: 1, value: S.rate, unit: '/s', onInput: function (v) { S.rate = v; } });
      ui.note('Animation is about 100 million times slower than reality. In white light, resonant photons are boosted so you do not wait forever.');

/* OPEN LAB — Photoelectric Effect */
(function () {
  'use strict';
  var OL = window.OpenLab;

  var METALS = {
    sodium: { label: 'Sodium', phi: 2.28, color: '#d9d4c0' },
    calcium: { label: 'Calcium', phi: 2.87, color: '#cfd6dc' },
    magnesium: { label: 'Magnesium', phi: 3.7, color: '#c7cbd3' },
    zinc: { label: 'Zinc', phi: 4.3, color: '#a9b4c2' },
    copper: { label: 'Copper', phi: 4.7, color: '#d08a5a' },
    platinum: { label: 'Platinum', phi: 6.35, color: '#e4e4ea' }
  };
  var HC = 1239.84;          // eV·nm
  var H_EV = 4.135667e-15;   // eV·s
  var ISAT = 5;              // µA at 100 % intensity
  var K = 0.9;               // animation: gap-widths per second per √eV

  function wavelengthRGB(nm) {
    var r = 0, g = 0, b = 0;
    if (nm < 380) { r = 0.55; g = 0.25; b = 1; }
    else if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
    else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
    else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
    else { r = 1; }
    var f = nm < 380 ? 0.6 : nm < 420 ? 0.3 + 0.7 * (nm - 380) / 40 : nm > 700 ? Math.max(0.25, 0.3 + 0.7 * (780 - nm) / 80) : 1;
    return [Math.round(255 * r * f), Math.round(255 * g * f), Math.round(255 * b * f)];
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  OL.register({
    id: 'photoelectric',
    section: 'Modern Physics',
    title: 'Photoelectric Effect',
    level: 'Advanced',
    desc: 'Shine light on metals and measure electron energies.',

    init: function (stage, ui) {
      var S = { lam: 400, inten: 60, metal: 'sodium', V: 0, running: true, e: [], spawn: 0, photons: [], pspawn: 0 };

      function phys() {
        var E = HC / S.lam, phi = METALS[S.metal].phi, ke = E - phi;
        var o = { E: E, f: (E / H_EV), phi: phi, kemax: Math.max(0, ke), emits: ke > 0, lam0: HC / phi };
        o.I = currentAt(S.V, o);
        return o;
      }
      function currentAt(V, o) {
        if (!o.emits || S.inten <= 0) return 0;
        var frac = V >= 0 ? 1 : OL.clamp((o.kemax + V) / o.kemax, 0, 1);
        return ISAT * (S.inten / 100) * frac;
      }

      var cv = ui.canvas(function () { draw(); });

      ui.group('Run');
      ui.transport({ playing: true, onPlay: function () { S.running = true; }, onPause: function () { S.running = false; }, onReset: function () { S.e = []; S.photons = []; } });

      ui.group('Light source');
      ui.slider({
        label: 'Wavelength', min: 100, max: 850, step: 1, value: S.lam, unit: 'nm',
        format: function (v) { return v + (v < 380 ? ' (UV)' : v > 750 ? ' (IR)' : ''); },
        onInput: function (v) { S.lam = v; update(); }
      });
      ui.slider({ label: 'Intensity', min: 0, max: 100, step: 1, value: S.inten, unit: '%', onInput: function (v) { S.inten = v; update(); } });
      var swatch = ui.note('');

      ui.group('Target & circuit');
      ui.select({
        label: 'Metal', value: S.metal,
        options: Object.keys(METALS).map(function (k) { return { value: k, label: METALS[k].label + ' — φ = ' + METALS[k].phi + ' eV' }; }),
        onChange: function (v) { S.metal = v; update(); }
      });
      ui.slider({ label: 'Battery voltage', min: -8, max: 8, step: 0.05, value: 0, decimals: 2, unit: 'V', onInput: function (v) { S.V = v; update(); } });
      ui.note('Negative voltage makes the collecting plate repel electrons. Find the stopping voltage where the current just reaches zero.');

      ui.group('Measurements');
      var R = ui.readouts([
        { key: 'E', label: 'Photon energy', unit: 'eV', decimals: 2 },
        { key: 'f', label: 'Frequency', unit: '×10¹⁴ Hz', decimals: 2 },
        { key: 'ke', label: 'Max KE', unit: 'eV', decimals: 2 },
        { key: 'V0', label: 'Stopping voltage', unit: 'V', decimals: 2 },
        { key: 'I', label: 'Current', unit: 'µA', decimals: 3 },
        { key: 'l0', label: 'Threshold λ', unit: 'nm', decimals: 0 }
      ]);

      ui.group('Current vs voltage');
      var gIV = plotBox(140);
      ui.group('Max KE vs frequency');
      var gKF = plotBox(150);
      ui.note('Each line is one metal. Every line has the same slope: Planck’s constant h.');

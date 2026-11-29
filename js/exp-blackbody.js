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

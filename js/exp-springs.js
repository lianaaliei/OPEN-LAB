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

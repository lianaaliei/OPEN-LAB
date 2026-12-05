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

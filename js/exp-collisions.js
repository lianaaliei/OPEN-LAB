/* OPEN LAB — Collisions (1D & 2D, coefficient of restitution) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var WM = 10, H = 1 / 1000, ARROW = 0.6, VMAX = 6; // world width (m), step, arrow seconds, max speed
  var COLORS = ['#5b9bff', '#ffb547', '#ff6fae'];

  var PRESETS = {
    '1d-2': [[2.5, 0, 2.5, 0], [7.5, 0, -1, 0]],
    '1d-3': [[1.8, 0, 2.5, 0], [5, 0, 0, 0], [8.2, 0, -1, 0]],
    '2d-2': [[2, 0.4, 2.6, 0.5], [6, 0.9, 0, 0]],
    '2d-3': [[1.6, 0.25, 2.6, 0.6], [5.4, 0.85, 0, 0], [7.4, -1.6, -0.6, 1.4]]
  };

  OL.register({
    id: 'collisions',
    section: 'Mechanics',
    title: 'Collisions',
    level: 'Intermediate',
    desc: 'Elastic and inelastic collisions with momentum and energy meters.',

    init: function (stage, ui) {
      var S = { mode: '1d', n: 2, e: 1, mass: [1, 1, 2], setup: [], balls: [], t: 0, acc: 0, running: false, hits: 0, drag: null, before: null, trails: [] };

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Drag a ball to place it. Drag the tip of its arrow to set its velocity. Then press Play.');

      ui.group('Run');
      var tr = ui.transport({
        playing: false,
        onPlay: function () { if (S.t === 0) S.before = totals(S.setup); S.running = true; },
        onPause: function () { S.running = false; },
        onReset: function () { reset(); }
      });

      ui.group('Setup');
      ui.select({ label: 'Dimensions', value: '1d', options: [{ value: '1d', label: '1D — on a track' }, { value: '2d', label: '2D — on a table' }], onChange: function (v) { S.mode = v; preset(); } });
      ui.select({ label: 'Balls', value: '2', options: [{ value: '2', label: 'Two balls' }, { value: '3', label: 'Three balls' }], onChange: function (v) { S.n = +v; sM[2].setDisabled(S.n < 3); preset(); } });
      var sM = [0, 1, 2].map(function (i) {
        return ui.slider({ label: 'Mass ' + 'ABC'[i], min: 0.5, max: 5, step: 0.1, value: S.mass[i], decimals: 1, unit: 'kg', onInput: function (v) { S.mass[i] = v; reset(); } });
      });
      sM[2].setDisabled(true);
      ui.slider({ label: 'Elasticity e', min: 0, max: 1, step: 0.05, value: 1, decimals: 2, onInput: function (v) { S.e = v; reset(); } });
      ui.note('e = 1 is perfectly elastic (bouncy). e = 0 is perfectly inelastic: the balls stick together.');

      ui.group('System totals');
      var R = ui.readouts([
        { key: 'p0', label: 'Momentum before', unit: 'kg·m/s', decimals: 2 },
        { key: 'p1', label: 'Momentum now', unit: 'kg·m/s', decimals: 2 },
        { key: 'k0', label: 'KE before', unit: 'J', decimals: 2 },
        { key: 'k1', label: 'KE now', unit: 'J', decimals: 2 }
      ]);
      var vNote = ui.note('');

      ui.group('Results');
      ui.table({
        filename: 'collisions-results',
        columns: [
          { key: 'mode', label: 'Mode' }, { key: 'e', label: 'e' },
          { key: 'px0', label: 'pₓ before', unit: 'kg·m/s' }, { key: 'px1', label: 'pₓ after', unit: 'kg·m/s' },
          { key: 'py0', label: 'p_y before', unit: 'kg·m/s' }, { key: 'py1', label: 'p_y after', unit: 'kg·m/s' },
          { key: 'k0', label: 'KE before', unit: 'J' }, { key: 'k1', label: 'KE after', unit: 'J' }, { key: 'loss', label: 'KE lost', unit: '%', decimals: 1 }
        ],
        record: function () {
          if (!S.hits) { OL.toast('Play until the balls collide'); return null; }
          var b = S.before, a = totals(S.balls);
          return { mode: S.mode.toUpperCase() + ' · ' + S.n + ' balls', e: S.e, px0: b.px, px1: a.px, py0: b.py, py1: a.py, k0: b.ke, k1: a.ke, loss: b.ke > 0 ? (1 - a.ke / b.ke) * 100 : 0 };
        }
      });

      ui.learn({
        title: 'Momentum and collisions',
        theory: [
          'Momentum is mass times velocity. It is a vector, so direction matters: in 2D it has an x part and a y part.',
          { f: 'p = m·v' },
          { h: 'Conservation of momentum' },
          'When balls collide, the forces they exert on each other are equal and opposite (Newton’s third law). So the total momentum of the system is the same before and after, in every collision.',
          { f: 'm₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′' },
          { h: 'Kinetic energy' },
          { f: 'KE = ½·m·v²' },
          { ul: ['Elastic (e = 1): kinetic energy is also conserved.', 'Inelastic (0 < e < 1): some kinetic energy becomes heat, sound and deformation.', 'Perfectly inelastic (e = 0): the objects move off together and the most KE is lost.', 'e = (speed of separation) ÷ (speed of approach).'] }
        ],
        quiz: [
          { q: 'Which quantity is conserved in every collision (with no outside forces)?', options: ['Kinetic energy', 'Total momentum', 'Speed of each ball', 'Velocity of each ball'], answer: 1, why: 'Momentum is always conserved; KE only in elastic collisions.' },
          { q: 'A 2 kg ball at 3 m/s sticks to a resting 1 kg ball. Their speed afterwards is…', options: ['1 m/s', '2 m/s', '3 m/s', '1.5 m/s'], answer: 1, why: '6 kg·m/s ÷ 3 kg = 2 m/s.' },
          { q: 'Two equal masses collide head-on elastically; one was at rest. Afterwards…', options: ['They move together', 'The moving ball stops and the other moves off', 'Both bounce back', 'Both stop'], answer: 1, why: 'Equal masses in an elastic head-on collision swap velocities.' }
        ]
      });

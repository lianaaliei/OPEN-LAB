/* OPEN LAB — Reaction Rates: A + BC → AB + C with temperature, concentration and a catalyst */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var KT300 = 7200, EA = 3.0 * KT300, EA_CAT = 1.5 * KT300, DH = 1.2 * KT300; // simulation energy units
  var TYPES = { A: { r: 6, m: 1, c: '#5be38b' }, BC: { r: 9, m: 2 }, AB: { r: 9, m: 2 }, C: { r: 6, m: 1, c: '#ffb547' } };
  var COL_B = '#5b9bff';

  OL.register({
    id: 'reaction-rates',
    section: 'Chemistry',
    title: 'Reaction Rates',
    level: 'Intermediate',
    desc: 'A + BC → AB + C: temperature, concentration, catalysts and activation energy.',

    init: function (stage, ui) {
      var S = { running: true, T: 300, nA: 30, nBC: 30, cat: false, t: 0, p: [], done: 0, hits: 0, good: 0, recent: [], gT: 0, gn: 0, half: NaN, box: null };
      var cv = ui.canvas(function () { layout(); draw(); });

      ui.group('Run');
      ui.transport({ playing: true, onPlay: function () { S.running = true; }, onPause: function () { S.running = false; }, onReset: function () { seed(); } });

      ui.group('Conditions');
      ui.slider({ label: 'Temperature', min: 200, max: 700, step: 10, value: S.T, unit: 'K', onInput: function (v) { S.T = v; } });
      ui.slider({ label: 'A particles', min: 5, max: 60, step: 1, value: S.nA, onInput: function (v) { S.nA = v; seed(); } });
      ui.slider({ label: 'BC molecules', min: 5, max: 60, step: 1, value: S.nBC, onInput: function (v) { S.nBC = v; seed(); } });
      ui.toggle({ label: 'Add catalyst (lowers Eₐ)', value: false, onChange: function (v) { S.cat = v; } });
      ui.note('Changing particle numbers restarts the run. The box is held at constant temperature by a water bath.');

      ui.group('Rate');
      var R = ui.readouts([
        { key: 'rate', label: 'Rate (last 2 s)', unit: '/s', decimals: 1 }, { key: 'pct', label: 'A used up', unit: '%', decimals: 0 },
        { key: 'eff', label: 'Collisions that react', unit: '%', decimals: 1 }, { key: 'ea', label: 'Eₐ ÷ kT', unit: '', decimals: 2 },
        { key: 'half', label: 'Half-time t½', unit: 's', decimals: 1 }, { key: 't', label: 'Time', unit: 's', decimals: 1 }
      ]);
      var G = ui.graph({ title: 'Amount vs time: A (green), AB (purple)', series: [{ color: '#5be38b' }, { color: '#b98bff' }], xLabel: 't (s)', yLabel: 'count', height: 130, yMin: 10 });

      ui.group('Results');
      ui.table({
        filename: 'reaction-rate-results',
        columns: [{ key: 'T', label: 'T', unit: 'K', decimals: 0 }, { key: 'a', label: 'A₀' }, { key: 'bc', label: 'BC₀' }, { key: 'cat', label: 'Catalyst' }, { key: 't', label: 't', unit: 's', decimals: 1 }, { key: 'pct', label: 'Reacted', unit: '%', decimals: 0 }, { key: 'half', label: 't½', unit: 's', decimals: 1 }],
        record: function () { return { T: S.T, a: S.nA, bc: S.nBC, cat: S.cat ? 'yes' : 'no', t: S.t, pct: 100 * S.done / S.nA, half: isFinite(S.half) ? S.half : '—' }; }
      });

      ui.learn({
        title: 'What makes reactions faster?',
        theory: [
          'Particles react only when they collide, and only if the collision is energetic enough to break old bonds. That minimum energy is the activation energy, Eₐ.',
          { f: 'A + BC → AB + C' },
          { ul: ['Higher temperature: particles move faster, collide more often and, above all, more collisions beat Eₐ.', 'Higher concentration: more particles in the same space, so more collisions per second.', 'Catalyst: provides an easier pathway with a lower Eₐ. It speeds the reaction up without being used up.', 'Surface area (for solids) works like concentration: more exposed particles, more collisions.'] },
          { h: 'The Arrhenius idea' },
          'The fraction of collisions with enough energy grows exponentially with temperature:',
          { f: 'fraction ≈ e^(−Eₐ / kT)' },
          'A common rule of thumb: many reactions roughly double in rate for every 10 °C rise. The energy diagram shows the hill reactants must climb, and the lower dashed hill a catalyst offers.'
        ],
        quiz: [
          { q: 'Why does heating speed up a reaction the most?', options: ['Particles get bigger', 'A larger share of collisions exceed the activation energy', 'The products become more stable', 'Heat is a catalyst'], answer: 1, why: 'The high-energy tail of the speed distribution grows rapidly with temperature.' },
          { q: 'A catalyst works by…', options: ['Raising the temperature', 'Lowering the activation energy', 'Being used up in the reaction', 'Changing the products'], answer: 1, why: 'It offers a lower-energy pathway and is recovered unchanged.' },
          { q: 'Doubling the concentration of A (same T) will…', options: ['Have no effect', 'Increase the collision rate, so the reaction goes faster', 'Lower the activation energy', 'Stop the reaction'], answer: 1, why: 'More particles per volume means more collisions per second.' }
        ]
      });

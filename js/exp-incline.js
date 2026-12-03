/* OPEN LAB — Inclined Plane (static & kinetic friction, free-body diagram) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var G = 9.81, H = 1 / 1000, RL = 5, DEG = Math.PI / 180;
  var SURF = {
    ice: { label: 'Ice', us: 0.10, uk: 0.03, col: '#bfe9ff', top: '#e9f8ff' },
    wood: { label: 'Wood', us: 0.50, uk: 0.30, col: '#8a5a2b', top: '#c58b4f' },
    rubber: { label: 'Rubber', us: 0.90, uk: 0.70, col: '#2b2f3a', top: '#4a5060' }
  };

  OL.register({
    id: 'inclined-plane',
    section: 'Mechanics',
    title: 'Inclined Plane',
    level: 'Intermediate',
    desc: 'Forces, friction and acceleration on a ramp.',

    init: function (stage, ui) {
      var S = { th: 25, m: 10, surf: 'wood', F: 0, s: 2.5, v: 0, a: 0, f: 0, static: true, t: 0, acc: 0, running: false, comps: true, net: true, drag: false, hist: [], gTick: 0 };
      function sf() { return SURF[S.surf]; }

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Press Play to release the crate. Drag the crate to move it along the ramp.');

      ui.group('Run');
      var tr = ui.transport({
        playing: false,
        onPlay: function () { S.running = true; },
        onPause: function () { S.running = false; },
        onReset: function () { reset(); }
      });

      ui.group('Ramp & crate');
      ui.slider({ label: 'Angle θ', min: 0, max: 60, step: 1, value: S.th, unit: '°', onInput: function (v) { S.th = v; forces(); show(); } });
      ui.slider({ label: 'Mass', min: 1, max: 50, step: 1, value: S.m, unit: 'kg', onInput: function (v) { S.m = v; forces(); show(); } });
      ui.select({
        label: 'Surface', value: S.surf,
        options: Object.keys(SURF).map(function (k) { var o = SURF[k]; return { value: k, label: o.label + ' — μs ' + o.us.toFixed(2) + ', μk ' + o.uk.toFixed(2) }; }),
        onChange: function (v) { S.surf = v; forces(); show(); }
      });
      ui.slider({ label: 'Applied force (+ = up the ramp)', min: -300, max: 300, step: 5, value: 0, unit: 'N', onInput: function (v) { S.F = v; forces(); show(); } });
      ui.toggle({ label: 'Show weight components', value: true, onChange: function (v) { S.comps = v; } });
      ui.toggle({ label: 'Show net force', value: true, onChange: function (v) { S.net = v; } });

      ui.group('Forces & motion');
      var R = ui.readouts([
        { key: 'a', label: 'Acceleration', unit: 'm/s²', decimals: 2 },
        { key: 'v', label: 'Velocity', unit: 'm/s', decimals: 2 },
        { key: 'N', label: 'Normal force', unit: 'N', decimals: 1 },
        { key: 'f', label: 'Friction', unit: 'N', decimals: 1 },
        { key: 'net', label: 'Net force', unit: 'N', decimals: 1 },
        { key: 'crit', label: 'Slip angle tan⁻¹μs', unit: '°', decimals: 1 }
      ]);
      var state = ui.note('');

      ui.group('Velocity vs time');
      var graph = ui.graph({ series: [{ color: '#5b9bff' }], xLabel: 't (s)', yLabel: 'v (m/s)', height: 120, xMin: 3 });

      ui.group('Results');
      ui.table({
        filename: 'inclined-plane-results',
        columns: [
          { key: 'th', label: 'θ', unit: '°', decimals: 0 }, { key: 'm', label: 'Mass', unit: 'kg', decimals: 0 }, { key: 'surf', label: 'Surface' },
          { key: 'F', label: 'Applied', unit: 'N', decimals: 0 }, { key: 'f', label: 'Friction', unit: 'N', decimals: 1 },
          { key: 'a', label: 'a', unit: 'm/s²' }, { key: 'st', label: 'State' }
        ],
        record: function () { forces(); return { th: S.th, m: S.m, surf: sf().label, F: S.F, f: S.f, a: S.a, st: stateText() }; }
      });

      ui.learn({
        title: 'Forces on a slope',
        theory: [
          'Split the crate’s weight into two parts: one pulling it down the slope, and one pressing it into the slope. The normal force balances the part pressing in.',
          { f: 'Down the slope: m·g·sin θ     Into the slope: m·g·cos θ = N' },
          { h: 'Friction' },
          { ul: ['Static friction holds the crate still. It grows to match the push, up to a maximum of μs·N.', 'Once sliding, kinetic friction is constant: μk·N, always opposing the motion.', 'μk is usually smaller than μs, which is why things lurch when they start to slide.'] },
          { f: 'f_s ≤ μs·N     f_k = μk·N' },
          { h: 'Newton’s second law along the slope' },
          { f: 'a = (F_applied − m·g·sin θ ± f) / m' },
          'With no applied force, the crate starts to slide when tan θ > μs. Mass cancels out, so heavy and light crates slip at the same angle.'
        ],
        quiz: [
          { q: 'On a ramp, the normal force on a crate is…', options: ['m·g', 'm·g·sin θ', 'm·g·cos θ', 'm·g·tan θ'], answer: 2, why: 'The normal force balances the component of weight perpendicular to the surface.' },
          { q: 'A crate on wood (μs = 0.5) starts to slide at about…', options: ['15°', '27°', '45°', '60°'], answer: 1, why: 'tan θ = 0.5 gives θ ≈ 26.6°.' },
          { q: 'You double the crate’s mass. The angle at which it starts to slip…', options: ['Doubles', 'Halves', 'Stays the same', 'Becomes 90°'], answer: 2, why: 'Both the pull down the slope and the maximum friction double, so mass cancels.' }
        ]
      });

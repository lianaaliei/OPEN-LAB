/* OPEN LAB — Faraday's Law (magnet through coils, flux model Φ = Φ0 / (1 + (d/a)²)^1.5 ) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var PX_PER_M = 1000;      // 1 px = 1 mm
  var COIL_R = 0.045;       // coil radius (m)
  var PHI0 = 4e-4;          // peak flux per turn at 100% strength (Wb)
  var R_CIRCUIT = 5;        // ohms (coil + bulb)

  OL.register({
    id: 'faraday',
    section: 'Magnetism',
    title: 'Faraday’s Law',
    level: 'Intermediate',
    desc: 'Move a magnet through a coil and light a bulb with induced current.',

    init: function (stage, ui) {
      var S = {
        mx: 0, my: 0, flip: false, strength: 1, coils: 1, turns: [100, 50],
        auto: false, autoT: 0, drag: false, off: { x: 0, y: 0 }, placed: false,
        t: 0, phi: [0, 0], emf: [0, 0], emfS: [0, 0], peak: [0, 0], vx: 0, lastX: 0, hist: [], gTick: 0
      };
      var cv = ui.canvas(function (w) { if (!S.placed) { S.mx = w * 0.15; S.my = axisY(); S.placed = true; } S.skip = true; draw(); });
      S.mx = cv.w * 0.15; S.my = Math.round(cv.h * 0.42); S.lastX = S.mx; S.placed = true; S.skip = true;
      ui.hint('Drag the magnet in and out of the coil. Faster motion lights the bulb brighter.');

      ui.group('Magnet');
      ui.slider({ label: 'Strength', min: 10, max: 100, step: 1, value: 100, unit: '%', onInput: function (v) { S.strength = v / 100; } });
      var rM = ui.row();
      ui.button('⇄ Flip magnet', function () { S.flip = !S.flip; }, 'btn--accent', rM);
      var autoT = ui.toggle({ label: 'Auto-move magnet back and forth', value: false, onChange: function (v) { S.auto = v; S.autoT = 0; } });

      ui.group('Coils');
      ui.select({ label: 'Number of coils', value: '1', options: [{ value: '1', label: '1 coil' }, { value: '2', label: '2 coils' }], onChange: function (v) { S.coils = +v; S.emfS = [0, 0]; S.peak = [0, 0]; S.skip = true; } });
      var turnOpts = [25, 50, 100, 200, 400].map(function (n) { return { value: String(n), label: n + ' turns' }; });
      ui.select({ label: 'Coil A turns', value: '100', options: turnOpts, onChange: function (v) { S.turns[0] = +v; } });
      var selB = ui.select({ label: 'Coil B turns', value: '50', options: turnOpts, onChange: function (v) { S.turns[1] = +v; } });

      ui.group('Meters');
      var R = ui.readouts([
        { key: 'phiA', label: 'Flux Φ, coil A', unit: 'mWb', decimals: 2 },
        { key: 'emfA', label: 'EMF, coil A', unit: 'mV', decimals: 0 },
        { key: 'phiB', label: 'Flux Φ, coil B', unit: 'mWb', decimals: 2 },
        { key: 'emfB', label: 'EMF, coil B', unit: 'mV', decimals: 0 },
        { key: 'v', label: 'Magnet speed', unit: 'm/s', decimals: 2 },
        { key: 'pk', label: 'Peak EMF A', unit: 'mV', decimals: 0 }
      ]);
      ui.button('Reset peak', function () { S.peak = [0, 0]; }, '', ui.row());

      ui.group('Induced EMF vs time');
      var graph = ui.graph({ series: [{ color: '#ffb547', name: 'A' }, { color: '#56c8ff', name: 'B' }], xLabel: 't (s)', yLabel: 'EMF (mV)', height: 140, xMin: 8 });
      ui.note('Orange: coil A. Blue: coil B.');

      ui.group('Results');
      ui.table({
        filename: 'faraday-results',
        columns: [
          { key: 'N', label: 'Turns A' },
          { key: 's', label: 'Strength', unit: '%', decimals: 0 },
          { key: 'pk', label: 'Peak EMF A', unit: 'mV', decimals: 0 },
          { key: 'phi', label: 'Max Φ per turn', unit: 'mWb', decimals: 3 },
          { key: 'pol', label: 'N pole faces' }
        ],
        record: function () {
          if (S.peak[0] < 1) { OL.toast('Move the magnet through the coil first'); return null; }
          return { N: S.turns[0], s: S.strength * 100, pk: S.peak[0], phi: PHI0 * S.strength * 1000, pol: S.flip ? 'left' : 'right' };
        }
      });

      ui.learn({
        title: 'Electromagnetic induction',
        theory: [
          'Magnetic flux Φ measures how much magnetic field passes through a loop. When the flux through a coil changes, a voltage (EMF) is induced in the coil. If the circuit is complete, a current flows and the bulb lights.',
          { h: 'Faraday’s law' },
          { f: 'ε = −N · ΔΦ / Δt' },
          { f: 'Φ = B · A · cos θ' },
          { ul: ['More turns N gives a bigger EMF.', 'A stronger magnet or faster motion gives a bigger EMF.', 'A magnet that is held still, even inside the coil, induces nothing: the flux is not changing.'] },
          { h: 'Lenz’s law' },
          'The minus sign means the induced current flows so that its own field opposes the change in flux. Pushing the magnet in and pulling it out give EMFs of opposite sign, so the galvanometer swings both ways.',
          { f: 'I = ε / R' }
        ],
        quiz: [
          { q: 'A magnet rests motionless in the middle of a coil. The galvanometer reads…', options: ['Maximum', 'Zero', 'Half of maximum', 'It depends on the turns'], answer: 1, why: 'EMF depends on the rate of change of flux, which is zero.' },
          { q: 'Doubling the number of turns (same motion) makes the EMF…', options: ['Half', 'The same', 'Double', 'Four times'], answer: 2, why: 'ε = −N·ΔΦ/Δt is proportional to N.' },
          { q: 'Pulling the magnet out instead of pushing it in…', options: ['Reverses the current', 'Gives no current', 'Doubles the current', 'Has no effect on direction'], answer: 0, why: 'The flux now decreases instead of increasing, so the EMF changes sign (Lenz’s law).' }
        ]
      });

      /* Geometry */
      function axisY() { return Math.round(cv.h * 0.42); }
      function coilX(i) {
        if (S.coils === 1) return cv.w * 0.56;
        return i === 0 ? cv.w * 0.44 : cv.w * 0.74;
      }
      function flux(i) {
        var dx = (S.mx - coilX(i)) / PX_PER_M, dy = (S.my - axisY()) / PX_PER_M;
        var d2 = (dx * dx + 2.2 * dy * dy) / (COIL_R * COIL_R);
        return (S.flip ? -1 : 1) * PHI0 * S.strength / Math.pow(1 + d2, 1.5);
      }

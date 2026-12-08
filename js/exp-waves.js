/* OPEN LAB — Wave on a String (finite-difference wave equation with damping) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var N = 121, LEN = 120;           // beads, string length (cm) → dx = 1 cm
  var DX = LEN / (N - 1), H = 0.004; // physics step (s)

  OL.register({
    id: 'wave-string',
    section: 'Waves & Sound',
    title: 'Wave on a String',
    level: 'Beginner',
    desc: 'Amplitude, frequency, damping and standing waves.',

    init: function (stage, ui) {
      var S = {
        y: new Float64Array(N), yp: new Float64Array(N), mode: 'osc', end: 'fixed',
        f: 0.8, A: 6, damp: 0.1, tension: 0.5, t: 0, acc: 0, running: true, slow: false,
        pulse: -1, drag: false, dragY: 0, rulers: false, ref: false,
        timer: { on: false, t: 0 }, ruler: { x: 0, y: 0, vx: 0, vy: 0, d: null, off: null }
      };
      function c() { return 40 + S.tension * 160; } // wave speed cm/s (tension slider 0…1)

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Oscillator drives the left end. Try Manual and drag the wrench up and down.');

      /* Controls */
      ui.group('Run');
      var tr = ui.transport({
        playing: true, resetLabel: 'Restart',
        onPlay: function () { S.running = true; }, onPause: function () { S.running = false; },
        onReset: function () { restart(); }
      });
      ui.toggle({ label: 'Slow motion (¼ speed)', value: false, onChange: function (v) { S.slow = v; } });

      ui.group('Left end');
      var modeSel = ui.select({
        label: 'Driver', value: 'osc',
        options: [{ value: 'osc', label: 'Oscillator' }, { value: 'pulse', label: 'Pulse' }, { value: 'manual', label: 'Manual (drag)' }],
        onChange: function (v) { S.mode = v; S.pulse = -1; paintMode(); }
      });
      var bPulse = ui.button('Send pulse', function () { if (S.mode === 'pulse') { S.pulse = 0; if (!S.running) { S.running = true; tr.setPlaying(true); } } }, 'btn--accent', ui.row());
      var sF = ui.slider({ label: 'Frequency', min: 0.1, max: 3, step: 0.01, value: 0.8, decimals: 2, unit: 'Hz', onInput: function (v) { S.f = v; } });
      ui.slider({ label: 'Amplitude', min: 0.5, max: 15, step: 0.5, value: 6, decimals: 1, unit: 'cm', onInput: function (v) { S.A = v; } });
      function paintMode() {
        bPulse.disabled = S.mode !== 'pulse';
        sF.setDisabled(S.mode !== 'osc');
      }

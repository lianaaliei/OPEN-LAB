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

      ui.group('String');
      ui.slider({ label: 'Damping', min: 0, max: 2, step: 0.01, value: 0.1, decimals: 2, unit: '/s', onInput: function (v) { S.damp = v; } });
      ui.slider({ label: 'Tension', min: 0, max: 1, step: 0.01, value: 0.5, format: function (v) { return v < 0.25 ? 'Low' : v > 0.75 ? 'High' : 'Medium'; }, onInput: function (v) { S.tension = v; } });
      ui.select({
        label: 'Right end', value: 'fixed',
        options: [{ value: 'fixed', label: 'Fixed end (clamped)' }, { value: 'loose', label: 'Loose end (ring on a rod)' }, { value: 'none', label: 'No end (absorbing)' }],
        onChange: function (v) { S.end = v; }
      });

      ui.group('Measure');
      ui.toggle({ label: 'Rulers (drag to move)', value: false, onChange: function (v) { S.rulers = v; } });
      ui.toggle({ label: 'Reference line', value: false, onChange: function (v) { S.ref = v; } });
      var wr = ui.row();
      var bT = ui.button('Start timer', function () { S.timer.on = !S.timer.on; bT.textContent = S.timer.on ? 'Stop timer' : 'Start timer'; }, 'btn--accent', wr);
      ui.button('Zero', function () { S.timer.on = false; S.timer.t = 0; bT.textContent = 'Start timer'; }, '', wr);
      var R = ui.readouts([
        { key: 'timer', label: 'Timer', unit: 's', decimals: 2 },
        { key: 'v', label: 'Wave speed', unit: 'cm/s', decimals: 1 },
        { key: 'lam', label: 'Wavelength λ = v/f', unit: 'cm', decimals: 1 },
        { key: 'T', label: 'Period 1/f', unit: 's', decimals: 2 },
        { key: 'f1', label: 'Fundamental f₁', unit: 'Hz', decimals: 3 },
        { key: 'n', label: 'Nearest harmonic', unit: '', decimals: 0 }
      ]);
      ui.note('Standing waves: with both ends fixed, resonance happens at fₙ = n·v / 2L. Set the frequency to a harmonic, lower the damping and wait.');
      ui.button('Snap to nearest harmonic', function () {
        var f1 = fund(), n = Math.max(1, Math.round(S.f / f1));
        S.f = Math.min(3, n * f1); sF.set(S.f);
      }, '', ui.row());

      ui.group('Results');
      ui.table({
        filename: 'wave-results',
        columns: [
          { key: 'mode', label: 'Driver' },
          { key: 'f', label: 'f', unit: 'Hz', decimals: 2 },
          { key: 'A', label: 'Amplitude', unit: 'cm', decimals: 1 },
          { key: 'v', label: 'Speed', unit: 'cm/s', decimals: 1 },
          { key: 'lam', label: 'λ', unit: 'cm', decimals: 1 },
          { key: 'end', label: 'Right end' },
          { key: 'timer', label: 'Timer', unit: 's', decimals: 2 }
        ],
        record: function () {
          return { mode: modeSel.get(), f: S.mode === 'osc' ? S.f : null, A: S.A, v: c(), lam: S.mode === 'osc' ? c() / S.f : null, end: S.end, timer: S.timer.t };
        }
      });

      ui.learn({
        title: 'Waves on a string',
        theory: [
          'A wave carries energy along the string while each bit of string only moves up and down. The speed of the wave depends on the string, not on how you shake it.',
          { h: 'Key equations' },
          { f: 'v = f · λ' },
          { f: 'v = √(T / μ)   (T tension, μ mass per metre)' },
          { ul: ['Raising the frequency shortens the wavelength; the speed stays the same.', 'Raising the tension makes waves travel faster.', 'Amplitude sets how much energy the wave carries, not its speed.'] },
          { h: 'Reflections and standing waves' },
          'At a fixed end a pulse reflects upside down. At a loose end it reflects the same way up. When reflected waves overlap with new ones at just the right frequency, they form a standing wave with nodes that never move.',
          { f: 'fₙ = n · v / (2L)    n = 1, 2, 3…' }
        ],
        quiz: [
          { q: 'You double the frequency of the oscillator. The wavelength…', options: ['Doubles', 'Halves', 'Stays the same', 'Quadruples'], answer: 1, why: 'v = fλ and v is set by the string, so λ halves.' },
          { q: 'A pulse hits a fixed (clamped) end. The reflected pulse is…', options: ['Upside down', 'The same way up', 'Absorbed', 'Twice as tall'], answer: 0, why: 'The clamp pulls back on the string, inverting the pulse.' },
          { q: 'Increasing the tension in the string makes waves…', options: ['Slower', 'Faster', 'Taller', 'Shorter-lived'], answer: 1, why: 'v = √(T/μ): more tension, faster waves.' }
        ]
      });

      function fund() { return c() / (2 * LEN); }
      function restart() {
        S.y.fill(0); S.yp.fill(0); S.t = 0; S.pulse = -1; S.acc = 0;
        S.running = true; tr.setPlaying(true);
      }

      /* Physics: explicit leapfrog y(t+h) = 2y − y_prev + (c h/dx)² Δy − damping */
      function driver(t) {
        if (S.mode === 'osc') return S.A * Math.sin(2 * Math.PI * S.f * t);
        if (S.mode === 'pulse') {
          if (S.pulse < 0) return 0;
          var w = 0.5, u = S.pulse; // half-sine pulse 0.5 s wide
          return u < w ? S.A * Math.sin(Math.PI * u / w) : 0;
        }
        return S.dragY;
      }
      function step() {
        var y = S.y, yp = S.yp, cc = c(), r2 = Math.pow(cc * H / DX, 2), g = S.damp * H, ny = new Float64Array(N), i;
        for (i = 1; i < N - 1; i++) {
          ny[i] = (2 * y[i] - (1 - g) * yp[i] + r2 * (y[i + 1] - 2 * y[i] + y[i - 1])) / (1 + g);
        }
        S.t += H; if (S.pulse >= 0) S.pulse += H;
        ny[0] = driver(S.t);
        if (S.end === 'fixed') ny[N - 1] = 0;
        else if (S.end === 'loose') ny[N - 1] = ny[N - 2];
        else { var k = (cc * H - DX) / (cc * H + DX); ny[N - 1] = y[N - 2] + k * (ny[N - 2] - y[N - 1]); }
        S.yp = y; S.y = ny;
      }

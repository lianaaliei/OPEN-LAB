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

      ui.loop(function (dt) {
        var sp = S.slow ? 0.25 : 1;
        if (S.timer.on && S.running) S.timer.t += dt * sp;
        if (S.running) {
          S.acc += dt * sp;
          var n = 0;
          while (S.acc >= H && n < 100) { step(); S.acc -= H; n++; }
        }
        var f1 = fund();
        R.timer(S.timer.t); R.v(c());
        R.lam(S.mode === 'osc' ? c() / S.f : '—'); R.T(S.mode === 'osc' ? 1 / S.f : '—');
        R.f1(f1); R.n(S.mode === 'osc' ? String(Math.max(1, Math.round(S.f / f1))) + (Math.abs(S.f / f1 - Math.round(S.f / f1)) < 0.03 ? ' ✓' : '') : '—');
        draw();
      });

      /* Layout & interaction */
      function layout() {
        var x0 = 70, x1 = cv.w - 50, cy = cv.h * 0.45;
        return { x0: x0, x1: x1, cy: cy, sx: (x1 - x0) / LEN, sy: Math.min(cv.h * 0.3 / 15, (x1 - x0) / LEN * 1.2) };
      }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), L = layout();
        if (S.rulers) {
          var hx = L.x0 + S.ruler.x, hy = L.cy + 80 + S.ruler.y, vx = L.x0 - 40 + S.ruler.vx, vy = L.cy - 15 * L.sy + S.ruler.vy;
          if (p.x > hx && p.x < hx + 50 * L.sx && Math.abs(p.y - hy - 12) < 14) { S.ruler.d = 'h'; S.ruler.off = { x: S.ruler.x - p.x, y: S.ruler.y - p.y }; }
          else if (Math.abs(p.x - vx - 12) < 14 && p.y > vy && p.y < vy + 30 * L.sy) { S.ruler.d = 'v'; S.ruler.off = { x: S.ruler.vx - p.x, y: S.ruler.vy - p.y }; }
          if (S.ruler.d) { cv.cv.setPointerCapture(e.pointerId); return; }
        }
        if (S.mode === 'manual' && Math.abs(p.x - L.x0) < 40) {
          S.drag = true; cv.cv.setPointerCapture(e.pointerId); move(p);
        }
      });
      function move(p) { var L = layout(); S.dragY = OL.clamp(-(p.y - L.cy) / L.sy, -15, 15); }
      cv.cv.addEventListener('pointermove', function (e) {
        var p = ptr(e);
        if (S.ruler.d === 'h') { S.ruler.x = p.x + S.ruler.off.x; S.ruler.y = p.y + S.ruler.off.y; }
        else if (S.ruler.d === 'v') { S.ruler.vx = p.x + S.ruler.off.x; S.ruler.vy = p.y + S.ruler.off.y; }
        else if (S.drag) move(p);
      });
      function end() { S.drag = false; S.ruler.d = null; }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);

      /* Drawing */
      function draw() {
        var g = cv.ctx, w = cv.w, h = cv.h, L = layout(), i;
        var bg = g.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0e1530'); bg.addColorStop(1, '#0b1020');
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        // table
        g.fillStyle = '#1a2246'; g.fillRect(0, h * 0.82, w, h * 0.18);
        // reference line
        if (S.ref) { g.strokeStyle = 'rgba(79,224,198,0.5)'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(L.x0, L.cy); g.lineTo(L.x1, L.cy); g.stroke(); g.setLineDash([]); }
        // node markers for standing waves
        if (S.mode === 'osc' && S.end === 'fixed') {
          var n = S.f / fund(), near = Math.round(n);
          if (near >= 1 && Math.abs(n - near) < 0.03) {
            g.fillStyle = 'rgba(255,216,77,0.7)'; g.font = '11px system-ui, sans-serif'; g.textAlign = 'center';
            for (i = 0; i <= near; i++) { var nx = L.x0 + i * (L.x1 - L.x0) / near; g.beginPath(); g.arc(nx, L.cy + 15 * L.sy + 10, 3, 0, 7); g.fill(); }
            g.fillText('Harmonic n = ' + near + ' (nodes marked)', (L.x0 + L.x1) / 2, L.cy + 15 * L.sy + 28);
          }
        }
        // driver
        var y0 = L.cy - S.y[0] * L.sy;
        g.fillStyle = '#2a3560'; g.fillRect(L.x0 - 56, L.cy - 15 * L.sy - 10, 30, 30 * L.sy + 20);
        g.fillStyle = S.mode === 'manual' ? (S.drag ? '#4fe0c6' : '#ffb547') : '#8d9bd0';
        g.fillRect(L.x0 - 40, y0 - 8, 40, 16);
        if (S.mode === 'manual') { g.beginPath(); g.arc(L.x0 - 40, y0, 10, 0, 7); g.fill(); }
        if (S.mode === 'osc') {
          g.fillStyle = '#93a0c4'; g.font = '10px system-ui, sans-serif'; g.textAlign = 'center';
          g.fillText(OL.fmt(S.f, 2) + ' Hz', L.x0 - 41, L.cy + 15 * L.sy + 26);
        }
        // right end
        var ye = L.cy - S.y[N - 1] * L.sy;
        if (S.end === 'fixed') { g.fillStyle = '#5a6584'; g.fillRect(L.x1, L.cy - 14, 18, 28); }
        else if (S.end === 'loose') {
          g.fillStyle = '#5a6584'; g.fillRect(L.x1 + 8, L.cy - 15 * L.sy - 10, 6, 30 * L.sy + 20);
          g.strokeStyle = '#ffd84d'; g.lineWidth = 3; g.beginPath(); g.ellipse(L.x1 + 11, ye, 9, 5, 0, 0, 7); g.stroke();
        } else {
          g.fillStyle = 'rgba(147,160,196,0.25)'; g.fillRect(L.x1, 0, w - L.x1, h * 0.82);
          g.fillStyle = '#93a0c4'; g.font = '10px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('→ ∞', L.x1 + 22, L.cy - 20);
        }
        // string beads
        g.strokeStyle = '#c9d2f0'; g.lineWidth = 1.5; g.beginPath();
        for (i = 0; i < N; i++) { var px = L.x0 + i * DX * L.sx, py = L.cy - S.y[i] * L.sy; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
        g.stroke();
        for (i = 0; i < N; i += 2) {
          g.fillStyle = i % 10 === 0 ? '#56c8ff' : '#e8445a';
          g.beginPath(); g.arc(L.x0 + i * DX * L.sx, L.cy - S.y[i] * L.sy, 3, 0, 7); g.fill();
        }
        if (S.rulers) drawRulers(g, L);
        if (S.timer.on || S.timer.t > 0) {
          g.fillStyle = '#e6ecff'; g.font = '600 14px ui-monospace, Menlo, monospace'; g.textAlign = 'right';
          g.fillText('⏱ ' + OL.fmt(S.timer.t, 2) + ' s', w - 16, 24);
        }
      }
      function drawRulers(g, L) {
        var hx = L.x0 + S.ruler.x, hy = L.cy + 80 + S.ruler.y, len = 50 * L.sx, k;
        g.fillStyle = 'rgba(255,216,77,0.85)'; g.fillRect(hx, hy, len, 24);
        g.fillStyle = '#1a1206'; g.font = '9px system-ui, sans-serif'; g.textAlign = 'center';
        for (k = 0; k <= 50; k++) {
          var tx = hx + k * L.sx, tl = k % 10 === 0 ? 10 : k % 5 === 0 ? 7 : 4;
          g.fillRect(tx, hy, 1, tl); if (k % 10 === 0) g.fillText(k, tx, hy + 20);
        }
        var vx = L.x0 - 40 + S.ruler.vx, vy = L.cy - 15 * L.sy + S.ruler.vy, vl = 30 * L.sy;
        g.fillStyle = 'rgba(255,216,77,0.85)'; g.fillRect(vx, vy, 24, vl);
        g.fillStyle = '#1a1206'; g.textAlign = 'left';
        for (k = 0; k <= 30; k++) {
          var ty = vy + k * L.sy, tw = k % 10 === 0 ? 10 : k % 5 === 0 ? 7 : 4;
          g.fillRect(vx, ty, tw, 1); if (k % 10 === 0) g.fillText(k, vx + 12, ty + 3);
        }
        g.fillStyle = '#93a0c4'; g.fillText('cm', hx + len + 4, hy + 14);
      }

      paintMode();
    },

    destroy: function () {}
  });
})();

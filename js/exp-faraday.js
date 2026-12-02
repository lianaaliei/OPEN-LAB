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

      /* Interaction */
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e);
        if (Math.abs(p.x - S.mx) < 80 && Math.abs(p.y - S.my) < 28) {
          S.drag = true; S.off.x = S.mx - p.x; S.off.y = S.my - p.y;
          if (S.auto) { S.auto = false; autoT.set(false); }
          cv.cv.setPointerCapture(e.pointerId);
        }
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return;
        var p = ptr(e);
        S.mx = OL.clamp(p.x + S.off.x, 40, cv.w - 40);
        S.my = OL.clamp(p.y + S.off.y, 40, cv.h * 0.75);
        if (Math.abs(S.my - axisY()) < 10) S.my = axisY(); // snap to axis
      });
      function end() { S.drag = false; }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);

      /* Loop */
      ui.loop(function (dt) {
        if (dt <= 0) { draw(); return; }
        S.t += dt;
        if (S.auto) {
          S.autoT += dt;
          var lo = 70, hi = cv.w - 70;
          S.mx = (lo + hi) / 2 - Math.cos(S.autoT * 1.6) * (hi - lo) / 2; S.my = axisY();
        }
        if (S.skip) { S.skip = false; S.lastX = S.mx; S.phi = [flux(0), flux(1)]; }
        S.vx = 0.8 * S.vx + 0.2 * ((S.mx - S.lastX) / PX_PER_M / dt);
        S.lastX = S.mx;
        for (var i = 0; i < 2; i++) {
          var ph = flux(i), raw = i < S.coils ? -S.turns[i] * (ph - S.phi[i]) / dt : 0;
          S.phi[i] = ph;
          S.emfS[i] += (raw - S.emfS[i]) * Math.min(1, dt / 0.04);
          S.emf[i] = S.emfS[i];
          S.peak[i] = Math.max(S.peak[i], Math.abs(S.emf[i]) * 1000);
        }
        S.hist.push([S.t, S.emf[0] * 1000, S.emf[1] * 1000]);
        while (S.hist.length && S.hist[0][0] < S.t - 8) S.hist.shift();
        if (++S.gTick % 3 === 0) {
          graph.clear();
          var t0 = Math.max(0, S.t - 8);
          S.hist.forEach(function (p) { graph.add(0, p[0] - t0, p[1]); if (S.coils > 1) graph.add(1, p[0] - t0, p[2]); });
          graph.draw();
        }
        R.phiA(S.phi[0] * S.turns[0] * 1000); R.emfA(S.emf[0] * 1000);
        R.phiB(S.coils > 1 ? S.phi[1] * S.turns[1] * 1000 : '—'); R.emfB(S.coils > 1 ? S.emf[1] * 1000 : '—');
        R.v(Math.abs(S.vx)); R.pk(S.peak[0]);
        selB.el.style.opacity = S.coils > 1 ? 1 : 0.45;
        draw();
      });

      /* Drawing */
      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h, ay = axisY(), i;
        var bg = c.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0e1530'); bg.addColorStop(1, '#0b1020');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(147,160,196,0.18)'; c.setLineDash([4, 6]);
        c.beginPath(); c.moveTo(0, ay); c.lineTo(w, ay); c.stroke(); c.setLineDash([]);
        for (i = 0; i < S.coils; i++) drawCoil(c, i, true);
        drawMagnet(c);
        for (i = 0; i < S.coils; i++) { drawCoil(c, i, false); drawCircuit(c, i); }
      }
      function coilDims(i) {
        var n = S.turns[i], loops = Math.round(4 + Math.sqrt(n) * 0.9), rr = COIL_R * PX_PER_M;
        return { x: coilX(i), loops: loops, rx: 12, ry: rr, len: loops * 7 };
      }
      function drawCoil(c, i, back) {
        var d = coilDims(i), ay = axisY(), x0 = d.x - d.len / 2, col = i ? '#56c8ff' : '#ffb547';
        c.lineWidth = 3.5; c.strokeStyle = back ? 'rgba(160,100,40,0.55)' : '#d88a2c';
        if (i) c.strokeStyle = back ? 'rgba(40,110,150,0.55)' : '#3fa7d8';
        for (var k = 0; k < d.loops; k++) {
          var cx = x0 + k * 7 + 3.5;
          c.beginPath(); c.ellipse(cx, ay, d.rx, d.ry, 0, back ? -Math.PI / 2 : Math.PI / 2, back ? Math.PI / 2 : Math.PI * 1.5); c.stroke();
        }
        if (!back) {
          c.fillStyle = col; c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillText('Coil ' + (i ? 'B' : 'A') + ' · ' + S.turns[i] + ' turns', d.x, ay - d.ry - 14);
        }
      }
      function drawMagnet(c) {
        var L = 120, W = 30, x = S.mx - L / 2, y = S.my - W / 2, nRight = !S.flip;
        c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 12;
        c.fillStyle = nRight ? '#3f7bff' : '#e8445a'; c.fillRect(x, y, L / 2, W);
        c.fillStyle = nRight ? '#e8445a' : '#3f7bff'; c.fillRect(x + L / 2, y, L / 2, W);
        c.restore();
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x, y, L, 5);
        c.fillStyle = '#fff'; c.font = '700 16px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText(nRight ? 'S' : 'N', x + L / 4, S.my + 6); c.fillText(nRight ? 'N' : 'S', x + 3 * L / 4, S.my + 6);
        if (S.drag) { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.strokeRect(x - 4, y - 4, L + 8, W + 8); }
      }
      function drawCircuit(c, i) {
        var d = coilDims(i), ay = axisY(), top = ay + d.ry + 18, gy = Math.min(cv.h - 60, top + 70);
        var emf = S.emf[i], I = emf / R_CIRCUIT, x0 = d.x - d.len / 2, x1 = d.x + d.len / 2;
        // leads
        c.strokeStyle = '#c9d2f0'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x0 + 3, ay + d.ry); c.lineTo(x0 + 3, gy); c.lineTo(d.x - 36, gy);
        c.moveTo(x1 - 3, ay + d.ry); c.lineTo(x1 - 3, gy); c.lineTo(d.x + 36, gy); c.stroke();
        // bulb (left) brightness ∝ power
        var bx = d.x - 52, by = gy - 26, glow = OL.clamp(Math.abs(emf) / 0.35, 0, 1);
        if (glow > 0.02) {
          var g = c.createRadialGradient(bx, by, 2, bx, by, 18 + 50 * glow);
          g.addColorStop(0, 'rgba(255,230,140,' + (0.85 * glow) + ')'); g.addColorStop(1, 'rgba(255,200,80,0)');
          c.fillStyle = g; c.beginPath(); c.arc(bx, by, 18 + 50 * glow, 0, 7); c.fill();
        }
        c.fillStyle = 'rgb(' + Math.round(70 + 185 * glow) + ',' + Math.round(80 + 150 * glow) + ',' + Math.round(110 - 30 * glow) + ')';
        c.strokeStyle = '#c9d2f0'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(bx, by, 12, 0, 7); c.fill(); c.stroke();
        c.fillStyle = '#6d7799'; c.fillRect(bx - 6, by + 10, 12, 10);
        c.beginPath(); c.moveTo(bx, by + 20); c.lineTo(bx, gy); c.stroke();
        // galvanometer (right)
        var gx = d.x + 40, gr = 26, needle = OL.clamp(I * 1000 / 60, -1, 1) * 1.1;
        c.fillStyle = '#e9edf8'; c.beginPath(); c.arc(gx, gy - 4, gr, Math.PI, 0); c.closePath(); c.fill();
        c.strokeStyle = '#8b96b8'; c.lineWidth = 1;
        for (var k = -4; k <= 4; k++) {
          var a = -Math.PI / 2 + k * 0.275;
          c.beginPath(); c.moveTo(gx + Math.cos(a) * gr, gy - 4 + Math.sin(a) * gr); c.lineTo(gx + Math.cos(a) * (gr - 5), gy - 4 + Math.sin(a) * (gr - 5)); c.stroke();
        }
        c.strokeStyle = '#e8445a'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(gx, gy - 4); c.lineTo(gx + Math.sin(needle) * (gr - 4), gy - 4 - Math.cos(needle) * (gr - 4)); c.stroke();
        c.fillStyle = '#1b2450'; c.beginPath(); c.arc(gx, gy - 4, 3, 0, 7); c.fill();
        c.fillStyle = '#93a0c4'; c.font = '11px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
        c.fillText(OL.fmt(I * 1000, 1) + ' mA', gx, gy + 14);
      }
    },

    destroy: function () {}
  });
})();

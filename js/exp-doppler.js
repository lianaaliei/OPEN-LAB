/* OPEN LAB — Doppler Effect: moving source & observer, wavefronts, sonic boom, optional tone */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var V = 343, WM = 1200, TS = 0.35, EMIT = 0.25; // sound speed m/s, world width m, time scale, wavefront interval (sim s)

  OL.register({
    id: 'doppler',
    section: 'Waves & Sound',
    title: 'Doppler Effect',
    level: 'Intermediate',
    desc: 'A moving source, a moving listener, the pitch you hear and the sonic boom.',

    init: function (stage, ui) {
      var S = { running: true, t: 0, f: 440, vs: 120, vo: 0, src: { x: 60, y: 0 }, obs: { x: 820, y: 70 }, fronts: [], acc: 0, inCone: false, boom: 0, drag: null, fo: NaN, gT: 0, audio: false };
      var ac = null, osc = null, gain = null;
      var cv = ui.canvas(function () { draw(); });

      ui.group('Run');
      ui.transport({ playing: true, onPlay: function () { S.running = true; tone(); }, onPause: function () { S.running = false; tone(); }, onReset: function () { reset(); } });

      ui.group('Source & observer');
      ui.slider({ label: 'Source frequency f', min: 100, max: 1000, step: 10, value: S.f, unit: 'Hz', onInput: function (v) { S.f = v; } });
      var sVs = ui.slider({ label: 'Source speed (→)', min: 0, max: 500, step: 5, value: S.vs, unit: 'm/s', onInput: function (v) { S.vs = v; } });
      ui.slider({ label: 'Observer velocity', min: -150, max: 150, step: 5, value: S.vo, unit: 'm/s', format: function (v) { return (v > 0 ? '→ ' : v < 0 ? '← ' : '') + Math.abs(v); }, onInput: function (v) { S.vo = v; } });
      var row = ui.row();
      ui.button('Car 30 m/s', function () { S.vs = 30; sVs.set(30); }, '', row);
      ui.button('Mach 1', function () { S.vs = V; sVs.set(V); }, '', row);
      ui.button('Jet Mach 1.4', function () { S.vs = 480; sVs.set(480); }, '', row);
      ui.toggle({ label: 'Play tone you would hear', value: false, onChange: function (v) { S.audio = v; tone(); } });
      ui.note('Speed of sound 343 m/s. Drag the source or the listener. Wear headphones at low volume for the tone.');

      ui.group('What the listener hears');
      var R = ui.readouts([
        { key: 'fo', label: 'Observed f′', unit: 'Hz', decimals: 0 }, { key: 'shift', label: 'Shift', unit: 'Hz', decimals: 0 },
        { key: 'mach', label: 'Mach number', unit: '', decimals: 2 }, { key: 'lf', label: 'λ in front', unit: 'm', decimals: 2 },
        { key: 'lb', label: 'λ behind', unit: 'm', decimals: 2 }, { key: 'state', label: 'Source is', unit: '' }
      ]);
      var G = ui.graph({ title: 'Observed frequency vs time', series: [{ color: '#56c8ff' }, { color: 'rgba(230,236,255,0.4)' }], xLabel: 't (s)', yLabel: 'f′ (Hz)', height: 130 });

      ui.group('Results');
      ui.table({
        filename: 'doppler-results',
        columns: [{ key: 'f', label: 'f', unit: 'Hz', decimals: 0 }, { key: 'vs', label: 'v source', unit: 'm/s', decimals: 0 }, { key: 'vo', label: 'v observer', unit: 'm/s', decimals: 0 }, { key: 'st', label: 'Source' }, { key: 'fo', label: 'f′', unit: 'Hz', decimals: 1 }, { key: 'm', label: 'Mach', decimals: 2 }],
        record: function () { return { f: S.f, vs: S.vs, vo: S.vo, st: stateTxt(), fo: isFinite(S.fo) ? S.fo : 'shock', m: S.vs / V }; }
      });

      ui.learn({
        title: 'The Doppler effect',
        theory: [
          'A source of sound sends out wavefronts that spread at the speed of sound in every direction. If the source moves, it chases the waves in front of it and runs away from the waves behind.',
          'In front, wavefronts bunch up: shorter wavelength, higher pitch. Behind, they spread out: longer wavelength, lower pitch. That is the “neee-owww” of a passing siren.',
          { f: 'f′ = f · (v + v_o) / (v − v_s)' },
          { ul: ['v = speed of sound (343 m/s in air at 20 °C).', 'v_o = listener speed toward the source (negative if moving away).', 'v_s = source speed toward the listener (negative if moving away).'] },
          { h: 'Sonic boom' },
          'At Mach 1 the source keeps up with its own waves, and they pile into a shock wave. Faster than sound, the wavefronts form a cone, and anyone the cone sweeps over hears a sudden boom.',
          { f: 'sin θ = v / v_s = 1 / Mach' },
          'The same effect with light lets astronomers measure how fast stars and galaxies move (red shift and blue shift).'
        ],
        quiz: [
          { q: 'A 500 Hz siren approaches a still listener at 34.3 m/s. What frequency is heard?', options: ['about 450 Hz', 'about 556 Hz', '500 Hz', 'about 1000 Hz'], answer: 1, why: 'f′ = 500 × 343 / (343 − 34.3) ≈ 556 Hz.' },
          { q: 'As a train passes you and moves away, its horn sounds…', options: ['Higher', 'Lower', 'Unchanged', 'Silent'], answer: 1, why: 'Behind the source the wavefronts are stretched, so the frequency drops.' },
          { q: 'A sonic boom happens when…', options: ['The source is very loud', 'The source travels at or faster than sound', 'The listener runs toward the source', 'The frequency is above 20 kHz'], answer: 1, why: 'At Mach ≥ 1 the wavefronts overlap into a shock cone.' }
        ]
      });

      function reset() { S.t = 0; S.src.x = 60; S.src.y = 0; S.obs.x = 820; S.obs.y = 70; S.fronts = []; S.acc = 0; S.inCone = false; S.boom = 0; S.gT = 0; G.clear(); draw(); }
      function observed() {
        var dx = S.obs.x - S.src.x, dy = S.obs.y - S.src.y, d = Math.hypot(dx, dy) || 1, ux = dx / d;
        var vsr = S.vs * ux, vor = -S.vo * ux, den = V - vsr;
        return den <= 1 ? NaN : S.f * (V + vor) / den;
      }
      function stateTxt() { var dx = S.obs.x - S.src.x; return S.vs === 0 ? 'Still' : dx > 0 ? 'Approaching' : 'Moving away'; }
      function tone() {
        var want = S.audio && S.running;
        try {
          if (want && !ac) {
            var AC = window.AudioContext || window.webkitAudioContext; if (!AC) { OL.toast('Audio not supported here'); return; }
            ac = new AC(); osc = ac.createOscillator(); gain = ac.createGain(); osc.type = 'triangle'; gain.gain.value = 0;
            osc.connect(gain); gain.connect(ac.destination); osc.start();
          }
          if (ac) { if (ac.state === 'suspended') ac.resume(); gain.gain.setTargetAtTime(want ? 0.06 : 0, ac.currentTime, 0.05); }
        } catch (e) { S.audio = false; OL.toast('Could not start audio'); }
      }
      function setTone(f) {
        if (!ac || !S.audio) return;
        try { var ok = isFinite(f); osc.frequency.setTargetAtTime(OL.clamp(ok ? f : 60, 40, 4000), ac.currentTime, 0.03); gain.gain.setTargetAtTime(S.running ? (ok ? 0.06 : 0.12) : 0, ac.currentTime, 0.05); } catch (e) { /* ignore */ }
      }
      ui.onDestroy(function () { try { if (osc) osc.stop(); if (ac) ac.close(); } catch (e) { /* ignore */ } ac = null; });

      ui.loop(function (dt) {
        if (S.running && dt > 0 && !S.drag) {
          var st = dt * TS; S.t += st;
          S.src.x += S.vs * st; S.obs.x += S.vo * st;
          if (S.src.x > WM + 150) S.src.x = -150;
          if (S.obs.x > WM + 40) S.obs.x = -40; if (S.obs.x < -40) S.obs.x = WM + 40;
          S.acc += st;
          while (S.acc >= EMIT) { S.acc -= EMIT; S.fronts.push({ x: S.src.x - S.vs * S.acc, y: S.src.y, t0: S.t - S.acc }); }
          S.fronts = S.fronts.filter(function (f) { return V * (S.t - f.t0) < 1600; });
          var M = S.vs / V, b = S.src.x - S.obs.x, d = Math.abs(S.obs.y - S.src.y), inside = M >= 1 && b > d * Math.sqrt(Math.max(0, M * M - 1));
          if (inside && !S.inCone) S.boom = 0.6;
          S.inCone = inside;
          S.gT += dt;
          if (S.gT > 0.15) { S.gT = 0; S.gn = (S.gn || 0) + 1; if (S.gn > 500) { S.gn = 0; S.t = 0; S.fronts = []; G.clear(); } var fo = observed(); if (isFinite(fo)) G.add(0, S.t, Math.min(fo, 4000)); G.add(1, S.t, S.f); G.draw(); }
        }
        if (S.boom > 0) S.boom -= dt;
        S.fo = observed(); setTone(S.fo); readouts(); draw();
      });
      function readouts() {
        R.fo(isFinite(S.fo) ? S.fo : 'shock'); R.shift(isFinite(S.fo) ? S.fo - S.f : '—'); R.mach(S.vs / V);
        R.lf(S.vs >= V ? 0 : (V - S.vs) / S.f); R.lb((V + S.vs) / S.f); R.state(stateTxt());
      }

      /* layout & drag */
      function Lay() { var sc = cv.w / WM; return { sc: sc, cy: cv.h * 0.48 }; }
      function P(L, x, y) { return { x: x * L.sc, y: L.cy + y * L.sc }; }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), L = Lay(), so = P(L, S.src.x, S.src.y), ob = P(L, S.obs.x, S.obs.y);
        if (Math.hypot(p.x - ob.x, p.y - ob.y) < 26) S.drag = 'obs'; else if (Math.hypot(p.x - so.x, p.y - so.y) < 26) S.drag = 'src';
        if (S.drag) { cv.cv.setPointerCapture(e.pointerId); hint.style.display = 'none'; }
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return;
        var p = ptr(e), L = Lay(), x = OL.clamp(p.x / L.sc, 0, WM), y = OL.clamp((p.y - L.cy) / L.sc, -cv.h * 0.45 / L.sc, cv.h * 0.45 / L.sc);
        if (S.drag === 'obs') { S.obs.x = x; S.obs.y = y; } else { S.src.x = x; S.src.y = y; S.fronts = []; }
      });
      function end() { S.drag = null; }
      cv.cv.addEventListener('pointerup', end); cv.cv.addEventListener('pointercancel', end);
      var hint = ui.hint('Drag the speaker or the listener');

      /* drawing */
      function draw() {
        var c = cv.ctx, L = Lay(), w = cv.w, h = cv.h, M = S.vs / V;
        c.save();
        if (S.boom > 0) c.translate((Math.random() - 0.5) * 10 * S.boom, (Math.random() - 0.5) * 10 * S.boom);
        c.fillStyle = '#070b18'; c.fillRect(-10, -10, w + 20, h + 20);
        c.strokeStyle = 'rgba(147,160,196,0.12)'; c.lineWidth = 1;
        for (var gx = 0; gx <= WM; gx += 100) { var xx = gx * L.sc; c.beginPath(); c.moveTo(xx, 0); c.lineTo(xx, h); c.stroke(); }
        c.strokeStyle = 'rgba(147,160,196,0.25)'; c.setLineDash([8, 8]); c.beginPath(); c.moveTo(0, P(L, 0, S.src.y).y); c.lineTo(w, P(L, 0, S.src.y).y); c.stroke(); c.setLineDash([]);
        S.fronts.forEach(function (f) {
          var r = V * (S.t - f.t0) * L.sc, ce = P(L, f.x, f.y), a = Math.max(0.08, 0.75 - r / (w * 1.1));
          c.strokeStyle = 'rgba(86,200,255,' + a + ')'; c.lineWidth = 1.6; c.beginPath(); c.arc(ce.x, ce.y, Math.max(0.5, r), 0, 7); c.stroke();
        });
        var so = P(L, S.src.x, S.src.y);
        if (M >= 1) {
          var th = Math.asin(1 / M), len = w * 1.5;
          c.strokeStyle = 'rgba(255,93,108,0.85)'; c.lineWidth = 2.5; c.beginPath();
          c.moveTo(so.x - len * Math.cos(th), so.y - len * Math.sin(th)); c.lineTo(so.x, so.y); c.lineTo(so.x - len * Math.cos(th), so.y + len * Math.sin(th)); c.stroke();
          c.fillStyle = '#ff5d6c'; c.font = '11px ui-monospace, Menlo, monospace'; c.textAlign = 'right'; c.fillText('Mach cone θ = ' + (th * 180 / Math.PI).toFixed(1) + '°', so.x - 10, so.y - 14);
        }
        // source: speaker
        c.fillStyle = '#ffb547'; c.beginPath(); c.moveTo(so.x - 12, so.y - 7); c.lineTo(so.x - 4, so.y - 7); c.lineTo(so.x + 8, so.y - 15); c.lineTo(so.x + 8, so.y + 15); c.lineTo(so.x - 4, so.y + 7); c.lineTo(so.x - 12, so.y + 7); c.closePath(); c.fill();
        if (S.vs > 0) { c.strokeStyle = '#ffb547'; c.lineWidth = 2; c.beginPath(); c.moveTo(so.x + 14, so.y); c.lineTo(so.x + 14 + Math.min(60, S.vs / 6), so.y); c.stroke(); }
        // observer: listener
        var ob = P(L, S.obs.x, S.obs.y), fo = S.fo;
        c.fillStyle = '#4fe0c6'; c.beginPath(); c.arc(ob.x, ob.y - 10, 7, 0, 7); c.fill();
        c.fillRect(ob.x - 6, ob.y - 2, 12, 18);
        if (S.vo) { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.beginPath(); c.moveTo(ob.x, ob.y + 24); c.lineTo(ob.x + Math.sign(S.vo) * Math.min(40, Math.abs(S.vo) / 3), ob.y + 24); c.stroke(); }
        c.fillStyle = '#e6ecff'; c.font = '600 13px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
        c.fillText(isFinite(fo) ? fo.toFixed(0) + ' Hz' : 'shock wave', ob.x, ob.y - 24);
        if (S.boom > 0) { c.fillStyle = 'rgba(255,93,108,' + Math.min(1, S.boom * 2) + ')'; c.font = '800 34px system-ui, sans-serif'; c.fillText('BOOM!', ob.x, ob.y - 48); }
        c.textAlign = 'left'; c.fillStyle = 'rgba(230,236,255,0.8)'; c.font = '12px ui-monospace, Menlo, monospace';
        c.fillText('f = ' + S.f + ' Hz   v_s = ' + S.vs + ' m/s (Mach ' + M.toFixed(2) + ')   v_o = ' + S.vo + ' m/s', 12, 20);
        c.fillStyle = '#93a0c4'; c.font = '10px system-ui, sans-serif'; c.fillText('Grid: 100 m. Wavefronts drawn every ' + EMIT + ' s (real sound waves are far closer together). Slowed ' + (1 / TS).toFixed(1) + '×.', 12, h - 10);
        c.restore();
      }

      readouts(); draw();
    },
    destroy: function () {}
  });
})();

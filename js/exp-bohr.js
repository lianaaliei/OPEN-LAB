/* OPEN LAB — Bohr Atom & Spectra (hydrogen, n = 1..6) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var HC = 1239.84, RY = 13.6, NMAX = 6, LMIN = 85, LMAX = 2000, TOL = 0.004;
  var SERIES = { 1: 'Lyman', 2: 'Balmer', 3: 'Paschen', 4: 'Brackett', 5: 'Pfund' };
  function En(n) { return -RY / (n * n); }
  function lamOf(a, b) { return HC / Math.abs(En(a) - En(b)); }
  function wlRGB(l) {
    if (l < 380) return [185, 139, 255];
    if (l > 780) return [255, 107, 107];
    var r = 0, g = 0, b = 0;
    if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = (645 - l) / 65; } else r = 1;
    var f = l < 420 ? 0.3 + 0.7 * (l - 380) / 40 : l > 700 ? 0.3 + 0.7 * (780 - l) / 80 : 1;
    return [r, g, b].map(function (v) { return Math.round(255 * Math.pow(v * f, 0.8)); });
  }
  function col(l, a) { var c = wlRGB(l); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')'; }
  var LINES = [];
  for (var lo = 1; lo < NMAX; lo++) for (var hi = lo + 1; hi <= NMAX; hi++) LINES.push({ lo: lo, hi: hi, lam: lamOf(lo, hi) });

  OL.register({
    id: 'bohr-atom',
    section: 'Modern Physics',
    title: 'Bohr Atom & Spectra',
    level: 'Advanced',
    desc: 'Fire photons at hydrogen, watch electrons jump and read the Lyman, Balmer and Paschen lines.',

    init: function (stage, ui) {
      var S = { mode: 'single', lam: 121.6, beam: false, rate: 4, acc: 0, n: 1, r: 1, ion: 0, life: 0, ang: 0, ph: [], trans: [], emit: {}, abs: {}, last: null, count: 0 };
      var cv = ui.canvas(function () { draw(); });

      ui.group('Photon gun');
      ui.select({ label: 'Light source', value: 'single', options: [{ value: 'single', label: 'Single wavelength' }, { value: 'white', label: 'White light (all wavelengths)' }],
        onChange: function (v) { S.mode = v; sl.setDisabled(v === 'white'); } });
      var sl = ui.slider({ label: 'Wavelength λ', min: 90, max: 1900, step: 0.1, value: S.lam, decimals: 1, unit: 'nm', onInput: function (v) { S.lam = v; info(); } });
      ui.select({ label: 'Tune to a line', value: '', options: [{ value: '', label: 'Choose…' }].concat(LINES.filter(function (l) { return l.lo <= 3; }).map(function (l) {
        return { value: l.lam.toFixed(1), label: SERIES[l.lo] + ' ' + l.lo + '↔' + l.hi + ' (' + l.lam.toFixed(1) + ' nm)' };
      })), onChange: function (v) { if (v) { S.lam = parseFloat(v); sl.set(S.lam); info(); } } });
      var row = ui.row();
      ui.button('Fire one photon', function () { fire(); }, 'btn--primary', row);
      ui.button('Reset atom', function () { reset(); }, '', row);
      ui.toggle({ label: 'Continuous beam', value: false, onChange: function (v) { S.beam = v; } });
      ui.slider({ label: 'Beam rate', min: 1, max: 15, step: 1, value: S.rate, unit: '/s', onInput: function (v) { S.rate = v; } });
      ui.note('Animation is about 100 million times slower than reality. In white light, resonant photons are boosted so you do not wait forever.');

      ui.group('Atom');
      var R = ui.readouts([
        { key: 'ep', label: 'Photon energy', unit: 'eV', decimals: 3 }, { key: 'n', label: 'Electron level', unit: '', decimals: 0 },
        { key: 'en', label: 'Level energy', unit: 'eV', decimals: 3 }, { key: 'need', label: 'To ionize', unit: 'eV', decimals: 3 },
        { key: 'last', label: 'Last jump', unit: '' }, { key: 'lam', label: 'Last line', unit: 'nm', decimals: 1 }
      ]);

      ui.group('Results');
      ui.table({
        filename: 'bohr-spectra-results',
        columns: [{ key: 'kind', label: 'Event' }, { key: 'from', label: 'From n' }, { key: 'to', label: 'To n' }, { key: 'lam', label: 'λ', unit: 'nm', decimals: 1 }, { key: 'de', label: 'ΔE', unit: 'eV', decimals: 3 }, { key: 'ser', label: 'Series' }],
        record: function () {
          if (!S.last) { OL.toast('Wait for the electron to jump first'); return null; }
          var L = S.last; return { kind: L.up ? 'Absorbed' : 'Emitted', from: L.a, to: L.b, lam: L.lam, de: HC / L.lam, ser: SERIES[Math.min(L.a, L.b)] || '—' };
        }
      });

      ui.learn({
        title: 'The Bohr model of hydrogen',
        theory: [
          'In 1913 Niels Bohr proposed that the electron in hydrogen can only sit in certain orbits, each with a fixed energy. It cannot be in between.',
          { f: 'Eₙ = −13.6 eV / n²     (n = 1, 2, 3 …)' },
          'To jump up, the electron must absorb a photon whose energy exactly matches the gap. When it falls back down it emits a photon with exactly that energy.',
          { f: 'E_photon = hc / λ = Eₕᵢ − Eₗₒ     (hc ≈ 1240 eV·nm)' },
          { h: 'Spectral series' },
          { ul: ['Lyman: falls to n = 1, ultraviolet (91–122 nm).', 'Balmer: falls to n = 2, visible (365–656 nm). Hα at 656 nm gives nebulae their red glow.', 'Paschen: falls to n = 3, infrared (820–1875 nm).'] },
          'A photon with more energy than 13.6/n² eV knocks the electron out completely: the atom is ionized. Every element has its own set of lines, which is how astronomers know what stars are made of.'
        ],
        quiz: [
          { q: 'An electron falls from n = 3 to n = 2. What energy photon is emitted?', options: ['1.89 eV', '3.40 eV', '12.09 eV', '13.6 eV'], answer: 0, why: '−1.51 − (−3.40) = 1.89 eV, the red Hα line at 656 nm.' },
          { q: 'A 656 nm photon hits a hydrogen atom in its ground state (n = 1). What happens?', options: ['Electron jumps to n = 3', 'Nothing: the energy matches no jump from n = 1', 'The atom is ionized', 'Electron jumps to n = 2'], answer: 1, why: '656 nm is the 2↔3 gap. From n = 1 the smallest jump needs 10.2 eV (121.6 nm).' },
          { q: 'Which series lies in the visible part of the spectrum?', options: ['Lyman', 'Balmer', 'Paschen', 'None'], answer: 1, why: 'Balmer lines end on n = 2 and fall between 365 and 656 nm.' }
        ]
      });

      function reset() { S.n = 1; S.r = 1; S.ion = 0; S.life = 0; S.ph = []; S.trans = []; S.emit = {}; S.abs = {}; S.last = null; info(); draw(); }
      function info() {
        R.ep(HC / S.lam); R.n(S.ion > 0 ? 'free' : S.n); R.en(S.ion > 0 ? 0 : En(S.n)); R.need(S.ion > 0 ? 0 : -En(S.n));
        if (S.last) { R.last(S.last.a + ' → ' + S.last.b); R.lam(S.last.lam); }
      }
      function pickWhite() {
        if (S.ion <= 0 && Math.random() < 0.3) { var up = LINES.filter(function (l) { return l.lo === S.n; }); if (up.length) return up[Math.floor(Math.random() * up.length)].lam; }
        return Math.exp(Math.log(90) + Math.random() * (Math.log(1900) - Math.log(90)));
      }
      function Lay() {
        var w = cv.w, h = cv.h, sh = Math.max(90, h * 0.26), aw = w > 640 ? w * 0.58 : w, top = h - sh;
        var dx = w > 640 ? aw : 0, dw = w > 640 ? w - aw : 0;
        return { w: w, h: h, aw: aw, ax: aw * 0.56, ay: top * 0.5, rmax: Math.min(aw * 0.36, top * 0.42), top: top, sh: sh, dx: dx, dw: dw };
      }
      function rad(L, n) { return L.rmax * (0.1 + 0.9 * (Math.pow(n, 1.5) - 1) / (Math.pow(NMAX, 1.5) - 1)); }
      function fire(lam) {
        var L = Lay(); S.ph.push({ x: 8, y: L.ay + (Math.random() - 0.5) * 10, vx: 320, vy: 0, lam: lam || (S.mode === 'white' ? pickWhite() : S.lam), test: false, emit: false });
      }
      function jump(a, b, lam) {
        S.last = { a: a, b: b, lam: lam, up: b > a }; S.trans.push({ a: a, b: b, lam: lam, age: 0 }); if (S.trans.length > 10) S.trans.shift();
        var k = lam.toFixed(1); if (b > a) S.abs[k] = (S.abs[k] || 0) + 1; else S.emit[k] = (S.emit[k] || 0) + 1;
        info();
      }
      function interact(p) {
        if (S.ion > 0) return false;
        var e = HC / p.lam;
        if (e > -En(S.n)) { S.ion = 1.5; S.last = { a: S.n, b: '∞', lam: p.lam, up: true }; info(); return true; }
        for (var m = S.n + 1; m <= NMAX; m++) {
          var de = En(m) - En(S.n);
          if (Math.abs(e - de) / de < TOL) { var a = S.n; S.n = m; S.life = 0.6 + Math.random() * 1.2; jump(a, m, p.lam); return true; }
        }
        return false;
      }
      function emitDown() {
        var a = S.n, b = 1 + Math.floor(Math.random() * (a - 1)), lam = lamOf(a, b), L = Lay(), th = Math.random() * Math.PI * 2, r = rad(L, a);
        S.n = b; S.life = b > 1 ? 0.5 + Math.random() * 1.2 : 0;
        S.ph.push({ x: L.ax + Math.cos(S.ang) * r, y: L.ay + Math.sin(S.ang) * r, vx: Math.cos(th) * 260, vy: Math.sin(th) * 260, lam: lam, test: true, emit: true });
        jump(a, b, lam);
      }

      ui.loop(function (dt) {
        var L = Lay();
        S.r += (S.n - S.r) * Math.min(1, dt * 10);
        S.ang += dt * 3.2 / Math.pow(S.r, 1.2);
        if (S.beam) { S.acc += dt * S.rate; while (S.acc >= 1) { S.acc -= 1; fire(); } }
        if (S.ion > 0) { S.ion -= dt; if (S.ion <= 0) { S.n = NMAX; S.r = NMAX; S.life = 0.4; info(); } }
        else if (S.n > 1) { S.life -= dt; if (S.life <= 0) emitDown(); }
        S.ph = S.ph.filter(function (p) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (!p.test && p.x >= L.ax - rad(L, S.n)) { p.test = true; if (interact(p)) return false; }
          return p.x > -20 && p.x < L.aw + 20 && p.y > -20 && p.y < L.top;
        });
        S.trans.forEach(function (t) { t.age += dt; });
        draw();
      });

      /* drawing */
      function draw() {
        var c = cv.ctx, L = Lay();
        c.fillStyle = '#070b18'; c.fillRect(0, 0, L.w, L.h);
        drawAtom(c, L); if (L.dw > 0) drawLevels(c, L); drawSpectrum(c, L);
      }
      function drawAtom(c, L) {
        for (var n = 1; n <= NMAX; n++) {
          c.strokeStyle = n === S.n && S.ion <= 0 ? 'rgba(79,224,198,0.6)' : 'rgba(147,160,196,0.22)'; c.lineWidth = 1;
          c.beginPath(); c.arc(L.ax, L.ay, rad(L, n), 0, 7); c.stroke();
          c.fillStyle = '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'left'; c.fillText('n=' + n, L.ax + rad(L, n) * 0.707 + 3, L.ay - rad(L, n) * 0.707);
        }
        var g = c.createRadialGradient(L.ax, L.ay, 0, L.ax, L.ay, 9); g.addColorStop(0, '#ff9d8a'); g.addColorStop(1, '#c2364a');
        c.fillStyle = g; c.beginPath(); c.arc(L.ax, L.ay, 7, 0, 7); c.fill();
        if (S.ion <= 0) {
          var rr = L.rmax * (0.1 + 0.9 * (Math.pow(S.r, 1.5) - 1) / (Math.pow(NMAX, 1.5) - 1)), ex = L.ax + Math.cos(S.ang) * rr, ey = L.ay + Math.sin(S.ang) * rr;
          c.fillStyle = 'rgba(91,155,255,0.3)'; c.beginPath(); c.arc(ex, ey, 9, 0, 7); c.fill();
          c.fillStyle = '#5b9bff'; c.beginPath(); c.arc(ex, ey, 5, 0, 7); c.fill();
        } else {
          var d = (1.5 - S.ion) * L.rmax * 1.2; c.fillStyle = '#5b9bff'; c.beginPath(); c.arc(L.ax + d, L.ay - d * 0.6, 5, 0, 7); c.fill();
          c.fillStyle = '#ffb547'; c.font = '600 13px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('Ionized!', L.ax, L.ay + L.rmax + 18);
        }
        c.fillStyle = '#3a4466'; c.fillRect(0, L.ay - 14, 20, 28); c.fillStyle = S.mode === 'white' ? '#fff' : col(S.lam); c.fillRect(16, L.ay - 5, 6, 10);
        S.ph.forEach(function (p) {
          var sp = Math.hypot(p.vx, p.vy), ux = p.vx / sp, uy = p.vy / sp, len = 22, wv = 3 + Math.min(6, p.lam / 150);
          c.strokeStyle = col(p.lam); c.lineWidth = 2; c.beginPath();
          for (var i = 0; i <= len; i += 2) { var o = Math.sin(i / wv * 2) * 4, x = p.x - ux * i - uy * o, y = p.y - uy * i + ux * o; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
          c.stroke();
        });
        c.fillStyle = 'rgba(230,236,255,0.75)'; c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'left';
        c.fillText(S.mode === 'white' ? 'White light' : 'λ = ' + S.lam.toFixed(1) + ' nm  E = ' + (HC / S.lam).toFixed(2) + ' eV', 10, 20);
        c.fillStyle = '#93a0c4'; c.font = '10px system-ui, sans-serif'; c.fillText('Orbits not to scale (real radius ∝ n²)', 10, L.top - 8);
      }
      function drawLevels(c, L) {
        var x0 = L.dx + 54, x1 = L.dx + L.dw - 14, y0 = 28, y1 = L.top - 18;
        function Y(e) { return y0 + (e / -14.2) * (y1 - y0); }
        c.strokeStyle = 'rgba(147,160,196,0.25)'; c.beginPath(); c.moveTo(L.dx + 4, 6); c.lineTo(L.dx + 4, L.top - 6); c.stroke();
        c.fillStyle = '#93a0c4'; c.font = '11px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('Energy levels  Eₙ = −13.6 / n² eV', L.dx + 14, 16);
        c.setLineDash([4, 4]); c.strokeStyle = 'rgba(255,181,71,0.5)'; c.beginPath(); c.moveTo(x0, Y(0)); c.lineTo(x1, Y(0)); c.stroke(); c.setLineDash([]);
        for (var n = 1; n <= NMAX; n++) {
          var y = Y(En(n)), on = n === S.n && S.ion <= 0;
          c.strokeStyle = on ? '#4fe0c6' : 'rgba(230,236,255,0.55)'; c.lineWidth = on ? 3 : 1.5; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
          c.fillStyle = on ? '#4fe0c6' : '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'right';
          if (n <= 3 || n === NMAX) c.fillText('n=' + n + ' ' + En(n).toFixed(2), x0 - 4, y + 3);
        }
        c.textAlign = 'right'; c.fillStyle = '#ffb547'; c.fillText('0 eV', x0 - 4, Y(0) - 3);
        var span = x1 - x0;
        S.trans.forEach(function (t) {
          var a = Math.max(0, 1 - t.age / 6); if (a <= 0) return;
          var lo = Math.min(t.a, t.b), x = x0 + span * (lo === 1 ? 0.15 : lo === 2 ? 0.45 : lo === 3 ? 0.72 : 0.9) + ((t.a + t.b) % 4) * 6;
          var ya = Y(En(t.a)), yb = Y(En(t.b)), dir = yb > ya ? 1 : -1;
          c.strokeStyle = col(t.lam, a); c.fillStyle = col(t.lam, a); c.lineWidth = 2; c.beginPath(); c.moveTo(x, ya); c.lineTo(x, yb - dir * 6); c.stroke();
          c.beginPath(); c.moveTo(x, yb); c.lineTo(x - 4, yb - dir * 7); c.lineTo(x + 4, yb - dir * 7); c.fill();
        });
        c.fillStyle = '#93a0c4'; c.font = '10px system-ui, sans-serif'; c.textAlign = 'center';
        ['Lyman', 'Balmer', 'Paschen'].forEach(function (s, i) { c.fillText(s, x0 + span * [0.15, 0.45, 0.72][i], L.top - 4); });
      }
      function drawSpectrum(c, L) {
        var x0 = 14, x1 = L.w - 14, y = L.top + 22, rh = Math.max(18, (L.sh - 46) / 2);
        function X(l) { return x0 + (Math.log(l / LMIN) / Math.log(LMAX / LMIN)) * (x1 - x0); }
        c.fillStyle = '#0f1630'; c.fillRect(0, L.top, L.w, L.sh);
        c.font = '10px system-ui, sans-serif'; c.textAlign = 'center';
        [['Lyman (UV)', 91, 122], ['Balmer', 365, 656], ['Paschen (IR)', 820, 1875]].forEach(function (s) {
          var a = X(s[1]), b = X(s[2]); c.strokeStyle = '#93a0c4'; c.lineWidth = 1; c.beginPath(); c.moveTo(a, y - 6); c.lineTo(a, y - 10); c.lineTo(b, y - 10); c.lineTo(b, y - 6); c.stroke();
          c.fillStyle = '#93a0c4'; c.fillText(s[0], (a + b) / 2, y - 13);
        });
        c.fillStyle = '#000'; c.fillRect(x0, y, x1 - x0, rh);
        for (var px = Math.floor(X(380)); px < X(750); px++) {
          var l = LMIN * Math.pow(LMAX / LMIN, (px - x0) / (x1 - x0));
          c.fillStyle = col(l); c.fillRect(px, y + rh + 2, 1, rh);
        }
        c.fillStyle = 'rgba(185,139,255,0.25)'; c.fillRect(x0, y + rh + 2, X(380) - x0, rh);
        c.fillStyle = 'rgba(255,107,107,0.2)'; c.fillRect(X(750), y + rh + 2, x1 - X(750), rh);
        LINES.forEach(function (ln) {
          var k = ln.lam.toFixed(1), x = X(ln.lam), ne = S.emit[k] || 0, na = S.abs[k] || 0;
          if (ne) { c.fillStyle = col(ln.lam, Math.min(1, 0.35 + ne * 0.15)); c.fillRect(x - 1, y, 2.5, rh); }
          if (na) { c.fillStyle = 'rgba(0,0,0,' + Math.min(0.95, 0.5 + na * 0.1) + ')'; c.fillRect(x - 1, y + rh + 2, 2.5, rh); }
        });
        c.fillStyle = '#93a0c4'; c.textAlign = 'left'; c.font = '10px ui-monospace, Menlo, monospace';
        c.fillText('Emission', x0 + 4, y + 12); c.fillText('Absorption', x0 + 4, y + rh + 14);
        c.textAlign = 'center';
        [100, 200, 400, 700, 1000, 2000].forEach(function (l) { c.fillText(l + (l === 2000 ? ' nm' : ''), Math.min(x1 - 16, X(l)), y + 2 * rh + 14); });
      }

      info(); draw();
    },
    destroy: function () {}
  });
})();

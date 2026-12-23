/* OPEN LAB — Photoelectric Effect */
(function () {
  'use strict';
  var OL = window.OpenLab;

  var METALS = {
    sodium: { label: 'Sodium', phi: 2.28, color: '#d9d4c0' },
    calcium: { label: 'Calcium', phi: 2.87, color: '#cfd6dc' },
    magnesium: { label: 'Magnesium', phi: 3.7, color: '#c7cbd3' },
    zinc: { label: 'Zinc', phi: 4.3, color: '#a9b4c2' },
    copper: { label: 'Copper', phi: 4.7, color: '#d08a5a' },
    platinum: { label: 'Platinum', phi: 6.35, color: '#e4e4ea' }
  };
  var HC = 1239.84;          // eV·nm
  var H_EV = 4.135667e-15;   // eV·s
  var ISAT = 5;              // µA at 100 % intensity
  var K = 0.9;               // animation: gap-widths per second per √eV

  function wavelengthRGB(nm) {
    var r = 0, g = 0, b = 0;
    if (nm < 380) { r = 0.55; g = 0.25; b = 1; }
    else if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
    else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
    else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
    else { r = 1; }
    var f = nm < 380 ? 0.6 : nm < 420 ? 0.3 + 0.7 * (nm - 380) / 40 : nm > 700 ? Math.max(0.25, 0.3 + 0.7 * (780 - nm) / 80) : 1;
    return [Math.round(255 * r * f), Math.round(255 * g * f), Math.round(255 * b * f)];
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  OL.register({
    id: 'photoelectric',
    section: 'Modern Physics',
    title: 'Photoelectric Effect',
    level: 'Advanced',
    desc: 'Shine light on metals and measure electron energies.',

    init: function (stage, ui) {
      var S = { lam: 400, inten: 60, metal: 'sodium', V: 0, running: true, e: [], spawn: 0, photons: [], pspawn: 0 };

      function phys() {
        var E = HC / S.lam, phi = METALS[S.metal].phi, ke = E - phi;
        var o = { E: E, f: (E / H_EV), phi: phi, kemax: Math.max(0, ke), emits: ke > 0, lam0: HC / phi };
        o.I = currentAt(S.V, o);
        return o;
      }
      function currentAt(V, o) {
        if (!o.emits || S.inten <= 0) return 0;
        var frac = V >= 0 ? 1 : OL.clamp((o.kemax + V) / o.kemax, 0, 1);
        return ISAT * (S.inten / 100) * frac;
      }

      var cv = ui.canvas(function () { draw(); });

      ui.group('Run');
      ui.transport({ playing: true, onPlay: function () { S.running = true; }, onPause: function () { S.running = false; }, onReset: function () { S.e = []; S.photons = []; } });

      ui.group('Light source');
      ui.slider({
        label: 'Wavelength', min: 100, max: 850, step: 1, value: S.lam, unit: 'nm',
        format: function (v) { return v + (v < 380 ? ' (UV)' : v > 750 ? ' (IR)' : ''); },
        onInput: function (v) { S.lam = v; update(); }
      });
      ui.slider({ label: 'Intensity', min: 0, max: 100, step: 1, value: S.inten, unit: '%', onInput: function (v) { S.inten = v; update(); } });
      var swatch = ui.note('');

      ui.group('Target & circuit');
      ui.select({
        label: 'Metal', value: S.metal,
        options: Object.keys(METALS).map(function (k) { return { value: k, label: METALS[k].label + ' — φ = ' + METALS[k].phi + ' eV' }; }),
        onChange: function (v) { S.metal = v; update(); }
      });
      ui.slider({ label: 'Battery voltage', min: -8, max: 8, step: 0.05, value: 0, decimals: 2, unit: 'V', onInput: function (v) { S.V = v; update(); } });
      ui.note('Negative voltage makes the collecting plate repel electrons. Find the stopping voltage where the current just reaches zero.');

      ui.group('Measurements');
      var R = ui.readouts([
        { key: 'E', label: 'Photon energy', unit: 'eV', decimals: 2 },
        { key: 'f', label: 'Frequency', unit: '×10¹⁴ Hz', decimals: 2 },
        { key: 'ke', label: 'Max KE', unit: 'eV', decimals: 2 },
        { key: 'V0', label: 'Stopping voltage', unit: 'V', decimals: 2 },
        { key: 'I', label: 'Current', unit: 'µA', decimals: 3 },
        { key: 'l0', label: 'Threshold λ', unit: 'nm', decimals: 0 }
      ]);

      ui.group('Current vs voltage');
      var gIV = plotBox(140);
      ui.group('Max KE vs frequency');
      var gKF = plotBox(150);
      ui.note('Each line is one metal. Every line has the same slope: Planck’s constant h.');

      ui.group('Results');
      ui.table({
        filename: 'photoelectric-results',
        columns: [
          { key: 'metal', label: 'Metal' },
          { key: 'lam', label: 'λ', unit: 'nm', decimals: 0 },
          { key: 'f', label: 'f', unit: '×10¹⁴ Hz', decimals: 2 },
          { key: 'inten', label: 'Intensity', unit: '%', decimals: 0 },
          { key: 'V', label: 'V', unit: 'V', decimals: 2 },
          { key: 'I', label: 'I', unit: 'µA', decimals: 3 },
          { key: 'ke', label: 'KE max', unit: 'eV', decimals: 2 }
        ],
        record: function () {
          var o = phys();
          return { metal: METALS[S.metal].label, lam: S.lam, f: o.f / 1e14, inten: S.inten, V: S.V, I: o.I, ke: o.kemax };
        }
      });

      ui.learn({
        title: 'The photoelectric effect',
        theory: [
          'When light shines on a metal, it can knock electrons out of the surface. Classical wave theory predicted that brighter light of any colour should eventually do this. Experiments showed otherwise: below a certain frequency, no electrons come out at all, however bright the light.',
          'Einstein explained it in 1905: light arrives in packets (photons), each with energy set only by its frequency. One photon gives all its energy to one electron.',
          { h: 'Key equations' },
          { f: 'E = h·f = h·c / λ' },
          { f: 'KEmax = h·f − φ' },
          { f: 'e·V₀ = KEmax' },
          { ul: ['φ (the work function) is the minimum energy needed to free an electron from that metal.', 'Threshold frequency f₀ = φ / h. Below it, no emission.', 'Higher intensity means more photons per second, so more electrons and more current, but not faster electrons.', 'The stopping voltage V₀ measures the fastest electrons’ energy. A graph of KEmax against f is a straight line with slope h.'] },
          { f: 'h ≈ 6.63 × 10⁻³⁴ J·s = 4.14 × 10⁻¹⁵ eV·s' }
        ],
        quiz: [
          { q: 'Red light ejects no electrons from zinc. What happens if you make the red light much brighter?', options: ['Electrons are ejected slowly', 'Still no electrons', 'Electrons are ejected with high energy', 'The metal heats and emits electrons instantly'], answer: 1, why: 'Each red photon has too little energy; more photons does not help.' },
          { q: 'Photons of 5.0 eV hit a metal with φ = 2.0 eV. What is the stopping voltage?', options: ['2.0 V', '3.0 V', '5.0 V', '7.0 V'], answer: 1, why: 'KEmax = 5.0 − 2.0 = 3.0 eV, so V₀ = 3.0 V.' },
          { q: 'Doubling the intensity of light above the threshold frequency…', options: ['Doubles the maximum kinetic energy', 'Doubles the current', 'Halves the stopping voltage', 'Changes the work function'], answer: 1, why: 'Twice as many photons free twice as many electrons; each electron’s energy is unchanged.' }
        ]
      });

      /* small custom plotter (supports negative axes) */
      function plotBox(hgt) {
        var box = OL.el('div', 'graph'); box.style.height = hgt + 'px';
        ui.panel.lastChild.appendChild(box);
        var o = { c: null };
        o.c = ui.canvas(function () { if (o.render) o.render(); }, box);
        return o;
      }
      function axes(c, w, h, xr, yr, xl, yl) {
        var L = 38, B = 22, T = 8, Rm = 8;
        var X = function (v) { return L + ((v - xr[0]) / (xr[1] - xr[0])) * (w - L - Rm); };
        var Y = function (v) { return h - B - ((v - yr[0]) / (yr[1] - yr[0])) * (h - B - T); };
        c.clearRect(0, 0, w, h);
        c.font = '10px ui-monospace, Menlo, monospace'; c.lineWidth = 1;
        for (var i = 0; i <= 4; i++) {
          var yv = yr[0] + (yr[1] - yr[0]) * i / 4, xv = xr[0] + (xr[1] - xr[0]) * i / 4;
          c.strokeStyle = 'rgba(147,160,196,0.18)';
          c.beginPath(); c.moveTo(L, Y(yv)); c.lineTo(w - Rm, Y(yv)); c.stroke();
          c.fillStyle = '#93a0c4'; c.textAlign = 'right'; c.fillText(+yv.toFixed(1) + '', L - 4, Y(yv) + 3);
          c.textAlign = 'center'; c.fillText(+xv.toFixed(1) + '', X(xv), h - 8);
        }
        c.strokeStyle = 'rgba(147,160,196,0.55)';
        if (xr[0] < 0) { c.beginPath(); c.moveTo(X(0), T); c.lineTo(X(0), h - B); c.stroke(); }
        c.fillStyle = '#93a0c4'; c.textAlign = 'right'; c.fillText(xl, w - Rm, h - B - 4);
        c.textAlign = 'left'; c.fillText(yl, L + 4, T + 8);
        return { X: X, Y: Y };
      }
      gIV.render = function () {
        var c = gIV.c.ctx, o = phys(), A = axes(c, gIV.c.w, gIV.c.h, [-8, 8], [0, ISAT * 1.1], 'V', 'I (µA)');
        c.strokeStyle = '#ffb547'; c.lineWidth = 2; c.beginPath();
        for (var V = -8; V <= 8.001; V += 0.05) { var y = A.Y(currentAt(V, o)); if (V === -8) c.moveTo(A.X(V), y); else c.lineTo(A.X(V), y); }
        c.stroke();
        if (o.emits) {
          c.setLineDash([3, 4]); c.strokeStyle = 'rgba(255,93,108,0.7)';
          c.beginPath(); c.moveTo(A.X(-o.kemax), A.Y(0)); c.lineTo(A.X(-o.kemax), A.Y(ISAT * 1.1)); c.stroke(); c.setLineDash([]);
          c.fillStyle = '#ff5d6c'; c.textAlign = 'left'; c.fillText('−V₀', A.X(-o.kemax) + 3, A.Y(ISAT));
        }
        c.fillStyle = '#4fe0c6'; c.beginPath(); c.arc(A.X(S.V), A.Y(o.I), 4.5, 0, 7); c.fill();
      };
      gKF.render = function () {
        var c = gKF.c.ctx, o = phys(), fr = [0, 32], A = axes(c, gKF.c.w, gKF.c.h, fr, [0, 12], 'f (×10¹⁴ Hz)', 'KEmax (eV)');
        Object.keys(METALS).forEach(function (k) {
          var m = METALS[k], f0 = m.phi / H_EV / 1e14, sel = k === S.metal;
          c.strokeStyle = sel ? '#4fe0c6' : 'rgba(147,160,196,0.35)'; c.lineWidth = sel ? 2 : 1;
          c.beginPath(); c.moveTo(A.X(f0), A.Y(0)); c.lineTo(A.X(fr[1]), A.Y(H_EV * fr[1] * 1e14 - m.phi)); c.stroke();
          if (sel) { c.fillStyle = '#4fe0c6'; c.textAlign = 'center'; c.fillText('f₀', A.X(f0), A.Y(0) - 5); }
        });
        // visible band
        c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(A.X(HC / 750 / H_EV / 1e14), A.Y(12), A.X(HC / 380 / H_EV / 1e14) - A.X(HC / 750 / H_EV / 1e14), A.Y(0) - A.Y(12));
        var col = wavelengthRGB(S.lam);
        c.fillStyle = rgba(col, 1); c.strokeStyle = '#fff'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(A.X(o.f / 1e14), A.Y(o.kemax), 5, 0, 7); c.fill(); c.stroke();
      };

      function update() {
        var o = phys(), col = wavelengthRGB(S.lam);
        R.E(o.E); R.f(o.f / 1e14); R.ke(o.kemax); R.V0(o.emits ? o.kemax : 0); R.I(o.I); R.l0(o.lam0);
        swatch.textContent = '';
        var sw = OL.el('span'); sw.style.cssText = 'display:inline-block;width:14px;height:14px;border-radius:4px;vertical-align:-2px;margin-right:8px;background:' + rgba(col, 1);
        swatch.appendChild(sw);
        swatch.appendChild(document.createTextNode(S.lam < 380 ? 'Ultraviolet: invisible to the eye (shown as violet).' : S.lam > 750 ? 'Infrared: invisible to the eye (shown as dark red).' : 'Visible light.'));
        if (gIV.render) gIV.render();
        if (gKF.render) gKF.render();
      }

      /* ---- Animation ---- */
      ui.loop(function (dt) {
        if (S.running && dt > 0) {
          var o = phys();
          // photons travelling down the beam
          S.pspawn += dt * S.inten * 0.6;
          while (S.pspawn >= 1) { S.pspawn--; S.photons.push({ t: 0, s: Math.random() }); }
          S.photons.forEach(function (p) { p.t += dt * 1.6; });
          S.photons = S.photons.filter(function (p) { return p.t < 1; });
          // electrons
          if (o.emits) {
            S.spawn += dt * S.inten * 0.35;
            while (S.spawn >= 1 && S.e.length < 300) {
              S.spawn--;
              var ke0 = Math.max(0.03, Math.random() * o.kemax);
              S.e.push({ x: 0, y: Math.random() * 0.8 + 0.1, v: K * Math.sqrt(ke0), vy: (Math.random() - 0.5) * 0.04 });
            }
          } else S.spawn = 0;
          var a = K * K * S.V / 2;
          S.e.forEach(function (e) { e.v += a * dt; e.x += e.v * dt; e.y = OL.clamp(e.y + e.vy * dt, 0.05, 0.95); });
          S.e = S.e.filter(function (e) { return e.x < 1 && e.x > -0.001; });
        }
        draw();
      });

      /* ---- Drawing ---- */
      function layout() {
        var w = cv.w, h = cv.h;
        var tx0 = w * 0.16, tx1 = w * 0.86, ty = h * 0.5, th = Math.min(h * 0.3, 170);
        return { w: w, h: h, tx0: tx0, tx1: tx1, ty: ty, th: th, cx: tx0 + 26, ax: tx1 - 26, lamp: { x: w * 0.5, y: Math.max(40, ty - th / 2 - 90) }, wy: Math.min(h - 40, ty + th / 2 + 70) };
      }
      function draw() {
        if (!cv) return;
        var c = cv.ctx, L = layout(), o = phys(), col = wavelengthRGB(S.lam), m = METALS[S.metal];
        c.fillStyle = '#0b1020'; c.fillRect(0, 0, L.w, L.h);
        var top = L.ty - L.th / 2, bot = L.ty + L.th / 2;
        // circuit wires
        c.strokeStyle = '#7c88ad'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(L.cx - 6, bot); c.lineTo(L.cx - 6, L.wy); c.lineTo(L.ax + 6, L.wy); c.lineTo(L.ax + 6, bot); c.stroke();
        battery(c, L.w * 0.38, L.wy);
        ammeter(c, L.w * 0.66, L.wy, o.I);
        // glass tube
        c.fillStyle = 'rgba(140,180,255,0.06)'; c.strokeStyle = 'rgba(180,205,255,0.55)'; c.lineWidth = 2;
        c.beginPath();
        if (c.roundRect) c.roundRect(L.tx0, top - 18, L.tx1 - L.tx0, L.th + 36, 40); else c.rect(L.tx0, top - 18, L.tx1 - L.tx0, L.th + 36);
        c.fill(); c.stroke();
        c.fillStyle = 'rgba(147,160,196,0.7)'; c.font = '11px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText('vacuum', (L.tx0 + L.tx1) / 2, bot + 12);
        // light beam from lamp to cathode
        var beamA = S.inten / 100 * (S.lam < 380 || S.lam > 750 ? 0.25 : 0.4);
        c.fillStyle = rgba(col, beamA);
        c.beginPath(); c.moveTo(L.lamp.x - 18, L.lamp.y + 10); c.lineTo(L.lamp.x + 18, L.lamp.y + 10); c.lineTo(L.cx + 8, bot - 6); c.lineTo(L.cx + 8, top + 6); c.closePath(); c.fill();
        S.photons.forEach(function (p) {
          var sx = L.lamp.x + (p.s - 0.5) * 30, sy = L.lamp.y + 10, ex = L.cx + 8, ey = top + 6 + p.s * (L.th - 12);
          var x = sx + (ex - sx) * p.t, y = sy + (ey - sy) * p.t;
          c.fillStyle = rgba(col, 0.95); c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill();
        });
        lamp(c, L.lamp.x, L.lamp.y, col);
        // plates
        c.fillStyle = m.color; c.fillRect(L.cx - 8, top, 12, L.th);
        c.fillStyle = '#7c88ad'; c.fillRect(L.ax - 4, top, 12, L.th);
        c.fillStyle = '#e6ecff'; c.font = '600 11px system-ui, sans-serif';
        c.fillText(m.label, L.cx - 2, top - 26); c.fillText('Collector', L.ax + 2, top - 26);
        // electrons
        var gap = L.ax - 4 - (L.cx + 4);
        S.e.forEach(function (e) {
          var x = L.cx + 4 + e.x * gap, y = top + e.y * L.th;
          c.fillStyle = '#5b9bff'; c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill();
          c.fillStyle = '#e6ecff'; c.fillRect(x - 1.6, y - 0.5, 3.2, 1);
        });
        // banner
        c.font = '600 13px system-ui, sans-serif'; c.textAlign = 'left';
        if (!o.emits) { c.fillStyle = '#ff7a59'; c.fillText('No electrons: photon energy ' + OL.fmt(o.E) + ' eV < work function ' + m.phi + ' eV', 14, 22); }
        else { c.fillStyle = '#4fe0c6'; c.fillText('KEmax = ' + OL.fmt(o.E) + ' − ' + m.phi + ' = ' + OL.fmt(o.kemax) + ' eV', 14, 22); }
      }
      function lamp(c, x, y, col) {
        c.fillStyle = '#2a3560'; c.fillRect(x - 26, y - 26, 52, 30);
        c.fillStyle = '#3a4880'; c.fillRect(x - 30, y - 30, 60, 8);
        c.fillStyle = rgba(col, 0.3 + 0.7 * S.inten / 100); c.fillRect(x - 20, y + 2, 40, 8);
        c.fillStyle = '#93a0c4'; c.font = '600 11px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
        c.fillText(S.lam + ' nm', x, y - 9);
      }
      function battery(c, x, y) {
        c.fillStyle = '#0b1020'; c.fillRect(x - 18, y - 16, 36, 32);
        var pos = S.V >= 0; // positive: right-hand (collector) side is +
        c.strokeStyle = '#e6ecff'; c.lineWidth = 2;
        var xl = x - 6, xs = x + 6;
        c.beginPath(); c.moveTo(pos ? xs : xl, y - 14); c.lineTo(pos ? xs : xl, y + 14); c.stroke();
        c.lineWidth = 4; c.beginPath(); c.moveTo(pos ? xl : xs, y - 7); c.lineTo(pos ? xl : xs, y + 7); c.stroke();
        c.fillStyle = '#ffb547'; c.font = '600 12px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
        c.fillText((S.V > 0 ? '+' : '') + OL.fmt(S.V) + ' V', x, y + 32);
        c.fillStyle = '#93a0c4'; c.font = '10px system-ui'; c.fillText('+', pos ? xs + 8 : xl - 8, y - 12);
      }
      function ammeter(c, x, y, I) {
        var r = 24;
        c.fillStyle = '#e6ecff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
        c.strokeStyle = '#4a5a8c'; c.lineWidth = 3; c.stroke();
        var a = Math.PI * 1.2 + OL.clamp(I / ISAT, 0, 1) * Math.PI * 0.6;
        c.strokeStyle = '#ff5d6c'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x + Math.cos(a) * r * 0.85, y + 8 + Math.sin(a) * r * 0.85); c.stroke();
        c.fillStyle = '#0b1020'; c.font = '700 12px system-ui'; c.textAlign = 'center'; c.fillText('A', x, y + 16);
        c.fillStyle = '#4fe0c6'; c.font = '600 12px ui-monospace, Menlo, monospace';
        c.fillText(OL.fmt(I, 3) + ' µA', x, y + r + 18);
      }

      update();
    },

    destroy: function () {}
  });
})();

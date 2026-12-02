/* OPEN LAB — Double-Slit Interference (Young's experiment with single-slit envelope) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var YMAX = 0.02, CELL = 3; // screen view ±20 mm; wave-field pixel size

  function wlRGB(l) {
    var r = 0, g = 0, b = 0;
    if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = (645 - l) / 65; } else r = 1;
    var f = l < 420 ? 0.3 + 0.7 * (l - 380) / 40 : l > 700 ? 0.3 + 0.7 * (780 - l) / 80 : 1;
    return [r, g, b].map(function (v) { return Math.round(255 * Math.pow(v * f, 0.8)); });
  }

  OL.register({
    id: 'double-slit',
    section: 'Optics',
    title: 'Double-Slit Interference',
    level: 'Advanced',
    desc: 'Wavelength, slit spacing and fringe patterns.',

    init: function (stage, ui) {
      var S = { lam: 532, d: 0.25, a: 0.05, L: 1.5, t: 0, running: true, env: true, off: null };
      function rgb() { return wlRGB(S.lam); }
      function css(a) { var c = rgb(); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')'; }
      function inten(y) { // y in metres on the screen
        var s = y / Math.sqrt(y * y + S.L * S.L), lam = S.lam * 1e-9, b = Math.PI * S.a * 1e-3 * s / lam, ph = Math.PI * S.d * 1e-3 * s / lam;
        var sinc = Math.abs(b) < 1e-9 ? 1 : Math.sin(b) / b;
        return { I: Math.cos(ph) * Math.cos(ph) * sinc * sinc, env: sinc * sinc };
      }
      function dy() { return S.lam * 1e-9 * S.L / (S.d * 1e-3); }
      function wEnv() { return 2 * S.lam * 1e-9 * S.L / (S.a * 1e-3); }

      var cv = ui.canvas(function () { draw(); });

      ui.group('Run');
      ui.transport({ playing: true, playLabel: 'Animate', onPlay: function () { S.running = true; }, onPause: function () { S.running = false; }, onReset: function () { S.t = 0; draw(); } });

      ui.group('Light & slits');
      ui.slider({ label: 'Wavelength λ', min: 380, max: 750, step: 1, value: S.lam, unit: 'nm', onInput: function (v) { S.lam = v; update(); } });
      var sD = ui.slider({ label: 'Slit separation d', min: 0.05, max: 1, step: 0.01, value: S.d, decimals: 2, unit: 'mm', onInput: function (v) { S.d = v; if (S.a >= S.d) { S.a = Math.max(0.01, Math.round(S.d * 80) / 100); sA.set(S.a); } update(); } });
      var sA = ui.slider({ label: 'Slit width a', min: 0.01, max: 0.2, step: 0.005, value: S.a, decimals: 3, unit: 'mm', onInput: function (v) { S.a = v; if (S.a >= S.d) { S.d = Math.min(1, Math.round(S.a * 125) / 100); sD.set(S.d); } update(); } });
      ui.slider({ label: 'Screen distance L', min: 0.5, max: 3, step: 0.05, value: S.L, decimals: 2, unit: 'm', onInput: function (v) { S.L = v; update(); } });
      ui.toggle({ label: 'Show single-slit envelope', value: true, onChange: function (v) { S.env = v; update(); } });

      ui.group('Fringes');
      var R = ui.readouts([
        { key: 'dy', label: 'Fringe spacing λL/d', unit: 'mm', decimals: 2 },
        { key: 'w', label: 'Central envelope 2λL/a', unit: 'mm', decimals: 1 },
        { key: 'th', label: 'First bright angle', unit: '°', decimals: 3 },
        { key: 'n', label: 'Fringes in envelope', unit: '', decimals: 0 }
      ]);
      var gGroup = ui.group('Intensity on the screen');
      var box = OL.el('div', 'graph'); box.style.height = '150px'; gGroup.appendChild(box);
      var gc = ui.canvas(function () { drawGraph(); }, box);
      ui.note('The wavefront picture is schematic (wavelength enlarged millions of times). The screen and graph use the real sizes.');

      ui.group('Results');
      ui.table({
        filename: 'double-slit-results',
        columns: [
          { key: 'lam', label: 'λ', unit: 'nm', decimals: 0 }, { key: 'd', label: 'd', unit: 'mm' }, { key: 'a', label: 'a', unit: 'mm', decimals: 3 },
          { key: 'L', label: 'L', unit: 'm' }, { key: 'dy', label: 'Δy', unit: 'mm', decimals: 3 }, { key: 'w', label: 'Envelope', unit: 'mm', decimals: 2 }
        ],
        record: function () { return { lam: S.lam, d: S.d, a: S.a, L: S.L, dy: dy() * 1000, w: wEnv() * 1000 }; }
      });

      ui.learn({
        title: 'Young’s double slit',
        theory: [
          'Light passing through two narrow slits spreads out (diffracts) and the two sets of waves overlap. Where crests meet crests the light is bright; where crests meet troughs it cancels and is dark.',
          { f: 'Bright fringes: d·sin θ = m·λ     (m = 0, ±1, ±2 …)' },
          { f: 'Fringe spacing: Δy = λ·L / d' },
          { ul: ['Longer wavelength (red) → wider fringes than short wavelength (violet).', 'Slits closer together → wider fringes.', 'Moving the screen further away spreads the fringes out.'] },
          { h: 'Single-slit envelope' },
          'Each slit has a width a, so it makes its own diffraction pattern. This envelope sets how bright the fringes are and has its first zeros at sin θ = ±λ / a.',
          { f: 'I(θ) = cos²(π d sin θ / λ) · [sin β / β]²,   β = π a sin θ / λ' },
          'This experiment was the first strong evidence (1801) that light behaves as a wave.'
        ],
        quiz: [
          { q: 'λ = 600 nm, d = 0.3 mm, L = 2 m. The fringe spacing is…', options: ['0.4 mm', '4 mm', '0.04 mm', '40 mm'], answer: 1, why: 'Δy = 600e-9 × 2 / 0.3e-3 = 4e-3 m = 4 mm.' },
          { q: 'Switching from red to blue light makes the fringes…', options: ['Wider', 'Closer together', 'Disappear', 'Unchanged'], answer: 1, why: 'Blue has a shorter wavelength, and Δy ∝ λ.' },
          { q: 'A dark fringe forms where the path difference is…', options: ['A whole number of wavelengths', 'Half a wavelength (or 1½, 2½ …)', 'Zero', 'Equal to the slit width'], answer: 1, why: 'Crest meets trough, so the waves cancel.' }
        ]
      });

      function update() {
        var lam = S.lam * 1e-9, d = S.d * 1e-3;
        R.dy(dy() * 1000); R.w(wEnv() * 1000); R.th(Math.asin(Math.min(1, lam / d)) * 180 / Math.PI);
        R.n(2 * Math.ceil(S.d / S.a - 1e-9) - 1); // orders |m| < d/a fit inside the envelope
        drawGraph(); if (!S.running) draw();
      }

      ui.loop(function (dt) { if (S.running) { S.t += dt; draw(); } });

      /* drawing */
      function L() {
        var w = cv.w, h = cv.h;
        return { w: w, h: h, xb: Math.max(60, w * 0.16), xs: w * 0.68, cy: h / 2, top: 36, bot: h - 30 };
      }
      function drawField(c, Ly) {
        var x0 = Math.round(Ly.xb), x1 = Math.round(Ly.xs) - 4, gw = Math.max(1, Math.floor((x1 - x0) / CELL)), gh = Math.max(1, Math.floor(Ly.h / CELL));
        if (!S.off || S.off.width !== gw || S.off.height !== gh) { S.off = document.createElement('canvas'); S.off.width = gw; S.off.height = gh; }
        var oc = S.off.getContext('2d'), img = oc.createImageData(gw, gh), px = img.data, col = rgb();
        var lpx = 10 + (S.lam - 380) / 370 * 16, k = 2 * Math.PI / lpx, wt = S.t * 6;
        var dpx = 16 + (S.d - 0.05) / 0.95 * Ly.h * 0.32, s1 = Ly.cy - dpx / 2, s2 = Ly.cy + dpx / 2;
        var spread = OL.clamp(0.05 / S.a, 0.25, 4); // narrow slits diffract more widely
        for (var j = 0; j < gh; j++) {
          var y = j * CELL + CELL / 2;
          for (var i = 0; i < gw; i++) {
            var x = i * CELL + CELL / 2, dy1 = y - s1, dy2 = y - s2, r1 = Math.sqrt(x * x + dy1 * dy1), r2 = Math.sqrt(x * x + dy2 * dy2);
            var e1 = Math.exp(-Math.pow(Math.atan2(Math.abs(dy1), x) / spread, 2)), e2 = Math.exp(-Math.pow(Math.atan2(Math.abs(dy2), x) / spread, 2));
            var A = (Math.cos(k * r1 - wt) * e1 / Math.sqrt(1 + r1 / 40) + Math.cos(k * r2 - wt) * e2 / Math.sqrt(1 + r2 / 40)) * 0.6;
            var b = Math.min(1, A * A), o = (j * gw + i) * 4;
            px[o] = col[0] * b; px[o + 1] = col[1] * b; px[o + 2] = col[2] * b; px[o + 3] = 255;
          }
        }
        oc.putImageData(img, 0, 0);
        c.imageSmoothingEnabled = true; c.drawImage(S.off, x0, 0, gw * CELL, gh * CELL);
        return { s1: s1, s2: s2, lpx: lpx, k: k, wt: wt };
      }
      function draw() {
        var c = cv.ctx, Ly = L(), w = Ly.w, h = Ly.h;
        c.fillStyle = '#070b18'; c.fillRect(0, 0, w, h);
        var f = drawField(c, Ly);
        // incoming plane waves
        for (var x = Ly.xb - ((S.t * 6 / f.k) % f.lpx); x > 0; x -= f.lpx) {
          c.fillStyle = css(0.55 * (x / Ly.xb) + 0.15); c.fillRect(x - 2, 0, 3, h);
        }
        c.fillStyle = css(1); c.fillRect(4, Ly.cy - 18, 12, 36);
        c.fillStyle = '#93a0c4'; c.font = '11px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('Laser ' + S.lam + ' nm', 8, 22);
        // barrier with two slits
        var aw = Math.max(2, 2 + S.a / 0.2 * 10);
        c.fillStyle = '#5c6478';
        c.fillRect(Ly.xb - 4, 0, 8, f.s1 - aw / 2); c.fillRect(Ly.xb - 4, f.s1 + aw / 2, 8, f.s2 - f.s1 - aw); c.fillRect(Ly.xb - 4, f.s2 + aw / 2, 8, h - f.s2 - aw / 2);
        // screen pattern (real scale)
        var sx = Ly.xs, sw = 26, span = Ly.bot - Ly.top;
        c.fillStyle = '#000'; c.fillRect(sx, Ly.top, sw, span);
        for (var yy = Ly.top; yy < Ly.bot; yy++) {
          var ym = (yy - Ly.cy) / (span / 2) * YMAX, I = inten(ym).I;
          c.fillStyle = css(Math.min(1, I * 1.1)); c.fillRect(sx, yy, sw, 1);
        }
        c.strokeStyle = '#93a0c4'; c.lineWidth = 1; c.strokeRect(sx, Ly.top, sw, span);
        c.fillStyle = '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'right';
        for (var mm = -20; mm <= 20; mm += 5) { var ty = Ly.cy + mm / 20 * span / 2; c.fillRect(sx - 6, ty, 6, 1); c.fillText(mm + '', sx - 8, ty + 3); }
        c.textAlign = 'center'; c.fillText('Screen (mm)', sx + sw / 2, Ly.top - 8);
        // intensity graph beside the screen
        var gx = sx + sw + 14, gw = w - gx - 12;
        if (gw > 30) {
          c.strokeStyle = 'rgba(147,160,196,0.3)'; c.beginPath(); c.moveTo(gx, Ly.top); c.lineTo(gx, Ly.bot); c.stroke();
          if (S.env) { c.strokeStyle = 'rgba(230,236,255,0.4)'; c.setLineDash([4, 4]); c.beginPath(); for (yy = Ly.top; yy <= Ly.bot; yy += 2) { var e = inten((yy - Ly.cy) / (span / 2) * YMAX).env; if (yy === Ly.top) c.moveTo(gx + e * gw, yy); else c.lineTo(gx + e * gw, yy); } c.stroke(); c.setLineDash([]); }
          c.strokeStyle = css(1); c.lineWidth = 1.5; c.beginPath();
          for (yy = Ly.top; yy <= Ly.bot; yy++) { var v = inten((yy - Ly.cy) / (span / 2) * YMAX).I; if (yy === Ly.top) c.moveTo(gx + v * gw, yy); else c.lineTo(gx + v * gw, yy); }
          c.stroke();
          c.fillStyle = '#93a0c4'; c.textAlign = 'left'; c.fillText('Intensity →', gx + 4, Ly.bot + 16);
        }
        // fringe spacing marker
        var dpx = dy() / YMAX * span / 2;
        if (dpx > 6 && dpx < span / 2) {
          c.strokeStyle = '#ffd84d'; c.fillStyle = '#ffd84d'; c.lineWidth = 1.5; c.beginPath();
          c.moveTo(sx + sw + 4, Ly.cy); c.lineTo(sx + sw + 10, Ly.cy); c.moveTo(sx + sw + 4, Ly.cy - dpx); c.lineTo(sx + sw + 10, Ly.cy - dpx);
          c.moveTo(sx + sw + 7, Ly.cy); c.lineTo(sx + sw + 7, Ly.cy - dpx); c.stroke();
        }
        c.fillStyle = 'rgba(230,236,255,0.75)'; c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'left';
        c.fillText('d = ' + S.d.toFixed(2) + ' mm   a = ' + S.a.toFixed(3) + ' mm   L = ' + S.L.toFixed(2) + ' m', Ly.xb + 10, 22);
        c.fillStyle = '#ffd84d'; c.fillText('Δy = ' + (dy() * 1000).toFixed(2) + ' mm', Ly.xb + 10, h - 10);
      }
      function drawGraph() {
        if (!gc) return;
        var c = gc.ctx, w = gc.w, h = gc.h, Lm = 8, B = 20, T = 8;
        c.clearRect(0, 0, w, h);
        function X(ym) { return Lm + (ym + YMAX) / (2 * YMAX) * (w - 2 * Lm); }
        function Y(v) { return h - B - v * (h - B - T); }
        c.strokeStyle = 'rgba(147,160,196,0.18)'; c.lineWidth = 1; c.fillStyle = '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
        for (var mm = -20; mm <= 20; mm += 10) { var xx = X(mm / 1000); c.beginPath(); c.moveTo(xx, T); c.lineTo(xx, h - B); c.stroke(); c.fillText(mm + (mm === 20 ? ' mm' : ''), Math.min(w - 20, xx), h - 6); }
        if (S.env) {
          c.strokeStyle = 'rgba(230,236,255,0.45)'; c.setLineDash([4, 4]); c.beginPath();
          for (var i = 0; i <= w; i++) { var ym = (i - Lm) / (w - 2 * Lm) * 2 * YMAX - YMAX, e = inten(ym).env; if (i) c.lineTo(i, Y(e)); else c.moveTo(i, Y(e)); }
          c.stroke(); c.setLineDash([]);
        }
        c.strokeStyle = css(1); c.lineWidth = 1.5; c.beginPath();
        for (i = 0; i <= w * 2; i++) { var y2 = (i / 2 - Lm) / (w - 2 * Lm) * 2 * YMAX - YMAX, v = inten(y2).I; if (i) c.lineTo(i / 2, Y(v)); else c.moveTo(0, Y(v)); }
        c.stroke();
      }

      update(); draw();
    },
    destroy: function () {}
  });
})();

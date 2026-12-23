/* OPEN LAB — Snell's Law & Refraction (Fresnel intensities, TIR, prism dispersion) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var DEG = Math.PI / 180;
  var MEDIA = {
    air: { label: 'Air', n: 1.000, col: 'rgba(91,155,255,0.03)' },
    water: { label: 'Water', n: 1.333, col: 'rgba(86,200,255,0.16)' },
    glass: { label: 'Glass', n: 1.50, col: 'rgba(160,230,220,0.18)' },
    diamond: { label: 'Diamond', n: 2.42, col: 'rgba(230,236,255,0.24)' },
    custom: { label: 'Custom n', n: null, col: 'rgba(185,139,255,0.18)' }
  };
  var PRISMS = { // Cauchy n(λ) = A + B/λ², λ in µm
    crown: { label: 'Crown glass', A: 1.5046, B: 0.00420 },
    flint: { label: 'Dense flint glass', A: 1.6200, B: 0.01300 },
    diamond: { label: 'Diamond', A: 2.3800, B: 0.01210 },
    water: { label: 'Water', A: 1.3199, B: 0.00310 }
  };

  function wlRGB(l) { // visible wavelength (nm) → css colour
    var r = 0, g = 0, b = 0;
    if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { g = (l - 440) / 50; b = 1; } else if (l < 510) { g = 1; b = (510 - l) / 20; }
    else if (l < 580) { r = (l - 510) / 70; g = 1; } else if (l < 645) { r = 1; g = (645 - l) / 65; } else r = 1;
    var f = l < 420 ? 0.3 + 0.7 * (l - 380) / 40 : l > 700 ? 0.3 + 0.7 * (780 - l) / 80 : 1;
    return 'rgb(' + [r, g, b].map(function (v) { return Math.round(255 * Math.pow(v * f, 0.8)); }).join(',') + ')';
  }
  function fresnel(n1, n2, ci, ct) {
    var rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), rp = (n2 * ci - n1 * ct) / (n2 * ci + n1 * ct);
    return (rs * rs + rp * rp) / 2;
  }

  OL.register({
    id: 'snell',
    section: 'Optics',
    title: 'Snell’s Law & Refraction',
    level: 'Beginner',
    desc: 'Bend light between media and find the critical angle.',

    init: function (stage, ui) {
      var S = { mode: 'refract', m1: 'air', m2: 'water', c1: 1.6, c2: 1.6, th: 40, prot: true, prism: 'flint', beam: 10, rot: 0, drag: false, res: null };
      function n1() { return S.m1 === 'custom' ? S.c1 : MEDIA[S.m1].n; }
      function n2() { return S.m2 === 'custom' ? S.c2 : MEDIA[S.m2].n; }

      var cv = ui.canvas(function () { draw(); });
      var banner = ui.banner();
      ui.hint('Drag the laser to change the angle of incidence.');

      ui.group('Mode');
      ui.select({ label: 'Experiment', value: 'refract', options: [{ value: 'refract', label: 'Refraction at a boundary' }, { value: 'prism', label: 'Prism with white light' }], onChange: function (v) { S.mode = v; draw(); } });

      ui.group('Boundary');
      var mOpts = Object.keys(MEDIA).map(function (k) { return { value: k, label: MEDIA[k].label + (MEDIA[k].n ? ' (n = ' + MEDIA[k].n + ')' : '') }; });
      ui.select({ label: 'Top medium (laser side)', value: S.m1, options: mOpts, onChange: function (v) { S.m1 = v; sc1.setDisabled(v !== 'custom'); draw(); } });
      var sc1 = ui.slider({ label: 'Custom n (top)', min: 1, max: 3, step: 0.01, value: S.c1, decimals: 2, onInput: function (v) { S.c1 = v; draw(); } });
      ui.select({ label: 'Bottom medium', value: S.m2, options: mOpts, onChange: function (v) { S.m2 = v; sc2.setDisabled(v !== 'custom'); draw(); } });
      var sc2 = ui.slider({ label: 'Custom n (bottom)', min: 1, max: 3, step: 0.01, value: S.c2, decimals: 2, onInput: function (v) { S.c2 = v; draw(); } });
      sc1.setDisabled(true); sc2.setDisabled(true);
      var sTh = ui.slider({ label: 'Angle of incidence θ₁', min: 0, max: 89, step: 0.5, value: S.th, decimals: 1, unit: '°', onInput: function (v) { S.th = v; draw(); } });
      ui.toggle({ label: 'Protractor', value: true, onChange: function (v) { S.prot = v; draw(); } });

      ui.group('Prism');
      ui.select({ label: 'Prism material', value: S.prism, options: Object.keys(PRISMS).map(function (k) { return { value: k, label: PRISMS[k].label }; }), onChange: function (v) { S.prism = v; draw(); } });
      ui.slider({ label: 'Beam angle', min: -25, max: 25, step: 0.5, value: S.beam, decimals: 1, unit: '°', onInput: function (v) { S.beam = v; draw(); } });
      ui.slider({ label: 'Prism rotation', min: -30, max: 30, step: 1, value: 0, unit: '°', onInput: function (v) { S.rot = v; draw(); } });

      ui.group('Measurements');
      var R = ui.readouts([
        { key: 'a', label: 'θ₁ / beam in', unit: '°', decimals: 1 },
        { key: 'b', label: 'θ₂ / deviation', unit: '°', decimals: 1 },
        { key: 'c', label: 'Critical angle', unit: '°', decimals: 1 },
        { key: 'r', label: 'Reflected', unit: '%', decimals: 1 }
      ]);
      var info = ui.note('');

      ui.group('Results');
      ui.table({
        filename: 'snell-results',
        columns: [
          { key: 'mode', label: 'Mode' }, { key: 'media', label: 'Media' }, { key: 'a', label: 'θ₁', unit: '°', decimals: 1 },
          { key: 'b', label: 'θ₂ / dev.', unit: '°', decimals: 1 }, { key: 'r', label: 'Reflected', unit: '%', decimals: 1 }, { key: 'note', label: 'Note' }
        ],
        record: function () { return S.res; }
      });

      ui.learn({
        title: 'Refraction and Snell’s law',
        theory: [
          'Light slows down in denser materials. The refractive index n says how much: n = c / v. When light crosses a boundary at an angle, the change of speed bends it.',
          { f: 'n₁ · sin θ₁ = n₂ · sin θ₂' },
          { ul: ['Angles are measured from the normal (the dashed line at 90° to the surface).', 'Into a higher n, light bends toward the normal; into a lower n, away from it.', 'Some light is always reflected. The Fresnel equations give how much — more at steep (grazing) angles.'] },
          { h: 'Total internal reflection' },
          'Going from high n to low n, there is a critical angle beyond which no light gets out: it is all reflected. Optical fibres and diamonds’ sparkle rely on this.',
          { f: 'sin θc = n₂ / n₁' },
          { h: 'Dispersion' },
          'n is slightly larger for violet than for red light, so a prism bends violet more and spreads white light into a spectrum.'
        ],
        quiz: [
          { q: 'Light passes from air into water at 30°. The refracted ray…', options: ['Bends toward the normal', 'Bends away from the normal', 'Goes straight on', 'Is totally reflected'], answer: 0, why: 'Water has the higher index, so θ₂ < θ₁.' },
          { q: 'Total internal reflection can happen when light goes…', options: ['From air into glass', 'From glass into air', 'From air into water', 'Any direction'], answer: 1, why: 'TIR needs light travelling into a lower index.' },
          { q: 'In a glass prism, which colour is bent the most?', options: ['Red', 'Yellow', 'Green', 'Violet'], answer: 3, why: 'Glass has a higher index for shorter wavelengths.' }
        ]
      });

      /* layout & interaction */
      function L() { var w = cv.w, h = cv.h; return { w: w, h: h, px: w / 2, py: h / 2, R: Math.hypot(w, h) }; }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) { if (S.mode !== 'refract') return; var p = ptr(e), Ly = L(); if (p.y < Ly.py - 10) { S.drag = true; cv.cv.setPointerCapture(e.pointerId); aim(p); } });
      cv.cv.addEventListener('pointermove', function (e) { if (S.drag) aim(ptr(e)); });
      function end() { S.drag = false; }
      cv.cv.addEventListener('pointerup', end); cv.cv.addEventListener('pointercancel', end);
      function aim(p) {
        var Ly = L(), a = Math.atan2(Math.abs(Ly.px - p.x), Math.max(1, Ly.py - p.y)) / DEG;
        S.th = Math.round(OL.clamp(a, 0, 89) * 2) / 2; sTh.set(S.th); draw();
      }

      /* drawing */
      function ray(c, x0, y0, x1, y1, col, I) {
        var a = Math.max(0.05, Math.min(1, I));
        c.globalAlpha = a * 0.35; c.strokeStyle = col; c.lineWidth = 9; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
        c.globalAlpha = a; c.lineWidth = 2.5; c.stroke(); c.globalAlpha = 1;
      }
      function bg(c, w, h) {
        var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0e1530'); g.addColorStop(1, '#0b1020');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
      }
      function draw() { banner.hide(); if (S.mode === 'prism') drawPrism(); else drawRefract(); }

      function drawRefract() {
        var c = cv.ctx, Ly = L(), w = Ly.w, h = Ly.h, P = { x: Ly.px, y: Ly.py }, a1 = n1(), a2 = n2();
        bg(c, w, h);
        c.fillStyle = MEDIA[S.m1].col; c.fillRect(0, 0, w, P.y); c.fillStyle = MEDIA[S.m2].col; c.fillRect(0, P.y, w, h - P.y);
        c.strokeStyle = 'rgba(230,236,255,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, P.y); c.lineTo(w, P.y); c.stroke();
        c.fillStyle = '#93a0c4'; c.font = '600 13px system-ui, sans-serif'; c.textAlign = 'left';
        c.fillText(MEDIA[S.m1].label + '  n₁ = ' + a1.toFixed(2), 14, 22); c.fillText(MEDIA[S.m2].label + '  n₂ = ' + a2.toFixed(2), 14, h - 14);
        c.setLineDash([6, 6]); c.strokeStyle = 'rgba(230,236,255,0.4)'; c.beginPath(); c.moveTo(P.x, 0); c.lineTo(P.x, h); c.stroke(); c.setLineDash([]);
        var pr = Math.min(w, h) * 0.32;
        if (S.prot) {
          c.strokeStyle = 'rgba(255,216,77,0.45)'; c.lineWidth = 1; c.beginPath(); c.arc(P.x, P.y, pr, 0, 7); c.stroke();
          c.fillStyle = 'rgba(255,216,77,0.8)'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
          for (var d = 0; d < 360; d += 5) {
            var an = d * DEG, len = d % 30 === 0 ? 12 : d % 10 === 0 ? 8 : 4;
            c.beginPath(); c.moveTo(P.x + Math.sin(an) * pr, P.y - Math.cos(an) * pr); c.lineTo(P.x + Math.sin(an) * (pr - len), P.y - Math.cos(an) * (pr - len)); c.stroke();
            if (d % 30 === 0) { var lab = d <= 90 ? d : d <= 270 ? Math.abs(180 - d) : 360 - d; c.fillText(lab + '°', P.x + Math.sin(an) * (pr + 14), P.y - Math.cos(an) * (pr + 14) + 3); }
          }
        }
        var t1 = S.th * DEG, s2 = a1 / a2 * Math.sin(t1), tir = s2 > 1, ci = Math.cos(t1), Rf = 1, t2 = null;
        if (!tir) { t2 = Math.asin(s2); Rf = fresnel(a1, a2, ci, Math.cos(t2)); }
        var src = { x: P.x - Math.sin(t1) * pr * 1.25, y: P.y - Math.cos(t1) * pr * 1.25 };
        ray(c, src.x, src.y, P.x, P.y, '#ff3b3b', 1);
        ray(c, P.x, P.y, P.x + Math.sin(t1) * Ly.R, P.y - Math.cos(t1) * Ly.R, '#ff3b3b', Rf);
        if (!tir) ray(c, P.x, P.y, P.x + Math.sin(t2) * Ly.R, P.y + Math.cos(t2) * Ly.R, '#ff3b3b', 1 - Rf);
        // angle arcs
        c.lineWidth = 2; c.strokeStyle = '#4fe0c6'; c.beginPath(); c.arc(P.x, P.y, 50, -Math.PI / 2 - t1, -Math.PI / 2); c.stroke();
        c.fillStyle = '#4fe0c6'; c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText('θ₁ ' + S.th.toFixed(1) + '°', P.x - 8, P.y - 56);
        if (!tir) { c.strokeStyle = '#ffb547'; c.beginPath(); c.arc(P.x, P.y, 50, Math.PI / 2 - t2, Math.PI / 2); c.stroke(); c.fillStyle = '#ffb547'; c.textAlign = 'left'; c.fillText('θ₂ ' + (t2 / DEG).toFixed(1) + '°', P.x + 8, P.y + 66); }
        c.textAlign = 'left'; c.fillStyle = '#e6ecff'; c.font = '11px ui-monospace, Menlo, monospace';
        c.fillText('reflected ' + (Rf * 100).toFixed(1) + '%', P.x + Math.sin(t1) * pr * 0.7 + 8, P.y - Math.cos(t1) * pr * 0.7);
        if (!tir) c.fillText('refracted ' + ((1 - Rf) * 100).toFixed(1) + '%', P.x + Math.sin(t2) * pr * 0.7 + 8, P.y + Math.cos(t2) * pr * 0.7 + 12);
        // laser body
        c.save(); c.translate(src.x, src.y); c.rotate(Math.atan2(P.y - src.y, P.x - src.x));
        c.fillStyle = '#5c6478'; c.fillRect(-46, -9, 46, 18); c.fillStyle = '#2a3560'; c.fillRect(-46, -9, 10, 18);
        c.fillStyle = '#ff3b3b'; c.fillRect(-4, -4, 4, 8);
        if (S.drag) { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.strokeRect(-50, -13, 54, 26); }
        c.restore();
        var crit = a1 > a2 ? Math.asin(a2 / a1) / DEG : null;
        if (tir) banner.show('Total internal reflection — θ₁ is above the critical angle (' + crit.toFixed(1) + '°)');
        R.a(S.th); R.b(tir ? 'TIR' : t2 / DEG); R.c(crit == null ? 'none' : crit); R.r(Rf * 100);
        info.textContent = 'n₁ sin θ₁ = ' + (a1 * Math.sin(t1)).toFixed(3) + (tir ? ' — too big for n₂ (max ' + a2.toFixed(3) + ').' : '   n₂ sin θ₂ = ' + (a2 * Math.sin(t2)).toFixed(3));
        S.res = { mode: 'Boundary', media: MEDIA[S.m1].label + ' (' + a1.toFixed(2) + ') → ' + MEDIA[S.m2].label + ' (' + a2.toFixed(2) + ')', a: S.th, b: tir ? 'TIR' : t2 / DEG, r: Rf * 100, note: crit == null ? 'no critical angle' : 'θc ' + crit.toFixed(1) + '°' };
      }

      function drawPrism() {
        var c = cv.ctx, Ly = L(), w = Ly.w, h = Ly.h, pm = PRISMS[S.prism];
        bg(c, w, h);
        var cx = w * 0.45, cy = h * 0.52, side = Math.min(w * 0.42, h * 0.62), rad = side / Math.sqrt(3), rot = S.rot * DEG, poly = [];
        for (var i = 0; i < 3; i++) { var an = -Math.PI / 2 + rot + i * 2 * Math.PI / 3; poly.push([cx + Math.cos(an) * rad, cy + Math.sin(an) * rad]); }
        var g = c.createLinearGradient(poly[0][0], poly[0][1], cx, cy + rad / 2); g.addColorStop(0, 'rgba(200,240,255,0.22)'); g.addColorStop(1, 'rgba(120,160,255,0.10)');
        c.fillStyle = g; c.strokeStyle = 'rgba(230,236,255,0.6)'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(poly[0][0], poly[0][1]); c.lineTo(poly[1][0], poly[1][1]); c.lineTo(poly[2][0], poly[2][1]); c.closePath(); c.fill(); c.stroke();
        // white beam aimed at the middle of the left face
        var M = [(poly[0][0] + poly[2][0]) / 2, (poly[0][1] + poly[2][1]) / 2], ba = -S.beam * DEG, dir = [Math.cos(ba), Math.sin(ba)];
        var o = [M[0] - dir[0] * w, M[1] - dir[1] * w];
        c.globalCompositeOperation = 'lighter';
        var devs = {}, enter = null;
        for (var l = 400; l <= 700; l += 20) {
          var n = pm.A + pm.B / Math.pow(l / 1000, 2), segs = trace(poly, o, dir, n), col = wlRGB(l);
          segs.forEach(function (s, k) { if (k > 0) ray(c, s[0], s[1], s[2], s[3], col, s[4] * 0.55); });
          enter = segs[0];
          var last = segs[segs.length - 1], d2 = Math.atan2(last[3] - last[1], last[2] - last[0]);
          devs[l] = { dev: Math.abs(Math.atan2(Math.sin(d2 - ba), Math.cos(d2 - ba))) / DEG, n: n };
        }
        if (enter) ray(c, enter[0], enter[1], enter[2], enter[3], '#ffffff', 0.9);
        c.globalCompositeOperation = 'source-over';
        var spread = devs[400].dev - devs[700].dev;
        c.fillStyle = '#93a0c4'; c.font = '600 13px system-ui, sans-serif'; c.textAlign = 'left';
        c.fillText(pm.label + ' prism   n(red 700) = ' + devs[700].n.toFixed(3) + '   n(violet 400) = ' + devs[400].n.toFixed(3), 14, 22);
        R.a(S.beam); R.b(devs[580].dev); R.c(Math.asin(1 / devs[580].n) / DEG); R.r('—');
        info.textContent = 'Deviation: red ' + devs[700].dev.toFixed(1) + '°, violet ' + devs[400].dev.toFixed(1) + '°. Spectrum spread ' + spread.toFixed(2) + '°.';
        S.res = { mode: 'Prism', media: pm.label, a: S.beam, b: devs[580].dev, r: '—', note: 'spread ' + spread.toFixed(2) + '°' };
      }

      function trace(poly, o, d, n) {
        var segs = [], inside = false, I = 1, p = o.slice(), dir = d.slice();
        for (var k = 0; k < 8; k++) {
          var best = null;
          for (var e = 0; e < 3; e++) {
            var a = poly[e], b = poly[(e + 1) % 3], ex = b[0] - a[0], ey = b[1] - a[1], den = dir[0] * ey - dir[1] * ex;
            if (Math.abs(den) < 1e-9) continue;
            var t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, u = ((a[0] - p[0]) * dir[1] - (a[1] - p[1]) * dir[0]) / den;
            if (t > 1e-6 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t: t, e: e, ex: ex, ey: ey };
          }
          if (!best) { segs.push([p[0], p[1], p[0] + dir[0] * 3000, p[1] + dir[1] * 3000, I]); break; }
          var hx = p[0] + dir[0] * best.t, hy = p[1] + dir[1] * best.t;
          segs.push([p[0], p[1], hx, hy, I]);
          var len = Math.hypot(best.ex, best.ey), nx = best.ey / len, ny = -best.ex / len; // a normal of the edge
          if (nx * dir[0] + ny * dir[1] > 0) { nx = -nx; ny = -ny; } // make it face the incoming ray
          var eta = inside ? n : 1 / n, ci = -(nx * dir[0] + ny * dir[1]), kk = 1 - eta * eta * (1 - ci * ci);
          if (kk < 0) { dir = [dir[0] + 2 * ci * nx, dir[1] + 2 * ci * ny]; }
          else {
            var ct = Math.sqrt(kk);
            I *= 1 - fresnel(inside ? n : 1, inside ? 1 : n, ci, ct);
            dir = [eta * dir[0] + (eta * ci - ct) * nx, eta * dir[1] + (eta * ci - ct) * ny]; inside = !inside;
          }
          p = [hx, hy];
        }
        return segs;
      }

      draw();
    },
    destroy: function () {}
  });
})();

/* OPEN LAB — Magnetic Field & Compass (two-pole bar magnet model + optional Earth field) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var PX_PER_CM = 10;           // drawing scale
  var B_EARTH = 50;             // µT, horizontal component idealised, pointing "up" (north) on screen

  OL.register({
    id: 'magnetic-field',
    section: 'Magnetism',
    title: 'Magnetic Field & Compass',
    level: 'Beginner',
    desc: 'Map the field around a bar magnet with a compass.',

    init: function (stage, ui) {
      var S = {
        mx: 0, my: 0, flip: false, strength: 0.75, earth: false,
        cx: 0, cy: 0, ang: -Math.PI / 2, angV: 0,
        showLines: true, showGrid: true, drag: null, off: { x: 0, y: 0 }, placed: false
      };
      var ML = 140, MW = 36; // magnet length / width in px

      var cv = ui.canvas(function (w, h) { if (!S.placed) place(w, h); draw(); });
      ui.hint('Drag the magnet and the compass. The compass needle swings to follow the field.');

      function place(w, h) {
        S.mx = w * 0.42; S.my = h * 0.5; S.cx = w * 0.42 + 190; S.cy = h * 0.5 - 90; S.placed = true;
        if (S.cx > w - 40) S.cx = w - 50;
      }

      /* Controls */
      ui.group('Bar magnet');
      ui.slider({ label: 'Strength', min: 0, max: 100, step: 1, value: 75, unit: '%', onInput: function (v) { S.strength = v / 100; } });
      var rowM = ui.row();
      ui.button('⇄ Flip polarity', function () { S.flip = !S.flip; }, 'btn--accent', rowM);
      ui.button('Centre', function () { place(cv.w, cv.h); }, '', rowM);

      ui.group('Show');
      ui.toggle({ label: 'Field lines', value: true, onChange: function (v) { S.showLines = v; } });
      ui.toggle({ label: 'Grid of compass needles', value: true, onChange: function (v) { S.showGrid = v; } });
      ui.toggle({ label: 'Earth’s field (≈ 50 µT, north is up)', value: false, onChange: function (v) { S.earth = v; } });

      ui.group('At the compass');
      var R = ui.readouts([
        { key: 'B', label: '|B| total', unit: 'µT', decimals: 1 },
        { key: 'dir', label: 'Direction', unit: '°', decimals: 0 },
        { key: 'r', label: 'Distance to centre', unit: 'cm', decimals: 1 },
        { key: 'bm', label: 'Magnet only', unit: 'µT', decimals: 1 }
      ]);
      ui.note('Direction is measured anticlockwise from the right (east) side of the screen.');

      ui.group('Results');
      ui.table({
        filename: 'magnetic-field-results',
        columns: [
          { key: 's', label: 'Strength', unit: '%', decimals: 0 },
          { key: 'r', label: 'Distance', unit: 'cm', decimals: 1 },
          { key: 'B', label: '|B|', unit: 'µT', decimals: 1 },
          { key: 'dir', label: 'Direction', unit: '°', decimals: 0 },
          { key: 'earth', label: 'Earth field' }
        ],
        record: function () {
          var b = field(S.cx, S.cy, true), m = field(S.cx, S.cy, false);
          return { s: S.strength * 100, r: dist() / PX_PER_CM, B: Math.hypot(b.x, b.y), dir: dirDeg(b), earth: S.earth ? 'on' : 'off', bm: Math.hypot(m.x, m.y) };
        }
      });

      ui.learn({
        title: 'Magnetic fields',
        theory: [
          'Every magnet has a north pole and a south pole. Around it is a magnetic field: a region where other magnets and compass needles feel a force. Field lines leave the north pole and curve round to enter the south pole.',
          { h: 'Field lines' },
          { ul: ['Lines never cross.', 'Where lines are close together the field is strong.', 'A compass needle lines up along the field, with its north end pointing the way the lines go.'] },
          { h: 'How strong is the field?' },
          'This lab models the bar magnet as two poles. Far from a magnet the field falls off quickly, roughly as the cube of the distance, like a dipole:',
          { f: 'B ≈ (μ₀ / 4π) · 2m / r³   (on the axis)' },
          { f: 'B_total = B_magnet + B_Earth   (vectors add)' },
          'Earth itself acts like a huge, weak magnet, about 25 to 65 µT at the surface. Turn it on and move the compass far from the magnet: the needle settles pointing north. Close to the magnet, the magnet wins.'
        ],
        quiz: [
          { q: 'Outside a bar magnet, field lines run…', options: ['From S to N', 'From N to S', 'Straight out to infinity', 'In circles around the middle'], answer: 1, why: 'By convention lines leave north and enter south outside the magnet.' },
          { q: 'You double the distance from a magnet (far away). The field becomes about…', options: ['½ as strong', '¼ as strong', '⅛ as strong', 'Twice as strong'], answer: 2, why: 'A dipole field falls off as 1/r³, and 2³ = 8.' },
          { q: 'The north end of a compass needle points to Earth’s geographic north because…', options: ['Earth’s magnetic south pole is near geographic north', 'Opposite charges attract', 'Gravity pulls it', 'Iron is heavier at the north end'], answer: 0, why: 'Opposite poles attract, so the pole near geographic north is magnetically a south pole.' }
        ]
      });

      /* Field model */
      function poles() {
        var s = S.flip ? -1 : 1, half = ML / 2 - 8;
        return { nx: S.mx + s * half, ny: S.my, sx: S.mx - s * half, sy: S.my };
      }
      var Q = 260 * 70 * 70; // µT·px² per pole at 100%
      function field(x, y, withEarth) {
        var p = poles(), q = Q * S.strength, bx = 0, by = 0;
        var dx = x - p.nx, dy = y - p.ny, d2 = Math.max(dx * dx + dy * dy, 64), d3 = d2 * Math.sqrt(d2);
        bx += q * dx / d3; by += q * dy / d3;
        dx = x - p.sx; dy = y - p.sy; d2 = Math.max(dx * dx + dy * dy, 64); d3 = d2 * Math.sqrt(d2);
        bx -= q * dx / d3; by -= q * dy / d3;
        if (withEarth && S.earth) by -= B_EARTH; // screen y points down, north is up
        return { x: bx, y: by };
      }
      function dirDeg(b) { var a = Math.atan2(-b.y, b.x) * 180 / Math.PI; return a < 0 ? a + 360 : a; }
      function dist() { return Math.hypot(S.cx - S.mx, S.cy - S.my); }

      /* Interaction */
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e);
        if (Math.hypot(p.x - S.cx, p.y - S.cy) < 38) S.drag = 'compass';
        else if (Math.abs(p.x - S.mx) < ML / 2 + 8 && Math.abs(p.y - S.my) < MW / 2 + 10) S.drag = 'magnet';
        else return;
        S.off.x = (S.drag === 'compass' ? S.cx : S.mx) - p.x;
        S.off.y = (S.drag === 'compass' ? S.cy : S.my) - p.y;
        cv.cv.setPointerCapture(e.pointerId);
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return;
        var p = ptr(e), x = OL.clamp(p.x + S.off.x, 20, cv.w - 20), y = OL.clamp(p.y + S.off.y, 20, cv.h - 20);
        if (S.drag === 'compass') { S.cx = x; S.cy = y; } else { S.mx = x; S.my = y; }
      });
      function end() { S.drag = null; }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);
      cv.cv.addEventListener('dblclick', function () { S.flip = !S.flip; });

      /* Loop: compass needle as a damped rotor */
      ui.loop(function (dt) {
        var b = field(S.cx, S.cy, true), mag = Math.hypot(b.x, b.y);
        if (mag > 1e-6 && dt > 0) {
          var target = Math.atan2(b.y, b.x), diff = Math.atan2(Math.sin(target - S.ang), Math.cos(target - S.ang));
          var k = 40 * Math.min(1, mag / 30) + 4;
          S.angV += (k * Math.sin(diff) - 5 * S.angV) * dt;
          S.ang += S.angV * dt;
        }
        var m = field(S.cx, S.cy, false);
        R.B(mag); R.dir(dirDeg(b)); R.r(dist() / PX_PER_CM); R.bm(Math.hypot(m.x, m.y));
        draw();
      });

      /* Drawing */
      function traceLine(c, x, y, dir, w, h) {
        var p = poles(), pts = [[x, y]], i, step = 4;
        for (i = 0; i < 700; i++) {
          var b1 = field(x, y, true), m1 = Math.hypot(b1.x, b1.y);
          if (m1 < 1e-6) break;
          var hx = x + dir * step * 0.5 * b1.x / m1, hy = y + dir * step * 0.5 * b1.y / m1;
          var b2 = field(hx, hy, true), m2 = Math.hypot(b2.x, b2.y);
          if (m2 < 1e-6) break;
          x += dir * step * b2.x / m2; y += dir * step * b2.y / m2;
          pts.push([x, y]);
          if (x < -60 || y < -60 || x > w + 60 || y > h + 60) break;
          if (Math.hypot(x - (dir > 0 ? p.sx : p.nx), y - (dir > 0 ? p.sy : p.ny)) < 6) break;
        }
        c.beginPath();
        pts.forEach(function (q, k) { if (k) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
        c.stroke();
        // arrowhead mid-way
        var mid = Math.floor(pts.length / 2);
        if (pts.length > 8) {
          var a = pts[mid], bb = pts[mid + 1], ang = Math.atan2(bb[1] - a[1], bb[0] - a[0]) + (dir < 0 ? Math.PI : 0);
          c.save(); c.translate(a[0], a[1]); c.rotate(ang);
          c.beginPath(); c.moveTo(6, 0); c.lineTo(-4, -4); c.lineTo(-4, 4); c.closePath(); c.fill(); c.restore();
        }
      }

      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h, i, j;
        var bg = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h));
        bg.addColorStop(0, '#111a38'); bg.addColorStop(1, '#0b1020');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        if (S.strength <= 0 && !S.earth) { drawMagnet(c); drawCompass(c); return; }

        if (S.showGrid) {
          var gs = 34;
          for (i = gs / 2; i < w; i += gs) for (j = gs / 2; j < h; j += gs) {
            var b = field(i, j, true), m = Math.hypot(b.x, b.y);
            if (m < 1e-6) continue;
            var a = Math.atan2(b.y, b.x), alpha = OL.clamp(Math.log10(m + 1) / 3, 0.12, 0.95);
            c.save(); c.translate(i, j); c.rotate(a); c.globalAlpha = alpha;
            c.fillStyle = '#ff5a6e'; c.beginPath(); c.moveTo(10, 0); c.lineTo(0, -2.6); c.lineTo(0, 2.6); c.fill();
            c.fillStyle = '#dfe6ff'; c.beginPath(); c.moveTo(-10, 0); c.lineTo(0, -2.6); c.lineTo(0, 2.6); c.fill();
            c.restore();
          }
          c.globalAlpha = 1;
        }

        if (S.showLines && S.strength > 0) {
          var p = poles(), n = 18;
          c.strokeStyle = 'rgba(255,111,174,0.55)'; c.fillStyle = 'rgba(255,111,174,0.85)'; c.lineWidth = 1.3;
          for (i = 0; i < n; i++) {
            var t = (i + 0.5) / n * Math.PI * 2;
            traceLine(c, p.nx + Math.cos(t) * 9, p.ny + Math.sin(t) * 9, 1, w, h);
          }
          if (S.earth) for (i = 0; i < 4; i++) {
            var t2 = (i + 0.5) / 4 * Math.PI * 2;
            traceLine(c, p.sx + Math.cos(t2) * 9, p.sy + Math.sin(t2) * 9, -1, w, h);
          }
        }
        if (S.earth) {
          c.fillStyle = 'rgba(230,236,255,0.75)'; c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'right';
          c.fillText('↑ Geographic north', w - 14, 22);
        }
        drawMagnet(c); drawCompass(c);
      }

      function drawMagnet(c) {
        var x = S.mx - ML / 2, y = S.my - MW / 2, nLeft = S.flip;
        c.save();
        c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 14; c.shadowOffsetY = 4;
        c.fillStyle = nLeft ? '#e8445a' : '#3f7bff'; c.fillRect(x, y, ML / 2, MW);
        c.fillStyle = nLeft ? '#3f7bff' : '#e8445a'; c.fillRect(x + ML / 2, y, ML / 2, MW);
        c.restore();
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x, y, ML, 6);
        c.globalAlpha = 0.35 + 0.65 * S.strength;
        c.fillStyle = '#fff'; c.font = '700 18px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText(nLeft ? 'N' : 'S', x + ML / 4, S.my + 6); c.fillText(nLeft ? 'S' : 'N', x + 3 * ML / 4, S.my + 6);
        c.globalAlpha = 1;
        if (S.drag === 'magnet') { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.strokeRect(x - 4, y - 4, ML + 8, MW + 8); }
      }

      function drawCompass(c) {
        var r = 32;
        c.save(); c.translate(S.cx, S.cy);
        c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 12;
        c.fillStyle = '#1b2450'; c.beginPath(); c.arc(0, 0, r + 4, 0, 7); c.fill();
        c.shadowBlur = 0;
        c.fillStyle = '#e9edf8'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
        c.strokeStyle = '#8b96b8'; c.lineWidth = 1;
        for (var k = 0; k < 16; k++) {
          var a = k * Math.PI / 8, l = k % 4 === 0 ? 6 : 3;
          c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r - l), Math.sin(a) * (r - l)); c.stroke();
        }
        c.rotate(S.ang);
        c.fillStyle = '#e8445a'; c.beginPath(); c.moveTo(r - 5, 0); c.lineTo(0, -5); c.lineTo(0, 5); c.fill();
        c.fillStyle = '#5a6584'; c.beginPath(); c.moveTo(-(r - 5), 0); c.lineTo(0, -5); c.lineTo(0, 5); c.fill();
        c.fillStyle = '#1b2450'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill();
        c.restore();
        if (S.drag === 'compass') { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.beginPath(); c.arc(S.cx, S.cy, r + 9, 0, 7); c.stroke(); }
        var b = field(S.cx, S.cy, true);
        c.fillStyle = 'rgba(230,236,255,0.85)'; c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
        c.fillText(OL.fmt(Math.hypot(b.x, b.y), 1) + ' µT', S.cx, S.cy + r + 22);
      }
    },

    destroy: function () {}
  });
})();

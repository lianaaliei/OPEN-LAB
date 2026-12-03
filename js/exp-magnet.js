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

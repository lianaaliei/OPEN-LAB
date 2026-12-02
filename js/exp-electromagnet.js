/* OPEN LAB — Electromagnet (solenoid field, compass, paperclips) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var MU0 = 4 * Math.PI * 1e-7, LEN = 0.1, EARTH = 50, AC_HZ = 0.5, BSAT = 1800;

  OL.register({
    id: 'electromagnet',
    section: 'Magnetism',
    title: 'Electromagnet',
    level: 'Intermediate',
    desc: 'Turns, current and field strength of a coil.',

    init: function (stage, ui) {
      var S = {
        src: 'dc', N: 100, I: 2, iron: false, rev: false, t: 0, flow: 0, lines: true,
        comp: { x: null, y: null, ang: -Math.PI / 2, w: 0 }, drag: false, cache: null, clips: [], hist: [], gTick: 0
      };
      for (var k = 0; k < 8; k++) S.clips.push({ k: k, x: null, y: null, rot: (k * 37 % 60 - 30) * Math.PI / 180, held: false });

      var cv = ui.canvas(function () { S.cache = null; draw(); });
      ui.hint('Drag the compass around the coil to explore the field.');

      ui.group('Power source');
      ui.select({ label: 'Source', value: 'dc', options: [{ value: 'dc', label: 'Battery (DC)' }, { value: 'ac', label: 'AC supply (slowed to 0.5 Hz)' }], onChange: function (v) { S.src = v; S.cache = null; tRev.el.style.opacity = v === 'dc' ? 1 : 0.4; } });
      ui.slider({ label: 'Current (peak for AC)', min: 0, max: 5, step: 0.1, value: S.I, decimals: 1, unit: 'A', onInput: function (v) { S.I = v; S.cache = null; } });
      var tRev = ui.toggle({ label: 'Reverse battery', value: false, onChange: function (v) { S.rev = v; S.cache = null; } });

      ui.group('Coil');
      ui.slider({ label: 'Turns of wire', min: 10, max: 200, step: 10, value: S.N, onInput: function (v) { S.N = v; S.cache = null; } });
      ui.toggle({ label: 'Iron core', value: false, onChange: function (v) { S.iron = v; S.cache = null; } });
      ui.toggle({ label: 'Field lines', value: true, onChange: function (v) { S.lines = v; } });

      ui.group('Field');
      var R = ui.readouts([
        { key: 'Bc', label: 'B at coil centre', unit: 'mT', decimals: 2 },
        { key: 'Bp', label: 'B at compass', unit: 'μT', decimals: 1 },
        { key: 'clips', label: 'Paperclips held', unit: '', decimals: 0 },
        { key: 'pole', label: 'North pole', unit: '', decimals: 0 }
      ]);
      ui.note('The compass also feels Earth’s field (about 50 μT, pointing up the screen). Far from the coil, Earth wins.');
      var graph = ui.graph({ title: 'Field at centre vs time', series: [{ color: '#ff6fae' }], xLabel: 't (s)', yLabel: 'B (mT)', height: 110, xMin: 6 });

      ui.group('Results');
      ui.table({
        filename: 'electromagnet-results',
        columns: [
          { key: 'src', label: 'Source' }, { key: 'N', label: 'Turns', decimals: 0 }, { key: 'I', label: 'Current', unit: 'A', decimals: 1 },
          { key: 'core', label: 'Core' }, { key: 'B', label: 'B centre', unit: 'mT', decimals: 2 }, { key: 'clips', label: 'Clips', decimals: 0 }
        ],
        record: function () { return { src: S.src.toUpperCase(), N: S.N, I: S.I, core: S.iron ? 'Iron' : 'Air', B: Bpeak(), clips: clipTarget() }; }
      });

      ui.learn({
        title: 'Electromagnets',
        theory: [
          'An electric current makes a magnetic field around the wire. Wind the wire into a coil (a solenoid) and the fields of all the turns add up, making a field like a bar magnet’s.',
          { f: 'B = μ₀ · μr · N · I / L' },
          { ul: ['N is the number of turns and L the coil length (10 cm here).', 'More turns or more current → stronger field.', 'An iron core concentrates the field hundreds of times (μr is large) until the iron saturates.', 'Reverse the current and the north and south poles swap.', 'With AC the poles swap back and forth, so a compass needle swings, but iron is still attracted.'] },
          { h: 'Right-hand grip rule' },
          'Curl the fingers of your right hand in the direction of the current around the coil: your thumb points to the north pole.'
        ],
        quiz: [
          { q: 'Which change does NOT make an electromagnet stronger?', options: ['More turns', 'More current', 'Adding an iron core', 'Reversing the current'], answer: 3, why: 'Reversing swaps the poles but keeps the strength the same.' },
          { q: 'Doubling both the turns and the current multiplies B by…', options: ['2', '4', '½', '1'], answer: 1, why: 'B ∝ N·I, so 2 × 2 = 4.' },
          { q: 'Why does an electromagnet on AC still pick up paperclips?', options: ['AC has no field', 'Iron is attracted to either pole', 'Paperclips are magnets', 'The field is always north'], answer: 1, why: 'Soft iron is magnetised to match the field, so it is attracted whichever way the field points.' }
        ]
      });

      /* physics */
      function Bair() { return MU0 * S.N * S.I / LEN * 1000; } // mT, peak
      function Bpeak() { var b = Bair() * (S.iron ? 300 : 1); return S.iron ? BSAT * Math.tanh(b / BSAT) : b; }
      function sign() { return S.src === 'ac' ? Math.sin(2 * Math.PI * AC_HZ * S.t) : (S.rev ? -1 : 1); }
      function Bnow() { return Bpeak() * sign(); }
      function clipTarget() {
        var b = Bpeak() * (S.src === 'ac' ? 0.707 : 1);
        return b <= 0 ? 0 : OL.clamp(Math.floor(3 * Math.log10(b / 0.5)), 0, 8);
      }
      function L() {
        var w = cv.w, h = cv.h, a = Math.max(50, Math.min(120, w * 0.14)), cx = Math.max(a + 60, w * 0.4), cy = h * 0.4;
        return { w: w, h: h, a: a, r: a * 0.4, cx: cx, cy: cy };
      }
      function shape(Ly, x, y) { // Gilbert-pole model, N pole at +a (flip by sign later)
        var dx1 = x - (Ly.cx + Ly.a), dy = y - Ly.cy, dx2 = x - (Ly.cx - Ly.a);
        var r1 = Math.pow(dx1 * dx1 + dy * dy + 1, 1.5), r2 = Math.pow(dx2 * dx2 + dy * dy + 1, 1.5);
        return { x: dx1 / r1 - dx2 / r2, y: dy / r1 - dy / r2 };
      }
      function fieldAt(Ly, x, y) { // μT, screen coords (y down), sign-free for N on the right
        var inside = Math.abs(x - Ly.cx) < Ly.a && Math.abs(y - Ly.cy) < Ly.r, sc = Bpeak() * 1000;
        if (inside) return { x: sc, y: 0 };
        var f = shape(Ly, x, y), c = sc * Ly.a * Ly.a / 2;
        var m = Math.hypot(f.x, f.y) * c, k = m > sc ? sc / m : 1; // never stronger than inside the coil
        return { x: f.x * c * k, y: f.y * c * k };
      }
      function traceLines(Ly) {
        var b = Bpeak(), frac = b <= 0 ? 0 : OL.clamp(Math.log10(b / 0.05) / 4.5, 0, 1), n = Math.round(6 + 16 * frac), out = [];
        for (var i = 0; i < n; i++) {
          var th = (i + 0.5) / n * 2 * Math.PI, x = Ly.cx + Ly.a + Math.cos(th) * 6, y = Ly.cy + Math.sin(th) * 6, pts = [[x, y]];
          for (var s = 0; s < 700; s++) {
            var f = shape(Ly, x, y), m = Math.hypot(f.x, f.y); if (!m) break;
            x += f.x / m * 4; y += f.y / m * 4; pts.push([x, y]);
            if (Math.hypot(x - (Ly.cx - Ly.a), y - Ly.cy) < 6 || x < -200 || x > Ly.w + 200 || y < -200 || y > Ly.h + 200) break;
          }
          out.push(pts);
        }
        return { lines: out, alpha: 0.25 + 0.6 * frac };
      }
      function show(Ly) {
        var bc = Bnow(), cp = compPos(Ly), f = fieldAt(Ly, cp.x, cp.y), sg = sign();
        R.Bc(Math.abs(bc)); R.Bp(Math.hypot(f.x * sg, f.y * sg - EARTH)); R.clips(S.clips.filter(function (c) { return c.held; }).length);
        R.pole(Math.abs(sg) < 0.05 || S.I === 0 ? 'none' : sg > 0 ? 'right' : 'left');
      }
      function compPos(Ly) { if (S.comp.x == null) { S.comp.x = Ly.cx + Ly.a + 130; S.comp.y = Ly.cy - Ly.r - 70; } return { x: S.comp.x, y: S.comp.y }; }

      ui.loop(function (dt) {
        S.t += dt; S.flow += dt * sign() * (0.4 + S.I) * 30;
        var Ly = L(), cp = compPos(Ly), f = fieldAt(Ly, cp.x, cp.y), sg = sign();
        var target = Math.atan2(f.y * sg - EARTH, f.x * sg), diff = Math.atan2(Math.sin(target - S.comp.ang), Math.cos(target - S.comp.ang));
        S.comp.w += (diff * 60 - S.comp.w * 6) * dt; S.comp.ang += S.comp.w * dt;
        var want = clipTarget();
        S.clips.forEach(function (c, i) { c.held = i < want; });
        S.hist.push([S.t, Bnow()]); if (S.hist.length > 600) S.hist.shift();
        if (++S.gTick % 4 === 0) {
          var t0 = Math.max(0, S.t - 6); graph.clear();
          S.hist.forEach(function (p) { if (p[0] >= t0) graph.add(0, p[0] - t0, p[1]); }); graph.draw(); show(Ly);
        }
        draw();
      });

      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), cp = compPos(L());
        if (Math.hypot(p.x - cp.x, p.y - cp.y) < 40) { S.drag = true; cv.cv.setPointerCapture(e.pointerId); }
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return; var p = ptr(e);
        S.comp.x = OL.clamp(p.x, 24, cv.w - 24); S.comp.y = OL.clamp(p.y, 24, cv.h - 24);
      });
      function end() { S.drag = false; }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);


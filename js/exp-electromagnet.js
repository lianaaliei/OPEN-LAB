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

      /* drawing */
      function draw() {
        var c = cv.ctx, Ly = L(), w = Ly.w, h = Ly.h, sg = sign(), mag = Math.abs(sg) * (S.I > 0 ? 1 : 0);
        var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0e1530'); bg.addColorStop(1, '#0b1020');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        var tableY = Ly.cy + Ly.r + 34;
        c.fillStyle = '#1b2547'; c.fillRect(0, tableY, w, 6);
        // field lines (mirror horizontally about the coil centre when N is on the left)
        if (S.lines && S.I > 0) {
          if (!S.cache) S.cache = traceLines(Ly);
          c.save(); if (sg < 0) { c.translate(2 * Ly.cx, 0); c.scale(-1, 1); }
          c.strokeStyle = 'rgba(255,111,174,' + (S.cache.alpha * mag).toFixed(3) + ')'; c.lineWidth = 1.5;
          S.cache.lines.forEach(function (pts) {
            c.beginPath(); pts.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke();
            c.fillStyle = c.strokeStyle;
            for (var j = Math.floor(((S.flow * 0.5 % 40) + 40) % 40 / 4) + 5; j < pts.length - 2; j += 10 * 3) {
              var a = Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]), x = pts[j][0], y = pts[j][1];
              c.beginPath(); c.moveTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); c.lineTo(x + Math.cos(a + 2.5) * 5, y + Math.sin(a + 2.5) * 5); c.lineTo(x + Math.cos(a - 2.5) * 5, y + Math.sin(a - 2.5) * 5); c.fill();
            }
          });
          c.restore();
        }
        // core
        var x0 = Ly.cx - Ly.a, x1 = Ly.cx + Ly.a;
        if (S.iron) { var g = c.createLinearGradient(0, Ly.cy - Ly.r, 0, Ly.cy + Ly.r); g.addColorStop(0, '#9aa3b8'); g.addColorStop(0.5, '#5c6478'); g.addColorStop(1, '#2e3446'); c.fillStyle = g; c.fillRect(x0 - 16, Ly.cy - Ly.r * 0.7, Ly.a * 2 + 32, Ly.r * 1.4); }
        else { c.strokeStyle = 'rgba(147,160,196,0.35)'; c.setLineDash([4, 4]); c.strokeRect(x0 - 6, Ly.cy - Ly.r * 0.7, Ly.a * 2 + 12, Ly.r * 1.4); c.setLineDash([]); }
        // windings
        var loops = OL.clamp(Math.round(S.N / 5), 2, 40), step = Ly.a * 2 / loops;
        for (var i = 0; i < loops; i++) {
          var x = x0 + step * (i + 0.5);
          c.strokeStyle = '#a0612c'; c.lineWidth = Math.max(1.5, step * 0.55);
          c.beginPath(); c.ellipse(x, Ly.cy, step * 0.4, Ly.r, 0, Math.PI / 2, Math.PI * 1.5); c.stroke();
          c.strokeStyle = '#ffb06a'; c.beginPath(); c.ellipse(x, Ly.cy, step * 0.4, Ly.r, 0, -Math.PI / 2, Math.PI / 2); c.stroke();
        }
        // pole labels
        if (mag > 0.05) {
          c.font = '800 20px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillStyle = '#ff5d6c'; c.fillText('N', sg > 0 ? x1 + 30 : x0 - 30, Ly.cy - Ly.r - 8);
          c.fillStyle = '#5b9bff'; c.fillText('S', sg > 0 ? x0 - 30 : x1 + 30, Ly.cy - Ly.r - 8);
        }
        // leads and source
        var sx = Ly.cx, sy = Math.min(h - 40, tableY + 70);
        c.strokeStyle = '#c9d2f0'; c.lineWidth = 2; c.beginPath();
        c.moveTo(x0, Ly.cy + Ly.r); c.lineTo(x0, sy); c.lineTo(sx - 30, sy); c.moveTo(sx + 30, sy); c.lineTo(x1, sy); c.lineTo(x1, Ly.cy + Ly.r); c.stroke();
        if (S.src === 'dc') {
          c.fillStyle = '#2a3560'; c.fillRect(sx - 30, sy - 14, 60, 28); c.fillStyle = '#ffb547'; c.fillRect(sx - 28, sy - 12, 56 * S.I / 5, 24);
          c.fillStyle = '#e6ecff'; c.font = '700 13px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillText(S.rev ? '−   +' : '+   −', sx, sy + 5);
        } else {
          c.strokeStyle = '#ffb547'; c.lineWidth = 2; c.beginPath(); c.arc(sx, sy, 24, 0, 7); c.stroke(); c.beginPath();
          for (var q = -16; q <= 16; q++) c.lineTo(sx + q, sy - Math.sin(q / 16 * Math.PI + 2 * Math.PI * AC_HZ * S.t) * 9);
          c.stroke();
        }
        // moving charge dots on the leads show current
        c.fillStyle = '#ffd84d';
        var path = [[x1, Ly.cy + Ly.r], [x1, sy], [x0, sy], [x0, Ly.cy + Ly.r]], segs = [], tot = 0;
        for (i = 0; i < 3; i++) { var l = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]); segs.push(l); tot += l; }
        if (mag > 0.05) for (var d = ((S.flow % 24) + 24) % 24; d < tot; d += 24) {
          var dd = d, si = 0; while (dd > segs[si] && si < 2) { dd -= segs[si]; si++; }
          var A = path[si], Bp = path[si + 1], f = dd / segs[si];
          c.beginPath(); c.arc(A[0] + (Bp[0] - A[0]) * f, A[1] + (Bp[1] - A[1]) * f, 2.5, 0, 7); c.fill();
        }
        // paperclips: rest on the table, or cling to the nearer coil end
        S.clips.forEach(function (cl, i) {
          var hx = x1 + 30 + i * 18, hy = tableY - 4, end = sg >= 0 ? x1 : x0;
          var tx = cl.held ? end + (sg >= 0 ? 10 + (i % 2) * 14 : -10 - (i % 2) * 14) : hx;
          var ty = cl.held ? Ly.cy - Ly.r * 0.5 + Math.floor(i / 2) * 12 : hy;
          if (S.iron && cl.held) tx = sg >= 0 ? x1 + 18 + (i % 2) * 14 : x0 - 18 - (i % 2) * 14;
          if (cl.x == null) { cl.x = hx; cl.y = hy; }
          cl.x += (tx - cl.x) * 0.15; cl.y += (ty - cl.y) * 0.15;
          c.save(); c.translate(cl.x, cl.y); c.rotate(cl.held ? Math.PI / 2 : cl.rot);
          c.strokeStyle = '#c9d2f0'; c.lineWidth = 1.6; c.beginPath();
          c.moveTo(-8, 2); c.lineTo(6, 2); c.arc(6, 0, 2, Math.PI / 2, -Math.PI / 2, true); c.lineTo(-7, -2); c.arc(-7, 0, 2, -Math.PI / 2, Math.PI / 2, true); c.stroke();
          c.restore();
        });
        // compass
        var cp = compPos(Ly), ang = S.comp.ang;
        c.fillStyle = '#e6ecff'; c.beginPath(); c.arc(cp.x, cp.y, 26, 0, 7); c.fill();
        c.strokeStyle = S.drag ? '#4fe0c6' : '#5c6478'; c.lineWidth = 3; c.stroke();
        c.save(); c.translate(cp.x, cp.y); c.rotate(ang);
        c.fillStyle = '#ff5d6c'; c.beginPath(); c.moveTo(20, 0); c.lineTo(0, -5); c.lineTo(0, 5); c.fill();
        c.fillStyle = '#5b6480'; c.beginPath(); c.moveTo(-20, 0); c.lineTo(0, -5); c.lineTo(0, 5); c.fill();
        c.restore();
        c.fillStyle = '#0b1020'; c.beginPath(); c.arc(cp.x, cp.y, 2.5, 0, 7); c.fill();
        c.fillStyle = 'rgba(230,236,255,0.7)'; c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'right';
        c.fillText('B centre = ' + OL.fmt(Math.abs(Bnow()), 2) + ' mT', w - 14, 22);
        c.fillText(S.N + ' turns · ' + OL.fmt(S.I, 1) + ' A · ' + (S.iron ? 'iron core' : 'air core'), w - 14, 40);
        c.textAlign = 'left'; c.fillText('↑ Earth N', 12, 22);
      }

      show(L()); draw();
    },
    destroy: function () {}
  });
})();

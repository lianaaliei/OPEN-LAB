/* OPEN LAB — Gravity & Orbits (N-body in AU, years, solar masses; G = 4π²; RK4 or velocity Verlet) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var G = 4 * Math.PI * Math.PI, AU_KM = 1.496e8, YR_S = 3.156e7;
  var M_EARTH = 3.003e-6, M_MOON = 3.694e-8, R_MOON = 0.00257, V_MOON = 0.2157, EXAG = 40;

  var SCENES = {
    se: { label: 'Sun & Earth', span: 2.7, h: 2e-4, rate: 0.25, unit: 'yr' },
    sem: { label: 'Sun, Earth & Moon', span: 2.7, h: 1e-4, rate: 0.2, unit: 'yr' },
    em: { label: 'Earth & Moon', span: 0.0068, h: 4e-5, rate: 0.02, unit: 'd' }
  };

  OL.register({
    id: 'gravity-orbits',
    section: 'Astronomy',
    title: 'Gravity & Orbits',
    level: 'Beginner',
    desc: 'Sun, Earth and Moon: change masses and watch orbits change.',

    init: function (stage, ui) {
      var S = {
        scene: 'se', ms: 1, me: 1, mm: 1, integ: 'rk4', speed: 1, running: false,
        bodies: [], t: 0, acc: 0, paths: true, arrows: true, grid: true, sectors: false,
        drag: null, kep: {}, crashed: false, sec: [], secT: 0, frame: 0
      };
      var cv = ui.canvas(function () { draw(); });
      var banner = ui.banner();
      ui.hint('Drag a planet or the tip of its green velocity arrow, then press Play.');

      /* Controls */
      ui.group('Run');
      var tr = ui.transport({
        playing: false,
        onPlay: function () { if (S.crashed) reset(); S.running = true; },
        onPause: function () { S.running = false; },
        onReset: function () { reset(); }
      });
      ui.slider({ label: 'Simulation speed', min: 0.25, max: 4, step: 0.25, value: 1, decimals: 2, unit: '×', onInput: function (v) { S.speed = v; } });
      ui.select({
        label: 'Integrator', value: 'rk4',
        options: [{ value: 'rk4', label: 'Runge–Kutta 4 (RK4)' }, { value: 'verlet', label: 'Velocity Verlet' }],
        onChange: function (v) { S.integ = v; }
      });

      ui.group('System');
      ui.select({
        label: 'Bodies', value: 'se',
        options: Object.keys(SCENES).map(function (k) { return { value: k, label: SCENES[k].label }; }),
        onChange: function (v) { S.scene = v; reset(); }
      });
      var sMs = ui.slider({ label: 'Sun mass', min: 0.1, max: 2, step: 0.05, value: 1, decimals: 2, unit: '× Sun', onInput: function (v) { S.ms = v; setMasses(); } });
      var sMe = ui.slider({ label: 'Earth mass', min: 0.1, max: 2, step: 0.05, value: 1, decimals: 2, unit: '× Earth', onInput: function (v) { S.me = v; setMasses(); } });
      var sMm = ui.slider({ label: 'Moon mass', min: 0.1, max: 2, step: 0.05, value: 1, decimals: 2, unit: '× Moon', onInput: function (v) { S.mm = v; setMasses(); } });
      var note = ui.note('');

      ui.group('Show');
      ui.toggle({ label: 'Paths', value: true, onChange: function (v) { S.paths = v; } });
      ui.toggle({ label: 'Velocity arrows', value: true, onChange: function (v) { S.arrows = v; } });
      ui.toggle({ label: 'Grid', value: true, onChange: function (v) { S.grid = v; } });
      ui.toggle({ label: 'Equal-area sectors (Kepler 2)', value: false, onChange: function (v) { S.sectors = v; S.sec = []; } });

      ui.group('Kepler’s laws');
      var R = ui.readouts([
        { key: 't', label: 'Elapsed', unit: 'yr', decimals: 2 },
        { key: 'Tm', label: 'Period (measured)', unit: 'd', decimals: 1 },
        { key: 'Tk', label: 'Period (Kepler 3)', unit: 'd', decimals: 1 },
        { key: 'a', label: 'Semi-major axis a', unit: 'AU', decimals: 3 },
        { key: 'e', label: 'Eccentricity e', unit: '', decimals: 3 },
        { key: 'k3', label: 'T² / a³', unit: 'yr²/AU³', decimals: 3 },
        { key: 'r', label: 'Distance', unit: 'AU', decimals: 3 },
        { key: 'v', label: 'Speed', unit: 'km/s', decimals: 2 }
      ]);
      ui.note('Kepler 3: T² / a³ = 4π² / G(M + m). For the real Sun that is 1 yr²/AU³.');

      ui.group('Results');
      ui.table({
        filename: 'orbit-results',
        columns: [
          { key: 'sc', label: 'System' },
          { key: 'ms', label: 'Sun mass', unit: '×', decimals: 2 },
          { key: 'me', label: 'Earth mass', unit: '×', decimals: 2 },
          { key: 'a', label: 'a', unit: 'AU', decimals: 4 },
          { key: 'e', label: 'e', decimals: 3 },
          { key: 'Tm', label: 'T measured', unit: 'd', decimals: 1 },
          { key: 'Tk', label: 'T Kepler', unit: 'd', decimals: 1 }
        ],
        record: function () {
          var k = orbit();
          if (!k || !(k.a > 0)) { OL.toast('The body is not on a closed orbit'); return null; }
          return { sc: SCENES[S.scene].label, ms: S.ms, me: S.me, a: k.a, e: k.e, Tm: S.kep.T == null ? null : S.kep.T * 365.25, Tk: k.T * 365.25 };
        }
      });

      ui.learn({
        title: 'Gravity and orbits',
        theory: [
          'Every mass pulls on every other mass. An orbit is a body falling toward the Sun while moving sideways so fast that it keeps missing.',
          { h: 'Newton’s law of gravitation' },
          { f: 'F = G · M · m / r²' },
          { h: 'Kepler’s laws' },
          { ul: ['1. Orbits are ellipses with the Sun at one focus.', '2. A line from the Sun to the planet sweeps out equal areas in equal times, so planets move fastest when closest.', '3. The square of the period is proportional to the cube of the semi-major axis.'] },
          { f: 'T² = 4π² · a³ / G(M + m)' },
          { f: 'v_circular = √(G·M / r)' },
          'This lab integrates Newton’s laws step by step with RK4 or velocity Verlet. Verlet conserves energy well over many orbits; RK4 is more accurate per step. In the three-body view the Moon’s distance from Earth is drawn 40 times larger so you can see it.'
        ],
        quiz: [
          { q: 'You double the Sun’s mass and launch Earth with the same speed. Its orbit becomes…', options: ['Larger', 'Smaller and faster', 'Unchanged', 'A straight line'], answer: 1, why: 'Stronger pull bends the path more, giving a tighter, quicker orbit.' },
          { q: 'Does Earth’s own mass change its period around the Sun (noticeably)?', options: ['Yes, a lot', 'No, hardly at all', 'Heavier planets orbit slower', 'Only for circles'], answer: 1, why: 'T depends on M + m, and m ≪ M.' },
          { q: 'Where on an elliptical orbit does a planet move fastest?', options: ['Farthest from the Sun', 'Closest to the Sun', 'Everywhere equal', 'At the ends of the minor axis'], answer: 1, why: 'Equal areas in equal times means faster when the radius is shorter.' }
        ]
      });

      /* Setup */
      function body(name, m, x, y, vx, vy, col, rad) { return { name: name, m: m, x: x, y: y, vx: vx, vy: vy, col: col, rad: rad }; }
      function find(n) { for (var i = 0; i < S.bodies.length; i++) if (S.bodies[i].name === n) return S.bodies[i]; return null; }
      function reset() {
        var sc = S.scene, b = [];
        if (sc !== 'em') b.push(body('Sun', S.ms, 0, 0, 0, 0, '#ffd84d', 22));
        if (sc === 'em') {
          b.push(body('Earth', M_EARTH * S.me, 0, 0, 0, 0, '#5b9bff', 14));
          b.push(body('Moon', M_MOON * S.mm, R_MOON, 0, 0, V_MOON, '#c9d2f0', 6));
        } else {
          b.push(body('Earth', M_EARTH * S.me, 1, 0, 0, 2 * Math.PI, '#5b9bff', 9));
          if (sc === 'sem') b.push(body('Moon', M_MOON * S.mm, 1 + R_MOON, 0, 0, 2 * Math.PI + V_MOON, '#c9d2f0', 4));
        }
        S.bodies = b; zeroMomentum();
        b.forEach(function (q) { q.path = []; });
        S.t = 0; S.acc = 0; S.crashed = false; S.sec = []; resetKep(); banner.hide();
        S.running = false; tr.setPlaying(false);
        sMs.setDisabled(sc === 'em'); sMm.setDisabled(sc === 'se');
        note.textContent = sc === 'sem' ? 'Moon–Earth distance drawn ×' + EXAG + ' so it is visible. Physics uses the real distance.' :
          sc === 'em' ? 'Real scale: the Moon orbits 384 400 km from Earth.' : 'Earth starts 1 AU from the Sun at 29.8 km/s.';
        show(); draw();
      }
      function setMasses() {
        var s = find('Sun'), e = find('Earth'), m = find('Moon');
        if (s) s.m = S.ms; if (e) e.m = M_EARTH * S.me; if (m) m.m = M_MOON * S.mm;
        zeroMomentum(); resetKep();
      }
      function zeroMomentum() {
        var c = S.bodies[0], px = 0, py = 0;
        for (var i = 1; i < S.bodies.length; i++) { px += S.bodies[i].m * S.bodies[i].vx; py += S.bodies[i].m * S.bodies[i].vy; }
        c.vx = -px / c.m; c.vy = -py / c.m;
      }
      function pair() { // [primary, orbiting body] used for Kepler readouts
        return S.scene === 'em' ? [find('Earth'), find('Moon')] : [find('Sun'), find('Earth')];
      }
      function resetKep() { var p = pair(); S.kep = { ang: 0, last: Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x), t0: S.t, T: null }; S.sec = []; S.secT = S.t; }

      /* Physics */
      function accel(X) {
        var n = S.bodies.length, A = new Float64Array(2 * n), i, j;
        for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
          var dx = X[2 * j] - X[2 * i], dy = X[2 * j + 1] - X[2 * i + 1], d2 = dx * dx + dy * dy + 1e-14, inv = G / (d2 * Math.sqrt(d2));
          A[2 * i] += S.bodies[j].m * dx * inv; A[2 * i + 1] += S.bodies[j].m * dy * inv;
          A[2 * j] -= S.bodies[i].m * dx * inv; A[2 * j + 1] -= S.bodies[i].m * dy * inv;
        }
        return A;
      }
      function pack() { var X = [], V = []; S.bodies.forEach(function (b) { X.push(b.x, b.y); V.push(b.vx, b.vy); }); return [new Float64Array(X), new Float64Array(V)]; }
      function unpack(X, V) { S.bodies.forEach(function (b, i) { b.x = X[2 * i]; b.y = X[2 * i + 1]; b.vx = V[2 * i]; b.vy = V[2 * i + 1]; }); }
      function add(a, b, k) { var r = new Float64Array(a.length); for (var i = 0; i < a.length; i++) r[i] = a[i] + b[i] * k; return r; }
      function step(h) {
        var P = pack(), X = P[0], V = P[1], i;
        if (S.integ === 'verlet') {
          var A0 = accel(X), X1 = new Float64Array(X.length);
          for (i = 0; i < X.length; i++) X1[i] = X[i] + V[i] * h + 0.5 * A0[i] * h * h;
          var A1 = accel(X1);
          for (i = 0; i < V.length; i++) V[i] += 0.5 * (A0[i] + A1[i]) * h;
          unpack(X1, V);
        } else {
          var k1x = V, k1v = accel(X);
          var k2x = add(V, k1v, h / 2), k2v = accel(add(X, k1x, h / 2));
          var k3x = add(V, k2v, h / 2), k3v = accel(add(X, k2x, h / 2));
          var k4x = add(V, k3v, h), k4v = accel(add(X, k3x, h));
          var Xn = new Float64Array(X.length), Vn = new Float64Array(V.length);
          for (i = 0; i < X.length; i++) {
            Xn[i] = X[i] + h / 6 * (k1x[i] + 2 * k2x[i] + 2 * k3x[i] + k4x[i]);
            Vn[i] = V[i] + h / 6 * (k1v[i] + 2 * k2v[i] + 2 * k3v[i] + k4v[i]);
          }
          unpack(Xn, Vn);
        }
        S.t += h;
        trackKepler();
        checkCrash();
      }
      function trackKepler() {
        var p = pair(), a = Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x), d = a - S.kep.last;
        if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
        S.kep.ang += d; S.kep.last = a;
        if (Math.abs(S.kep.ang) >= 2 * Math.PI) { S.kep.T = S.t - S.kep.t0; S.kep.t0 = S.t; S.kep.ang -= 2 * Math.PI * Math.sign(S.kep.ang); }
      }
      function checkCrash() {
        var s = find('Sun'), e = find('Earth'), m = find('Moon'), msg = null;
        if (s && e && Math.hypot(e.x - s.x, e.y - s.y) < 0.02) msg = 'Earth crashed into the Sun!';
        if (e && m && Math.hypot(m.x - e.x, m.y - e.y) < 6e-5) msg = 'The Moon crashed into Earth!';
        if (msg) { S.crashed = true; S.running = false; tr.setPlaying(false); banner.show(msg + ' Press Reset.'); }
      }
      function orbit(which) {
        var p = which === 'moon' ? [find('Earth'), find('Moon')] : pair();
        if (!p[0] || !p[1]) return null;
        var mu = G * (p[0].m + p[1].m), rx = p[1].x - p[0].x, ry = p[1].y - p[0].y, vx = p[1].vx - p[0].vx, vy = p[1].vy - p[0].vy;
        var r = Math.hypot(rx, ry), v2 = vx * vx + vy * vy, eps = v2 / 2 - mu / r, hh = rx * vy - ry * vx;
        var a = -mu / (2 * eps), e = Math.sqrt(Math.max(0, 1 + 2 * eps * hh * hh / (mu * mu)));
        return { r: r, v: Math.sqrt(v2), a: a, e: e, T: a > 0 ? 2 * Math.PI * Math.sqrt(a * a * a / mu) : null, bound: eps < 0, rx: rx, ry: ry };
      }
      function show() {
        var k = orbit(), em = S.scene === 'em';
        R.t(em ? S.t * 365.25 : S.t, em ? 'd' : 'yr');
        R.Tm(S.kep.T == null ? '—' : OL.fmt(S.kep.T * 365.25, 1));
        if (!k) return;
        R.Tk(k.T ? k.T * 365.25 : '—'); R.a(k.bound ? (em ? OL.fmt(k.a, 5) : OL.fmt(k.a, 3)) : 'unbound');
        R.e(k.e); R.k3(k.T ? k.T * k.T / Math.pow(k.a, 3) : '—'); R.r(em ? OL.fmt(k.r, 5) : OL.fmt(k.r, 3)); R.v(k.v * AU_KM / YR_S);
      }

      ui.loop(function (dt) {
        if (S.running && !S.drag) {
          var sc = SCENES[S.scene], simDt = dt * sc.rate * S.speed, n = Math.ceil(simDt / sc.h), h = simDt / Math.max(1, n);
          for (var i = 0; i < n && S.running; i++) step(h);
          if (S.frame++ % 2 === 0) S.bodies.forEach(function (b) { var p = drawPos(b); b.path.push(p); if (b.path.length > 2500) b.path.shift(); });
          if (S.sectors) collectSector();
          if (S.frame % 6 === 0) show();
        }
        draw();
      });

      function collectSector() {
        var k = orbit(); if (!k || !k.T) return;
        var dtS = k.T / 12;
        if (!S.sec.length || S.t - S.secT >= dtS) { S.sec.push([]); S.secT = S.t; if (S.sec.length > 12) S.sec.shift(); }
        S.sec[S.sec.length - 1].push([k.rx, k.ry]);
      }

      /* View */
      function view() { var sc = SCENES[S.scene]; return { cx: cv.w / 2, cy: cv.h / 2, k: Math.min(cv.w, cv.h) / sc.span }; }
      function drawPos(b) { // world coords used for drawing (Moon offset exaggerated in 3-body view)
        if (S.scene === 'sem' && b.name === 'Moon') { var e = find('Earth'); return [e.x + (b.x - e.x) * EXAG, e.y + (b.y - e.y) * EXAG]; }
        return [b.x, b.y];
      }
      function scr(p, V) { return { x: V.cx + p[0] * V.k, y: V.cy - p[1] * V.k }; }
      function arrowScale(b) { // px per (AU/yr)
        var V = view();
        if (S.scene === 'em') return 0.08 * V.k / V_MOON;
        if (b.name === 'Moon') return 0.06 * V.k / V_MOON;
        return 0.24 * V.k / (2 * Math.PI);
      }
      function relVel(b) { if (S.scene === 'sem' && b.name === 'Moon') { var e = find('Earth'); return [b.vx - e.vx, b.vy - e.vy]; } return [b.vx, b.vy]; }
      function movable(b) { return b !== S.bodies[0]; }
      function tip(b) { var V = view(), s = scr(drawPos(b), V), v = relVel(b), k = arrowScale(b); return { x: s.x + v[0] * k, y: s.y - v[1] * k }; }

      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), V = view(), hit = null;
        S.bodies.forEach(function (b) {
          if (!movable(b)) return;
          var t = tip(b); if (S.arrows && Math.hypot(p.x - t.x, p.y - t.y) < 14) hit = { b: b, kind: 'v' };
        });
        if (!hit) S.bodies.forEach(function (b) {
          if (!movable(b)) return;
          var s = scr(drawPos(b), V); if (Math.hypot(p.x - s.x, p.y - s.y) < b.rad + 12) hit = { b: b, kind: 'x' };
        });
        if (!hit) return;
        S.drag = hit; cv.cv.setPointerCapture(e.pointerId);
        if (S.crashed) { S.crashed = false; banner.hide(); }
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return;
        var p = ptr(e), V = view(), b = S.drag.b, e2 = find('Earth'), m = find('Moon');
        if (S.drag.kind === 'v') {
          var s = scr(drawPos(b), V), k = arrowScale(b), vx = (p.x - s.x) / k, vy = -(p.y - s.y) / k;
          if (S.scene === 'sem' && b.name === 'Moon') { vx += e2.vx; vy += e2.vy; }
          var dvx = vx - b.vx, dvy = vy - b.vy;
          b.vx = vx; b.vy = vy;
          if (S.scene === 'sem' && b.name === 'Earth' && m) { m.vx += dvx; m.vy += dvy; }
        } else {
          var wx = (p.x - V.cx) / V.k, wy = -(p.y - V.cy) / V.k;
          if (S.scene === 'sem' && b.name === 'Moon') { b.x = e2.x + (wx - e2.x) / EXAG; b.y = e2.y + (wy - e2.y) / EXAG; }
          else {
            var dx = wx - b.x, dy = wy - b.y; b.x = wx; b.y = wy;
            if (S.scene === 'sem' && b.name === 'Earth' && m) { m.x += dx; m.y += dy; }
          }
        }
        zeroMomentum();
        S.bodies.forEach(function (q) { q.path = []; });
        resetKep(); show();
      });
      function end() { S.drag = null; }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);

      /* Drawing */
      var stars = [];
      for (var si = 0; si < 140; si++) stars.push([Math.random(), Math.random(), Math.random() * 1.2 + 0.3]);
      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h, V = view(), i;
        c.fillStyle = '#060914'; c.fillRect(0, 0, w, h);
        stars.forEach(function (s) { c.fillStyle = 'rgba(230,236,255,' + (0.25 + s[2] * 0.3) + ')'; c.fillRect(s[0] * w, s[1] * h, s[2], s[2]); });
        if (S.grid) {
          var unit = S.scene === 'em' ? 0.001 : 0.5, gstep = unit * V.k;
          c.strokeStyle = 'rgba(147,160,196,0.08)'; c.lineWidth = 1;
          for (i = V.cx % gstep; i < w; i += gstep) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); }
          for (i = V.cy % gstep; i < h; i += gstep) { c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
          c.fillStyle = '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'left';
          c.fillText('grid: ' + unit + ' AU' + (S.scene === 'em' ? ' (149 600 km)' : ''), 12, h - 12);
        }
        if (S.sectors && S.sec.length) {
          var P = pair(), ps = scr(drawPos(P[0]), V);
          S.sec.forEach(function (sg, j) {
            if (sg.length < 2) return;
            c.fillStyle = j % 2 ? 'rgba(79,224,198,0.22)' : 'rgba(255,216,77,0.22)';
            c.beginPath(); c.moveTo(ps.x, ps.y);
            sg.forEach(function (q) { c.lineTo(ps.x + q[0] * V.k, ps.y - q[1] * V.k); });
            c.closePath(); c.fill();
          });
        }
        if (S.paths) S.bodies.forEach(function (b) {
          if (b.path.length < 2) return;
          c.strokeStyle = b.col; c.globalAlpha = 0.55; c.lineWidth = 1.5; c.beginPath();
          b.path.forEach(function (p, j) { var s = scr(p, V); if (j) c.lineTo(s.x, s.y); else c.moveTo(s.x, s.y); });
          c.stroke(); c.globalAlpha = 1;
        });
        S.bodies.forEach(function (b) {
          var s = scr(drawPos(b), V), r = b.rad * (b.name === 'Sun' ? Math.cbrt(S.ms) : b.name === 'Earth' ? Math.cbrt(S.me) : Math.cbrt(S.mm));
          if (b.name === 'Sun') {
            var g = c.createRadialGradient(s.x, s.y, r * 0.3, s.x, s.y, r * 2.6);
            g.addColorStop(0, 'rgba(255,216,77,0.6)'); g.addColorStop(1, 'rgba(255,216,77,0)');
            c.fillStyle = g; c.beginPath(); c.arc(s.x, s.y, r * 2.6, 0, 7); c.fill();
          }
          var gg = c.createRadialGradient(s.x - r / 3, s.y - r / 3, 1, s.x, s.y, r);
          gg.addColorStop(0, '#fff'); gg.addColorStop(0.35, b.col); gg.addColorStop(1, shade(b.col));
          c.fillStyle = gg; c.beginPath(); c.arc(s.x, s.y, r, 0, 7); c.fill();
          if (S.drag && S.drag.b === b) { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.beginPath(); c.arc(s.x, s.y, r + 6, 0, 7); c.stroke(); }
          c.fillStyle = '#93a0c4'; c.font = '11px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillText(b.name, s.x, s.y + r + 14);
          if (S.arrows && movable(b)) arrow(c, s, tip(b));
        });
      }
      function arrow(c, a, b) {
        var ang = Math.atan2(b.y - a.y, b.x - a.x);
        c.strokeStyle = '#5be38b'; c.fillStyle = '#5be38b'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        c.save(); c.translate(b.x, b.y); c.rotate(ang);
        c.beginPath(); c.moveTo(4, 0); c.lineTo(-8, -6); c.lineTo(-8, 6); c.closePath(); c.fill(); c.restore();
        c.strokeStyle = 'rgba(91,227,139,0.5)'; c.lineWidth = 1; c.beginPath(); c.arc(b.x, b.y, 10, 0, 7); c.stroke();
      }
      function shade(hex) {
        var n = parseInt(hex.slice(1), 16);
        return 'rgb(' + ((n >> 16) * 0.35 | 0) + ',' + (((n >> 8) & 255) * 0.35 | 0) + ',' + ((n & 255) * 0.35 | 0) + ')';
      }

      reset();
    },

    destroy: function () {}
  });
})();

/* OPEN LAB — Projectile Motion */
(function () {
  'use strict';
  var OL = window.OpenLab;

  var PLANETS = {
    earth: { label: 'Earth', g: 9.81, rho: 1.225, sky: ['#0d1a3a', '#1b2f5e'], ground: '#2f5d3a' },
    moon: { label: 'Moon', g: 1.62, rho: 0, sky: ['#05060c', '#11131f'], ground: '#6b6b73' },
    mars: { label: 'Mars', g: 3.71, rho: 0.020, sky: ['#2a120c', '#5a2a1a'], ground: '#9a4a2a' },
    jupiter: { label: 'Jupiter', g: 24.79, rho: 0.16, sky: ['#1e140c', '#4a3220'], ground: '#a07a52' }
  };
  var MASS = 4, CD = 0.47, RADIUS = 0.08; // a 4 kg cannonball, 16 cm across
  var AREA = Math.PI * RADIUS * RADIUS;

  function simulate(p) {
    var pl = PLANETS[p.planet], a = (p.angle * Math.PI) / 180;
    var x = 0, y = p.height, vx = p.speed * Math.cos(a), vy = p.speed * Math.sin(a), t = 0, dt = 0.002;
    var k = p.drag ? (0.5 * pl.rho * CD * AREA) / MASS : 0;
    var pts = [[0, x, y]], maxY = y, maxX = 0, guard = 0;
    while (guard++ < 400000) {
      var v = Math.sqrt(vx * vx + vy * vy);
      var ax = -k * v * vx, ay = -pl.g - k * v * vy;
      // semi-implicit Euler, fine at dt = 2 ms
      vx += ax * dt; vy += ay * dt;
      var nx = x + vx * dt, ny = y + vy * dt;
      t += dt;
      if (ny < 0 && t > dt) {
        var f = y / (y - ny); // interpolate landing
        x = x + (nx - x) * f; t = t - dt + dt * f; y = 0;
        pts.push([t, x, 0]);
        break;
      }
      x = nx; y = ny;
      if (y > maxY) { maxY = y; maxX = x; }
      if (guard % 10 === 0) pts.push([t, x, y]);
    }
    if (p.angle <= 0 && p.height <= 0) { return { pts: [[0, 0, 0]], range: 0, maxH: 0, maxX: 0, time: 0 }; }
    return { pts: pts, range: x, maxH: maxY, maxX: maxX, time: t };
  }

  function sample(sim, t) {
    var P = sim.pts;
    if (t >= sim.time) return P[P.length - 1];
    var lo = 0, hi = P.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (P[m][0] <= t) lo = m; else hi = m; }
    var a = P[lo], b = P[hi], f = (t - a[0]) / Math.max(1e-9, b[0] - a[0]);
    return [t, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }

  function niceStep(span) {
    var raw = span / 6, p = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p;
    return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p;
  }

  var state;

  OL.register({
    id: 'projectile',
    section: 'Mechanics',
    title: 'Projectile Motion',
    level: 'Beginner',
    desc: 'Fire a cannon on Earth, the Moon, Mars or Jupiter and measure range, height and flight time.',

    init: function (stage, ui) {
      var S = (state = {
        p: { angle: 45, speed: 18, height: 0, planet: 'earth', drag: false },
        sim: null, flight: null, t: 0, running: false, traces: [], view: null, aiming: false
      });

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Drag the cannon to aim. Press Fire.');

      /* Controls */
      ui.group('Launch');
      var tr = ui.transport({
        playLabel: 'Fire', resetLabel: 'Reset',
        onPlay: fire, onPause: function () { S.running = false; },
        onReset: reset
      });
      ui.group('Cannon');
      var sAngle = ui.slider({ label: 'Angle', min: 0, max: 90, step: 1, value: 45, unit: '°', onInput: function (v) { S.p.angle = v; changed(); } });
      var sSpeed = ui.slider({ label: 'Initial speed', min: 1, max: 40, step: 0.5, value: 18, decimals: 1, unit: 'm/s', onInput: function (v) { S.p.speed = v; changed(); } });
      ui.slider({ label: 'Launch height', min: 0, max: 20, step: 0.5, value: 0, decimals: 1, unit: 'm', onInput: function (v) { S.p.height = v; changed(); } });
      ui.group('Environment');
      ui.select({
        label: 'Gravity', value: 'earth',
        options: Object.keys(PLANETS).map(function (k) { return { value: k, label: PLANETS[k].label + ' — ' + PLANETS[k].g + ' m/s²' }; }),
        onChange: function (v) { S.p.planet = v; changed(); }
      });
      ui.toggle({ label: 'Air resistance', value: false, onChange: function (v) { S.p.drag = v; changed(); } });
      ui.note('Cannonball: 4 kg, 16 cm across. The Moon has no air, so drag does nothing there.');

      ui.group('Measurements');
      var R = ui.readouts([
        { key: 'range', label: 'Range', unit: 'm' },
        { key: 'maxH', label: 'Max height', unit: 'm' },
        { key: 'time', label: 'Flight time', unit: 's' },
        { key: 'v', label: 'Speed now', unit: 'm/s' },
        { key: 'x', label: 'x now', unit: 'm' },
        { key: 'y', label: 'y now', unit: 'm' }
      ]);
      ui.group('Height vs time');
      var graph = ui.graph({ series: [{ color: '#4fe0c6' }], xLabel: 't (s)', yLabel: 'y (m)', height: 130 });

      ui.group('Results');
      ui.table({
        filename: 'projectile-results',
        columns: [
          { key: 'angle', label: 'Angle', unit: '°', decimals: 0 },
          { key: 'speed', label: 'v₀', unit: 'm/s', decimals: 1 },
          { key: 'height', label: 'h₀', unit: 'm', decimals: 1 },
          { key: 'planet', label: 'World' },
          { key: 'drag', label: 'Drag' },
          { key: 'range', label: 'Range', unit: 'm' },
          { key: 'maxH', label: 'Max h', unit: 'm' },
          { key: 'time', label: 'Time', unit: 's' }
        ],
        record: function () {
          var s = S.sim;
          return { angle: S.p.angle, speed: S.p.speed, height: S.p.height, planet: PLANETS[S.p.planet].label, drag: S.p.drag ? 'On' : 'Off', range: s.range, maxH: s.maxH, time: s.time };
        }
      });

      ui.learn({
        title: 'Projectile motion',
        theory: [
          'A projectile moves sideways and up-and-down at the same time, and the two motions are independent. Without air, nothing pushes it sideways, so its horizontal speed never changes. Gravity pulls it down, so its vertical speed changes steadily.',
          { h: 'Equations (no air resistance)' },
          { f: 'x = v₀·cosθ·t' },
          { f: 'y = h₀ + v₀·sinθ·t − ½·g·t²' },
          { h: 'Launching from the ground' },
          { f: 'R = v₀²·sin(2θ) / g' },
          { f: 'H = (v₀·sinθ)² / (2g)' },
          { ul: ['Range is greatest at 45° when launched from the ground.', 'Angles that add to 90° (like 30° and 60°) land at the same spot.', 'Lower gravity means longer, higher flights: the Moon’s g is about one sixth of Earth’s.', 'Air resistance shortens the range and makes the path lopsided, and the best angle drops below 45°.'] }
        ],
        quiz: [
          { q: 'On flat ground with no air, which angle gives the longest range?', options: ['30°', '45°', '60°', '90°'], answer: 1, why: 'sin(2θ) is largest when 2θ = 90°.' },
          { q: 'Without air resistance, what happens to the horizontal speed during flight?', options: ['It decreases', 'It increases', 'It stays the same', 'It becomes zero at the top'], answer: 2, why: 'No horizontal force acts, so horizontal velocity is constant.' },
          { q: 'The same launch on the Moon (g ≈ 1/6 of Earth’s) gives a range that is about…', options: ['The same', '6 times longer', '6 times shorter', '36 times longer'], answer: 1, why: 'Range is proportional to 1/g.' }
        ]
      });

      /* Logic */
      function changed() {
        if (S.running) return void (S.sim = simulate(S.p), computeView(), draw(), show());
        S.sim = simulate(S.p);
        computeView();
        show();
        draw();
      }
      function show() {
        R.range(S.sim.range); R.maxH(S.sim.maxH); R.time(S.sim.time);
        if (!S.flight) { R.v(S.p.speed); R.x(0); R.y(S.p.height); }
      }
      function fire() {
        if (!S.flight || S.t >= S.flight.time) {
          S.flight = simulate(S.p);
          S.flight.planet = S.p.planet;
          S.t = 0;
          graph.clear();
        }
        S.running = true;
      }
      function reset() {
        S.running = false; S.flight = null; S.t = 0; S.traces = [];
        tr.setPlaying(false); graph.clear(); computeView(); show(); draw();
      }
      function computeView() {
        var xm = Math.max(10, S.sim.range, S.p.height * 0.6), ym = Math.max(5, S.sim.maxH, S.p.height);
        S.traces.forEach(function (t) { xm = Math.max(xm, t.range); ym = Math.max(ym, t.maxH); });
        if (S.flight) { xm = Math.max(xm, S.flight.range); ym = Math.max(ym, S.flight.maxH); }
        S.view = { xm: xm * 1.12, ym: ym * 1.2 };
      }

      function layout() {
        var w = cv.w, h = cv.h, L = 54, B = 46, T = 30, Rm = 24;
        var sc = Math.min((w - L - Rm) / S.view.xm, (h - B - T) / S.view.ym);
        return { L: L, B: B, sc: sc, gy: h - B, X: function (x) { return L + x * sc; }, Y: function (y) { return h - B - y * sc; } };
      }

      ui.loop(function (dt) {
        if (!S.running || !S.flight) return;
        S.t += dt;
        var s = sample(S.flight, S.t);
        graph.add(0, s[0], s[2]);
        var i = S.flight.pts.length, prev = sample(S.flight, Math.max(0, S.t - 0.01));
        var v = Math.hypot(s[1] - prev[1], s[2] - prev[2]) / 0.01;
        R.v(v); R.x(s[1]); R.y(s[2]);
        if (S.t >= S.flight.time) {
          S.running = false; tr.setPlaying(false);
          S.traces.push(S.flight);
          if (S.traces.length > 6) S.traces.shift();
          S.t = S.flight.time; R.y(0);
          OL.toast('Landed at ' + OL.fmt(S.flight.range) + ' m');
        }
        graph.draw();
        draw();
        return i;
      });

      /* Aiming by drag */
      function aimAt(e) {
        var r = cv.cv.getBoundingClientRect(), L = layout();
        var dx = e.clientX - r.left - L.X(0), dy = L.Y(S.p.height) - (e.clientY - r.top);
        var a = Math.round((Math.atan2(Math.max(0, dy), Math.max(0.001, dx)) * 180) / Math.PI);
        sAngle.set(OL.clamp(a, 0, 90), true);
      }
      cv.cv.addEventListener('pointerdown', function (e) {
        var r = cv.cv.getBoundingClientRect(), L = layout();
        var px = e.clientX - r.left, py = e.clientY - r.top;
        if (Math.hypot(px - L.X(0), py - L.Y(S.p.height)) < 90) {
          S.aiming = true; cv.cv.setPointerCapture(e.pointerId); aimAt(e);
        }
      });
      cv.cv.addEventListener('pointermove', function (e) { if (S.aiming) aimAt(e); });
      function endAim() { S.aiming = false; }
      cv.cv.addEventListener('pointerup', endAim);
      cv.cv.addEventListener('pointercancel', endAim);

      /* Drawing */
      function draw() {
        if (!S.view) return;
        var g = cv.ctx, w = cv.w, h = cv.h, pl = PLANETS[S.p.planet], L = layout();
        var sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, pl.sky[0]); sky.addColorStop(1, pl.sky[1]);
        g.fillStyle = sky; g.fillRect(0, 0, w, h);
        // stars on airless or thin worlds
        if (pl.rho < 0.05) {
          g.fillStyle = 'rgba(255,255,255,0.5)';
          for (var s = 0; s < 60; s++) { var sx = (s * 97.3) % w, sy = (s * 53.7) % (L.gy * 0.8); g.fillRect(sx, sy, 1.5, 1.5); }
        }
        // grid
        var step = niceStep(Math.max(S.view.xm, S.view.ym));
        g.font = '11px ui-monospace, Menlo, monospace'; g.lineWidth = 1;
        for (var gx = 0; gx <= S.view.xm * 1.5; gx += step) {
          var X = L.X(gx); if (X > w) break;
          g.strokeStyle = 'rgba(255,255,255,0.07)'; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, L.gy); g.stroke();
          g.fillStyle = 'rgba(230,236,255,0.65)'; g.textAlign = 'center'; g.fillText(fmtN(gx) + ' m', X, L.gy + 18);
        }
        for (var gy = step; gy <= S.view.ym * 2; gy += step) {
          var Y = L.Y(gy); if (Y < 0) break;
          g.strokeStyle = 'rgba(255,255,255,0.07)'; g.beginPath(); g.moveTo(L.L, Y); g.lineTo(w, Y); g.stroke();
          g.fillStyle = 'rgba(230,236,255,0.65)'; g.textAlign = 'right'; g.fillText(fmtN(gy), L.L - 8, Y + 4);
        }
        // ground
        g.fillStyle = pl.ground; g.fillRect(0, L.gy, w, h - L.gy);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, L.gy + 4, w, h - L.gy);
        // tower
        if (S.p.height > 0) {
          var tx = L.X(0), ty = L.Y(S.p.height);
          g.fillStyle = '#5a5f73'; g.fillRect(tx - 22, ty, 44, L.gy - ty);
          g.strokeStyle = '#3c4052'; g.lineWidth = 1;
          for (var b = ty + 10; b < L.gy; b += 10) { g.beginPath(); g.moveTo(tx - 22, b); g.lineTo(tx + 22, b); g.stroke(); }
        }
        // old traces
        S.traces.forEach(function (t, i) {
          var alpha = 0.25 + (0.45 * (i + 1)) / S.traces.length;
          dotsPath(g, L, t.pts, 'rgba(255,181,71,' + alpha.toFixed(2) + ')', t.time);
          var lx = L.X(t.range);
          g.fillStyle = 'rgba(255,181,71,' + alpha.toFixed(2) + ')'; g.beginPath(); g.arc(lx, L.gy, 4, 0, 7); g.fill();
        });
        // aim preview (dashed) when not flying
        if (!S.running) {
          g.setLineDash([4, 6]); g.strokeStyle = 'rgba(79,224,198,0.45)'; g.lineWidth = 1.5; g.beginPath();
          var P = S.sim.pts, lim = Math.min(P.length, Math.ceil(P.length * 0.35));
          for (var k = 0; k < lim; k++) { var q = P[k]; if (k) g.lineTo(L.X(q[1]), L.Y(q[2])); else g.moveTo(L.X(q[1]), L.Y(q[2])); }
          g.stroke(); g.setLineDash([]);
        }
        // current flight
        if (S.flight) {
          dotsPath(g, L, S.flight.pts, '#4fe0c6', S.t);
          var c = sample(S.flight, S.t), bx = L.X(c[1]), by = L.Y(c[2]);
          if (S.t >= S.flight.time) {
            g.strokeStyle = '#4fe0c6'; g.setLineDash([3, 4]); g.beginPath();
            g.moveTo(L.X(S.flight.maxX), L.Y(S.flight.maxH)); g.lineTo(L.X(S.flight.maxX), L.gy); g.stroke(); g.setLineDash([]);
            label(g, 'H ' + OL.fmt(S.flight.maxH) + ' m', L.X(S.flight.maxX), L.Y(S.flight.maxH) - 12);
            label(g, 'R ' + OL.fmt(S.flight.range) + ' m', bx, L.gy - 16);
          }
          var r = Math.max(4, RADIUS * L.sc);
          var grd = g.createRadialGradient(bx - r / 3, by - r / 3, 1, bx, by, r);
          grd.addColorStop(0, '#9aa3b8'); grd.addColorStop(1, '#1d2233');
          g.fillStyle = grd; g.beginPath(); g.arc(bx, by - (c[2] <= 0 ? r : 0), r, 0, 7); g.fill();
        }
        drawCannon(g, L);
      }
      function dotsPath(g, L, pts, color, tMax) {
        g.fillStyle = color;
        var next = 0;
        for (var i = 0; i < pts.length; i++) {
          if (pts[i][0] > tMax) break;
          if (pts[i][0] >= next) { g.beginPath(); g.arc(L.X(pts[i][1]), L.Y(pts[i][2]), 2, 0, 7); g.fill(); next = pts[i][0] + Math.max(0.03, S.view.xm / 3000); }
        }
      }
      function label(g, text, x, y) {
        g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center';
        var tw = g.measureText(text).width + 12;
        g.fillStyle = 'rgba(11,16,32,0.85)'; g.fillRect(x - tw / 2, y - 11, tw, 20);
        g.fillStyle = '#e6ecff'; g.fillText(text, x, y + 3);
      }
      function drawCannon(g, L) {
        var cx = L.X(0), cy = L.Y(S.p.height), a = (S.p.angle * Math.PI) / 180;
        g.save(); g.translate(cx, cy - 14); g.rotate(-a);
        var bg = g.createLinearGradient(0, -10, 0, 10);
        bg.addColorStop(0, '#5b6278'); bg.addColorStop(0.5, '#2a2f40'); bg.addColorStop(1, '#151925');
        g.fillStyle = bg; g.beginPath();
        g.moveTo(-10, -11); g.lineTo(46, -8); g.lineTo(46, 8); g.lineTo(-10, 11); g.arc(-10, 0, 11, Math.PI / 2, -Math.PI / 2); g.fill();
        g.fillStyle = '#4fe0c6'; g.fillRect(40, -9, 6, 18);
        g.restore();
        // carriage and wheel
        g.fillStyle = '#6b4a2b'; g.beginPath(); g.moveTo(cx - 20, cy); g.lineTo(cx + 18, cy); g.lineTo(cx + 6, cy - 16); g.lineTo(cx - 14, cy - 16); g.fill();
        g.strokeStyle = '#c9a46a'; g.lineWidth = 3; g.beginPath(); g.arc(cx - 4, cy - 8, 8, 0, 7); g.stroke();
        g.fillStyle = '#c9a46a'; g.beginPath(); g.arc(cx - 4, cy - 8, 2.5, 0, 7); g.fill();
        // angle arc
        g.strokeStyle = 'rgba(79,224,198,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy - 14, 60, -a, 0); g.stroke();
        g.fillStyle = '#4fe0c6'; g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'left';
        g.fillText(S.p.angle + '°', cx + 64, cy - 18);
      }
      function fmtN(v) { return v >= 100 ? v.toFixed(0) : v >= 10 ? (+v.toFixed(1)).toString() : (+v.toFixed(2)).toString(); }

      changed();
      void sSpeed;
    },

    destroy: function () { state = null; }
  });
})();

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

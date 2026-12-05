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

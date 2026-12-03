/* OPEN LAB — Ideal Gas Law (2D hard-wall particle box, pressure from wall impulses) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var BOX_H = 300;                 // sim units (box height)
  var W_MIN = 100, W_MAX = 500;    // piston range (sim units) → 1 … 5 L
  var MOL_PER = 0.001;             // each particle stands for 1 mmol
  var RGAS = 8.314;
  var K_TEMP = 300 / 11250;        // kelvin per sim kinetic-energy unit (v_rms 150 u/s ↔ 300 K)
  // 2D kinetic theory: P_sim·A = N·KE_avg. With V(L) = A / (100·BOX_H) this converts sim pressure → kPa
  var C_P = MOL_PER * RGAS * K_TEMP * (100 * BOX_H) / 1e-3 / 1000;

  OL.register({
    id: 'ideal-gas',
    section: 'Thermodynamics',
    title: 'Ideal Gas Law',
    level: 'Intermediate',
    desc: 'Pressure, volume and temperature in a box of particles: PV = nRT.',

    init: function (stage, ui) {
      var S = {
        p: [], W: 250, vw: 0, heat: 0, hold: 'none', Tset: 300, Pset: 0,
        imp: 0, Pmeas: 0, running: true, drag: false, dragOff: 0, gTick: 0, flash: 0
      };
      var cv = ui.canvas(function () { draw(); });
      ui.hint('Drag the piston handle to change the volume. Use the heater and the pump.');

      function gauss() { return Math.sqrt(-2 * Math.log(Math.random() + 1e-12)) * Math.cos(2 * Math.PI * Math.random()); }
      function addParticles(n, T) {
        var sd = Math.sqrt(T / K_TEMP); // 2D: each component variance = KE per particle (m = 1)
        for (var i = 0; i < n && S.p.length < 500; i++) {
          S.p.push({ x: 6 + Math.random() * 14, y: BOX_H * 0.45 + Math.random() * BOX_H * 0.1, vx: Math.abs(gauss()) * sd + 40, vy: gauss() * sd });
        }
      }
      function scatter(n, T) {
        S.p = []; var sd = Math.sqrt(T / K_TEMP);
        for (var i = 0; i < n; i++) S.p.push({ x: 5 + Math.random() * (S.W - 10), y: 5 + Math.random() * (BOX_H - 10), vx: gauss() * sd, vy: gauss() * sd });
      }
      function temp() {
        if (!S.p.length) return 0;
        var ke = 0; S.p.forEach(function (q) { ke += 0.5 * (q.vx * q.vx + q.vy * q.vy); });
        return ke / S.p.length * K_TEMP;
      }
      function n() { return S.p.length * MOL_PER; }
      function V() { return S.W / 100; }
      function Pideal() { return V() > 0 ? n() * RGAS * temp() / (V() * 1e-3) / 1000 : 0; } // kPa
      function scaleT(f) { S.p.forEach(function (q) { q.vx *= f; q.vy *= f; }); }

      /* Controls */
      ui.group('Run');
      var tr = ui.transport({
        playing: true, resetLabel: 'Reset',
        onPlay: function () { S.running = true; }, onPause: function () { S.running = false; },
        onReset: function () { reset(); }
      });

      ui.group('Hold constant');
      var hold = ui.select({
        label: 'Keep fixed', value: 'none',
        options: [{ value: 'none', label: 'Nothing' }, { value: 'V', label: 'Volume' }, { value: 'T', label: 'Temperature' }, { value: 'P', label: 'Pressure' }],
        onChange: function (v) { setHold(v); }
      });
      function setHold(v) {
        S.hold = v; S.Tset = temp() || 300; S.Pset = Pideal();
        OL.toast(v === 'none' ? 'Nothing held fixed' : (v === 'V' ? 'Volume' : v === 'T' ? 'Temperature' : 'Pressure') + ' held constant');
      }

      ui.group('Heat & particles');
      var heat = ui.slider({ label: 'Heat ↔ Cool', min: -100, max: 100, step: 1, value: 0, format: function (v) { return v > 0 ? 'Heat ' + v : v < 0 ? 'Cool ' + (-v) : 'Off'; }, onInput: function (v) { S.heat = v / 100; } });
      ui.button('Heater off', function () { heat.set(0); S.heat = 0; }, '', ui.row());
      var rP = ui.row();
      ui.button('Pump +20', function () { addParticles(20, temp() || 300); S.flash = 0.4; }, 'btn--accent', rP);
      ui.button('Release −20', function () { S.p.splice(0, Math.min(20, S.p.length)); }, '', rP);

      ui.group('Readouts');
      var R = ui.readouts([
        { key: 'P', label: 'Pressure P', unit: 'kPa', decimals: 1 },
        { key: 'V', label: 'Volume V', unit: 'L', decimals: 2 },
        { key: 'T', label: 'Temperature T', unit: 'K', decimals: 0 },
        { key: 'N', label: 'Particles N', unit: '', decimals: 0 },
        { key: 'Pi', label: 'nRT / V', unit: 'kPa', decimals: 1 },
        { key: 'PV', label: 'PV / nT', unit: 'J/mol·K', decimals: 2 }
      ]);
      ui.note('Each particle stands for 1 mmol of gas. P is measured from collisions with the walls, so it jiggles; nRT/V is the ideal-gas prediction.');

      ui.group('P–V graph');
      var graph = ui.graph({ series: [{ color: '#ff7a59' }], xLabel: 'V (L)', yLabel: 'P (kPa)', height: 150, xMin: 5, yMin: 100 });
      ui.button('Clear graph', function () { graph.clear(); }, '', ui.row());

      ui.group('Results');
      ui.table({
        filename: 'ideal-gas-results',
        columns: [
          { key: 'hold', label: 'Held' },
          { key: 'N', label: 'N', decimals: 0 },
          { key: 'V', label: 'V', unit: 'L', decimals: 2 },
          { key: 'T', label: 'T', unit: 'K', decimals: 0 },
          { key: 'P', label: 'P measured', unit: 'kPa', decimals: 1 },
          { key: 'Pi', label: 'nRT/V', unit: 'kPa', decimals: 1 }
        ],
        record: function () {
          if (!S.p.length) { OL.toast('Pump some gas in first'); return null; }
          return { hold: { none: 'Nothing', V: 'Volume', T: 'Temperature', P: 'Pressure' }[S.hold], N: S.p.length, V: V(), T: temp(), P: S.Pmeas, Pi: Pideal() };
        }
      });

      ui.learn({
        title: 'The ideal gas law',
        theory: [
          'A gas is a huge number of tiny particles flying around and bouncing off the walls. Each bounce gives the wall a small push. The total push per unit area is the pressure.',
          { h: 'The law' },
          { f: 'P · V = n · R · T     (R = 8.314 J/(mol·K))' },
          { ul: ['Boyle (T fixed): P ∝ 1/V. Halve the volume, double the pressure.', 'Charles (P fixed): V ∝ T. Heat the gas and it expands.', 'Gay-Lussac (V fixed): P ∝ T. Heat a sealed box and the pressure rises.', 'Avogadro: more particles, more pressure (or more volume).'] },
          { h: 'Temperature is motion' },
          { f: 'KE_avg ∝ T   (T in kelvin)' },
          'Temperature measures the average kinetic energy of the particles. Push the piston in quickly and the particles bounce off a moving wall and speed up: the gas heats up without a heater. That is adiabatic compression.'
        ],
        quiz: [
          { q: 'Temperature held constant, the volume is halved. The pressure…', options: ['Halves', 'Doubles', 'Stays the same', 'Quadruples'], answer: 1, why: 'Boyle’s law: PV is constant, so P doubles.' },
          { q: 'Which temperature scale must you use in PV = nRT?', options: ['Celsius', 'Fahrenheit', 'Kelvin', 'Any of them'], answer: 2, why: 'Kelvin starts at absolute zero, where particle motion is minimal.' },
          { q: 'Heating a gas in a sealed rigid box makes the pressure rise because the particles…', options: ['Get bigger', 'Hit the walls harder and more often', 'Attract each other', 'Multiply'], answer: 1, why: 'Faster particles transfer more momentum per second.' }
        ]
      });

      function reset() {
        S.W = 250; S.vw = 0; heat.set(0); S.heat = 0; scatter(100, 300); S.Pmeas = Pideal(); S.imp = 0;
        hold.set('none'); S.hold = 'none'; graph.clear(); tr.setPlaying(true); S.running = true;
      }

      /* Piston drag */
      function layout() {
        var pad = 30, sc = Math.min((cv.w - 150) / W_MAX, (cv.h - 2 * pad - 40) / BOX_H);
        return { sc: sc, x0: 30, y0: Math.max(pad, (cv.h - BOX_H * sc) / 2) };
      }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), L = layout(), px = L.x0 + S.W * L.sc;
        if (Math.abs(p.x - px) < 26 && p.y > L.y0 - 10 && p.y < L.y0 + BOX_H * L.sc + 10) {
          if (S.hold === 'V' || S.hold === 'P') { OL.toast('Volume is controlled by “Keep fixed”. Choose Nothing or Temperature.'); return; }
          S.drag = true; S.dragOff = px - p.x; cv.cv.setPointerCapture(e.pointerId);
        }
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return;
        var L = layout(), p = ptr(e);
        S.Wtarget = OL.clamp((p.x + S.dragOff - L.x0) / L.sc, W_MIN, W_MAX);
      });
      function end() { S.drag = false; S.Wtarget = null; }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);

      /* Physics */
      function step(h) {
        var Wold = S.W, target = null;
        if (S.drag && S.Wtarget != null) target = S.Wtarget;
        if (S.hold === 'P' && S.Pset > 0 && S.p.length) target = OL.clamp(n() * RGAS * temp() / (S.Pset * 1000) * 1e3 * 100, W_MIN, W_MAX);
        if (target != null) {
          var maxV = S.hold === 'P' ? 60 : 400;
          S.W += OL.clamp(target - S.W, -maxV * h, maxV * h);
        }
        S.vw = (S.W - Wold) / h;
        // heater / thermostat
        if (S.hold === 'T') {
          S.Tset = OL.clamp(S.Tset * Math.exp(S.heat * 0.6 * h), 20, 2000);
          var T = temp(); if (T > 0) scaleT(Math.sqrt(1 + (S.Tset / T - 1) * Math.min(1, 8 * h)));
        } else if (S.heat && temp() > 0) {
          var f = Math.exp(S.heat * 0.3 * h);
          if (temp() * f * f > 2000 && f > 1) f = 1;
          if (temp() * f * f < 20 && f < 1) f = 1;
          scaleT(f);
        }
        var r = 3, imp = 0;
        for (var i = 0; i < S.p.length; i++) {
          var q = S.p[i];
          q.x += q.vx * h; q.y += q.vy * h;
          if (q.x < r) { q.x = r; if (q.vx < 0) { imp += -2 * q.vx; q.vx = -q.vx; } }
          if (q.x > S.W - r) { q.x = S.W - r; if (q.vx > S.vw) { imp += 2 * (q.vx - S.vw); q.vx = 2 * S.vw - q.vx; } }
          if (q.y < r) { q.y = r; if (q.vy < 0) { imp += -2 * q.vy; q.vy = -q.vy; } }
          if (q.y > BOX_H - r) { q.y = BOX_H - r; if (q.vy > 0) { imp += 2 * q.vy; q.vy = -q.vy; } }
        }
        // a few random elastic swaps between neighbours keep speeds Maxwellian
        for (var k = 0; k < 3 && S.p.length > 1; k++) {
          var a = S.p[(Math.random() * S.p.length) | 0], b = S.p[(Math.random() * S.p.length) | 0];
          var th = Math.random() * Math.PI * 2, cx = Math.cos(th), cy = Math.sin(th);
          var d = (a.vx - b.vx) * cx + (a.vy - b.vy) * cy;
          a.vx -= d * cx; a.vy -= d * cy; b.vx += d * cx; b.vy += d * cy;
        }
        var perim = 2 * (S.W + BOX_H), Pnow = imp / (perim * h) * C_P;
        S.Pmeas += (Pnow - S.Pmeas) * Math.min(1, h / 0.8);
      }

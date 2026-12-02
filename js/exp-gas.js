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

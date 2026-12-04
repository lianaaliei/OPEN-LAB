/* OPEN LAB — States of Matter (2D Lennard-Jones, velocity Verlet, Berendsen thermostat) */
(function () {
  'use strict';
  var OL = window.OpenLab;

  // Real phase data: triple point (K, kPa) and critical point (K, kPa)
  var SUBS = {
    neon: { label: 'Neon', color: '#ff8c5a', Tt: 24.56, Pt: 43.4, Tc: 44.4, Pc: 2760 },
    argon: { label: 'Argon', color: '#b98bff', Tt: 83.8, Pt: 68.9, Tc: 150.7, Pc: 4860 },
    oxygen: { label: 'Oxygen', color: '#5b9bff', Tt: 54.36, Pt: 0.146, Tc: 154.6, Pc: 5040 },
    water: { label: 'Water', color: '#56c8ff', Tt: 273.16, Pt: 0.611, Tc: 647.1, Pc: 22060, water: true }
  };
  var N = 80, BW = 16, BH = 16, RC2 = 6.25, DT = 0.005, SUB = 8, GRAV = 0.02, TAU = 0.3;
  var T_TRIPLE = 0.43, T_CRIT = 0.58; // where this 2D model melts / stops condensing (reduced units)
  var ECUT = 4 * (Math.pow(RC2, -6) - Math.pow(RC2, -3));

  OL.register({
    id: 'states-of-matter',
    section: 'Thermodynamics',
    title: 'States of Matter',
    level: 'Beginner',
    desc: 'Heat and cool particles through solid, liquid and gas.',

    init: function (stage, ui) {
      var S = {
        sub: 'argon', x: new Float64Array(N), y: new Float64Array(N), vx: new Float64Array(N), vy: new Float64Array(N),
        ax: new Float64Array(N), ay: new Float64Array(N), target: 0.2, Tkin: 0.2, heat: 0, running: true,
        imp: 0, impT: 0, P: 0, cond: 1, frame: 0, phase: 'Solid'
      };
      function sub() { return SUBS[S.sub]; }
      function kScale() { return sub().Tt / T_TRIPLE; } // kelvin per reduced temperature unit
      function TK() { return S.Tkin * kScale(); }

      var cv = ui.canvas(function () { draw(); });

      ui.group('Run');
      ui.transport({ playing: true, onPlay: function () { S.running = true; }, onPause: function () { S.running = false; }, onReset: function () { preset('solid'); } });

      ui.group('Substance');
      ui.select({
        label: 'Atoms / molecules', value: S.sub,
        options: Object.keys(SUBS).map(function (k) { return { value: k, label: SUBS[k].label }; }),
        onChange: function (v) { S.sub = v; drawPhase(); }
      });
      var prow = ui.row();
      ui.button('Solid', function () { preset('solid'); }, '', prow);
      ui.button('Liquid', function () { preset('liquid'); }, '', prow);
      ui.button('Gas', function () { preset('gas'); }, '', prow);

      ui.group('Heat / cool');
      var sHeat = ui.slider({
        label: 'Cool ← → Heat', min: -1, max: 1, step: 0.01, value: 0,
        format: function (v) { return v > 0.02 ? 'Heating' : v < -0.02 ? 'Cooling' : 'Off'; },
        onInput: function (v) { S.heat = v; }
      });
      function springBack() { sHeat.set(0); S.heat = 0; }
      sHeat.input.addEventListener('pointerup', springBack);
      sHeat.input.addEventListener('pointercancel', springBack);
      sHeat.input.addEventListener('blur', springBack);
      ui.note('Hold the slider toward Heat or Cool; it springs back to Off when released.');

      ui.group('Measurements');
      var R = ui.readouts([
        { key: 'T', label: 'Temperature', unit: 'K', decimals: 1 },
        { key: 'C', label: 'Celsius', unit: '°C', decimals: 1 },
        { key: 'P', label: 'Pressure', unit: 'atm', decimals: 3 },
        { key: 'ph', label: 'State', unit: '' }
      ]);

      ui.group('Phase diagram');
      var pbox = OL.el('div', 'graph'); pbox.style.height = '170px';
      ui.panel.lastChild.appendChild(pbox);
      var pc = ui.canvas(function () { drawPhase(); }, pbox);
      ui.note('Schematic (log pressure). The dot shows the state of the box. Pressure is converted from model units and is illustrative.');

      ui.group('Results');
      ui.table({
        filename: 'states-of-matter-results',
        columns: [
          { key: 'sub', label: 'Substance' },
          { key: 'T', label: 'T', unit: 'K', decimals: 1 },
          { key: 'P', label: 'P', unit: 'atm', decimals: 3 },
          { key: 'ph', label: 'State' }
        ],
        record: function () { return { sub: sub().label, T: TK(), P: pAtm(), ph: S.phase }; }
      });

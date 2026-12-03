/* OPEN LAB — Heat Transfer: conduction between blocks on heaters / coolers */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var AIR = 20, TMIN = -20, TMAX = 250, CHUNK = 20000; // °C, °C, °C, J per energy chunk
  var MATS = [
    { key: 'iron', name: 'Iron', c: 450, k: 80, col: '#8f9bb3', liquid: false, line: '#b8c4dc' },
    { key: 'brick', name: 'Brick', c: 840, k: 0.7, col: '#b5563a', liquid: false, line: '#ff8a5c' },
    { key: 'water', name: 'Water', c: 4186, k: 0.6, col: '#2f7fd8', liquid: true, line: '#56c8ff', lo: 0, hi: 100 },
    { key: 'oil', name: 'Olive oil', c: 1970, k: 0.17, col: '#c9a933', liquid: true, line: '#ffd84d', hi: 190 }
  ];

  OL.register({
    id: 'heat-transfer',
    section: 'Thermodynamics',
    title: 'Heat Transfer',
    level: 'Intermediate',
    desc: 'Conduction between iron, brick, water and olive oil on heaters and coolers.',

    init: function (stage, ui) {
      var S = { running: true, t: 0, speed: 10, heat: [0, 0], chunks: true, insulated: false, drag: null, sample: 0, blocks: [] };
      function setup(preset) {
        S.blocks = MATS.map(function (m, i) { return { m: m, x: 0.06 + i * 0.12, T: AIR, flow: 0 }; });
        if (preset === 'iron-water') { S.blocks[0].T = 150; S.blocks[0].x = 0.42; S.blocks[2].x = 0.42 + bwF(); S.blocks[1].x = 0.06; S.blocks[3].x = 0.82; }
        if (preset === 'all') { S.blocks.forEach(function (b, i) { b.x = 0.3 + i * bwF(); }); S.blocks[0].T = 200; S.blocks[3].T = 0; }
        S.t = 0; S.sample = 0; S.gp = 0; if (G) G.clear();
      }
      var cv = ui.canvas(function () { draw(); });
      function bwF() { return Math.min(0.11, 96 / Math.max(1, cv.w)); }
      function heaterX(i) { return i === 0 ? 0.3 : 0.62; }
      var G = null;

      ui.group('Run');
      ui.transport({ playing: true, onPlay: function () { S.running = true; }, onPause: function () { S.running = false; }, onReset: function () { setup(); draw(); } });
      ui.slider({ label: 'Time speed', min: 1, max: 60, step: 1, value: S.speed, unit: '×', onInput: function (v) { S.speed = v; } });

      ui.group('Heaters & coolers');
      var fmtH = function (v) { return v === 0 ? 'Off' : (v > 0 ? 'Heat ' : 'Cool ') + Math.abs(v) + '%'; };
      ui.slider({ label: 'Left plate', min: -100, max: 100, step: 5, value: 0, format: fmtH, onInput: function (v) { S.heat[0] = v / 100; } });
      ui.slider({ label: 'Right plate', min: -100, max: 100, step: 5, value: 0, format: fmtH, onInput: function (v) { S.heat[1] = v / 100; } });
      ui.note('Each plate gives or removes up to 600 W from the block sitting on it. Drag blocks side by side so they touch and conduct.');
      ui.toggle({ label: 'Show energy chunks', value: true, onChange: function (v) { S.chunks = v; draw(); } });
      ui.toggle({ label: 'Insulated (no loss to air)', value: false, onChange: function (v) { S.insulated = v; } });
      var row = ui.row();
      ui.button('Hot iron + water', function () { setup('iron-water'); draw(); }, '', row);
      ui.button('All touching', function () { setup('all'); draw(); }, '', row);

      ui.group('Thermometers');
      var R = ui.readouts([
        { key: 'iron', label: 'Iron', unit: '°C', decimals: 1 }, { key: 'brick', label: 'Brick', unit: '°C', decimals: 1 },
        { key: 'water', label: 'Water', unit: '°C', decimals: 1 }, { key: 'oil', label: 'Olive oil', unit: '°C', decimals: 1 },
        { key: 'eq', label: 'Equilibrium (touching)', unit: '°C', decimals: 1 }, { key: 't', label: 'Time', unit: 's', decimals: 0 }
      ]);
      ui.group('Temperature vs time');
      G = ui.graph({ series: MATS.map(function (m) { return { color: m.line, name: m.name }; }), xLabel: 't (s)', yLabel: 'T (°C)', height: 150, yMin: 40 });
      ui.note('Lines: iron silver, brick orange, water blue, olive oil gold. All blocks are 1 kg.');

      ui.group('Results');
      ui.table({
        filename: 'heat-transfer-results',
        columns: [{ key: 't', label: 't', unit: 's', decimals: 0 }].concat(MATS.map(function (m) { return { key: m.key, label: m.name, unit: '°C', decimals: 1 }; }), [{ key: 'eq', label: 'T eq', unit: '°C', decimals: 1 }]),
        record: function () { var r = { t: S.t, eq: groupEq().T }; S.blocks.forEach(function (b) { r[b.m.key] = b.T; }); if (!isFinite(r.eq)) r.eq = '—'; return r; }
      });

      ui.learn({
        title: 'Conduction & heat capacity',
        theory: [
          'Heat is energy moving from a hotter object to a colder one. When two solids or containers touch, fast-jiggling particles in the hot one bump the slower particles in the cold one: this is conduction.',
          { f: 'Q = m · c · ΔT' },
          'The specific heat capacity c says how much energy 1 kg needs to warm by 1 °C. Water (4186 J/kg·°C) needs almost ten times more than iron (450 J/kg·°C), so the same heater warms iron far faster.',
          { h: 'Reaching equilibrium' },
          'Touching objects exchange energy until they share one temperature. With no loss to the air, the energy lost by the hot object equals the energy gained by the cold one:',
          { f: 'T_eq = (m₁c₁T₁ + m₂c₂T₂) / (m₁c₁ + m₂c₂)' },
          { ul: ['Good conductors (metals) pass heat quickly; brick, water and oil are slow.', 'Conduction rate depends on the temperature difference: it slows as the objects get close.', 'Convection (moving fluid) and radiation also carry heat; here the air loss stands in for both.'] }
        ],
        quiz: [
          { q: 'The same heater runs for 1 minute under 1 kg of iron and 1 kg of water. Which gets hotter?', options: ['Water', 'Iron', 'Both the same', 'Neither warms'], answer: 1, why: 'Iron has a much smaller specific heat, so the same energy raises its temperature more.' },
          { q: '1 kg iron at 100 °C touches 1 kg water at 20 °C (insulated). The final temperature is closest to…', options: ['60 °C', '28 °C', '90 °C', '20 °C'], answer: 1, why: 'T = (450·100 + 4186·20)/(450 + 4186) ≈ 27.8 °C. Water barely changes.' },
          { q: 'Why does the temperature curve flatten as blocks approach equilibrium?', options: ['The heater turns off', 'Heat flow is proportional to the temperature difference', 'Energy is destroyed', 'The blocks stop touching'], answer: 1, why: 'Smaller ΔT means slower conduction, so the change slows down.' }
        ]
      });

      /* physics */
      function sorted() { return S.blocks.slice().sort(function (a, b) { return a.x - b.x; }); }
      function touching(a, b) { return Math.abs(b.x - a.x - bwF()) < 0.004; }
      function groups() {
        var s = sorted(), out = [], cur = [s[0]];
        for (var i = 1; i < s.length; i++) { if (touching(s[i - 1], s[i])) cur.push(s[i]); else { out.push(cur); cur = [s[i]]; } }
        out.push(cur); return out;
      }
      function groupEq() {

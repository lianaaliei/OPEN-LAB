/* OPEN LAB — pH Scale: everyday solutions, dilution, pH meter, log-scale ion concentrations */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var KW = 1e-14, VMAX = 1.2;
  var SOL = [
    ['lemon', 'Lemon juice', 2.4, '#f4e27a'], ['soda', 'Soda (cola)', 2.5, '#5a2f1c'], ['vinegar', 'Vinegar', 2.9, '#f3efe0'],
    ['coffee', 'Coffee', 5.0, '#4b2e1e'], ['milk', 'Milk', 6.6, '#f6f3ea'], ['water', 'Pure water', 7.0, '#cfe8ff'],
    ['blood', 'Blood', 7.4, '#8e1b1b'], ['soap', 'Hand soap', 10.0, '#d9f2e6'], ['drain', 'Drain cleaner', 13.0, '#e8ecc9'], ['custom', 'Custom', 4.0, '#d9e2ff']
  ].map(function (s) { return { id: s[0], name: s[1], pH: s[2], col: s[3] }; });
  var UI_COL = ['#d7263d', '#e8412c', '#f26a2e', '#f79a2b', '#f7c62f', '#e3e135', '#b5d93a', '#6cc644', '#3fae62', '#2c9c8a', '#2a7fb8', '#2c5fb0', '#3b45a3', '#4b2f91', '#5a1f7d'];
  function indicator(pH) { var i = OL.clamp(Math.round(pH), 0, 14); return UI_COL[i]; }
  function sci(v) {
    if (!(v > 0)) return '0';
    var e = Math.floor(Math.log10(v)), m = v / Math.pow(10, e), sup = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    var es = String(e).split('').map(function (ch) { return ch === '-' ? '⁻' : sup[+ch]; }).join('');
    return m.toFixed(1) + '×10' + es;
  }
  function hFromNet(c) { return (c + Math.sqrt(c * c + 4 * KW)) / 2; } // c = [H+] − [OH−] excess, mol/L

  OL.register({
    id: 'ph-scale',
    section: 'Chemistry',
    title: 'pH Scale',
    level: 'Beginner',
    desc: 'Test everyday liquids, dilute them with water and read a pH meter.',

    init: function (stage, ui) {
      var S = { sol: SOL[0], custom: 4, V0: 0.2, V: 0.2, n: 0, tap: false, indicator: false, pour: 0, gn: 0 };
      var cv = ui.canvas(function () { draw(); });

      ui.group('Solution');
      ui.select({ label: 'Liquid in the beaker', value: 'lemon', options: SOL.map(function (s) { return { value: s.id, label: s.name + (s.id === 'custom' ? '' : ' (pH ' + s.pH + ')') }; }),
        onChange: function (v) { S.sol = SOL.filter(function (s) { return s.id === v; })[0]; sC.setDisabled(v !== 'custom'); fill(); } });
      var sC = ui.slider({ label: 'Custom pH', min: 0, max: 14, step: 0.1, value: S.custom, decimals: 1, onInput: function (v) { S.custom = v; fill(); } });
      sC.setDisabled(true);
      ui.slider({ label: 'Starting volume', min: 0.05, max: 0.5, step: 0.05, value: S.V0, decimals: 2, unit: 'L', onInput: function (v) { S.V0 = v; fill(); } });
      ui.toggle({ label: 'Add universal indicator', value: false, onChange: function (v) { S.indicator = v; draw(); } });

      ui.group('Water');
      var row = ui.row();
      ui.button('+ 50 mL water', function () { addWater(0.05); }, 'btn--primary', row);
      ui.button('Drain half', function () { S.n *= 0.5; S.V *= 0.5; update(); }, '', row);
      ui.button('Refill', function () { fill(); }, '', row);
      var tap = ui.toggle({ label: 'Tap open (20 mL/s)', value: false, onChange: function (v) { S.tap = v; } });
      ui.note('Each 10× dilution moves an acid or base one pH unit toward 7, but never past it. Weak acids and buffers such as blood resist change more than this simple model shows.');

      ui.group('pH meter');
      var R = ui.readouts([
        { key: 'ph', label: 'pH', unit: '', decimals: 2 }, { key: 'kind', label: 'Solution is', unit: '' },
        { key: 'h', label: '[H₃O⁺]', unit: 'mol/L' }, { key: 'oh', label: '[OH⁻]', unit: 'mol/L' },
        { key: 'ratio', label: 'H₃O⁺ : OH⁻', unit: '' }, { key: 'v', label: 'Volume', unit: 'L', decimals: 3 }
      ]);
      var G = ui.graph({ title: 'pH vs total volume', series: [{ color: '#5be38b' }], xLabel: 'V (L)', yLabel: 'pH', height: 130, yMin: 14 });

      ui.group('Results');
      ui.table({
        filename: 'ph-results',
        columns: [{ key: 's', label: 'Solution' }, { key: 'v', label: 'Volume', unit: 'L', decimals: 3 }, { key: 'ph', label: 'pH', decimals: 2 }, { key: 'h', label: '[H₃O⁺]', unit: 'mol/L' }, { key: 'oh', label: '[OH⁻]', unit: 'mol/L' }],
        record: function () { var h = H(); return { s: S.sol.name, v: S.V, ph: -Math.log10(h), h: h.toExponential(2), oh: (KW / h).toExponential(2) }; }
      });

      ui.learn({
        title: 'Acids, bases and pH',
        theory: [
          'Water molecules sometimes swap a proton, making hydronium (H₃O⁺) and hydroxide (OH⁻) ions. Acids add H₃O⁺; bases add OH⁻ (or remove H₃O⁺).',
          { f: 'pH = −log₁₀ [H₃O⁺]' },
          { f: '[H₃O⁺] · [OH⁻] = 1.0 × 10⁻¹⁴   (at 25 °C)' },
          { ul: ['pH < 7: acidic, more H₃O⁺ than OH⁻.', 'pH = 7: neutral, equal amounts (10⁻⁷ mol/L each).', 'pH > 7: basic (alkaline), more OH⁻ than H₃O⁺.'] },
          { h: 'A logarithmic scale' },
          'Each pH step is a factor of 10. Lemon juice (pH 2.4) is 2.6 steps below black coffee (pH 5), so it has 10^2.6 ≈ 400 times more H₃O⁺. Drain cleaner (pH 13) has a million times more OH⁻ than pure water.',
          'Adding water spreads the same ions through a bigger volume. Diluting a strong acid 10 times raises its pH by about 1, but it can never become basic: it only approaches 7.'
        ],
        quiz: [
          { q: 'How many times more H₃O⁺ is in a pH 3 solution than a pH 6 solution?', options: ['3', '30', '1000', '2'], answer: 2, why: 'Three pH steps: 10 × 10 × 10 = 1000.' },
          { q: 'You dilute pH 2 acid with lots of water. The pH…', options: ['Drops below 2', 'Rises toward 7 but never passes it', 'Rises past 7', 'Stays at 2'], answer: 1, why: 'Dilution lowers [H₃O⁺], approaching neutral water.' },
          { q: 'Drain cleaner has pH 13. Its [OH⁻] is…', options: ['10⁻¹³ mol/L', '0.1 mol/L', '13 mol/L', '10⁻⁷ mol/L'], answer: 1, why: '[H₃O⁺] = 10⁻¹³, so [OH⁻] = 10⁻¹⁴ / 10⁻¹³ = 0.1 mol/L.' }
        ]
      });

      function startPH() { return S.sol.id === 'custom' ? S.custom : S.sol.pH; }
      function H() { return hFromNet(S.n / S.V); }
      function fill() {
        var h = Math.pow(10, -startPH()); S.V = S.V0; S.n = (h - KW / h) * S.V; S.gn = 0; G.clear(); update();
      }
      function addWater(dv) {
        if (S.V + dv > VMAX + 1e-9) { dv = VMAX - S.V; if (dv <= 1e-6) { OL.toast('Beaker full. Drain half to keep diluting.'); S.tap = false; tap.set(false); return; } }
        S.V += dv; S.pour = 0.6; update();
      }
      function update() {
        var h = H(), oh = KW / h, pH = -Math.log10(h);
        R.ph(pH); R.kind(pH < 6.95 ? 'Acidic' : pH > 7.05 ? 'Basic' : 'Neutral'); R.h(sci(h)); R.oh(sci(oh)); R.v(S.V);
        var r = Math.log10(h / oh); R.ratio(Math.abs(r) < 0.05 ? '1 : 1' : r > 0 ? sci(h / oh).replace('.0×', '×') + ' : 1' : '1 : ' + sci(oh / h).replace('.0×', '×'));
        if (S.gn === 0 || Math.abs(S.V - S.lastV) >= 0.004) { S.gn++; S.lastV = S.V; if (S.gn < 600) { G.add(0, S.V, pH); G.draw(); } }
        draw();
      }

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

      ui.loop(function (dt) {
        if (S.tap && dt > 0) addWater(0.02 * dt);
        if (S.pour > 0) { S.pour -= dt; draw(); }
      });

      /* drawing */
      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h, hh = H(), pH = -Math.log10(hh), narrow = w < 560;
        c.fillStyle = '#0a0f1f'; c.fillRect(0, 0, w, h);
        var stripH = 54, top = 30, bh = Math.min(h - stripH - top - 70, (narrow ? w * 0.5 : w * 0.3) * 1.2), bw = bh / 1.2;
        var bx = narrow ? 24 : w * 0.07, by = top + 40, base = by + bh;
        // tap & pouring water
        c.fillStyle = '#5c6478'; c.fillRect(bx + bw * 0.2, top, 46, 12); c.fillRect(bx + bw * 0.2 + 34, top + 12, 12, 14);
        if (S.pour > 0 || S.tap) { c.fillStyle = 'rgba(160,210,255,0.7)'; c.fillRect(bx + bw * 0.2 + 37, top + 26, 6, base - top - 26 - (S.V / VMAX) * bh * 0.95); }
        // liquid
        var lh = (S.V / VMAX) * bh * 0.95, liq = S.indicator ? indicator(pH) : S.sol.col;
        c.fillStyle = liq; c.globalAlpha = 0.85; c.fillRect(bx + 3, base - lh, bw - 6, lh - 3); c.globalAlpha = 1;
        c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(bx + 3, base - lh, bw - 6, 3);
        // glass & graduations
        c.strokeStyle = 'rgba(230,236,255,0.8)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(bx - 6, by - 4); c.lineTo(bx, by); c.lineTo(bx, base); c.lineTo(bx + bw, base); c.lineTo(bx + bw, by); c.stroke();
        c.fillStyle = '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'left'; c.lineWidth = 1;
        for (var v = 0.2; v <= VMAX + 1e-9; v += 0.2) { var gy = base - (v / VMAX) * bh * 0.95; c.beginPath(); c.moveTo(bx + bw - 14, gy); c.lineTo(bx + bw, gy); c.stroke(); c.fillText(v.toFixed(1) + ' L', bx + bw + 4, gy + 3); }
        c.fillStyle = '#e6ecff'; c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(S.sol.name + (S.V > S.V0 + 1e-6 ? ' + water' : ''), bx + bw / 2, base + 18);
        // pH meter with probe
        var mx = bx + bw * 0.62, mw = 92, mxb = narrow ? bx + bw + 46 : bx + bw + 60, myb = by + 10;
        c.strokeStyle = '#93a0c4'; c.lineWidth = 2; c.beginPath(); c.moveTo(mxb, myb + 40); c.quadraticCurveTo(mx + 10, myb - 30, mx, by + 10); c.lineTo(mx, base - 12); c.stroke();
        c.fillStyle = '#c8d0e6'; c.fillRect(mx - 3, base - 30, 6, 22);
        c.fillStyle = '#1b2547'; c.strokeStyle = '#34437a'; c.fillRect(mxb, myb, mw, 64); c.strokeRect(mxb, myb, mw, 64);
        c.fillStyle = '#0b1a12'; c.fillRect(mxb + 8, myb + 8, mw - 16, 32);
        c.fillStyle = '#5be38b'; c.font = '600 20px ui-monospace, Menlo, monospace'; c.fillText(pH.toFixed(2), mxb + mw / 2, myb + 32);
        c.fillStyle = '#93a0c4'; c.font = '10px system-ui, sans-serif'; c.fillText('pH meter', mxb + mw / 2, myb + 56);
        // log-scale bars
        var gx0 = narrow ? mxb : mxb + mw + 40, gx1 = w - 20, gy0 = myb + (narrow ? 84 : 0), gy1 = base;
        if (gx1 - gx0 > 120) logBars(c, gx0, gy0, gx1, gy1, hh);
        // pH strip
        var sx0 = 20, sx1 = w - 20, sy = h - stripH + 6, cw = (sx1 - sx0) / 15;
        for (var i = 0; i <= 14; i++) { c.fillStyle = UI_COL[i]; c.fillRect(sx0 + i * cw, sy, cw + 0.5, 18); c.fillStyle = '#e6ecff'; c.font = '10px ui-monospace, Menlo, monospace'; c.fillText(i, sx0 + (i + 0.5) * cw, sy + 32); }
        var px = sx0 + (pH + 0.5) * cw;
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(px, sy - 2); c.lineTo(px - 6, sy - 12); c.lineTo(px + 6, sy - 12); c.fill();
        c.fillStyle = '#93a0c4'; c.textAlign = 'left'; c.fillText('← more acidic', sx0, sy - 6); c.textAlign = 'right'; c.fillText('more basic →', sx1, sy - 6);
        c.textAlign = 'left'; c.fillStyle = 'rgba(230,236,255,0.8)'; c.font = '12px ui-monospace, Menlo, monospace'; c.fillText('pH = −log[H₃O⁺] = ' + pH.toFixed(2), 12, 18);
      }
      function logBars(c, x0, y0, x1, y1, hh) {
        var oh = KW / hh, L = x0 + 40, bw = Math.min(46, (x1 - L) / 5);
        function Y(conc) { return y1 - (OL.clamp(Math.log10(conc), -14, 0) + 14) / 14 * (y1 - y0 - 18); }
        c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'right'; c.strokeStyle = 'rgba(147,160,196,0.18)'; c.lineWidth = 1;
        for (var e = 0; e >= -14; e -= 2) { var y = Y(Math.pow(10, e)); c.beginPath(); c.moveTo(L, y); c.lineTo(x1, y); c.stroke(); c.fillStyle = '#93a0c4'; c.fillText('10' + (e === 0 ? '⁰' : '⁻' + String(-e).split('').map(function (d) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]; }).join('')), L - 4, y + 3); }
        var bx1 = L + bw * 0.6, bx2 = bx1 + bw * 1.6;
        c.fillStyle = '#ff6b6b'; c.fillRect(bx1, Y(hh), bw, y1 - Y(hh));
        c.fillStyle = '#5b9bff'; c.fillRect(bx2, Y(oh), bw, y1 - Y(oh));
        c.textAlign = 'center'; c.fillStyle = '#e6ecff'; c.fillText('H₃O⁺', bx1 + bw / 2, y1 + 14); c.fillText('OH⁻', bx2 + bw / 2, y1 + 14);
        c.fillStyle = '#93a0c4'; c.textAlign = 'left'; c.fillText('mol/L (log scale)', L, y0 + 8);
        var px = bx2 + bw * 1.5, pw = x1 - px;
        if (pw > 60) { // particle sketch: share of each ion among 40 dots, on a log-compressed ratio
          var r = Math.log10(hh / oh) / 14, nH = Math.round(20 + 20 * r), k = 0;
          for (var j = 0; j < 40; j++) {
            var cx = px + 10 + (j % 5) * Math.min(18, pw / 6), cy = y0 + 30 + Math.floor(j / 5) * 18;
            c.fillStyle = j < nH ? '#ff6b6b' : '#5b9bff'; c.beginPath(); c.arc(cx, cy, 5, 0, 7); c.fill(); k++;
          }
          c.fillStyle = '#93a0c4'; c.fillText('ion mix (log-compressed)', px, y0 + 8);
        }
      }

      fill();
    },
    destroy: function () {}
  });
})();

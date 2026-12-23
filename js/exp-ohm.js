/* OPEN LAB — Ohm's Law (I = V / R with scaling equation) */
(function () {
  'use strict';
  var OL = window.OpenLab;

  OL.register({
    id: 'ohms-law',
    section: 'Electricity',
    title: 'Ohm’s Law',
    level: 'Beginner',
    desc: 'See how voltage and resistance set the current: V = I·R.',

    init: function (stage, ui) {
      var S = { V: 4.5, R: 500, sz: { I: 60, V: 60, R: 60 }, phase: 0, pts: [] };
      function I() { return S.V / S.R; } // amps

      var cv = ui.canvas(function () { draw(); });

      ui.group('Circuit');
      ui.slider({ label: 'Voltage V', min: 0.1, max: 9, step: 0.1, value: S.V, decimals: 1, unit: 'V', onInput: function (v) { S.V = v; show(); } });
      ui.slider({ label: 'Resistance R', min: 10, max: 1000, step: 10, value: S.R, unit: 'Ω', onInput: function (v) { S.R = v; show(); } });
      var Rd = ui.readouts([
        { key: 'I', label: 'Current I', unit: 'mA', decimals: 1 },
        { key: 'V', label: 'Voltage', unit: 'V', decimals: 1 },
        { key: 'R', label: 'Resistance', unit: 'Ω', decimals: 0 },
        { key: 'P', label: 'Power V·I', unit: 'mW', decimals: 1 }
      ]);
      ui.note('Each battery cell is 1.5 V. The dots in the resistor show how hard it is for charge to get through.');

      var gGroup = ui.group('V–I graph');
      var box = OL.el('div', 'graph'); box.style.height = '170px'; gGroup.appendChild(box);
      var gc = ui.canvas(function () { drawGraph(); }, box);
      ui.note('The line shows the current resistor. Recorded trials appear as dots: for a fixed R they fall on one straight line through the origin.');

      ui.group('Results');
      ui.table({
        filename: 'ohms-law-results',
        columns: [
          { key: 'V', label: 'V', unit: 'V', decimals: 1 }, { key: 'R', label: 'R', unit: 'Ω', decimals: 0 },
          { key: 'I', label: 'I', unit: 'mA', decimals: 2 }, { key: 'VI', label: 'V ÷ I', unit: 'Ω', decimals: 0 }
        ],
        record: function () {
          S.pts.push({ V: S.V, I: I() * 1000, R: S.R }); drawGraph();
          return { V: S.V, R: S.R, I: I() * 1000, VI: S.V / I() };
        }
      });

      ui.learn({
        title: 'Ohm’s law',
        theory: [
          'Voltage is the push that drives charge around a circuit. Resistance is how much a component opposes that flow. Current is how much charge flows each second.',
          { f: 'I = V / R     V = I·R     R = V / I' },
          { ul: ['Units: volts (V), amperes (A) and ohms (Ω). 1 mA = 0.001 A.', 'Double the voltage and the current doubles (if R stays the same).', 'Double the resistance and the current halves.', 'A graph of I against V for a fixed resistor is a straight line through the origin. Its gradient is 1/R.'] },
          { h: 'Power' },
          { f: 'P = V·I = I²·R' },
          'The energy delivered to the resistor turns into heat — that is how heaters and toasters work.'
        ],
        quiz: [
          { q: 'A 6 V battery drives current through a 300 Ω resistor. The current is…', options: ['0.02 A', '50 A', '1800 A', '0.5 A'], answer: 0, why: 'I = 6 / 300 = 0.02 A = 20 mA.' },
          { q: 'You double the resistance and keep the voltage the same. The current…', options: ['Doubles', 'Halves', 'Stays the same', 'Quadruples'], answer: 1, why: 'I = V/R, so doubling R halves I.' },
          { q: 'For an ohmic resistor, a graph of I against V is…', options: ['A curve', 'A horizontal line', 'A straight line through the origin', 'A vertical line'], answer: 2, why: 'Current is directly proportional to voltage.' }
        ]
      });

      function show() { Rd.I(I() * 1000); Rd.V(S.V); Rd.R(S.R); Rd.P(S.V * I() * 1000); drawGraph(); }

      ui.loop(function (dt) {
        // letters ease toward their target sizes
        var base = Math.min(cv.w, cv.h * 1.6) / 560, tI = (26 + 120 * Math.sqrt(I() / 0.9)) * base;
        var tV = (26 + 100 * S.V / 9) * base, tR = (26 + 100 * S.R / 1000) * base, k = Math.min(1, dt * 8);
        S.sz.I += (tI - S.sz.I) * k; S.sz.V += (tV - S.sz.V) * k; S.sz.R += (tR - S.sz.R) * k;
        S.phase += dt * I() * 220; // electron drift speed ∝ current (exaggerated)
        draw();
      });

      /* drawing */
      function letter(c, ch, x, y, size, col) {
        c.font = '800 ' + size.toFixed(1) + 'px Georgia, "Times New Roman", serif';
        c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, x, y);
      }
      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h;
        var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0e1530'); bg.addColorStop(1, '#0b1020');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        // equation
        var ey = h * 0.25, cx = w / 2, base = Math.min(cv.w, cv.h * 1.6) / 560;
        var fracX = cx + 60 * base, ix = cx - 90 * base;
        letter(c, 'I', ix, ey, S.sz.I, '#4fe0c6');
        letter(c, '=', cx - 10 * base, ey, 44 * base, '#93a0c4');
        var barW = Math.max(S.sz.V, S.sz.R) * 0.9 + 20;
        c.fillStyle = '#93a0c4'; c.fillRect(fracX - barW / 2, ey - 2, barW, 4);
        letter(c, 'V', fracX, ey - S.sz.V * 0.5 - 6, S.sz.V, '#ffb547');
        letter(c, 'R', fracX, ey + S.sz.R * 0.5 + 8, S.sz.R, '#ff6fae');
        c.textBaseline = 'alphabetic';
        // circuit loop
        var x0 = w * 0.14, x1 = w * 0.86, y0 = h * 0.55, y1 = h - 40;
        c.strokeStyle = '#c9d2f0'; c.lineWidth = 4; c.lineJoin = 'round';
        c.strokeRect(x0, y0, x1 - x0, y1 - y0);
        // batteries on top wire
        var cells = Math.max(1, Math.ceil(S.V / 1.5 - 1e-9)), cw = Math.min(54, (x1 - x0) * 0.6 / 6), bx = (x0 + x1) / 2 - cells * cw / 2;
        c.fillStyle = '#0e1530'; c.fillRect(bx - 4, y0 - 16, cells * cw + 8, 32);
        for (var i = 0; i < cells; i++) {
          var fill = i < cells - 1 ? 1 : (S.V - 1.5 * (cells - 1)) / 1.5, x = bx + i * cw;
          c.fillStyle = '#2a3560'; c.fillRect(x + 2, y0 - 12, cw - 8, 24);
          c.fillStyle = '#ffb547'; c.globalAlpha = 0.35 + 0.65 * fill; c.fillRect(x + 2, y0 - 12, (cw - 8) * fill, 24); c.globalAlpha = 1;
          c.fillStyle = '#c9d2f0'; c.fillRect(x + cw - 6, y0 - 6, 4, 12);
        }
        c.fillStyle = '#ffb547'; c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText(OL.fmt(S.V, 1) + ' V  (' + cells + ' × 1.5 V cell' + (cells > 1 ? 's' : '') + ')', (x0 + x1) / 2, y0 - 24);
        // resistor on bottom wire with impurity dots
        var rw = Math.min(220, (x1 - x0) * 0.55), rx = (x0 + x1) / 2 - rw / 2, rh = 30;
        c.fillStyle = '#3a2a1e'; c.fillRect(rx, y1 - rh / 2, rw, rh);
        c.strokeStyle = '#ff6fae'; c.lineWidth = 2; c.strokeRect(rx, y1 - rh / 2, rw, rh);
        var dots = Math.round(S.R / 8), seed = 7;
        c.fillStyle = 'rgba(255,111,174,0.75)';
        for (i = 0; i < dots; i++) {
          seed = (seed * 9301 + 49297) % 233280; var dx = seed / 233280;
          seed = (seed * 9301 + 49297) % 233280; var dy = seed / 233280;
          c.beginPath(); c.arc(rx + 4 + dx * (rw - 8), y1 - rh / 2 + 4 + dy * (rh - 8), 1.8, 0, 7); c.fill();
        }
        c.fillStyle = '#ff6fae'; c.fillText(S.R + ' Ω', (x0 + x1) / 2, y1 + rh / 2 + 16);
        // electrons drifting round the loop (conventional current shown by arrow)
        var per = 2 * (x1 - x0) + 2 * (y1 - y0), n = Math.floor(per / 26);
        c.fillStyle = '#5b9bff';
        for (i = 0; i < n; i++) {
          var d = ((i * per / n - S.phase) % per + per) % per, p = along(d, x0, y0, x1, y1);
          c.beginPath(); c.arc(p.x, p.y, 3.2, 0, 7); c.fill();
        }
        // current label in the middle
        c.fillStyle = '#4fe0c6'; c.font = '700 ' + Math.round(18 * Math.max(1, base)) + 'px ui-monospace, Menlo, monospace';
        c.fillText('I = ' + OL.fmt(I() * 1000, 1) + ' mA', (x0 + x1) / 2, (y0 + y1) / 2 + 6);
        c.fillStyle = '#93a0c4'; c.font = '11px system-ui, sans-serif';
        c.fillText('blue dots = electrons (flow opposite to conventional current)', (x0 + x1) / 2, (y0 + y1) / 2 + 26);
      }
      function along(d, x0, y0, x1, y1) { // clockwise from top-left
        var W = x1 - x0, Hh = y1 - y0;
        if (d < W) return { x: x0 + d, y: y0 }; d -= W;
        if (d < Hh) return { x: x1, y: y0 + d }; d -= Hh;
        if (d < W) return { x: x1 - d, y: y1 }; d -= W;
        return { x: x0, y: y1 - d };
      }
      function drawGraph() {
        if (!gc) return;
        var c = gc.ctx, w = gc.w, h = gc.h, L = 40, B = 22, T = 10, Rr = 10;
        c.clearRect(0, 0, w, h);
        var ymax = 9 / S.R * 1000;
        S.pts.forEach(function (p) { ymax = Math.max(ymax, p.I); });
        ymax = nice(ymax);
        function X(v) { return L + v / 9 * (w - L - Rr); }
        function Y(v) { return h - B - v / ymax * (h - B - T); }
        c.strokeStyle = 'rgba(147,160,196,0.18)'; c.lineWidth = 1; c.fillStyle = '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace';
        for (var i = 0; i <= 4; i++) {
          var yy = Y(ymax * i / 4); c.beginPath(); c.moveTo(L, yy); c.lineTo(w - Rr, yy); c.stroke();
          c.textAlign = 'right'; c.fillText(OL.fmt(ymax * i / 4, ymax >= 40 ? 0 : 1), L - 4, yy + 3);
        }
        c.textAlign = 'center';
        for (i = 0; i <= 9; i += 3) c.fillText(i + '', X(i), h - 8);
        c.textAlign = 'right'; c.fillText('V (V)', w - Rr, h - B - 4); c.textAlign = 'left'; c.fillText('I (mA)', L + 4, T + 8);
        c.strokeStyle = '#ff6fae'; c.lineWidth = 2; c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(9), Y(9 / S.R * 1000)); c.stroke();
        S.pts.forEach(function (p) { c.fillStyle = p.R === S.R ? '#ffb547' : 'rgba(147,160,196,0.7)'; c.beginPath(); c.arc(X(p.V), Y(p.I), 3.5, 0, 7); c.fill(); });
        c.fillStyle = '#4fe0c6'; c.beginPath(); c.arc(X(S.V), Y(I() * 1000), 5, 0, 7); c.fill();
      }
      function nice(v) { var e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; }

      show(); draw();
    },
    destroy: function () {}
  });
})();

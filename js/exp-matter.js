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

      ui.learn({
        title: 'Solids, liquids and gases',
        theory: [
          'All matter is made of particles that are always moving. Temperature measures their average kinetic energy. Particles also attract each other when close and repel strongly if pushed together.',
          { h: 'Particle forces (Lennard-Jones)' },
          { f: 'U(r) = 4ε·[(σ/r)¹² − (σ/r)⁶]' },
          'ε sets how strongly particles stick together and σ sets their size. Substances with a bigger ε need a higher temperature to melt and boil.',
          { h: 'Temperature and energy' },
          { f: 'average KE per particle ∝ k·T' },
          { ul: ['Solid: particles vibrate around fixed spots in a regular pattern.', 'Liquid: particles stay close but slide past each other.', 'Gas: particles fly freely and hit the walls, creating pressure.', 'The triple point is where all three states can coexist; above the critical point liquid and gas become indistinguishable.'] },
          { h: 'Phase diagram' },
          'Lines on a phase diagram mark where two states coexist. Crossing a line (by heating, cooling or changing pressure) means a change of state, which absorbs or releases latent heat.',
          'This lab simulates a 2D slice with simple atoms and a weak downward pull so liquids settle. Water is shown as single molecules with an effective attraction; real water also forms hydrogen bonds, which is why ice is less dense than liquid water.'
        ],
        quiz: [
          { q: 'What does temperature measure at the particle level?', options: ['The number of particles', 'The average kinetic energy of the particles', 'The size of the particles', 'The total mass'], answer: 1, why: 'Hotter means faster-moving particles on average.' },
          { q: 'Why does a gas push on the walls of its container?', options: ['Particles stick to the walls', 'Particles collide with the walls and bounce off', 'Gravity pulls them sideways', 'The walls attract them'], answer: 1, why: 'Each bounce transfers momentum; many bounces per second give a steady force: pressure.' },
          { q: 'Above the critical temperature, squeezing a gas harder will…', options: ['Turn it into a liquid', 'Turn it into a solid immediately', 'Never produce a separate liquid', 'Lower its temperature'], answer: 2, why: 'Above the critical point there is no distinct liquid–gas boundary.' }
        ]
      });

      /* ---- Simulation ---- */
      function gauss() { var u = Math.random() || 1e-9, v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
      function lattice() {
        var a = 1.12, cols = 10, row = 0, col = 0, x0 = (BW - (cols - 1) * a) / 2;
        for (var i = 0; i < N; i++) {
          S.x[i] = x0 + col * a + (row % 2 ? a / 2 : 0) - a / 4;
          S.y[i] = 0.6 + row * a * 0.866;
          if (++col >= cols) { col = 0; row++; }
        }
      }
      function scatter() {
        var g = 9, sp = (BW - 1) / g, k = 0;
        for (var r = 0; r < g && k < N; r++) for (var c = 0; c < g && k < N; c++, k++) {
          S.x[k] = 0.5 + sp * (c + 0.5) + (Math.random() - 0.5) * 0.3;
          S.y[k] = 0.5 + sp * (r + 0.5) + (Math.random() - 0.5) * 0.3;
        }
      }
      function thermalize(T) {
        var mx = 0, my = 0, i;
        for (i = 0; i < N; i++) { S.vx[i] = gauss() * Math.sqrt(T); S.vy[i] = gauss() * Math.sqrt(T); mx += S.vx[i]; my += S.vy[i]; }
        for (i = 0; i < N; i++) { S.vx[i] -= mx / N; S.vy[i] -= my / N; }
      }
      function preset(kind) {
        if (kind === 'gas') { scatter(); S.target = 1.0; }
        else { lattice(); S.target = kind === 'solid' ? 0.2 : 0.5; }
        thermalize(S.target); S.Tkin = S.target; S.P = 0; S.imp = 0; S.impT = 0;
        forces(); S.cond = kind === 'gas' ? 0 : 1; classify();
      }
      function forces() {
        var x = S.x, y = S.y, ax = S.ax, ay = S.ay, i, j;
        for (i = 0; i < N; i++) { ax[i] = 0; ay[i] = -GRAV; }
        for (i = 0; i < N; i++) {
          var xi = x[i], yi = y[i];
          for (j = i + 1; j < N; j++) {
            var dx = xi - x[j], dy = yi - y[j], r2 = dx * dx + dy * dy;
            if (r2 > RC2) continue;
            if (r2 < 0.64) r2 = 0.64; // soften extreme overlaps so nothing explodes
            var ir2 = 1 / r2, ir6 = ir2 * ir2 * ir2, f = 24 * ir2 * ir6 * (2 * ir6 - 1);
            ax[i] += f * dx; ay[i] += f * dy; ax[j] -= f * dx; ay[j] -= f * dy;
          }
        }
      }
      function walls() {
        var lo = 0.5, hx = BW - 0.5, hy = BH - 0.5;
        for (var i = 0; i < N; i++) {
          if (S.x[i] < lo) { S.x[i] = 2 * lo - S.x[i]; if (S.vx[i] < 0) { S.imp += -2 * S.vx[i]; S.vx[i] = -S.vx[i]; } }
          else if (S.x[i] > hx) { S.x[i] = 2 * hx - S.x[i]; if (S.vx[i] > 0) { S.imp += 2 * S.vx[i]; S.vx[i] = -S.vx[i]; } }
          if (S.y[i] < lo) { S.y[i] = 2 * lo - S.y[i]; if (S.vy[i] < 0) S.vy[i] = -S.vy[i]; }
          else if (S.y[i] > hy) { S.y[i] = 2 * hy - S.y[i]; if (S.vy[i] > 0) { S.imp += 2 * S.vy[i]; S.vy[i] = -S.vy[i]; } }
        }
      }
      function step() {
        var i, h = DT;
        for (i = 0; i < N; i++) {
          S.vx[i] += 0.5 * h * S.ax[i]; S.vy[i] += 0.5 * h * S.ay[i];
          S.x[i] += h * S.vx[i]; S.y[i] += h * S.vy[i];
        }
        walls();
        forces();
        var ke = 0;
        for (i = 0; i < N; i++) {
          S.vx[i] += 0.5 * h * S.ax[i]; S.vy[i] += 0.5 * h * S.ay[i];
          ke += S.vx[i] * S.vx[i] + S.vy[i] * S.vy[i];
        }
        // 2D: KE = N·kT  →  T = Σv² / (2N)
        var T = Math.max(1e-6, ke / (2 * N));
        var lam = Math.sqrt(OL.clamp(1 + (h / TAU) * (S.target / T - 1), 0.8, 1.25));
        for (i = 0; i < N; i++) { S.vx[i] *= lam; S.vy[i] *= lam; }
        S.Tkin = T * lam * lam;
        S.impT += h;
      }
      function classify() {
        // fraction of particles with 3+ close neighbours = condensed
        var c = 0;
        for (var i = 0; i < N; i++) {
          var n = 0;
          for (var j = 0; j < N && n < 3; j++) {
            if (i === j) continue;
            var dx = S.x[i] - S.x[j], dy = S.y[i] - S.y[j];
            if (dx * dx + dy * dy < 2.1) n++;
          }
          if (n >= 3) c++;
        }
        S.cond = c / N;
        var t = TK(), s = sub();
        S.phase = S.cond > 0.45 ? (t < s.Tt ? 'Solid' : t < s.Tc ? 'Liquid' : 'Gas') : 'Gas';
      }
      // coexistence pressure (kPa): Clausius–Clapeyron style line through triple and critical points
      function pCoex(T) {
        var s = sub(), b = Math.log(s.Pc / s.Pt) / (1 / s.Tt - 1 / s.Tc);
        if (T < s.Tt) b *= 1.25; // sublimation curve is steeper
        return s.Pt * Math.exp(-b * (1 / Math.max(T, 1) - 1 / s.Tt));
      }
      function pKPa() { return (S.P / 0.12) * sub().Pc * 0.35; }
      function pAtm() { return pKPa() / 101.325; }
      function diagramP() {
        var t = TK(), s = sub();
        if (S.phase !== 'Gas') return pCoex(Math.min(t, s.Tc)) * 1.5;
        var p = Math.max(pKPa(), s.Pt / 50);
        return t < s.Tc ? Math.min(p, pCoex(t) / 1.5) : p;
      }

      ui.loop(function (dt) {
        if (S.running) {
          S.target = OL.clamp(S.target + S.heat * dt * 0.45, 0.03, 3);
          for (var k = 0; k < SUB; k++) step();
          if (S.impT > 1.5) {
            var p = S.imp / (S.impT * (BW + 2 * BH));
            S.P = S.P ? S.P * 0.6 + p * 0.4 : p; S.imp = 0; S.impT = 0;
          }
          if (++S.frame % 12 === 0) classify();
        }
        var t = TK();
        R.T(t); R.C(t - 273.15); R.P(pAtm()); R.ph(S.phase);
        draw(); if (S.frame % 3 === 0) drawPhase();
      });

      /* ---- Drawing ---- */
      function layout() {
        var w = cv.w, h = cv.h, side = Math.min(h - 90, w - 150), sc = side / BW;
        var bx = Math.max(16, (w - side - 120) / 2), by = Math.max(20, (h - side) / 2 - 10);
        return { bx: bx, by: by, side: side, sc: sc, X: function (x) { return bx + x * sc; }, Y: function (y) { return by + side - y * sc; } };
      }
      function draw() {
        var c = cv.ctx, w = cv.w, h = cv.h, L = layout(), s = sub(), i;
        c.fillStyle = '#0b1020'; c.fillRect(0, 0, w, h);
        // burner / freezer under the box
        var bot = L.by + L.side;
        if (Math.abs(S.heat) > 0.02) {
          var gr = c.createRadialGradient(L.bx + L.side / 2, bot + 30, 5, L.bx + L.side / 2, bot + 30, L.side * 0.6);
          var a = Math.abs(S.heat) * 0.6;
          gr.addColorStop(0, S.heat > 0 ? 'rgba(255,110,60,' + a + ')' : 'rgba(110,190,255,' + a + ')');
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = gr; c.fillRect(L.bx - 40, bot - L.side * 0.3, L.side + 80, L.side * 0.3 + 60);
        }
        c.fillStyle = '#1a2240'; c.fillRect(L.bx - 10, bot + 4, L.side + 20, 22);
        c.fillStyle = S.heat > 0.02 ? '#ff7a59' : S.heat < -0.02 ? '#56c8ff' : '#2a3560';
        for (i = 0; i < 6; i++) c.fillRect(L.bx + (i + 0.5) * L.side / 6 - 10, bot + 10, 20, 8);
        // box
        c.fillStyle = 'rgba(20,28,54,0.8)'; c.fillRect(L.bx, L.by, L.side, L.side);
        c.strokeStyle = '#4a5a8c'; c.lineWidth = 3; c.strokeRect(L.bx - 1.5, L.by - 1.5, L.side + 3, L.side + 3);
        // particles
        var r = Math.max(2.5, 0.5 * L.sc);
        for (i = 0; i < N; i++) {
          var px = L.X(S.x[i]), py = L.Y(S.y[i]);
          if (s.water) {
            var ang = i * 2.4 + S.frame * 0.02 * (i % 2 ? 1 : -1) * Math.min(3, S.Tkin * 3);
            c.fillStyle = '#e6ecff';
            c.beginPath(); c.arc(px + Math.cos(ang) * r * 0.9, py + Math.sin(ang) * r * 0.9, r * 0.45, 0, 7); c.fill();
            c.beginPath(); c.arc(px + Math.cos(ang + 1.82) * r * 0.9, py + Math.sin(ang + 1.82) * r * 0.9, r * 0.45, 0, 7); c.fill();
            c.fillStyle = '#ff5d6c'; c.beginPath(); c.arc(px, py, r * 0.75, 0, 7); c.fill();
          } else {
            var g2 = c.createRadialGradient(px - r / 3, py - r / 3, 0.5, px, py, r);
            g2.addColorStop(0, '#ffffff'); g2.addColorStop(0.35, s.color); g2.addColorStop(1, 'rgba(0,0,0,0.6)');
            c.fillStyle = g2; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill();
          }
        }
        c.font = '600 13px system-ui, sans-serif'; c.textAlign = 'left'; c.fillStyle = '#e6ecff';
        c.fillText(s.label + ' — ' + S.phase, L.bx, L.by - 8);
        thermometer(c, L.bx + L.side + 34, L.by + 70, L.side - 70);
        gauge(c, L.bx + L.side + 62, L.by + 26, 24);
      }
      function thermometer(c, x, top, len) {
        var s = sub(), maxK = 3 * kScale(), t = TK(), f = OL.clamp(t / maxK, 0, 1), bulb = top + len;
        c.fillStyle = '#1a2240'; c.strokeStyle = '#93a0c4'; c.lineWidth = 1.5;
        c.beginPath(); c.roundRect ? c.roundRect(x - 6, top, 12, len, 6) : c.rect(x - 6, top, 12, len); c.fill(); c.stroke();
        c.beginPath(); c.arc(x, bulb + 8, 11, 0, 7); c.fillStyle = '#ff5d6c'; c.fill(); c.stroke();
        c.fillStyle = '#ff5d6c'; c.fillRect(x - 3, top + len * (1 - f), 6, len * f + 4);
        c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'left'; c.fillStyle = '#93a0c4';
        [s.Tt, s.Tc].forEach(function (k, i) {
          var yy = top + len * (1 - k / maxK); if (yy < top) return;
          c.fillRect(x + 7, yy, 6, 1); c.fillText(i ? 'Tc' : 'Tt', x + 15, yy + 3);
        });
        c.fillStyle = '#e6ecff'; c.textAlign = 'center'; c.font = '600 11px ui-monospace, Menlo, monospace';
        c.fillText(OL.fmt(t, 0) + ' K', x, bulb + 34);
      }
      function gauge(c, x, y, r) {
        var p = pAtm(), max = Math.max(1, Math.pow(10, Math.ceil(Math.log10(Math.max(p, 0.01) * 1.1))));
        c.fillStyle = '#e6ecff'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
        c.strokeStyle = '#4a5a8c'; c.lineWidth = 3; c.stroke();
        c.strokeStyle = '#0b1020'; c.lineWidth = 1;
        for (var k = 0; k <= 10; k++) {
          var a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
          c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); c.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); c.stroke();
        }
        var na = Math.PI * 0.75 + OL.clamp(p / max, 0, 1) * Math.PI * 1.5;
        c.strokeStyle = '#ff5d6c'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(na) * r * 0.8, y + Math.sin(na) * r * 0.8); c.stroke();
        c.fillStyle = '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace'; c.textAlign = 'center';
        c.fillText('0–' + max + ' atm', x, y + r + 13);
      }
      function drawPhase() {
        var c = pc.ctx, w = pc.w, h = pc.h, s = sub(), Lm = 34, Bm = 20, Tm = 8, Rm = 8;
        var tMax = s.Tc * 1.4, pMin = Math.log10(s.Pt / 100), pMax = Math.log10(s.Pc * 50);
        function X(T) { return Lm + (T / tMax) * (w - Lm - Rm); }
        function Y(P) { return h - Bm - ((Math.log10(P) - pMin) / (pMax - pMin)) * (h - Bm - Tm); }
        c.clearRect(0, 0, w, h);
        c.font = '10px ui-monospace, Menlo, monospace'; c.fillStyle = '#93a0c4';
        // regions via curves
        c.lineWidth = 2; c.strokeStyle = '#e6ecff';
        c.beginPath();
        for (var T = s.Tt * 0.35; T <= s.Tc; T += s.Tc / 120) { var yy = Y(pCoex(T)); if (T === s.Tt * 0.35) c.moveTo(X(T), yy); else c.lineTo(X(T), yy); }
        c.lineTo(X(s.Tc), Y(pCoex(s.Tc))); c.stroke();
        c.beginPath(); c.moveTo(X(s.Tt), Y(s.Pt)); c.lineTo(X(s.Tt * (s.water ? 0.985 : 1.03)), Tm); c.stroke();
        c.fillStyle = '#ffd84d';
        c.beginPath(); c.arc(X(s.Tt), Y(s.Pt), 3, 0, 7); c.fill();
        c.beginPath(); c.arc(X(s.Tc), Y(s.Pc), 3, 0, 7); c.fill();
        c.fillStyle = 'rgba(230,236,255,0.75)'; c.font = '600 11px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText('Solid', X(s.Tt * 0.6), Y(s.Pc * 3));
        c.fillText('Liquid', X((s.Tt + s.Tc) / 2), Y(s.Pc * 3));
        c.fillText('Gas', X((s.Tt + s.Tc) / 2 + s.Tc * 0.15), Y(s.Pt / 10));
        // axes
        c.strokeStyle = 'rgba(147,160,196,0.5)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(Lm, Tm); c.lineTo(Lm, h - Bm); c.lineTo(w - Rm, h - Bm); c.stroke();
        c.fillStyle = '#93a0c4'; c.font = '10px ui-monospace, Menlo, monospace';
        c.textAlign = 'center'; c.fillText('0', Lm, h - 6); c.fillText(Math.round(tMax / 2) + '', X(tMax / 2), h - 6); c.fillText('T (K)', w - 24, h - 6);
        c.save(); c.translate(12, h / 2); c.rotate(-Math.PI / 2); c.fillText('P (log)', 0, 0); c.restore();
        // state dot
        var dx = X(OL.clamp(TK(), 0, tMax)), dy = OL.clamp(Y(diagramP()), Tm, h - Bm);
        c.fillStyle = '#ff5d6c'; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(dx, dy, 5, 0, 7); c.fill(); c.stroke();
      }

      preset('solid');
      void ECUT;
    },

    destroy: function () {}
  });
})();

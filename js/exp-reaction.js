/* OPEN LAB — Reaction Rates: A + BC → AB + C with temperature, concentration and a catalyst */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var KT300 = 7200, EA = 3.0 * KT300, EA_CAT = 1.5 * KT300, DH = 1.2 * KT300; // simulation energy units
  var TYPES = { A: { r: 6, m: 1, c: '#5be38b' }, BC: { r: 9, m: 2 }, AB: { r: 9, m: 2 }, C: { r: 6, m: 1, c: '#ffb547' } };
  var COL_B = '#5b9bff';

  OL.register({
    id: 'reaction-rates',
    section: 'Chemistry',
    title: 'Reaction Rates',
    level: 'Intermediate',
    desc: 'A + BC → AB + C: temperature, concentration, catalysts and activation energy.',

    init: function (stage, ui) {
      var S = { running: true, T: 300, nA: 30, nBC: 30, cat: false, t: 0, p: [], done: 0, hits: 0, good: 0, recent: [], gT: 0, gn: 0, half: NaN, box: null };
      var cv = ui.canvas(function () { layout(); draw(); });

      ui.group('Run');
      ui.transport({ playing: true, onPlay: function () { S.running = true; }, onPause: function () { S.running = false; }, onReset: function () { seed(); } });

      ui.group('Conditions');
      ui.slider({ label: 'Temperature', min: 200, max: 700, step: 10, value: S.T, unit: 'K', onInput: function (v) { S.T = v; } });
      ui.slider({ label: 'A particles', min: 5, max: 60, step: 1, value: S.nA, onInput: function (v) { S.nA = v; seed(); } });
      ui.slider({ label: 'BC molecules', min: 5, max: 60, step: 1, value: S.nBC, onInput: function (v) { S.nBC = v; seed(); } });
      ui.toggle({ label: 'Add catalyst (lowers Eₐ)', value: false, onChange: function (v) { S.cat = v; } });
      ui.note('Changing particle numbers restarts the run. The box is held at constant temperature by a water bath.');

      ui.group('Rate');
      var R = ui.readouts([
        { key: 'rate', label: 'Rate (last 2 s)', unit: '/s', decimals: 1 }, { key: 'pct', label: 'A used up', unit: '%', decimals: 0 },
        { key: 'eff', label: 'Collisions that react', unit: '%', decimals: 1 }, { key: 'ea', label: 'Eₐ ÷ kT', unit: '', decimals: 2 },
        { key: 'half', label: 'Half-time t½', unit: 's', decimals: 1 }, { key: 't', label: 'Time', unit: 's', decimals: 1 }
      ]);
      var G = ui.graph({ title: 'Amount vs time: A (green), AB (purple)', series: [{ color: '#5be38b' }, { color: '#b98bff' }], xLabel: 't (s)', yLabel: 'count', height: 130, yMin: 10 });

      ui.group('Results');
      ui.table({
        filename: 'reaction-rate-results',
        columns: [{ key: 'T', label: 'T', unit: 'K', decimals: 0 }, { key: 'a', label: 'A₀' }, { key: 'bc', label: 'BC₀' }, { key: 'cat', label: 'Catalyst' }, { key: 't', label: 't', unit: 's', decimals: 1 }, { key: 'pct', label: 'Reacted', unit: '%', decimals: 0 }, { key: 'half', label: 't½', unit: 's', decimals: 1 }],
        record: function () { return { T: S.T, a: S.nA, bc: S.nBC, cat: S.cat ? 'yes' : 'no', t: S.t, pct: 100 * S.done / S.nA, half: isFinite(S.half) ? S.half : '—' }; }
      });

      ui.learn({
        title: 'What makes reactions faster?',
        theory: [
          'Particles react only when they collide, and only if the collision is energetic enough to break old bonds. That minimum energy is the activation energy, Eₐ.',
          { f: 'A + BC → AB + C' },
          { ul: ['Higher temperature: particles move faster, collide more often and, above all, more collisions beat Eₐ.', 'Higher concentration: more particles in the same space, so more collisions per second.', 'Catalyst: provides an easier pathway with a lower Eₐ. It speeds the reaction up without being used up.', 'Surface area (for solids) works like concentration: more exposed particles, more collisions.'] },
          { h: 'The Arrhenius idea' },
          'The fraction of collisions with enough energy grows exponentially with temperature:',
          { f: 'fraction ≈ e^(−Eₐ / kT)' },
          'A common rule of thumb: many reactions roughly double in rate for every 10 °C rise. The energy diagram shows the hill reactants must climb, and the lower dashed hill a catalyst offers.'
        ],
        quiz: [
          { q: 'Why does heating speed up a reaction the most?', options: ['Particles get bigger', 'A larger share of collisions exceed the activation energy', 'The products become more stable', 'Heat is a catalyst'], answer: 1, why: 'The high-energy tail of the speed distribution grows rapidly with temperature.' },
          { q: 'A catalyst works by…', options: ['Raising the temperature', 'Lowering the activation energy', 'Being used up in the reaction', 'Changing the products'], answer: 1, why: 'It offers a lower-energy pathway and is recovered unchanged.' },
          { q: 'Doubling the concentration of A (same T) will…', options: ['Have no effect', 'Increase the collision rate, so the reaction goes faster', 'Lower the activation energy', 'Stop the reaction'], answer: 1, why: 'More particles per volume means more collisions per second.' }
        ]
      });

      function kT() { return KT300 * S.T / 300; }
      function Ea() { return S.cat ? EA_CAT : EA; }
      function layout() {
        var w = cv.w, h = cv.h, wide = w > 620;
        S.box = wide ? { x: 12, y: 34, w: w * 0.6 - 18, h: h - 46 } : { x: 10, y: 34, w: w - 20, h: h * 0.58 - 40 };
        S.dia = wide ? { x: w * 0.6 + 10, y: 34, w: w * 0.4 - 22, h: h - 46 } : { x: 10, y: h * 0.58 + 6, w: w - 20, h: h * 0.42 - 16 };
        S.p.forEach(function (p) { p.x = OL.clamp(p.x, S.box.x + p.r, S.box.x + S.box.w - p.r); p.y = OL.clamp(p.y, S.box.y + p.r, S.box.y + S.box.h - p.r); });
      }
      function gauss() { return Math.sqrt(-2 * Math.log(Math.random() + 1e-12)) * Math.cos(2 * Math.PI * Math.random()); }
      function make(type, x, y) {
        var t = TYPES[type], s = Math.sqrt(kT() / t.m);
        return { type: type, r: t.r, m: t.m, x: x, y: y, vx: gauss() * s, vy: gauss() * s, ang: Math.random() * 6.28, spin: (Math.random() - 0.5) * 4 };
      }
      function seed() {
        if (!S.box) layout();
        S.p = []; S.t = 0; S.done = 0; S.hits = 0; S.good = 0; S.recent = []; S.half = NaN; S.gT = 0; S.gn = 0; G.clear();
        var list = []; for (var i = 0; i < S.nA; i++) list.push('A'); for (i = 0; i < S.nBC; i++) list.push('BC');
        list.forEach(function (type) {
          var r = TYPES[type].r, x, y, ok = false;
          for (var k = 0; k < 60 && !ok; k++) {
            x = S.box.x + r + Math.random() * (S.box.w - 2 * r); y = S.box.y + r + Math.random() * (S.box.h - 2 * r);
            ok = S.p.every(function (q) { return Math.hypot(q.x - x, q.y - y) > q.r + r + 1; });
          }
          S.p.push(make(type, x, y));
        });
        G.add(0, 0, S.nA); G.add(1, 0, 0); draw();
      }

      function step(dt) {
        var b = S.box, P = S.p, i, j;
        P.forEach(function (p) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.ang += p.spin * dt;
          if (p.x < b.x + p.r) { p.x = b.x + p.r; p.vx = Math.abs(p.vx); } if (p.x > b.x + b.w - p.r) { p.x = b.x + b.w - p.r; p.vx = -Math.abs(p.vx); }
          if (p.y < b.y + p.r) { p.y = b.y + p.r; p.vy = Math.abs(p.vy); } if (p.y > b.y + b.h - p.r) { p.y = b.y + b.h - p.r; p.vy = -Math.abs(p.vy); }
        });
        for (i = 0; i < P.length; i++) for (j = i + 1; j < P.length; j++) {
          var p = P[i], q = P[j], dx = q.x - p.x, dy = q.y - p.y, rr = p.r + q.r, d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr || d2 === 0) continue;
          var d = Math.sqrt(d2), nx = dx / d, ny = dy / d, vn = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
          if (vn <= 0) continue;
          var mu = p.m * q.m / (p.m + q.m);
          if ((p.type === 'A' && q.type === 'BC') || (p.type === 'BC' && q.type === 'A')) {
            S.hits++;
            if (0.5 * mu * vn * vn > Ea()) { react(p.type === 'A' ? p : q, p.type === 'A' ? q : p); S.good++; continue; }
          }
          var J = 2 * mu * vn;
          p.vx -= J / p.m * nx; p.vy -= J / p.m * ny; q.vx += J / q.m * nx; q.vy += J / q.m * ny;
          var ov = (rr - d) / 2; p.x -= nx * ov; p.y -= ny * ov; q.x += nx * ov; q.y += ny * ov;
        }
        // water bath thermostat
        var ke = 0; P.forEach(function (p) { ke += 0.5 * p.m * (p.vx * p.vx + p.vy * p.vy); });
        var target = kT() * P.length, f = ke > 0 ? Math.sqrt(1 + (target / ke - 1) * Math.min(1, dt * 2)) : 1;
        P.forEach(function (p) { p.vx *= f; p.vy *= f; });
      }
      function react(a, bc) {
        // AB takes the A+B centre, C flies off; momentum conserved
        var px = a.m * a.vx + bc.m * bc.vx, py = a.m * a.vy + bc.m * bc.vy;
        a.type = 'AB'; a.r = TYPES.AB.r; a.m = 2; a.x = (a.x + bc.x) / 2; a.y = (a.y + bc.y) / 2;
        bc.type = 'C'; bc.r = TYPES.C.r; bc.m = 1;
        var ux = bc.x - a.x, uy = bc.y - a.y, ud = Math.hypot(ux, uy) || 1, kick = Math.sqrt(kT() / 1) * 0.8;
        bc.x = a.x + ux / ud * 16; bc.y = a.y + uy / ud * 16;
        bc.vx = px / 3 + ux / ud * kick; bc.vy = py / 3 + uy / ud * kick;
        a.vx = (px - bc.vx) / 2; a.vy = (py - bc.vy) / 2;
        a.flash = 0.5;
        S.done++; S.recent.push(S.t);
        if (!isFinite(S.half) && S.done >= Math.min(S.nA, S.nBC) / 2) S.half = S.t;
      }

      ui.loop(function (dt) {
        if (S.running && dt > 0) {
          for (var k = 0; k < 3; k++) step(dt / 3);
          S.t += dt; S.gT += dt;
          S.recent = S.recent.filter(function (t) { return t > S.t - 2; });
          if (S.gT > 0.25 && S.gn < 700) { S.gT = 0; S.gn++; G.add(0, S.t, S.nA - S.done); G.add(1, S.t, S.done); G.draw(); }
          S.p.forEach(function (p) { if (p.flash) p.flash = Math.max(0, p.flash - dt); });
        }
        R.rate(S.recent.length / Math.min(2, Math.max(0.25, S.t))); R.pct(100 * S.done / S.nA); R.eff(S.hits ? 100 * S.good / S.hits : 0);
        R.ea(Ea() / kT()); R.half(isFinite(S.half) ? S.half : '—'); R.t(S.t);
        draw();
      });

      /* drawing */
      function atom(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, 7); c.fill(); }
      function draw() {
        if (!S.box) return;
        var c = cv.ctx, w = cv.w, h = cv.h, b = S.box;
        c.fillStyle = '#0a0f1f'; c.fillRect(0, 0, w, h);
        var warm = OL.clamp((S.T - 200) / 500, 0, 1);
        c.fillStyle = 'rgba(' + Math.round(40 + 120 * warm) + ',40,' + Math.round(120 - 80 * warm) + ',0.18)'; c.fillRect(b.x, b.y, b.w, b.h);
        c.strokeStyle = '#34437a'; c.lineWidth = 2; c.strokeRect(b.x, b.y, b.w, b.h);
        if (S.cat) { c.fillStyle = 'rgba(185,139,255,0.35)'; for (var x = b.x + 6; x < b.x + b.w - 6; x += 14) c.fillRect(x, b.y + b.h - 6, 9, 4); }
        S.p.forEach(function (p) {
          if (p.type === 'A' || p.type === 'C') { atom(c, p.x, p.y, p.r, TYPES[p.type].c); return; }
          var ox = Math.cos(p.ang) * 5, oy = Math.sin(p.ang) * 5;
          if (p.type === 'BC') { atom(c, p.x - ox, p.y - oy, 6, COL_B); atom(c, p.x + ox, p.y + oy, 6, TYPES.C.c); }
          else { if (p.flash) { c.fillStyle = 'rgba(255,255,255,' + p.flash + ')'; c.beginPath(); c.arc(p.x, p.y, 16, 0, 7); c.fill(); } atom(c, p.x - ox, p.y - oy, 6, TYPES.A.c); atom(c, p.x + ox, p.y + oy, 6, COL_B); }
        });
        c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'left'; c.fillStyle = 'rgba(230,236,255,0.85)';
        var nA = S.nA - S.done, nBC = S.nBC - S.done;
        c.fillText('A ' + nA + '   BC ' + nBC + '   AB ' + S.done + '   C ' + S.done + '   T = ' + S.T + ' K' + (S.cat ? '   + catalyst' : ''), 12, 20);
        diagram(c, S.dia);
      }
      function diagram(c, d) {
        var x0 = d.x + 40, x1 = d.x + d.w - 8, y0 = d.y + 24, y1 = d.y + d.h - 30, Emax = EA + 0.6 * KT300, Emin = -DH - 0.4 * KT300;
        function Y(e) { return y1 - (e - Emin) / (Emax - Emin) * (y1 - y0); }
        function path(ea) {
          c.beginPath();
          for (var i = 0; i <= 100; i++) {
            var s = i / 100, e = s < 0.25 ? 0 : s > 0.75 ? -DH : s < 0.5 ? ea * (1 - Math.cos((s - 0.25) / 0.25 * Math.PI)) / 2 : ea + (-DH - ea) * (1 - Math.cos((s - 0.5) / 0.25 * Math.PI)) / 2;
            var xx = x0 + s * (x1 - x0); if (i) c.lineTo(xx, Y(e)); else c.moveTo(xx, Y(e));
          }
          c.stroke();
        }
        c.fillStyle = '#0f1630'; c.fillRect(d.x, d.y, d.w, d.h);
        c.fillStyle = '#93a0c4'; c.font = '11px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('Energy diagram', d.x + 8, d.y + 14);
        c.strokeStyle = 'rgba(147,160,196,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0 - 10, y0); c.lineTo(x0 - 10, y1); c.lineTo(x1, y1); c.stroke();
        c.save(); c.translate(d.x + 14, (y0 + y1) / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.fillText('Energy', 0, 0); c.restore();
        c.textAlign = 'center'; c.fillText('Reaction progress →', (x0 + x1) / 2, y1 + 16);
        c.strokeStyle = S.cat ? 'rgba(230,236,255,0.35)' : '#e6ecff'; c.lineWidth = 2.5; path(EA);
        c.setLineDash([6, 4]); c.strokeStyle = S.cat ? '#b98bff' : 'rgba(185,139,255,0.35)'; c.lineWidth = 2; path(EA_CAT); c.setLineDash([]);
        var ea = Ea(), ax = x0 + (x1 - x0) * 0.5;
        c.strokeStyle = '#ffb547'; c.fillStyle = '#ffb547'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(ax, Y(0)); c.lineTo(ax, Y(ea) + 4); c.stroke();
        c.beginPath(); c.moveTo(ax, Y(ea)); c.lineTo(ax - 4, Y(ea) + 8); c.lineTo(ax + 4, Y(ea) + 8); c.fill();
        c.textAlign = 'left'; c.font = '11px ui-monospace, Menlo, monospace'; c.fillText('Eₐ' + (S.cat ? ' (catalyst)' : ''), ax + 6, (Y(0) + Y(ea)) / 2);
        c.fillStyle = '#e6ecff'; c.textAlign = 'center'; c.fillText('A + BC', x0 + (x1 - x0) * 0.12, Y(0) - 8); c.fillText('AB + C', x0 + (x1 - x0) * 0.88, Y(-DH) - 8);
        var ke = kT(), ky = Y(ke);
        c.strokeStyle = 'rgba(255,93,108,0.75)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(x0, ky); c.lineTo(x0 + (x1 - x0) * 0.3, ky); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#ff5d6c'; c.textAlign = 'left'; c.fillText('typical kT', x0 + 2, ky - 4);
        c.fillStyle = '#93a0c4'; c.fillText('fraction > Eₐ ≈ ' + (100 * Math.exp(-ea / ke)).toFixed(1) + '%', x0, y1 - 6);
      }

      layout(); seed();
    },
    destroy: function () {}
  });
})();

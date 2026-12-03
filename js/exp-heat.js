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
        var best = null;
        groups().forEach(function (g) { if (g.length > 1 && (!best || g.length > best.length)) best = g; });
        if (!best) return { T: NaN, g: null };
        var num = 0, den = 0; best.forEach(function (b) { num += b.m.c * b.T; den += b.m.c; });
        return { T: num / den, g: best };
      }
      function onHeater(b) {
        var c = b.x + bwF() / 2;
        for (var i = 0; i < 2; i++) if (Math.abs(c - (heaterX(i) + bwF() / 2)) < bwF() * 0.5) return i;
        return -1;
      }
      function step(dt) {
        var s = sorted(), Q = s.map(function () { return 0; });
        s.forEach(function (b) { b.flow = 0; });
        for (var i = 0; i + 1 < s.length; i++) if (touching(s[i], s[i + 1])) {
          var k = 2 / (1 / s[i].m.k + 1 / s[i + 1].m.k), P = 12 * k * (s[i].T - s[i + 1].T);
          Q[i] -= P * dt; Q[i + 1] += P * dt; s[i].flow = P;
        }
        s.forEach(function (b, j) {
          var h = onHeater(b);
          if (h >= 0) Q[j] += 600 * S.heat[h] * dt;
          if (!S.insulated) Q[j] -= 1.2 * (b.T - AIR) * dt;
          var lo = b.m.lo != null ? b.m.lo : TMIN, hi = b.m.hi != null ? b.m.hi : TMAX;
          b.T = OL.clamp(b.T + Q[j] / b.m.c, lo, hi);
        });
      }
      ui.loop(function (dt) {
        if (S.running && !S.drag && dt > 0) {
          var simDt = dt * S.speed, n = Math.ceil(simDt / 0.25);
          for (var i = 0; i < n; i++) step(simDt / n);
          S.t += simDt; S.sample += dt;
          if (S.sample > 0.4) { S.sample = 0; S.gp = (S.gp || 0) + 1; if (S.gp > 700) { S.gp = 0; G.clear(); } S.blocks.forEach(function (b, j) { G.add(j, S.t, b.T); }); G.draw(); }
        }
        draw(); readouts();
      });
      function readouts() { S.blocks.forEach(function (b) { R[b.m.key](b.T); }); var e = groupEq().T; R.eq(isFinite(e) ? e : '—'); R.t(S.t); }

      /* drag */
      function Lay() { var w = cv.w, h = cv.h, bw = bwF() * w; return { w: w, h: h, bw: bw, bh: bw * 0.85, ty: h * 0.68 }; }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), L = Lay();
        S.blocks.forEach(function (b) {
          var x = b.x * L.w; if (p.x > x && p.x < x + L.bw && p.y > L.ty - L.bh - 70 && p.y < L.ty + 4) S.drag = { b: b, ox: p.x - x };
        });
        if (S.drag) { cv.cv.setPointerCapture(e.pointerId); hint.style.display = 'none'; }
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return;
        var p = ptr(e), L = Lay(); S.drag.b.x = OL.clamp((p.x - S.drag.ox) / L.w, 0.01, 0.99 - bwF());
      });
      function end() {
        if (!S.drag) return;
        var b = S.drag.b, bw = bwF(); S.drag = null;
        for (var i = 0; i < 2; i++) if (Math.abs(b.x - heaterX(i)) < bw * 0.5) b.x = heaterX(i);
        S.blocks.forEach(function (o) { if (o !== b) { if (Math.abs(b.x - (o.x + bw)) < bw * 0.35) b.x = o.x + bw; else if (Math.abs(b.x + bw - o.x) < bw * 0.35) b.x = o.x - bw; } });
        for (var pass = 0; pass < 6; pass++) S.blocks.forEach(function (o) {
          if (o !== b && Math.abs(o.x - b.x) < bw - 0.002) { o.x = o.x >= b.x ? b.x + bw : b.x - bw; if (o.x < 0.01 || o.x > 0.99 - bw) o.x = OL.clamp(o.x < 0.01 ? b.x + bw : b.x - bw, 0.01, 0.99 - bw); b = o; }
        });
      }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);
      var hint = ui.hint('Drag blocks onto the plates or against each other');

      /* drawing */
      function tint(T) { var f = OL.clamp((T - AIR) / 150, -1, 1); return f >= 0 ? 'rgba(255,80,40,' + (f * 0.55) + ')' : 'rgba(80,170,255,' + (-f * 0.55) + ')'; }
      function draw() {
        var c = cv.ctx, L = Lay(), w = L.w, h = L.h;
        c.fillStyle = '#0a0f1f'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#1b2547'; c.fillRect(0, L.ty, w, h - L.ty);
        c.fillStyle = '#27335a'; c.fillRect(0, L.ty, w, 4);
        for (var i = 0; i < 2; i++) {
          var hx = heaterX(i) * w, v = S.heat[i];
          c.fillStyle = '#3a4466'; c.fillRect(hx - 6, L.ty, L.bw + 12, 26);
          c.fillStyle = v > 0 ? 'rgba(255,' + Math.round(140 - v * 90) + ',40,' + (0.3 + v * 0.7) + ')' : v < 0 ? 'rgba(90,190,255,' + (0.3 - v * 0.7) + ')' : '#4a5577';
          c.fillRect(hx - 2, L.ty + 2, L.bw + 4, 6);
          c.fillStyle = '#93a0c4'; c.font = '11px system-ui, sans-serif'; c.textAlign = 'center';
          c.fillText((i ? 'Right' : 'Left') + ' plate: ' + (v === 0 ? 'off' : v > 0 ? 'heat' : 'cool'), hx + L.bw / 2, L.ty + 44);
        }
        sorted().forEach(function (b, j, arr) {
          var x = b.x * w, lift = S.drag && S.drag.b === b ? 12 : 0, y = L.ty - L.bh - lift;
          if (b.m.liquid) {
            c.fillStyle = b.m.col; c.fillRect(x + 4, y + L.bh * 0.2, L.bw - 8, L.bh * 0.8 - 2);
            c.fillStyle = tint(b.T); c.fillRect(x + 4, y + L.bh * 0.2, L.bw - 8, L.bh * 0.8 - 2);
            c.strokeStyle = 'rgba(230,236,255,0.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 2, y); c.lineTo(x + 2, y + L.bh); c.lineTo(x + L.bw - 2, y + L.bh); c.lineTo(x + L.bw - 2, y); c.stroke();
            if (b.m.hi === 100 && b.T >= 99.9) bubbles(c, x, y, L);
          } else {
            c.fillStyle = b.m.col; c.fillRect(x + 1, y, L.bw - 2, L.bh);
            c.fillStyle = tint(b.T); c.fillRect(x + 1, y, L.bw - 2, L.bh);
            c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1; c.strokeRect(x + 1.5, y + 0.5, L.bw - 3, L.bh - 1);
          }
          if (S.chunks) chunks(c, b, x, y, L);
          c.fillStyle = '#e6ecff'; c.font = '600 11px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(b.m.name, x + L.bw / 2, L.ty + 16 + (onHeater(b) >= 0 ? 44 : 0));
          thermo(c, x + L.bw / 2, y - 8, b.T);
          var nb = arr[j + 1];
          if (nb && touching(b, nb) && Math.abs(b.flow) > 0.5) {
            var dir = b.flow > 0 ? 1 : -1, cx = x + L.bw, cy = y + L.bh / 2, len = 10 + Math.min(14, Math.abs(b.flow) / 40);
            c.strokeStyle = '#ffb547'; c.fillStyle = '#ffb547'; c.lineWidth = 1 + Math.min(4, Math.abs(b.flow) / 100);
            c.beginPath(); c.moveTo(cx - dir * len, cy); c.lineTo(cx + dir * len, cy); c.stroke();
            c.beginPath(); c.moveTo(cx + dir * (len + 5), cy); c.lineTo(cx + dir * len, cy - 5); c.lineTo(cx + dir * len, cy + 5); c.fill();
          }
        });
        var eq = groupEq();
        c.fillStyle = 'rgba(230,236,255,0.8)'; c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'left';
        c.fillText('Air ' + AIR + ' °C' + (S.insulated ? ' (insulated)' : '') + '   t = ' + S.t.toFixed(0) + ' s', 12, 20);
        if (eq.g) { c.fillStyle = '#4fe0c6'; c.fillText('Touching group heads to T_eq ≈ ' + eq.T.toFixed(1) + ' °C', 12, 38); }
      }
      function chunks(c, b, x, y, L) {
        var n = Math.min(48, Math.round(b.m.c * (b.T - TMIN) / CHUNK)), s = Math.max(6, L.bw / 9), cols = Math.max(1, Math.floor((L.bw - 8) / (s + 2)));
        c.font = 'bold ' + Math.round(s * 0.8) + 'px system-ui, sans-serif'; c.textAlign = 'center';
        for (var i = 0; i < n; i++) {
          var cx = x + 5 + (i % cols) * (s + 2), cy = y + L.bh - 4 - s - Math.floor(i / cols) * (s + 2);
          if (cy < y + 2) break;
          c.fillStyle = '#ff7a59'; c.fillRect(cx, cy, s, s); c.fillStyle = '#2a0d05'; c.fillText('E', cx + s / 2, cy + s * 0.8);
        }
      }
      function bubbles(c, x, y, L) {
        c.fillStyle = 'rgba(230,240,255,0.7)';
        for (var i = 0; i < 6; i++) { var ph = (S.t * 0.4 + i * 0.37) % 1; c.beginPath(); c.arc(x + 10 + ((i * 37) % (L.bw - 20)), y + L.bh - ph * L.bh * 0.75, 2.5, 0, 7); c.fill(); }
      }
      function thermo(c, x, yb, T) {
        var hgt = 52, f = OL.clamp((T - TMIN) / (TMAX - TMIN), 0, 1);
        c.fillStyle = '#0f1630'; c.strokeStyle = '#93a0c4'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x, yb, 6, 0, 7); c.fill(); c.stroke();
        c.fillRect(x - 3, yb - hgt, 6, hgt - 4); c.strokeRect(x - 3, yb - hgt, 6, hgt - 4);
        c.fillStyle = '#ff5d6c'; c.beginPath(); c.arc(x, yb, 4.2, 0, 7); c.fill();
        c.fillRect(x - 1.5, yb - 4 - (hgt - 6) * f, 3, (hgt - 6) * f + 2);
        c.fillStyle = '#e6ecff'; c.font = '11px ui-monospace, Menlo, monospace'; c.textAlign = 'left';
        c.fillText(T.toFixed(1) + '°', x + 8, yb - hgt + 8);
      }

      setup(); readouts(); draw();
    },
    destroy: function () {}
  });
})();

/* OPEN LAB — Circuit Construction Kit (DC) */
(function () {
  'use strict';
  var OL = window.OpenLab;

  var TYPES = {
    battery: { label: 'Battery', len: 110, value: 9, min: 0, max: 24, step: 0.5, unit: 'V', name: 'Voltage' },
    resistor: { label: 'Resistor', len: 110, value: 10, min: 1, max: 200, step: 1, unit: 'Ω', name: 'Resistance' },
    bulb: { label: 'Bulb', len: 110, value: 10, min: 1, max: 100, step: 1, unit: 'Ω', name: 'Resistance' },
    switch: { label: 'Switch', len: 100 },
    wire: { label: 'Wire', len: 100 },
    ammeter: { label: 'Ammeter', len: 100 },
    voltmeter: { label: 'Voltmeter', len: 100 }
  };
  var R_WIRE = 1e-3, R_INT = 0.02, R_VM = 1e9, GMIN = 1e-9, SNAP = 22, SHORT_A = 30;

  /* Solve A x = b by Gaussian elimination with partial pivoting */
  function gauss(A, b) {
    var n = b.length, i, j, k;
    for (i = 0; i < n; i++) {
      var p = i, mx = Math.abs(A[i][i]);
      for (k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > mx) { mx = Math.abs(A[k][i]); p = k; }
      if (mx < 1e-15) return null;
      if (p !== i) { var t = A[i]; A[i] = A[p]; A[p] = t; var tb = b[i]; b[i] = b[p]; b[p] = tb; }
      for (k = i + 1; k < n; k++) {
        var f = A[k][i] / A[i][i];
        if (!f) continue;
        for (j = i; j < n; j++) A[k][j] -= f * A[i][j];
        b[k] -= f * b[i];
      }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) {
      var s = b[i];
      for (j = i + 1; j < n; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    return x;
  }

  var S;

  OL.register({
    id: 'circuit',
    section: 'Electricity',
    title: 'Circuit Construction Kit',
    level: 'Beginner',
    desc: 'Build circuits with batteries, bulbs, resistors, switches and meters.',

    init: function (stage, ui) {
      S = { nodes: {}, parts: [], nid: 1, pid: 1, sel: null, drag: null, values: true, short: false, time: 0 };
      var cv = ui.canvas(function () { clampAll(); draw(); });
      var banner = ui.banner();
      ui.hint('Drag parts to move. Drag an end onto another end to connect. Tap a part to edit it.');

      /* ---------- model ---------- */
      function node(x, y) { var id = 'n' + S.nid++; S.nodes[id] = { id: id, x: x, y: y }; return id; }
      function addPart(type, x1, y1, x2, y2, value) {
        var t = TYPES[type], p = { id: 'p' + S.pid++, type: type, n1: node(x1, y1), n2: node(x2, y2), value: value != null ? value : t.value, closed: true, I: 0, V: 0, phase: 0 };
        S.parts.push(p);
        return p;
      }
      function degree(nid) { var d = 0; S.parts.forEach(function (p) { if (p.n1 === nid) d++; if (p.n2 === nid) d++; }); return d; }
      function gcNodes() {
        var used = {};
        S.parts.forEach(function (p) { used[p.n1] = used[p.n2] = 1; });
        Object.keys(S.nodes).forEach(function (k) { if (!used[k]) delete S.nodes[k]; });
      }
      function neighbours(nid) {
        var out = {};
        S.parts.forEach(function (p) { if (p.n1 === nid) out[p.n2] = 1; if (p.n2 === nid) out[p.n1] = 1; });
        return out;
      }
      function tryMerge(nid) {
        var a = S.nodes[nid]; if (!a) return false;
        var nb = neighbours(nid), best = null, bd = SNAP;
        Object.keys(S.nodes).forEach(function (k) {
          if (k === nid || nb[k]) return;
          var b = S.nodes[k], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < bd) { bd = d; best = k; }
        });
        if (!best) return false;
        S.parts.forEach(function (p) { if (p.n1 === nid) p.n1 = best; if (p.n2 === nid) p.n2 = best; });
        delete S.nodes[nid];
        return true;
      }
      function detach(p) {
        ['n1', 'n2'].forEach(function (k) {
          var nid = p[k];
          if (degree(nid) > 1) {
            var n = S.nodes[nid], o = S.nodes[k === 'n1' ? p.n2 : p.n1];
            var dx = o.x - n.x, dy = o.y - n.y, d = Math.hypot(dx, dy) || 1;
            p[k] = node(n.x + (dx / d) * 18, n.y + (dy / d) * 18);
          }
        });
      }
      function removePart(p) {
        S.parts = S.parts.filter(function (q) { return q !== p; });
        if (S.sel === p) S.sel = null;
        gcNodes(); solve(); renderSel();
      }

      /* ---------- Modified Nodal Analysis ---------- */
      function solve() {
        var ids = Object.keys(S.nodes), idx = {}, i;
        ids.forEach(function (k, n) { idx[k] = n - 1; }); // first node is ground (-1)
        var nN = ids.length - 1, srcs = S.parts.filter(function (p) { return p.type === 'battery'; });
        var n = nN + srcs.length;
        S.parts.forEach(function (p) { p.I = 0; p.V = 0; });
        S.short = false;
        if (n <= 0) { renderMeters(); return; }
        var A = [], b = [];
        for (i = 0; i < n; i++) { A.push(new Float64Array(n)); b.push(0); }
        for (i = 0; i < nN; i++) A[i][i] += GMIN;
        function stamp(a, c, G) {
          if (a >= 0) A[a][a] += G;
          if (c >= 0) A[c][c] += G;
          if (a >= 0 && c >= 0) { A[a][c] -= G; A[c][a] -= G; }
        }
        S.parts.forEach(function (p) {
          var R = resistance(p);
          if (R != null) stamp(idx[p.n1], idx[p.n2], 1 / R);
        });
        srcs.forEach(function (p, k) {
          var r = nN + k, a = idx[p.n1], c = idx[p.n2]; // n1 = −, n2 = +
          if (c >= 0) { A[c][r] -= 1; A[r][c] += 1; }
          if (a >= 0) { A[a][r] += 1; A[r][a] -= 1; }
          A[r][r] += R_INT;
          b[r] = p.value;
        });
        var x = gauss(A, b);
        if (!x) { renderMeters(); return; }
        function v(id) { var j = idx[id]; return j >= 0 ? x[j] : 0; }
        S.parts.forEach(function (p) {
          p.V = v(p.n2) - v(p.n1);
          var R = resistance(p);
          if (R != null) p.I = (v(p.n1) - v(p.n2)) / R; // conventional current n1 → n2
        });
        srcs.forEach(function (p, k) {
          p.I = x[nN + k]; // delivered current flows − → + (n1 → n2) inside the cell
          if (Math.abs(x[nN + k]) > SHORT_A) S.short = true;
        });
        if (S.short) banner.show('⚠ Short circuit! The battery is driving a huge current. Add a resistor or bulb.');
        else banner.hide();
        renderMeters();
        if (S.sel) renderSelValues();
      }
      function resistance(p) {
        switch (p.type) {
          case 'wire': case 'ammeter': return R_WIRE;
          case 'resistor': case 'bulb': return Math.max(0.01, p.value);
          case 'switch': return p.closed ? R_WIRE : null;
          case 'voltmeter': return R_VM;
          default: return null;
        }
      }

      /* ---------- presets ---------- */
      function frame() {
        var w = cv.w, h = cv.h, s = Math.max(90, Math.min(w * 0.36, h * 0.34, 200));
        return { cx: w / 2, cy: h / 2 - 10, s: s };
      }
      function clearAll() { S.nodes = {}; S.parts = []; S.sel = null; }
      function chain(points, types) {
        // points: closed loop corners; types: one per segment
        var ids = points.map(function (q) { return node(q[0], q[1]); });
        types.forEach(function (t, i) {
          var tt = typeof t === 'string' ? { type: t } : t;
          var p = { id: 'p' + S.pid++, type: tt.type, n1: ids[i], n2: ids[(i + 1) % ids.length], value: tt.value != null ? tt.value : TYPES[tt.type].value, closed: true, I: 0, V: 0, phase: 0 };
          S.parts.push(p);
        });
        return ids;
      }
      function presetSeries() {
        clearAll();
        var f = frame(), x0 = f.cx - f.s, x1 = f.cx + f.s, y0 = f.cy - f.s * 0.6, y1 = f.cy + f.s * 0.6, xm = f.cx;
        chain([[x0, y1], [x0, y0], [xm, y0], [x1, y0], [x1, y1], [xm, y1]],
          [{ type: 'battery', value: 9 }, 'bulb', 'bulb', 'ammeter', 'switch', 'wire']);
        solve(); renderSel(); draw();
      }
      function presetParallel() {
        clearAll();
        var f = frame(), x0 = f.cx - f.s, x1 = f.cx + f.s, xm = f.cx, y0 = f.cy - f.s * 0.6, y1 = f.cy + f.s * 0.6;
        var a = node(x0, y1), b = node(x0, y0), c = node(xm, y0), d = node(xm, y1), e = node(x1, y0), g = node(x1, y1);
        function P(t, n1, n2, v) { S.parts.push({ id: 'p' + S.pid++, type: t, n1: n1, n2: n2, value: v != null ? v : TYPES[t].value, closed: true, I: 0, V: 0, phase: 0 }); }
        P('battery', a, b, 9); P('ammeter', b, c); P('bulb', c, d); P('wire', c, e); P('bulb', e, g); P('wire', g, d); P('wire', d, a);
        var vt = node(xm + f.s * 0.42, f.cy - f.s * 0.6 + 26), vb = node(xm + f.s * 0.42, f.cy + f.s * 0.6 - 26);
        S.parts.push({ id: 'p' + S.pid++, type: 'voltmeter', n1: vb, n2: vt, value: 0, closed: true, I: 0, V: 0, phase: 0 });
        // connect voltmeter across the right bulb with two short wires
        P('wire', e, vt); P('wire', vb, g);
        solve(); renderSel(); draw();
      }

      /* ---------- controls ---------- */
      ui.group('Toolbox');
      var tb = ui.into(OL.el('div', 'ctl-grid'));
      ui.panel.lastChild.appendChild(tb);
      Object.keys(TYPES).forEach(function (t) {
        ui.button('+ ' + TYPES[t].label, function () {
          var f = frame(), n = S.parts.length % 6, L = TYPES[t].len;
          var x = f.cx - L / 2 + (n - 2.5) * 14, y = f.cy - f.s * 0.25 + (n - 2.5) * 16;
          S.sel = addPart(t, x, y, x + L, y);
          solve(); renderSel(); draw();
        }, 'btn--sm', tb);
      });
      ui.group('Presets');
      var pr = ui.row();
      ui.button('Series', presetSeries, '', pr);
      ui.button('Parallel', presetParallel, '', pr);
      ui.button('Clear', function () { clearAll(); solve(); renderSel(); draw(); }, 'btn--danger', pr);
      ui.toggle({ label: 'Show values', value: true, onChange: function (v) { S.values = v; draw(); } });

      var selGroup = ui.group('Selected part');
      var selBody = ui.into(OL.el('div'));
      selGroup.appendChild(selBody);
      var selRead = null, selSlider = null;
      function renderSel() {
        selBody.textContent = ''; selRead = null; selSlider = null;
        var p = S.sel;
        if (!p) { selBody.appendChild(OL.el('p', 'ctl-note', 'Tap a part in the circuit to change its value or see its current and voltage.')); return; }
        var t = TYPES[p.type];
        ui.into(selBody);
        selBody.appendChild(OL.el('p', 'ctl-note', t.label + (p.type === 'battery' ? ' (+ end is the copper cap)' : '')));
        if (t.unit) {
          selSlider = ui.slider({ label: t.name, min: t.min, max: t.max, step: t.step, value: p.value, decimals: t.step < 1 ? 1 : 0, unit: t.unit, onInput: function (v) { p.value = v; solve(); draw(); } });
        }
        if (p.type === 'switch') {
          var sb = ui.button(p.closed ? 'Open switch' : 'Close switch', function () { p.closed = !p.closed; sb.textContent = p.closed ? 'Open switch' : 'Close switch'; solve(); draw(); }, 'btn--primary');
          sb.style.width = '100%'; sb.style.marginBottom = '10px';
        }
        selRead = ui.readouts([
          { key: 'V', label: 'Voltage', unit: 'V' },
          { key: 'I', label: 'Current', unit: 'A', decimals: 3 },
          { key: 'R', label: 'Resistance', unit: 'Ω' },
          { key: 'P', label: 'Power', unit: 'W' }
        ]);
        var row = ui.row(); row.style.marginTop = '10px';
        ui.button('Detach', function () { detach(p); solve(); draw(); }, 'btn--sm', row);
        ui.button('Delete', function () { removePart(p); draw(); }, 'btn--sm btn--danger', row);
        renderSelValues();
      }
      function renderSelValues() {
        var p = S.sel; if (!p || !selRead) return;
        var R = p.type === 'battery' ? null : resistance(p);
        selRead.V(Math.abs(p.V));
        selRead.I(Math.abs(p.I) < 1e-9 ? 0 : Math.abs(p.I));
        selRead.R(R == null ? (p.type === 'switch' ? '∞' : '—') : R >= 1e6 ? '∞' : R < 0.01 ? '≈0' : OL.fmt(R, R < 10 ? 2 : 1));
        selRead.P(Math.abs(p.V * p.I));
      }

      ui.group('Meters');
      var meterBox = ui.into(OL.el('div', 'meters'));
      ui.panel.lastChild.appendChild(meterBox);
      function renderMeters() {
        meterBox.textContent = '';
        var ms = S.parts.filter(function (p) { return p.type === 'ammeter' || p.type === 'voltmeter'; });
        if (!ms.length) { var n = OL.el('p', 'ctl-note', 'Add an ammeter in series or a voltmeter in parallel to measure.'); n.style.gridColumn = '1 / -1'; meterBox.appendChild(n); return; }
        var ac = 0, vc = 0;
        ms.forEach(function (p) {
          var m = OL.el('div', 'meter'), am = p.type === 'ammeter';
          m.appendChild(OL.el('span', 'meter__label', am ? 'Ammeter ' + ++ac : 'Voltmeter ' + ++vc));
          var v = OL.el('span', 'meter__val', meterText(p)); m.appendChild(v); meterBox.appendChild(m);
        });
      }
      function meterText(p) { return p.type === 'ammeter' ? OL.fmt(Math.abs(p.I), 3) + ' A' : OL.fmt(Math.abs(p.V), 2) + ' V'; }

      ui.group('Results');
      ui.note('Select a resistor or bulb, then Record to collect V and I for Ohm’s law.');
      ui.table({
        filename: 'circuit-results',
        columns: [
          { key: 'part', label: 'Part' },
          { key: 'V', label: 'V', unit: 'V' },
          { key: 'I', label: 'I', unit: 'A', decimals: 3 },
          { key: 'R', label: 'R', unit: 'Ω', decimals: 1 },
          { key: 'P', label: 'P', unit: 'W' }
        ],
        record: function () {
          var p = S.sel;
          if (!p) { OL.toast('Tap a part to select it first'); return null; }
          var R = p.type === 'battery' ? null : resistance(p);
          return { part: TYPES[p.type].label, V: Math.abs(p.V), I: Math.abs(p.I), R: R == null || R >= 1e6 ? '∞' : R, P: Math.abs(p.V * p.I) };
        }
      });

      ui.learn({
        title: 'Ohm’s law and circuits',
        theory: [
          'Electric current is a flow of charge. A battery pushes charge around a closed loop; the push is its voltage, measured in volts (V). Anything in the loop that resists the flow has resistance, in ohms (Ω).',
          { h: 'Ohm’s law' },
          { f: 'V = I · R' },
          'For a fixed resistor, doubling the voltage doubles the current. Doubling the resistance halves it.',
          { h: 'Power' },
          { f: 'P = V · I = I² · R' },
          'A bulb glows brighter when more power is delivered to it.',
          { h: 'Series and parallel' },
          { f: 'Series: R = R₁ + R₂    Parallel: 1/R = 1/R₁ + 1/R₂' },
          { ul: ['In series the same current flows through every part, and the voltages add up to the battery voltage.', 'In parallel every branch gets the full voltage, and the branch currents add up.', 'An ammeter goes in series and has almost no resistance. A voltmeter goes in parallel and has a huge resistance.', 'In this kit electrons (blue dots) move opposite to conventional current, from − to +.'] }
        ],
        quiz: [
          { q: 'A 10 Ω resistor is connected to a 5 V battery. What current flows?', options: ['50 A', '2 A', '0.5 A', '0.05 A'], answer: 2, why: 'I = V / R = 5 / 10 = 0.5 A.' },
          { q: 'Two identical bulbs are in series with a battery. Compared with one bulb alone, each bulb is…', options: ['Brighter', 'Dimmer', 'The same', 'Off'], answer: 1, why: 'Total resistance doubles, so current halves and each bulb gets a quarter of the power.' },
          { q: 'How should a voltmeter be connected to measure the voltage across a bulb?', options: ['In series with the bulb', 'In parallel with the bulb', 'Across the battery only', 'Instead of the bulb'], answer: 1, why: 'A voltmeter compares two points, so it goes across (in parallel with) the part.' }
        ]
      });

      /* ---------- interaction ---------- */
      function pos(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      function segDist(px, py, a, b) {
        var dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
        var t = OL.clamp(((px - a.x) * dx + (py - a.y) * dy) / l2, 0, 1);
        return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
      }
      function hit(q) {
        var touch = 16, best = null, bd = touch;
        Object.keys(S.nodes).forEach(function (k) { var n = S.nodes[k], d = Math.hypot(q.x - n.x, q.y - n.y); if (d < bd) { bd = d; best = { kind: 'node', id: k }; } });
        if (best) return best;
        for (var i = S.parts.length - 1; i >= 0; i--) {
          var p = S.parts[i], a = S.nodes[p.n1], b = S.nodes[p.n2];
          var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          if (segDist(q.x, q.y, a, b) < (p.type === 'wire' ? 12 : 18) || (p.type !== 'wire' && Math.hypot(q.x - mx, q.y - my) < 30)) return { kind: 'part', part: p };
        }
        return null;
      }
      cv.cv.addEventListener('pointerdown', function (e) {
        var q = pos(e), h = hit(q);
        if (!h) { S.sel = null; renderSel(); draw(); return; }
        cv.cv.setPointerCapture(e.pointerId);
        var moved = h.kind === 'node' ? [h.id] : [h.part.n1, h.part.n2];
        S.drag = { h: h, start: q, last: q, moved: moved, dist: 0 };
      });
      cv.cv.addEventListener('pointermove', function (e) {
        var d = S.drag; if (!d) return;
        var q = pos(e), dx = q.x - d.last.x, dy = q.y - d.last.y;
        d.dist += Math.abs(dx) + Math.abs(dy); d.last = q;
        if (d.dist < 4) return;
        d.moved.forEach(function (id) { var n = S.nodes[id]; n.x = OL.clamp(n.x + dx, 8, cv.w - 8); n.y = OL.clamp(n.y + dy, 8, cv.h - 8); });
        draw();
      });
      function end() {
        var d = S.drag; if (!d) return;
        S.drag = null;
        if (d.dist < 4) {
          var p = d.h.kind === 'part' ? d.h.part : S.parts.filter(function (x) { return x.n1 === d.h.id || x.n2 === d.h.id; }).pop();
          if (p && p.type === 'switch' && d.h.kind === 'part' && S.sel === p) { p.closed = !p.closed; solve(); }
          S.sel = p || null; renderSel();
        } else {
          d.moved.forEach(function (id) { tryMerge(id); });
          solve();
        }
        draw();
      }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);
      function clampAll() {
        Object.keys(S.nodes).forEach(function (k) { var n = S.nodes[k]; n.x = OL.clamp(n.x, 8, Math.max(8, cv.w - 8)); n.y = OL.clamp(n.y, 8, Math.max(8, cv.h - 8)); });
      }
      document.addEventListener('keydown', onKey);
      ui.onDestroy(function () { document.removeEventListener('keydown', onKey); });
      function onKey(e) {
        if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { removePart(S.sel); draw(); }
      }

      /* ---------- drawing ---------- */
      function draw() {
        var g = cv.ctx, w = cv.w, h = cv.h;
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#0a0f1f'; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(147,160,196,0.13)';
        for (var x = 12; x < w; x += 24) for (var y = 12; y < h; y += 24) g.fillRect(x, y, 1.5, 1.5);
        S.parts.forEach(function (p) { if (p.type === 'wire') drawPart(g, p); });
        S.parts.forEach(function (p) { if (p.type !== 'wire') drawPart(g, p); });
        S.parts.forEach(function (p) { drawElectrons(g, p); });
        S.parts.forEach(function (p) { if (p.type !== 'wire') drawBody(g, p); });
        Object.keys(S.nodes).forEach(function (k) {
          var n = S.nodes[k], dg = degree(k);
          g.beginPath(); g.arc(n.x, n.y, dg > 1 ? 6 : 7, 0, 7);
          if (dg > 1) { g.fillStyle = '#c98a3e'; g.fill(); }
          else { g.fillStyle = '#0a0f1f'; g.fill(); g.strokeStyle = '#e8b06a'; g.lineWidth = 2; g.stroke(); }
        });
        if (S.drag && S.drag.dist >= 4) {
          S.drag.moved.forEach(function (id) {
            var a = S.nodes[id], nb = neighbours(id);
            Object.keys(S.nodes).forEach(function (k) {
              if (k === id || nb[k]) return;
              var b = S.nodes[k];
              if (Math.hypot(a.x - b.x, a.y - b.y) < SNAP) { g.strokeStyle = '#4fe0c6'; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, 13, 0, 7); g.stroke(); }
            });
          });
        }
        if (!S.parts.length) {
          g.fillStyle = '#93a0c4'; g.font = '15px system-ui, sans-serif'; g.textAlign = 'center';
          g.fillText('Add parts from the toolbox, or load a preset.', w / 2, h / 2);
        }
      }
      function seg(p) { var a = S.nodes[p.n1], b = S.nodes[p.n2]; return { a: a, b: b, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, ang: Math.atan2(b.y - a.y, b.x - a.x), len: Math.hypot(b.x - a.x, b.y - a.y) }; }
      function drawPart(g, p) {
        var s = seg(p);
        if (S.sel === p) { g.strokeStyle = 'rgba(79,224,198,0.35)'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(s.a.x, s.a.y); g.lineTo(s.b.x, s.b.y); g.stroke(); }
        if (p.type === 'voltmeter') { g.strokeStyle = '#ff6f7d'; g.lineWidth = 2.5; }
        else { g.strokeStyle = '#b8763a'; g.lineWidth = 7; }
        g.lineCap = 'round'; g.beginPath(); g.moveTo(s.a.x, s.a.y); g.lineTo(s.b.x, s.b.y); g.stroke();
        if (p.type !== 'voltmeter') { g.strokeStyle = '#e8a965'; g.lineWidth = 2; g.beginPath(); g.moveTo(s.a.x, s.a.y); g.lineTo(s.b.x, s.b.y); g.stroke(); }
      }
      function drawElectrons(g, p) {
        if (p.type === 'voltmeter' || (p.type === 'switch' && !p.closed)) return;
        var s = seg(p), sp = 20, n = Math.floor(s.len / sp);
        if (n < 1) return;
        var off = ((p.phase % sp) + sp) % sp, ux = (s.b.x - s.a.x) / s.len, uy = (s.b.y - s.a.y) / s.len;
        g.fillStyle = '#6fb8ff';
        for (var i = 0; i <= n; i++) {
          var d = i * sp + off; if (d > s.len - 3 || d < 3) continue;
          g.beginPath(); g.arc(s.a.x + ux * d, s.a.y + uy * d, 2.6, 0, 7); g.fill();
        }
      }
      function drawBody(g, p) {
        var s = seg(p);
        g.save(); g.translate(s.mx, s.my); g.rotate(s.ang);
        var flip = Math.cos(s.ang) < -0.01; // keep text upright
        if (p.type === 'battery') {
          var bg = g.createLinearGradient(0, -14, 0, 14); bg.addColorStop(0, '#3a3f4f'); bg.addColorStop(0.5, '#1d2130'); bg.addColorStop(1, '#0f121c');
          g.fillStyle = bg; rr(g, -38, -14, 70, 28, 5); g.fill();
          g.fillStyle = '#d68a3a'; rr(g, 18, -14, 14, 28, 4); g.fill();
          g.fillStyle = '#d68a3a'; g.fillRect(32, -6, 6, 12);
          g.fillStyle = '#ffd59a'; g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'center';
          g.save(); g.translate(-10, 0); if (flip) g.rotate(Math.PI); g.fillText(OL.fmt(p.value, 1) + ' V', 0, 5); g.restore();
        } else if (p.type === 'resistor') {
          g.fillStyle = '#d9c49a'; rr(g, -26, -10, 52, 20, 9); g.fill();
          var bands = bandColors(p.value);
          bands.forEach(function (c, i) { g.fillStyle = c; g.fillRect(-16 + i * 9, -10, 5, 20); });
          g.fillStyle = '#c9a44a'; g.fillRect(16, -10, 4, 20);
        } else if (p.type === 'bulb') {
          var P = Math.abs(p.V * p.I), br = OL.clamp(Math.sqrt(P / 9), 0, 1.4);
          if (br > 0.02) {
            var rg = g.createRadialGradient(0, -16, 2, 0, -16, 26 + 70 * br);
            rg.addColorStop(0, 'rgba(255,230,140,' + Math.min(0.95, br) + ')'); rg.addColorStop(1, 'rgba(255,200,80,0)');
            g.fillStyle = rg; g.beginPath(); g.arc(0, -16, 26 + 70 * br, 0, 7); g.fill();
          }
          g.fillStyle = '#8d93a6'; rr(g, -10, -4, 20, 12, 3); g.fill();
          g.strokeStyle = '#5c6275'; g.lineWidth = 1; for (var k = -1; k <= 2; k++) { g.beginPath(); g.moveTo(-10, k * 3 + 2); g.lineTo(10, k * 3 + 2); g.stroke(); }
          g.fillStyle = 'rgba(' + (200 + 55 * Math.min(1, br)) + ',' + (220 + 30 * Math.min(1, br)) + ',' + (255 - 120 * Math.min(1, br)) + ',' + (0.22 + 0.7 * Math.min(1, br)) + ')';
          g.strokeStyle = 'rgba(220,230,255,0.7)'; g.lineWidth = 1.5;
          g.beginPath(); g.arc(0, -20, 16, 0, 7); g.fill(); g.stroke();
          g.strokeStyle = br > 0.05 ? '#fff4c2' : '#6c7088'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-5, -4); g.lineTo(-4, -20); g.lineTo(-1, -16); g.lineTo(1, -22); g.lineTo(4, -16); g.lineTo(5, -4); g.stroke();
        } else if (p.type === 'switch') {
          g.fillStyle = '#2a2f40'; rr(g, -30, -6, 60, 12, 4); g.fill();
          g.fillStyle = '#c98a3e'; g.beginPath(); g.arc(-20, 0, 4, 0, 7); g.arc(20, 0, 4, 0, 7); g.fill();
          g.strokeStyle = '#e6ecff'; g.lineWidth = 4; g.lineCap = 'round';
          g.beginPath(); g.moveTo(-20, 0); var la = p.closed ? 0 : -0.6; g.lineTo(-20 + 42 * Math.cos(la), 42 * Math.sin(la)); g.stroke();
          g.fillStyle = '#ff5d6c'; g.beginPath(); g.arc(-20 + 30 * Math.cos(la), 30 * Math.sin(la), 4, 0, 7); g.fill();
        } else if (p.type === 'ammeter' || p.type === 'voltmeter') {
          var am = p.type === 'ammeter';
          g.fillStyle = am ? '#f2c14e' : '#ff6f7d'; rr(g, -26, -17, 52, 34, 7); g.fill();
          g.fillStyle = '#0b1a12'; rr(g, -21, -12, 42, 24, 4); g.fill();
          g.save(); if (flip) g.rotate(Math.PI);
          g.fillStyle = '#5be38b'; g.font = '600 11px ui-monospace, Menlo, monospace'; g.textAlign = 'center';
          g.fillText(am ? OL.fmt(Math.abs(p.I), 2) : OL.fmt(Math.abs(p.V), 2), 0, 1);
          g.fillStyle = '#93a0c4'; g.font = '700 8px system-ui, sans-serif'; g.fillText(am ? 'A' : 'V', 0, 10);
          g.restore();
        }
        g.restore();
        if (S.values && (p.type === 'resistor' || p.type === 'bulb')) {
          var d = p.type === 'bulb' ? -30 : 28, ox = -Math.sin(s.ang) * d, oy = Math.cos(s.ang) * d;
          if (p.type === 'bulb') { ox = 0; oy = 30; }
          g.fillStyle = '#e6ecff'; g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center';
          g.fillText(OL.fmt(p.value, 0) + ' Ω', s.mx + ox, s.my + oy + 4);
        }
      }
      function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
      var BAND = ['#111', '#7a4a20', '#d12d2d', '#f08a24', '#f2d43a', '#3aa655', '#2f6fd6', '#8a4fd1', '#8a8a8a', '#f4f4f4'];
      function bandColors(v) {
        var r = Math.round(v), e = 0; while (r >= 100) { r = Math.round(r / 10); e++; }
        var d1 = Math.floor(r / 10), d2 = r % 10;
        if (r < 10) { d1 = r; d2 = 0; e = e - 1; }
        return [BAND[d1], BAND[d2], e < 0 ? '#c9a44a' : BAND[e]];
      }

      ui.loop(function (dt) {
        if (!dt) return;
        var any = false;
        S.parts.forEach(function (p) {
          if (Math.abs(p.I) < 1e-6) return;
          // electrons drift opposite to conventional current (n1→n2 positive)
          var v = OL.clamp(-p.I * 45, -320, 320);
          p.phase += v * dt; any = true;
        });
        if (any || S.drag) draw();
      });

      presetSeries();
      renderSel();
    },

    destroy: function () { S = null; }
  });
})();

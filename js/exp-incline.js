/* OPEN LAB — Inclined Plane (static & kinetic friction, free-body diagram) */
(function () {
  'use strict';
  var OL = window.OpenLab;
  var G = 9.81, H = 1 / 1000, RL = 5, DEG = Math.PI / 180;
  var SURF = {
    ice: { label: 'Ice', us: 0.10, uk: 0.03, col: '#bfe9ff', top: '#e9f8ff' },
    wood: { label: 'Wood', us: 0.50, uk: 0.30, col: '#8a5a2b', top: '#c58b4f' },
    rubber: { label: 'Rubber', us: 0.90, uk: 0.70, col: '#2b2f3a', top: '#4a5060' }
  };

  OL.register({
    id: 'inclined-plane',
    section: 'Mechanics',
    title: 'Inclined Plane',
    level: 'Intermediate',
    desc: 'Forces, friction and acceleration on a ramp.',

    init: function (stage, ui) {
      var S = { th: 25, m: 10, surf: 'wood', F: 0, s: 2.5, v: 0, a: 0, f: 0, static: true, t: 0, acc: 0, running: false, comps: true, net: true, drag: false, hist: [], gTick: 0 };
      function sf() { return SURF[S.surf]; }

      var cv = ui.canvas(function () { draw(); });
      ui.hint('Press Play to release the crate. Drag the crate to move it along the ramp.');

      ui.group('Run');
      var tr = ui.transport({
        playing: false,
        onPlay: function () { S.running = true; },
        onPause: function () { S.running = false; },
        onReset: function () { reset(); }
      });

      ui.group('Ramp & crate');
      ui.slider({ label: 'Angle θ', min: 0, max: 60, step: 1, value: S.th, unit: '°', onInput: function (v) { S.th = v; forces(); show(); } });
      ui.slider({ label: 'Mass', min: 1, max: 50, step: 1, value: S.m, unit: 'kg', onInput: function (v) { S.m = v; forces(); show(); } });
      ui.select({
        label: 'Surface', value: S.surf,
        options: Object.keys(SURF).map(function (k) { var o = SURF[k]; return { value: k, label: o.label + ' — μs ' + o.us.toFixed(2) + ', μk ' + o.uk.toFixed(2) }; }),
        onChange: function (v) { S.surf = v; forces(); show(); }
      });
      ui.slider({ label: 'Applied force (+ = up the ramp)', min: -300, max: 300, step: 5, value: 0, unit: 'N', onInput: function (v) { S.F = v; forces(); show(); } });
      ui.toggle({ label: 'Show weight components', value: true, onChange: function (v) { S.comps = v; } });
      ui.toggle({ label: 'Show net force', value: true, onChange: function (v) { S.net = v; } });

      ui.group('Forces & motion');
      var R = ui.readouts([
        { key: 'a', label: 'Acceleration', unit: 'm/s²', decimals: 2 },
        { key: 'v', label: 'Velocity', unit: 'm/s', decimals: 2 },
        { key: 'N', label: 'Normal force', unit: 'N', decimals: 1 },
        { key: 'f', label: 'Friction', unit: 'N', decimals: 1 },
        { key: 'net', label: 'Net force', unit: 'N', decimals: 1 },
        { key: 'crit', label: 'Slip angle tan⁻¹μs', unit: '°', decimals: 1 }
      ]);
      var state = ui.note('');

      ui.group('Velocity vs time');
      var graph = ui.graph({ series: [{ color: '#5b9bff' }], xLabel: 't (s)', yLabel: 'v (m/s)', height: 120, xMin: 3 });

      ui.group('Results');
      ui.table({
        filename: 'inclined-plane-results',
        columns: [
          { key: 'th', label: 'θ', unit: '°', decimals: 0 }, { key: 'm', label: 'Mass', unit: 'kg', decimals: 0 }, { key: 'surf', label: 'Surface' },
          { key: 'F', label: 'Applied', unit: 'N', decimals: 0 }, { key: 'f', label: 'Friction', unit: 'N', decimals: 1 },
          { key: 'a', label: 'a', unit: 'm/s²' }, { key: 'st', label: 'State' }
        ],
        record: function () { forces(); return { th: S.th, m: S.m, surf: sf().label, F: S.F, f: S.f, a: S.a, st: stateText() }; }
      });

      ui.learn({
        title: 'Forces on a slope',
        theory: [
          'Split the crate’s weight into two parts: one pulling it down the slope, and one pressing it into the slope. The normal force balances the part pressing in.',
          { f: 'Down the slope: m·g·sin θ     Into the slope: m·g·cos θ = N' },
          { h: 'Friction' },
          { ul: ['Static friction holds the crate still. It grows to match the push, up to a maximum of μs·N.', 'Once sliding, kinetic friction is constant: μk·N, always opposing the motion.', 'μk is usually smaller than μs, which is why things lurch when they start to slide.'] },
          { f: 'f_s ≤ μs·N     f_k = μk·N' },
          { h: 'Newton’s second law along the slope' },
          { f: 'a = (F_applied − m·g·sin θ ± f) / m' },
          'With no applied force, the crate starts to slide when tan θ > μs. Mass cancels out, so heavy and light crates slip at the same angle.'
        ],
        quiz: [
          { q: 'On a ramp, the normal force on a crate is…', options: ['m·g', 'm·g·sin θ', 'm·g·cos θ', 'm·g·tan θ'], answer: 2, why: 'The normal force balances the component of weight perpendicular to the surface.' },
          { q: 'A crate on wood (μs = 0.5) starts to slide at about…', options: ['15°', '27°', '45°', '60°'], answer: 1, why: 'tan θ = 0.5 gives θ ≈ 26.6°.' },
          { q: 'You double the crate’s mass. The angle at which it starts to slip…', options: ['Doubles', 'Halves', 'Stays the same', 'Becomes 90°'], answer: 2, why: 'Both the pull down the slope and the maximum friction double, so mass cancels.' }
        ]
      });

      /* physics */
      function half() { return 0.25 + 0.2 * Math.cbrt(S.m / 50); }
      function forces() {
        var th = S.th * DEG, N = S.m * G * Math.cos(th), Wp = S.m * G * Math.sin(th), F0 = S.F - Wp;
        S.N = N;
        if (Math.abs(S.v) < 1e-9) {
          if (Math.abs(F0) <= sf().us * N) { S.f = -F0; S.static = true; }
          else { S.f = -Math.sign(F0) * sf().uk * N; S.static = false; }
        } else { S.f = -Math.sign(S.v) * sf().uk * N; S.static = false; }
        S.a = (F0 + S.f) / S.m;
        if (S.static) S.a = 0;
        // blocked at either end of the ramp
        if ((S.s <= half() + 1e-6 && S.a < 0 && S.v <= 0) || (S.s >= RL - half() - 1e-6 && S.a > 0 && S.v >= 0)) S.a = 0;
      }
      function step() {
        forces();
        var nv = S.v + S.a * H;
        if (S.v !== 0 && nv * S.v < 0) nv = 0; // friction stops it, never reverses it
        S.v = nv; S.s += S.v * H; S.t += H;
        var lo = half(), hi = RL - lo;
        if (S.s < lo) { S.s = lo; S.v = 0; } else if (S.s > hi) { S.s = hi; S.v = 0; }
      }
      function reset() { S.s = 2.5; S.v = 0; S.t = 0; S.acc = 0; S.running = false; tr.setPlaying(false); S.hist = []; graph.clear(); forces(); show(); draw(); }
      function stateText() { return S.static || (S.v === 0 && S.a === 0) ? 'At rest' : S.v > 0 || (S.v === 0 && S.a > 0) ? 'Sliding up' : 'Sliding down'; }
      function show() {
        R.a(S.a); R.v(S.v); R.N(S.N); R.f(Math.abs(S.f)); R.net(S.m * S.a); R.crit(Math.atan(sf().us) / DEG);
        state.textContent = stateText() + (S.static ? ' — static friction is ' + OL.fmt(Math.abs(S.f), 1) + ' N of a possible ' + OL.fmt(sf().us * S.N, 1) + ' N.' : ' — kinetic friction μk·N = ' + OL.fmt(sf().uk * S.N, 1) + ' N.');
      }

      ui.loop(function (dt) {
        if (S.running && !S.drag) {
          S.acc += dt; var n = 0;
          while (S.acc >= H && n < 100) { step(); S.acc -= H; n++; }
          S.hist.push([S.t, S.v]); if (S.hist.length > 900) S.hist.shift();
          if (++S.gTick % 4 === 0) {
            var t0 = Math.max(0, S.t - 6); graph.clear();
            S.hist.forEach(function (p) { if (p[0] >= t0) graph.add(0, p[0] - t0, p[1]); }); graph.draw();
          }
          show();
        }
        draw();
      });

      /* layout */
      function L() {
        var w = cv.w, h = cv.h, sc = Math.max(40, Math.min((w - 110) / 5.3, (h - 110) / 4.5));
        return { w: w, h: h, sc: sc, ox: 50, oy: h - 56, th: S.th * DEG };
      }
      function onRamp(Ly, s, up) { // point at distance s along ramp, raised 'up' metres off the surface
        var c = Math.cos(Ly.th), sn = Math.sin(Ly.th);
        return { x: Ly.ox + (s * c - up * sn) * Ly.sc, y: Ly.oy - (s * sn + up * c) * Ly.sc };
      }
      function ptr(e) { var r = cv.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      cv.cv.addEventListener('pointerdown', function (e) {
        var p = ptr(e), Ly = L(), c = onRamp(Ly, S.s, half());
        if (Math.hypot(p.x - c.x, p.y - c.y) < half() * Ly.sc * 1.5 + 12) { S.drag = true; cv.cv.setPointerCapture(e.pointerId); }
      });
      cv.cv.addEventListener('pointermove', function (e) {
        if (!S.drag) return;
        var p = ptr(e), Ly = L(), dx = (p.x - Ly.ox) / Ly.sc, dy = (Ly.oy - p.y) / Ly.sc;
        S.s = OL.clamp(dx * Math.cos(Ly.th) + dy * Math.sin(Ly.th), half(), RL - half()); S.v = 0; forces(); show();
      });
      function end() { S.drag = false; }
      cv.cv.addEventListener('pointerup', end);
      cv.cv.addEventListener('pointercancel', end);

      /* drawing */
      function arrow(c, x0, y0, dx, dy, col, label, dash) {
        var len = Math.hypot(dx, dy); if (len < 3) return;
        var x1 = x0 + dx, y1 = y0 + dy, a = Math.atan2(dy, dx);
        c.strokeStyle = col; c.fillStyle = col; c.lineWidth = dash ? 2 : 3; if (dash) c.setLineDash([5, 4]);
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - Math.cos(a) * 7, y1 - Math.sin(a) * 7); c.stroke(); c.setLineDash([]);
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - 11 * Math.cos(a - 0.4), y1 - 11 * Math.sin(a - 0.4)); c.lineTo(x1 - 11 * Math.cos(a + 0.4), y1 - 11 * Math.sin(a + 0.4)); c.fill();
        c.font = '600 11px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText(label, x1 + Math.cos(a) * 16, y1 + Math.sin(a) * 16 + 4);
      }
      function draw() {
        var c = cv.ctx, Ly = L(), w = Ly.w, h = Ly.h, su = sf();
        var bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0e1530'); bg.addColorStop(1, '#0b1020');
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        c.fillStyle = '#1b2547'; c.fillRect(0, Ly.oy, w, h - Ly.oy);
        // ramp wedge
        var top = onRamp(Ly, RL, 0);
        c.fillStyle = '#2a3560'; c.beginPath(); c.moveTo(Ly.ox, Ly.oy); c.lineTo(top.x, top.y); c.lineTo(top.x, Ly.oy); c.closePath(); c.fill();
        c.strokeStyle = su.top; c.lineWidth = 6; c.beginPath(); c.moveTo(Ly.ox, Ly.oy); c.lineTo(top.x, top.y); c.stroke();
        c.strokeStyle = su.col; c.lineWidth = 2; c.beginPath(); c.moveTo(Ly.ox, Ly.oy + 3); c.lineTo(top.x, top.y + 3); c.stroke();
        // stops at both ends
        [0, RL].forEach(function (s) { var a = onRamp(Ly, s, 0), b = onRamp(Ly, s, 0.18); c.strokeStyle = '#93a0c4'; c.lineWidth = 4; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); });
        // angle arc
        c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.beginPath(); c.arc(Ly.ox, Ly.oy, 46, -Ly.th, 0); c.stroke();
        c.fillStyle = '#4fe0c6'; c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'left'; c.fillText(S.th + '°', Ly.ox + 52, Ly.oy - 6);
        // crate
        var hs = half(), cc = onRamp(Ly, S.s, hs), px = hs * Ly.sc;
        c.save(); c.translate(cc.x, cc.y); c.rotate(-Ly.th);
        c.fillStyle = '#c58b4f'; c.fillRect(-px, -px, px * 2, px * 2);
        c.strokeStyle = '#6b4220'; c.lineWidth = 3; c.strokeRect(-px, -px, px * 2, px * 2);
        c.beginPath(); c.moveTo(-px, -px); c.lineTo(px, px); c.moveTo(px, -px); c.lineTo(-px, px); c.stroke();
        if (S.drag) { c.strokeStyle = '#4fe0c6'; c.lineWidth = 2; c.strokeRect(-px - 5, -px - 5, px * 2 + 10, px * 2 + 10); }
        c.fillStyle = '#1a1206'; c.font = '700 11px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(S.m + ' kg', 0, 4);
        c.restore();
        // free-body diagram from crate centre
        var th = Ly.th, W = S.m * G, fs = 80 / Math.max(W, Math.abs(S.F), 1), ux = Math.cos(th), uy = -Math.sin(th), nx = -Math.sin(th), ny = -Math.cos(th);
        arrow(c, cc.x, cc.y, 0, W * fs, '#ff7a59', 'mg ' + OL.fmt(W, 0) + ' N');
        arrow(c, cc.x, cc.y, nx * S.N * fs, ny * S.N * fs, '#5b9bff', 'N ' + OL.fmt(S.N, 0));
        if (S.comps) {
          arrow(c, cc.x, cc.y, -ux * W * Math.sin(th) * fs, -uy * W * Math.sin(th) * fs, 'rgba(255,122,89,0.7)', 'mg sinθ', true);
          arrow(c, cc.x, cc.y, -nx * W * Math.cos(th) * fs, -ny * W * Math.cos(th) * fs, 'rgba(255,122,89,0.7)', 'mg cosθ', true);
        }
        var base = onRamp(Ly, S.s, 0.02);
        arrow(c, base.x, base.y, ux * S.f * fs, uy * S.f * fs, '#ffd84d', 'f ' + OL.fmt(Math.abs(S.f), 0));
        if (S.F) arrow(c, cc.x - ux * px * Math.sign(S.F), cc.y - uy * px * Math.sign(S.F), ux * S.F * fs, uy * S.F * fs, '#5be38b', 'F ' + OL.fmt(Math.abs(S.F), 0));
        if (S.net && Math.abs(S.a) > 1e-6) { var up = onRamp(Ly, S.s, hs * 2 + 0.25); arrow(c, up.x, up.y, ux * S.m * S.a * fs, uy * S.m * S.a * fs, '#e6ecff', 'net'); }
        c.fillStyle = 'rgba(230,236,255,0.7)'; c.font = '12px ui-monospace, Menlo, monospace'; c.textAlign = 'right';
        c.fillText('a = ' + OL.fmt(S.a, 2) + ' m/s²', w - 14, 22);
        c.fillText(su.label + ': μs ' + su.us.toFixed(2) + '  μk ' + su.uk.toFixed(2), w - 14, 40);
        c.fillText(stateText(), w - 14, 58);
      }

      forces(); show(); draw();
    },
    destroy: function () {}
  });
})();

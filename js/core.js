/* OPEN LAB core: registry, UI helpers, router, home grid. */
(function () {
  'use strict';

  var OL = (window.OpenLab = { experiments: {} });

  OL.sections = [
    { name: 'Mechanics', color: '#5b9bff' },
    { name: 'Electricity', color: '#ffb547' },
    { name: 'Magnetism', color: '#ff6fae' },
    { name: 'Optics', color: '#b98bff' },
    { name: 'Thermodynamics', color: '#ff7a59' },
    { name: 'Modern Physics', color: '#4fe0c6' },
    { name: 'Waves & Sound', color: '#56c8ff' },
    { name: 'Chemistry', color: '#5be38b' },
    { name: 'Astronomy', color: '#ffd84d' }
  ];

  OL.planned = [
    ['projectile', 'Mechanics', 'Projectile Motion', 'Beginner', 'Fire a cannon on Earth, the Moon, Mars or Jupiter and measure range, height and flight time.'],
    ['pendulum', 'Mechanics', 'Pendulum Lab', 'Beginner', 'Change length, mass and gravity to see what sets a pendulum’s period.'],
    ['springs', 'Mechanics', 'Springs & Hooke’s Law', 'Beginner', 'Hang masses on springs and find the spring constant from stretch.'],
    ['collisions', 'Mechanics', 'Collisions', 'Intermediate', 'Elastic and inelastic collisions with momentum and energy meters.'],
    ['inclined-plane', 'Mechanics', 'Inclined Plane', 'Intermediate', 'Forces, friction and acceleration on a ramp.'],
    ['circuit', 'Electricity', 'Circuit Construction Kit', 'Beginner', 'Build circuits with batteries, bulbs, resistors, switches and meters.'],
    ['ohms-law', 'Electricity', 'Ohm’s Law', 'Beginner', 'See how voltage and resistance set the current: V = I·R.'],
    ['magnetic-field', 'Magnetism', 'Magnetic Field & Compass', 'Beginner', 'Map the field around a bar magnet with a compass.'],
    ['faraday', 'Magnetism', 'Faraday’s Law', 'Intermediate', 'Move a magnet through a coil and light a bulb with induced current.'],
    ['electromagnet', 'Magnetism', 'Electromagnet', 'Intermediate', 'Turns, current and field strength of a coil.'],
    ['ray-optics', 'Optics', 'Ray Optics Bench', 'Intermediate', 'Lenses and mirrors on an optical bench, with images and focal points.'],
    ['snell', 'Optics', 'Snell’s Law & Refraction', 'Beginner', 'Bend light between media and find the critical angle.'],
    ['double-slit', 'Optics', 'Double-Slit Interference', 'Advanced', 'Wavelength, slit spacing and fringe patterns.'],
    ['states-of-matter', 'Thermodynamics', 'States of Matter', 'Beginner', 'Heat and cool particles through solid, liquid and gas.'],
    ['ideal-gas', 'Thermodynamics', 'Ideal Gas Law', 'Intermediate', 'Pressure, volume and temperature in a box of particles: PV = nRT.'],
    ['heat-transfer', 'Thermodynamics', 'Heat Transfer', 'Intermediate', 'Conduction, convection and radiation between objects.'],
    ['photoelectric', 'Modern Physics', 'Photoelectric Effect', 'Advanced', 'Shine light on metals and measure electron energies.'],
    ['radioactive-decay', 'Modern Physics', 'Radioactive Decay', 'Intermediate', 'Watch nuclei decay and measure half-life.'],
    ['bohr-atom', 'Modern Physics', 'Bohr Atom & Spectra', 'Advanced', 'Electron jumps in hydrogen and the lines they emit.'],
    ['blackbody', 'Modern Physics', 'Blackbody Radiation', 'Advanced', 'Temperature, peak wavelength and the color of hot objects.'],
    ['wave-string', 'Waves & Sound', 'Wave on a String', 'Beginner', 'Amplitude, frequency, damping and standing waves.'],
    ['doppler', 'Waves & Sound', 'Doppler Effect', 'Intermediate', 'A moving source and the pitch you hear.'],
    ['ph-scale', 'Chemistry', 'pH Scale', 'Beginner', 'Test everyday liquids and dilute them with water.'],
    ['reaction-rates', 'Chemistry', 'Reaction Rates', 'Intermediate', 'Temperature, concentration and collisions that make reactions go.'],
    ['gravity-orbits', 'Astronomy', 'Gravity & Orbits', 'Beginner', 'Sun, Earth and Moon: change masses and watch orbits change.']
  ].map(function (p) { return { id: p[0], section: p[1], title: p[2], level: p[3], desc: p[4] }; });

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  OL.el = el;
  OL.fmt = function (v, d) {
    if (v == null || !isFinite(v)) return '—';
    return Number(v).toFixed(d == null ? 2 : d);
  };
  OL.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  OL.dpr = function () { return Math.min(2, window.devicePixelRatio || 1); };
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svgIcon(paths, vb) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', vb || '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    paths.forEach(function (d) {
      var p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', d);
      s.appendChild(p);
    });
    return s;
  }
  var ICON_PLAY = ['M7 4.5v15l12-7.5z'], ICON_PAUSE = ['M6 4h4v16H6zM14 4h4v16h-4z'], ICON_RESET = ['M12 5a7 7 0 1 1-6.6 4.7l1.9.6A5 5 0 1 0 12 7v3L7.5 6 12 2z'];

  var toastTimer;
  OL.toast = function (msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2200);
  };

  /* ---------- progress (stored only on this device) ---------- */
  var PKEY = 'openlab-progress-v1', memStore = null;
  function blankProgress() { return { version: 1, visited: {}, trials: {}, quiz: {} }; }
  OL.progress = {
    load: function () {
      var raw = null;
      try { raw = window.localStorage.getItem(PKEY); } catch (e) { raw = memStore; }
      try { var p = raw ? JSON.parse(raw) : null; if (p && p.visited && p.trials && p.quiz) return p; } catch (e) { /* corrupt */ }
      return blankProgress();
    },
    save: function (p) {
      var s = JSON.stringify(p);
      try { window.localStorage.setItem(PKEY, s); } catch (e) { memStore = s; }
    },
    update: function (fn) { var p = OL.progress.load(); fn(p); OL.progress.save(p); },
    reset: function () { OL.progress.save(blankProgress()); },
    isComplete: function (p, id) { return !!(p.trials[id] && p.quiz[id]); },
    blank: blankProgress
  };

  OL.register = function (def) {
    OL.experiments[def.id] = def;
    if (started) renderHome();
  };

  /* ---------- UI factory handed to experiments ---------- */
  function makeUI(stage, panel) {
    var cleanups = [], target = panel, ui = { stage: stage, panel: panel };
    function add(n) { target.appendChild(n); return n; }
    ui.onDestroy = function (f) { cleanups.push(f); };
    ui._destroy = function () { cleanups.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); cleanups = []; };
    ui.into = function (node) { target = node; return node; };

    ui.group = function (title) {
      var g = el('section', 'ctl-group');
      if (title) g.appendChild(el('h3', 'ctl-title', title));
      panel.appendChild(g);
      target = g;
      return g;
    };
    ui.note = function (text) { return add(el('p', 'ctl-note', text)); };
    ui.row = function () { return add(el('div', 'ctl-row')); };
    ui.button = function (label, onClick, cls, parent) {
      var b = el('button', 'btn ' + (cls || ''), label);
      b.type = 'button';
      b.addEventListener('click', onClick);
      (parent || target).appendChild(b);
      return b;
    };

    ui.slider = function (o) {
      var wrap = el('div', 'ctl'), row = el('div', 'ctl__row'), id = 'sl-' + Math.random().toString(36).slice(2, 8);
      var lab = el('label', null, o.label); lab.htmlFor = id;
      var out = el('span', 'ctl__val');
      var inp = el('input'); inp.type = 'range'; inp.id = id;
      inp.min = o.min; inp.max = o.max; inp.step = o.step || 1; inp.value = o.value;
      row.appendChild(lab); row.appendChild(out); wrap.appendChild(row); wrap.appendChild(inp);
      function show() {
        var v = parseFloat(inp.value);
        out.textContent = (o.format ? o.format(v) : OL.fmt(v, o.decimals == null ? 0 : o.decimals)) + (o.unit ? ' ' + o.unit : '');
        inp.style.setProperty('--fill', ((v - o.min) / (o.max - o.min)) * 100 + '%');
      }
      inp.addEventListener('input', function () { show(); if (o.onInput) o.onInput(parseFloat(inp.value)); });
      show();
      add(wrap);
      return {
        el: wrap, input: inp,
        get: function () { return parseFloat(inp.value); },
        set: function (v, fire) { inp.value = v; show(); if (fire && o.onInput) o.onInput(parseFloat(inp.value)); },
        setDisabled: function (b) { inp.disabled = b; wrap.style.opacity = b ? 0.5 : 1; }
      };
    };

    ui.select = function (o) {
      var wrap = el('div', 'ctl'), id = 'se-' + Math.random().toString(36).slice(2, 8);
      var lab = el('label', 'ctl__row', o.label); lab.htmlFor = id;
      var s = el('select'); s.id = id;
      o.options.forEach(function (op) {
        var opt = el('option', null, op.label); opt.value = op.value; s.appendChild(opt);
      });
      s.value = o.value;
      s.addEventListener('change', function () { if (o.onChange) o.onChange(s.value); });
      wrap.appendChild(lab); wrap.appendChild(s); add(wrap);
      return { el: wrap, get: function () { return s.value; }, set: function (v) { s.value = v; } };
    };

    ui.toggle = function (o) {
      var lab = el('label', 'toggle ctl'), txt = el('span', null, o.label);
      var inp = el('input'); inp.type = 'checkbox'; inp.checked = !!o.value;
      var tr = el('span', 'toggle__track');
      lab.appendChild(txt); lab.appendChild(inp); lab.appendChild(tr);
      inp.addEventListener('change', function () { if (o.onChange) o.onChange(inp.checked); });
      add(lab);
      return { el: lab, get: function () { return inp.checked; }, set: function (v) { inp.checked = !!v; } };
    };

    ui.readouts = function (list) {
      var grid = add(el('div', 'meters')), map = {};
      list.forEach(function (r) {
        var m = el('div', 'meter'), v = el('span', 'meter__val'), num = document.createTextNode('—'), u = el('small', null, r.unit || '');
        m.appendChild(el('span', 'meter__label', r.label));
        v.appendChild(num); v.appendChild(u); m.appendChild(v); grid.appendChild(m);
        map[r.key] = function (val, unit) {
          num.nodeValue = typeof val === 'string' ? val : OL.fmt(val, r.decimals == null ? 2 : r.decimals);
          if (unit != null) u.textContent = unit;
        };
      });
      map.el = grid;
      return map;
    };

    ui.transport = function (o) {
      var bar = add(el('div', 'transport')), playing = !!o.playing;
      var play = el('button', 'btn btn--primary'); play.type = 'button';
      var reset = el('button', 'btn'); reset.type = 'button';
      reset.appendChild(svgIcon(ICON_RESET)); reset.appendChild(document.createTextNode(o.resetLabel || 'Reset'));
      function paint() {
        play.textContent = '';
        play.appendChild(svgIcon(playing ? ICON_PAUSE : ICON_PLAY));
        play.appendChild(document.createTextNode(playing ? 'Pause' : (o.playLabel || 'Play')));
        play.setAttribute('aria-pressed', playing ? 'true' : 'false');
      }
      play.addEventListener('click', function () {
        playing = !playing; paint();
        if (playing) { if (o.onPlay) o.onPlay(); } else if (o.onPause) o.onPause();
      });
      reset.addEventListener('click', function () { if (o.onReset) o.onReset(); });
      bar.appendChild(play); bar.appendChild(reset); paint();
      return { el: bar, setPlaying: function (b) { playing = !!b; paint(); }, isPlaying: function () { return playing; } };
    };

    ui.canvas = function (onResize, parent) {
      var host = parent || stage, cv = el('canvas', 'ol-canvas'), o = { cv: cv, ctx: cv.getContext('2d'), w: 1, h: 1, dpr: 1 };
      host.appendChild(cv);
      function fit(silent) {
        var r = host.getBoundingClientRect(), d = OL.dpr();
        o.w = Math.max(1, r.width); o.h = Math.max(1, r.height); o.dpr = d;
        cv.width = Math.round(o.w * d); cv.height = Math.round(o.h * d);
        o.ctx.setTransform(d, 0, 0, d, 0, 0);
        if (onResize && silent !== true) onResize(o.w, o.h);
      }
      var ro = window.ResizeObserver ? new ResizeObserver(function () { fit(); }) : null;
      if (ro) ro.observe(host); else window.addEventListener('resize', fit);
      ui.onDestroy(function () { if (ro) ro.disconnect(); else window.removeEventListener('resize', fit); });
      // size now, but let the caller finish assigning before its draw callback runs
      fit(true);
      if (!ro && onResize) setTimeout(function () { onResize(o.w, o.h); }, 0);
      o.fit = fit;
      return o;
    };

    ui.loop = function (fn) {
      var last = 0, id = 0, alive = true;
      function tick(t) {
        if (!alive) return;
        var dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
        last = t;
        fn(dt, t / 1000);
        id = requestAnimationFrame(tick);
      }
      id = requestAnimationFrame(tick);
      ui.onDestroy(function () { alive = false; cancelAnimationFrame(id); });
    };

    ui.banner = function () {
      var b = el('div', 'stage-banner'); b.hidden = true; stage.appendChild(b);
      return { show: function (t) { b.textContent = t; b.hidden = false; }, hide: function () { b.hidden = true; } };
    };
    ui.hint = function (text) { var h = el('div', 'stage-hint', text); stage.appendChild(h); return h; };

    /* small line grapher */
    ui.graph = function (o) {
      if (o.title) add(el('p', 'ctl-note', o.title));
      var box = add(el('div', 'graph')), series = (o.series || [{ color: '#4fe0c6' }]).map(function (s) { return { color: s.color, name: s.name, pts: [] }; });
      if (o.height) box.style.height = o.height + 'px';
      var c = ui.canvas(draw, box);
      function draw() {
        var g = c.ctx, w = c.w, h = c.h, L = 38, B = 22, T = 8, R = 8;
        g.clearRect(0, 0, w, h);
        var xs = [], ys = [];
        series.forEach(function (s) { s.pts.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
        var x0 = 0, x1 = Math.max(1e-9, Math.max.apply(null, xs.concat([o.xMin || 1]))),
          y0 = Math.min.apply(null, ys.concat([0])), y1 = Math.max.apply(null, ys.concat([o.yMin || 1]));
        if (y1 - y0 < 1e-9) y1 = y0 + 1;
        function X(v) { return L + ((v - x0) / (x1 - x0)) * (w - L - R); }
        function Y(v) { return h - B - ((v - y0) / (y1 - y0)) * (h - B - T); }
        g.strokeStyle = 'rgba(147,160,196,0.18)'; g.lineWidth = 1;
        g.font = '10px ' + 'ui-monospace, Menlo, monospace'; g.fillStyle = '#93a0c4';
        for (var i = 0; i <= 4; i++) {
          var yv = y0 + ((y1 - y0) * i) / 4, yy = Y(yv);
          g.beginPath(); g.moveTo(L, yy); g.lineTo(w - R, yy); g.stroke();
          g.textAlign = 'right'; g.fillText(niceNum(yv), L - 4, yy + 3);
        }
        g.textAlign = 'center';
        for (i = 0; i <= 4; i++) { var xv = x0 + ((x1 - x0) * i) / 4; g.fillText(niceNum(xv), X(xv), h - 8); }
        if (o.xLabel) { g.textAlign = 'right'; g.fillText(o.xLabel, w - R, h - B - 4); }
        if (o.yLabel) { g.textAlign = 'left'; g.fillText(o.yLabel, L + 4, T + 8); }
        series.forEach(function (s) {
          if (s.pts.length < 2) return;
          g.strokeStyle = s.color; g.lineWidth = 2; g.beginPath();
          s.pts.forEach(function (p, k) { if (k) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); });
          g.stroke();
        });
      }
      function niceNum(v) { var a = Math.abs(v); return a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2); }
      return {
        add: function (i, x, y) { series[i || 0].pts.push([x, y]); },
        clear: function () { series.forEach(function (s) { s.pts = []; }); draw(); },
        draw: draw
      };
    };

    /* data table with Record / Clear / CSV */
    ui.table = function (o) {
      var rows = [], row = ui.row();
      var rec = ui.button('● Record', function () {
        var r = o.record && o.record();
        if (r) {
          rows.push(r); render(); OL.toast('Trial ' + rows.length + ' recorded');
          if (current) { var id = current.id; OL.progress.update(function (p) { p.trials[id] = (p.trials[id] || 0) + 1; }); }
        }
      }, 'btn--primary', row);
      ui.button('Clear', function () { rows = []; render(); }, '', row);
      ui.button('CSV', function () {
        if (!rows.length) { OL.toast('Record a trial first'); return; }
        var lines = [['Trial'].concat(o.columns.map(function (c) { return c.label + (c.unit ? ' (' + c.unit + ')' : ''); }))];
        rows.forEach(function (r, i) { lines.push([i + 1].concat(o.columns.map(function (c) { return cellText(c, r[c.key]); }))); });
        var csv = lines.map(function (l) { return l.map(function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
        var a = el('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = (o.filename || 'openlab-results') + '.csv';
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      }, '', row);
      var wrap = add(el('div', 'data-table-wrap')), tb = el('table', 'data-table'), th = el('thead'), body = el('tbody'), hr = el('tr');
      hr.appendChild(el('th', null, '#'));
      o.columns.forEach(function (c) { hr.appendChild(el('th', null, c.label + (c.unit ? ' (' + c.unit + ')' : ''))); });
      th.appendChild(hr); tb.appendChild(th); tb.appendChild(body); wrap.appendChild(tb);
      function cellText(c, v) { return typeof v === 'number' ? OL.fmt(v, c.decimals == null ? 2 : c.decimals) : v == null ? '' : String(v); }
      function render() {
        body.textContent = '';
        if (!rows.length) {
          var er = el('tr', 'empty-row'), td = el('td', null, 'No trials yet. Press Record.');
          td.colSpan = o.columns.length + 1; er.appendChild(td); body.appendChild(er); return;
        }
        rows.forEach(function (r, i) {
          var tr = el('tr'); tr.appendChild(el('td', null, String(i + 1)));
          o.columns.forEach(function (c) { tr.appendChild(el('td', null, cellText(c, r[c.key]))); });
          body.appendChild(tr);
        });
        wrap.scrollTop = wrap.scrollHeight;
      }
      render();
      return { recordButton: rec, rows: function () { return rows; }, clear: function () { rows = []; render(); } };
    };

    /* Learn drawer */
    ui.learn = function (o) { setupLearn(o); };

    return ui;
  }

  /* ---------- Learn drawer ---------- */
  var drawer, learnBody, learnBtn;
  function openDrawer() { drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false'); drawer.querySelector('.drawer__head .btn').focus(); }
  function closeDrawer() { drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); }
  function setupLearn(o) {
    learnBody.textContent = '';
    document.getElementById('learn-title').textContent = o.title || 'Learn';
    (o.theory || []).forEach(function (b) {
      if (typeof b === 'string') learnBody.appendChild(el('p', null, b));
      else if (b.h) learnBody.appendChild(el('h3', null, b.h));
      else if (b.f) learnBody.appendChild(el('div', 'formula', b.f));
      else if (b.ul) { var ul = el('ul'); b.ul.forEach(function (t) { ul.appendChild(el('li', null, t)); }); learnBody.appendChild(ul); }

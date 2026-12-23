/* OPEN LAB — My Lab: completed experiments, quiz scores, export / import / reset progress */
(function () {
  'use strict';
  var OL = window.OpenLab, el = OL.el;

  function when(ts) {
    if (!ts) return '—';
    var d = new Date(ts), now = new Date();
    return d.toDateString() === now.toDateString() ? 'Today ' + d.toTimeString().slice(0, 5) : d.toLocaleDateString();
  }
  function stat(value, label, frac) {
    var s = el('div', 'mylab-stat'); s.appendChild(el('b', null, value)); s.appendChild(el('span', null, label));
    if (frac != null) { var bar = el('div', 'mylab-bar'), i = el('i'); i.style.width = Math.round(frac * 100) + '%'; bar.appendChild(i); s.appendChild(bar); }
    return s;
  }

  OL.renderMyLab = function () {
    var p = OL.progress.load(), items = OL.allItems(), done = 0, trials = 0, qBest = 0, qTot = 0, quizzes = 0;
    var rows = document.getElementById('mylab-rows'); rows.textContent = '';
    items.sort(function (a, b) {
      var ca = OL.progress.isComplete(p, a.id) ? 2 : p.visited[a.id] ? 1 : 0, cb = OL.progress.isComplete(p, b.id) ? 2 : p.visited[b.id] ? 1 : 0;
      return cb - ca || (p.visited[b.id] || 0) - (p.visited[a.id] || 0) || a.title.localeCompare(b.title);
    });
    items.forEach(function (it) {
      var q = p.quiz[it.id], t = p.trials[it.id] || 0, c = OL.progress.isComplete(p, it.id);
      if (c) done++; trials += t; if (q) { quizzes++; qBest += q.best; qTot += q.total; }
      var tr = el('tr'), a = el('a', null, it.title), td = el('td'); a.href = '#/exp/' + it.id; td.appendChild(a); tr.appendChild(td);
      var sec = el('td', null, it.section); sec.style.color = OL.sectionColor(it.section); tr.appendChild(sec);
      tr.appendChild(el('td', t ? '' : 'is-dim', String(t)));
      tr.appendChild(el('td', q ? '' : 'is-dim', q ? q.best + ' / ' + q.total + (q.attempts > 1 ? ' (' + q.attempts + ' tries)' : '') : '—'));
      tr.appendChild(el('td', p.visited[it.id] ? '' : 'is-dim', when(p.visited[it.id])));
      var st = c ? '✓ Completed' : t && !q ? 'Take the quiz' : q && !t ? 'Record a trial' : p.visited[it.id] ? 'Started' : 'Not started';
      tr.appendChild(el('td', c ? 'is-done' : 'is-dim', st));
      rows.appendChild(tr);
    });
    var stats = document.getElementById('mylab-stats'); stats.textContent = '';
    stats.appendChild(stat(done + ' / ' + items.length, 'experiments completed', items.length ? done / items.length : 0));
    stats.appendChild(stat(String(Object.keys(p.visited).length), 'experiments opened'));
    stats.appendChild(stat(String(trials), 'trials recorded'));
    stats.appendChild(stat(qTot ? Math.round(100 * qBest / qTot) + '%' : '—', quizzes + ' quiz' + (quizzes === 1 ? '' : 'zes') + ' · average best score', qTot ? qBest / qTot : null));
  };

  function sanitize(o) {
    if (!o || typeof o !== 'object' || typeof o.visited !== 'object' || typeof o.trials !== 'object' || typeof o.quiz !== 'object') return null;
    var p = OL.progress.blank(), k, ok = /^[a-z0-9-]{1,40}$/;
    for (k in o.visited) if (ok.test(k) && isFinite(o.visited[k])) p.visited[k] = Number(o.visited[k]);
    for (k in o.trials) if (ok.test(k) && isFinite(o.trials[k])) p.trials[k] = Math.max(0, Math.floor(o.trials[k]));
    for (k in o.quiz) {
      var q = o.quiz[k];
      if (ok.test(k) && q && isFinite(q.best) && isFinite(q.total) && q.total > 0)
        p.quiz[k] = { best: OL.clamp(Math.floor(q.best), 0, q.total), last: isFinite(q.last) ? Number(q.last) : Number(q.best), total: Math.floor(q.total), attempts: isFinite(q.attempts) ? Math.max(1, Math.floor(q.attempts)) : 1, at: isFinite(q.at) ? Number(q.at) : 0 };
    }
    return p;
  }

  document.getElementById('mylab-export').addEventListener('click', function () {
    var data = OL.progress.load(); data.app = 'OPEN LAB'; data.exported = new Date().toISOString();
    var a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'openlab-progress-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    OL.toast('Progress exported');
  });

  var input = document.getElementById('mylab-import');
  input.addEventListener('change', function () {
    var f = input.files && input.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      var p = null;
      try { p = sanitize(JSON.parse(rd.result)); } catch (e) { p = null; }
      if (!p) { OL.toast('That file is not an OPEN LAB progress file'); return; }
      OL.progress.save(p); OL.renderMyLab(); OL.toast('Progress imported');
    };
    rd.onerror = function () { OL.toast('Could not read the file'); };
    rd.readAsText(f); input.value = '';
  });

  document.getElementById('mylab-reset').addEventListener('click', function () {
    if (!window.confirm('Reset all OPEN LAB progress on this device? This cannot be undone.')) return;
    OL.progress.reset(); OL.renderMyLab(); OL.toast('Progress reset');
  });
})();

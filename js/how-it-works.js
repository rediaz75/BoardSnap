// How it works page: fills the score table and failure cases from eval/results.json.
// No numbers are typed into the HTML; everything below is read at runtime.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var pct = function (v) { return (v * 100).toFixed(1) + '%'; };
  var ms = function (v) { return v == null ? '?' : String(Math.round(v)); };

  function cornersText(c) {
    if (!c || typeof c === 'string' || !c.n_labelled) return 'not labelled yet';
    return c.detected + ' of ' + c.n_labelled + ' found, median ' + c.medianPx + ' px off (' + c.medianPctDiag + '% of diagonal)';
  }
  function row(label, g, cls) {
    var tr = document.createElement('tr');
    if (cls) tr.className = cls;
    var th = document.createElement('th'); th.scope = 'row'; th.textContent = label; tr.appendChild(th);
    var o = g.ocr || {}, t = g.medianMs || {};
    var cells = [
      String(g.n),
      cornersText(g.corners),
      pct(o.wordAccRawClipped) + ' → ' + pct(o.wordAccCleanClipped),
      pct(o.cerRaw) + ' → ' + pct(o.cerClean),
      o.cleanBetter + ' better / ' + o.cleanWorse + ' worse' + (o.same ? ' / ' + o.same + ' same' : ''),
      'find ' + ms(t.detect) + ', warp ' + ms(t.warp) + ', clean ' + ms(t.clean) + ', read ' + ms(t.ocrClean)
    ];
    cells.forEach(function (txt) { var td = document.createElement('td'); td.textContent = txt; tr.appendChild(td); });
    return tr;
  }
  function caseText(r) {
    return 'From the results file: corners found by ' + r.method + '; word accuracy raw ' + r.wordAccRaw.toFixed(3) +
      ', cleaned ' + r.wordAccClean.toFixed(3) + '; character errors raw ' + r.cerRaw.toFixed(3) + ', cleaned ' + r.cerClean.toFixed(3) + '.';
  }

  fetch('eval/results.json', { cache: 'no-cache' }).then(function (res) {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }).then(function (d) {
    $('results-meta').textContent = 'Run on ' + d.date + ' · ' + d.device + ' · ' + d.browser + ' · ' + d.n + ' images (' + d.n_synthetic + ' synthetic, labelled as such).';
    var body = $('score-body');
    var names = { 'own-photo': 'Own photos', web: 'Web images', synthetic: 'Synthetic (made by us)' };
    ['own-photo', 'web', 'synthetic'].forEach(function (k) {
      if (d.by_source[k]) body.appendChild(row(names[k], d.by_source[k]));
    });
    body.appendChild(row('Overall (mixed set)', d.summary, 'total'));
    $('score-table').hidden = false;
    var bs = d.by_source, own = bs['own-photo'] ? bs['own-photo'].n : 0, web = bs.web ? bs.web.n : 0;
    $('source-note').textContent = 'Of the ' + (own + web) + ' test photos, ' + own + ' are the owner\u2019s own photos and ' + web +
      ' are web images (sources not recorded); own photos are replacing the web images.';
    var note = d.summary.ocr.accNote || '';
    $('results-foot').textContent = '* Word accuracy is floored at 0 for each image before averaging. ' + note + '. Corner detection is only scored where the true corners were marked by hand.';
    $('results-foot').hidden = false;
    var rows = {}; d.rows.forEach(function (r) { rows[r.file] = r; });
    ['board-10', 'board-19'].forEach(function (id) {
      var r = rows[id + '.jpg'], el = document.querySelector('#case-' + id + ' .case-nums');
      if (el) el.textContent = r ? caseText(r) : 'Numbers not found in the results file.';
    });
  }).catch(function (e) {
    $('results-meta').textContent = 'Scores could not be loaded (' + e.message + '). Reload to try again.';
    document.querySelectorAll('.case-nums').forEach(function (el) { el.textContent = 'Numbers could not be loaded.'; });
  });
})();

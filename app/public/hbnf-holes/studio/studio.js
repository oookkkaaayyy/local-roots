(function () {
  'use strict';
  var bldCache0 = null, GEO = null, TI = {}, KEY = 'hbnf-studio-v2', MIN_N = 4, K = 6, PRIOR = { 3: -0.4, 4: 0.3 }, BPRIOR = 25, hist = [], histRel = [];
  var $ = function (id) { return document.getElementById(id); };
  var enc = null, H = {}, pool = [], seq = {}, dates = [];
  var st = { base: null, slots: [], sel: -1, view: 'route', pf: 'all', pop: null, it: 'swap', swn: 6, bt: 'sug', sort: 'fit', all: false, q: '', goal: 'easier', lock: {}, note: null, busy: null, tgt: null, mk: 'tree', cards: 0, prev: null, pgoal: null, hover: null, draft: [], bp: { pad: '', bsk: '', par: 3 }, cr: null, di: -1, bi: 0, qr: null, qview: 'play', qmode: 'build', qplace: null, qdraft: null, qwhich: null, qnn: '', qq: '', qbrowse: null, qdet: null, qTouchFrom: null };
  var baseGrade = null, PN = {}, CKEY = 'hbnf-studio-custom';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }
  function f(v, d) { return v === null || v === undefined || isNaN(v) ? '-' : Number(v).toFixed(d); }
  function sg(v, d) { if (v === null || v === undefined || isNaN(v)) { return '-'; } return (v > 0 ? '+' : '') + Number(v).toFixed(d); }
  function cl(v, inv) { if (!v) { return ''; } var good = inv ? v > 0 : v < 0; return good ? 'neg' : 'pos'; }
  function get(url, cb) {
    var x = new XMLHttpRequest();
    x.open('GET', url, true);
    x.onload = function () { if (x.status === 200) { try { cb(JSON.parse(x.responseText)); } catch (e) { cb(null); } } else { cb(null); } };
    x.onerror = function () { cb(null); };
    x.send();
  }
  var SB2 = 'https://phcpbvuqibyarpfrftgx.supabase.co/rest/v1/hbnf_studio_state', cloudT = null;
  function sb2(method, url, body, cb) {
    var x = new XMLHttpRequest();
    x.open(method, SB2 + url, true);
    x.setRequestHeader('apikey', 'sb_publishable_jc_iBS62kG9OeUNVJalpZQ_-BR9ikSC'); x.setRequestHeader('Content-Type', 'application/json');
    if (method === 'POST') { x.setRequestHeader('Prefer', 'resolution=merge-duplicates,return=minimal'); }
    x.onload = function () { cb(x.status >= 200 && x.status < 300 ? (x.responseText ? JSON.parse(x.responseText) : true) : null); };
    x.onerror = function () { cb(null); };
    x.send(body ? JSON.stringify(body) : null);
  }
  function cloudPush() {
    cloudT = null; cloudSync(true);
  }
  function cloudStatus(v) { st.cloud = v; var el = $('cloud'); if (el) { el.textContent = v === 'saved' ? 'Saved to cloud' : 'Offline, saved on this device'; } }
  function cloudWrite() {
    sb2('POST', '?on_conflict=id', { id: 'layout-builder', data: { base: st.base, slots: st.slots, lock: st.lock, draft: st.draft, customs: customs(), mg: MG, name: st.pt || '', ts: st.ts || Date.now() }, updated_at: new Date(st.ts || Date.now()).toISOString() }, function (r) { cloudStatus(r ? 'saved' : 'offline'); });
  }
  function cloudSoon() { if (cloudT) { clearTimeout(cloudT); } st.cloud = 'saving'; var el = $('cloud'); if (el) { el.textContent = 'Saving'; } cloudT = setTimeout(cloudPush, 1500); }
  function cloudPull() { if (!cloudT) { cloudSync(false); } }
  function cloudSync(writing) {
    sb2('GET', '?select=data,updated_at&id=eq.layout-builder', null, function (rows) {
      var d, i, c, have, ok = true, mgc, newer, differs;
      st.pulled = true;
      if (!rows) { st.cloud = 'offline'; renderSheet(); return; }
      if (!rows.length) { st.ts = st.ts || Date.now(); cloudWrite(); return; }
      d = rows[0].data || {};
      mgc = mergeMG(d.mg);
      newer = (d.ts || 0) > (st.ts || 0);
      differs = mgStr(MG) !== mgStr(normMG(d.mg));
      c = customs(); have = {}; for (i = 0; i < c.length; i++) { have[c[i].pad + '>' + c[i].bsk] = 1; }
      (d.customs || []).forEach(function (x) { if (!have[x.pad + '>' + x.bsk]) { c.push(x); mgc = true; } });
      try { localStorage.setItem(CKEY, JSON.stringify(c)); } catch (e) { /* storage unavailable */ }
      if (mgc) { storeMG(); }
      loadCustoms(); applyPins();
      if (newer) {
        if (d.slots && d.slots.length === 18) { for (i = 0; i < 18; i++) { if (!H[d.slots[i].id]) { ok = false; } } } else { ok = false; }
        if (ok) { st.slots = d.slots; st.base = d.base; st.lock = d.lock || {}; baseGrade = grade(st.slots); hist = []; }
        st.draft = (d.draft || []).map(function (x) { return x && H[x.id] ? x : null; });
        st.ts = d.ts; st.pt = d.name || ''; save2Local();
      }
      if ((d.ts || 0) < (st.ts || 0) || differs) { cloudWrite(); } else { st.cloud = 'saved'; }
      if (newer || mgc) { renderAll(); } else if (!writing) { renderSheet(); }
    });
  }
  function save2Local() { try { localStorage.setItem(KEY, JSON.stringify({ base: st.base, slots: st.slots, lock: st.lock, draft: st.draft, ts: st.ts, name: st.pt || '' })); } catch (e) { /* storage unavailable */ } }
  function save() { st.ts = Date.now(); save2Local(); if (st.pulled) { cloudSoon(); } }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && d.slots && d.slots.length === 18) {
        for (var i = 0; i < 18; i++) { if (!H[d.slots[i].id]) { return null; } }
        return d;
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function prep() {
    var i, j, h, s, o;
    for (i = 0; i < enc.holes.length; i++) {
      h = enc.holes[i]; s = h.stats || {};
      H[h.hole_id] = { id: h.hole_id, label: h.label, par: h.par || 3, pad: h.pad_id, bsk: h.basket_id, n: s.team_holes || 0,
        avg: s.avg_strokes, rel: s.avg_rel_par, bird: s.birdie_pct, bog: (s.bogey_pct || 0) + (s.double_plus_pct || 0), occ: h.occurrences || [] };
      for (j = 0; j < H[h.hole_id].occ.length; j++) {
        o = H[h.hole_id].occ[j];
        (seq[o.event_date] = seq[o.event_date] || [])[o.layout_hole - 1] = { id: h.hole_id, par: o.par };
      }
    }
    for (var d in seq) {
      if (seq.hasOwnProperty(d)) {
        var ok = seq[d].length === 18;
        for (j = 0; ok && j < 18; j++) { if (!seq[d][j]) { ok = false; } }
        if (ok) { dates.push(d); }
      }
    }
    var mi = enc.merged_ids || {}, mk;
    for (mk in mi) { if (mi.hasOwnProperty(mk) && H[mi[mk]] && !H[mk]) { H[mk] = H[mi[mk]]; } }
    dates.sort().reverse();
    var sr = { 3: [0, 0], 4: [0, 0] }, sb = [0, 0];
    for (i = 0; i < enc.holes.length; i++) {
      h = H[enc.holes[i].hole_id];
      if (h.n >= MIN_N && h.avg !== undefined && h.avg !== null) {
        var pp = h.par >= 4 ? 4 : 3; sr[pp][0] += (h.avg - h.par) * h.n; sr[pp][1] += h.n; sb[0] += (h.bird || 0) * h.n; sb[1] += h.n;
      }
    }
    if (sr[3][1]) { PRIOR[3] = sr[3][0] / sr[3][1]; } if (sr[4][1]) { PRIOR[4] = sr[4][0] / sr[4][1]; } if (sb[1]) { BPRIOR = sb[0] / sb[1]; }
    for (i = 0; i < enc.holes.length; i++) {
      h = H[enc.holes[i].hole_id];
      if (h.id.indexOf('unresolved') < 0 && h.id.indexOf('temp') < 0) { pool.push(h); }
    }
  }
  function tested(h) { return h.n >= MIN_N; }
  function exp(h, par) {
    var n = h.n || 0, pr = h.geo && h.geo.pred && h.geo.par === par ? h.geo.pred : par + (PRIOR[par] !== undefined ? PRIOR[par] : PRIOR[4]);
    return n && h.avg !== null && h.avg !== undefined ? (n * h.avg + K * pr) / (n + K) : pr;
  }
  function bird(h) { var n = h.n || 0; return n ? (n * (h.bird || 0) + K * BPRIOR) / (n + K) : BPRIOR; }
  function dupBsk(slots) { var m = {}, d = 0, i; for (i = 0; i < slots.length; i++) { var b = canon(H[slots[i].id].bsk); if (m[b] !== undefined && i - m[b] < 4) { d++; } m[b] = i; } return d; }
  function ll(k) { var n = GEO.nodes[k], la = n[0] * Math.PI / 180; return [n[1] * 111320 * Math.cos(33.698 * Math.PI / 180), n[0] * 111320]; }
  function walk(a, b) {
    if (!GEO || !a || !b) { return 0; }
    var p = ll(a), q = ll(b), v = Math.sqrt(Math.pow(p[0] - q[0], 2) + Math.pow(p[1] - q[1], 2)) * 1.2 / 65, i = TI[a], j = TI[b], m = i === undefined || j === undefined ? null : GEO.t[i][j];
    return m !== null && m !== undefined && m < v ? m : v;
  }
  function segX(p, q, r, s) {
    function o(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0;
  }
  function pd(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
    return Math.sqrt(Math.pow(p[0] - a[0] - t * dx, 2) + Math.pow(p[1] - a[1] - t * dy, 2));
  }
  function geoStats(slots) {
    var r = { walk: 0, leg: 0, ft: 0, cross: 0, hit: {}, legs: [] }, i, j, gi, gj, w, pi, qi, pj, qj;
    if (!GEO) { return r; }
    for (i = 0; i < slots.length; i++) {
      gi = H[slots[i].id].geo; r.legs.push(0);
      if (!gi) { continue; }
      r.ft += gi.d * 3.28084;
      w = i === 0 ? walk(GEO.park, gi.p) : (H[slots[i - 1].id].geo ? walk(H[slots[i - 1].id].geo.b, gi.p) : 0);
      r.legs[i] = w; r.walk += w; if (w > r.leg) { r.leg = w; }
    }
    for (i = 0; i < slots.length; i++) {
      gi = H[slots[i].id].geo; if (!gi) { continue; }
      pi = ll(gi.p); qi = ll(gi.b);
      for (j = i + 1; j < slots.length && j <= i + 2; j++) {
        gj = H[slots[j].id].geo; if (!gj || gj.b === gi.b || gj.p === gi.p || (j === i + 1 && gj.p === gi.b)) { continue; }
        pj = ll(gj.p); qj = ll(gj.b);
        if (segX(pi, qi, pj, qj)) {
          r.cross++; (r.hit[i] = r.hit[i] || []).push(j + 1); (r.hit[j] = r.hit[j] || []).push(i + 1);
        }
      }
    }
    return r;
  }
  function grade(slots) {
    var g = { exp: 0, par: 0, bird: 0, front: 0, back: 0, hard: 0, untested: 0, par4: 0, rels: [] }, i, h, r;
    for (i = 0; i < slots.length; i++) {
      h = H[slots[i].id]; r = exp(h, slots[i].par) - slots[i].par;
      g.exp += exp(h, slots[i].par); g.par += slots[i].par; g.rels.push(r);
      if (i < 9) { g.front += r; } else { g.back += r; }
      g.bird += bird(h) / 100; if (tested(h)) { if (h.bog >= 15) { g.hard++; } } else { g.untested++; }
      if (slots[i].par >= 4) { g.par4++; }
    }
    g.rel = g.exp - g.par; g.dup = dupBsk(slots);
    var gs = geoStats(slots); g.walk = gs.walk; g.leg = gs.leg; g.ft = gs.ft; g.cross = gs.cross; g.hit = gs.hit; g.legs = gs.legs;
    var m = g.rels.reduce(function (a, b) { return a + b; }, 0) / g.rels.length;
    g.sd = Math.sqrt(g.rels.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / g.rels.length);
    return g;
  }
  var GOALS = [['easier', 'Easier', 'Lowest expected score'], ['harder', 'Harder', 'Highest expected score'], ['birdies', 'More birdies', 'Most birdie chances'], ['faster', 'Faster rounds', 'Fewest strokes, shortest holes'], ['balance', 'Even difficulty', 'Front and back nine matched'], ['walk', 'Less walking', 'Shortest total walk'], ['safe', 'No overlaps', 'Fewest crossing fairways']];
  function guideText(id, par) {
    var h = H[id]; if (composed(h)) { return pairName(h) + (par !== 3 ? ' (par ' + par + ')' : ''); }
    var t = h.occ.length ? h.occ[h.occ.length - 1].source_text : h.label;
    t = t.replace(/→/g, 'to').replace(/★/g, '').replace(/\(par[^)]*\)/ig, '').replace(/\s+/g, ' ').trim();
    return par !== 3 ? t + ' (par ' + par + ')' : t;
  }
  var ordCache = null;
  function bestOrder() {
    var n = 18, base = st.slots, gs = [], i, j, k, c, b, bc = 1e9, best = null, it, perm, imp, cost;
    for (i = 0; i < n; i++) { gs.push(H[base[i].id].geo); if (!gs[i]) { return null; } }
    var S = [], C = [], K = [];
    for (i = 0; i < n; i++) { S.push(legCost(walk(GEO.park, gs[i].p))); C.push([]); K.push([]); for (j = 0; j < n; j++) { C[i].push(i === j ? 0 : walk(gs[i].b, gs[j].p)); K[i].push(sect(H[base[i].id]) === sect(H[base[j].id]) ? 0 : 0.7); } }
    function tot(p) { var t = S[p[0]] + legCost(walk(gs[p[n - 1]].b, GEO.park)), q; for (q = 1; q < n; q++) { t += legCost(C[p[q - 1]][p[q]]) + K[p[q - 1]][p[q]]; } return t; }
    var seed = 7; function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    for (it = 0; it < 60; it++) {
      perm = []; for (i = 0; i < n; i++) { perm.push(i); }
      if (it > 0) { for (i = n - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); c = perm[i]; perm[i] = perm[j]; perm[j] = c; } }
      cost = tot(perm); imp = true;
      while (imp) {
        imp = false;
        for (i = 0; i < n; i++) {
          for (j = 0; j < n; j++) {
            if (i === j) { continue; }
            var t = perm.slice(); c = t.splice(i, 1)[0]; t.splice(j, 0, c); b = tot(t);
            if (b < cost - 1e-6) { perm = t; cost = b; imp = true; }
          }
        }
        for (i = 0; i < n - 1; i++) { for (j = i + 1; j < n; j++) { var u = perm.slice(i, j + 1).reverse(), t2 = perm.slice(0, i).concat(u, perm.slice(j + 1)); b = tot(t2); if (b < cost - 1e-6) { perm = t2; cost = b; imp = true; } } }
      }
      if (cost < bc) { bc = cost; best = perm; }
    }
    return { perm: best, cost: bc };
  }
  /* ---- Routing: short basket-to-pad walks, one section of the course at a time ---- */
  var GAP = 4, LEG = 0.8, SECT = [[-40, 10], [-155, 35], [-215, -90], [-65, -100]], XC = {};
  /* Positions 2 to 5 are down the hill (unsafe in the dark): never suggested, always selectable. Basket 5 is in use. */
  function isNormal(h) { var m = /^(\d+) (main|short) to Basket (\d+)$/.exec(short(h.id)); return !!m && m[1] === m[3] && short(h.id) !== '9 short to Basket 9'; }
  function avoid(h) { return isNormal(h) || /^pad:[a-z]+-[2-5]$/.test(canon(h.pad)) || /^pad:[a-z]+-[2-5]$/.test(h.pad) || /^bsk:[2-4](-tall)?$/.test(canon(h.bsk)) || /^bsk:[2-4](-tall)?$/.test(h.bsk); }
  function sect(h) {
    var o = ll(GEO.park), p = ll(h.geo.p), q = ll(h.geo.b), x = (p[0] + q[0]) / 2 - o[0], y = (p[1] + q[1]) / 2 - o[1], i, d, best = 0, bd = 1e12;
    for (i = 0; i < SECT.length; i++) { d = Math.pow(x - SECT[i][0], 2) + Math.pow(y - SECT[i][1], 2); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  function crosses(a, b) { var k = a.geo.p + a.geo.b + '>' + b.geo.p + b.geo.b; if (XC[k] === undefined) { XC[k] = geoStats([{ id: a.id }, { id: b.id }]).cross; } return XC[k]; }
  function legCost(w) { return w + 4 * Math.max(0, w - LEG); }
  function revisits(slots) {
    var seen = {}, last = -1, n = 0, i, h, z;
    for (i = 0; i < slots.length; i++) {
      h = slots[i] && H[slots[i].id]; if (!h || !h.geo) { continue; }
      z = sect(h); if (z !== last) { if (seen[z] && !(z === 0 && i >= 15)) { n++; } seen[z] = 1; last = z; }
    }
    return n;
  }
  /* Holes from the last round or two rank lower, unless they are staples played in most rounds. */
  var ER = {}, NORM = null, EXEMPT = { '1 main to Practice 3': 1, 'Path by 16 to Practice 1': 1, '10 short to Basket 7': 1 };
  function segD(p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1); t = Math.max(0, Math.min(1, t)); return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]); }
  function earlyRisk(p) {
    if (ER[p.id]) { return ER[p.id]; }
    var r = { park: false, lat: 0 }, a, b, pk, k, h, c, d, n = 0;
    if (p.geo && GEO) {
      a = ll(p.geo.p); b = ll(p.geo.b); pk = ll(GEO.park);
      if (!EXEMPT[short(p.id)] && Math.hypot(a[0] - pk[0], a[1] - pk[1]) > 25 && segD(pk, a, b) <= 40) { r.park = true; }
      if (!NORM) { NORM = []; for (k in H) { h = H[k]; if (h.geo && /^(\d+) (main|short) to Basket (\d+)$/.test(short(k)) && RegExp.$1 === RegExp.$3) { NORM.push(h); } } }
      for (k = 0; k < NORM.length; k++) { h = NORM[k]; if (h.geo.p === p.geo.p || h.geo.b === p.geo.b || h.geo.p === p.geo.b || h.geo.b === p.geo.p) { continue; } c = ll(h.geo.p); d = ll(h.geo.b); if (segX(a, b, c, d)) { n++; } }
      if (Math.hypot(a[0] - pk[0], a[1] - pk[1]) <= 25) { n = 0; }
      r.lat = n;
    }
    ER[p.id] = r; return r;
  }
  function earlyCost(p, i) { if (i > 4) { return 0; } var e = earlyRisk(p), w = i < 4 ? 1 : 0.4; return w * ((e.park ? 30 : 0) + (e.lat >= 2 ? 10 * e.lat : 0)); }
  function stale(p) { var u = USE[p.id]; if (!u || !dates.length || u.n / dates.length >= 0.6) { return 0; } return u.last === 0 ? 9 : u.last === 1 ? 2 : 0; }
  /* How a hole sits in position i, judged against what comes before and after it. */
  function fit(p, i, slots) {
    var r = { i: 0, o: 0, x: 0, c: 0, ok: true }, j, h, from = null, to = null, cur = slots[i] && H[slots[i].id], ci = 0, co = 0, tr = slots.slice();
    if (!p.geo || !GEO) { r.c = 1e6; r.ok = false; return r; }
    if (i === 0) { from = GEO.park; } else { for (j = i - 1; j >= 0; j--) { h = slots[j] && H[slots[j].id]; if (h && h.geo) { from = h.geo.b; break; } } if (!from) { from = null; } }
    if (i === 17) { to = GEO.park; } else { h = slots[i + 1] && H[slots[i + 1].id]; if (h && h.geo) { to = h.geo.p; } }
    r.i = from ? walk(from, p.geo.p) : 0; r.o = to ? walk(p.geo.b, to) : 0; r.out = !!to;
    if (cur && cur.geo) { ci = from ? walk(from, cur.geo.p) : 0; co = to ? walk(cur.geo.b, to) : 0; }
    r.ok = r.i <= Math.max(1.2, ci) && r.o <= Math.max(1.2, co);
    for (j = Math.max(0, i - 2); j <= Math.min(17, i + 2); j++) { h = j !== i && slots[j] && H[slots[j].id]; if (h && h.geo) { r.x += j < i ? crosses(h, p) : crosses(p, h); } }
    tr[i] = { id: p.id, par: p.par };
    r.c = legCost(r.i) + legCost(r.o) + 2.5 * revisits(tr) + 1.2 * r.x + (tested(p) ? 0 : 0.8) + stale(p) + earlyCost(p, i);
    return r;
  }
  function goalCost(goal, p, mean) {
    var rel = exp(p, p.par) - p.par;
    if (goal === 'easier') { return 3 * rel; }
    if (goal === 'harder') { return -3 * rel; }
    if (goal === 'birdies') { return -3 * bird(p); }
    if (goal === 'faster') { return 1.5 * (exp(p, p.par) + 0.5 * (p.par >= 4 ? 1 : 0)) + p.geo.d / 150; }
    if (goal === 'balance') { return 7 * Math.abs(rel - mean); }
    return 0;
  }
  function buildLayout(goal) {
    if (!GEO) { return null; }
    var cand = pool.filter(function (p) { return p.geo && p.par && p.n >= 8 && !p.syn && !isRet(p) && !isDup(p) && !avoid(p) && p.id.indexOf('unresolved') < 0 && p.id.indexOf('temp') < 0; });
    var mean = 0, k, tries = [[1.1, 1], [1.4, 1], [1.4, 2], [1.8, 2], [2.6, 2], [99, 3]], t, res;
    for (k = 0; k < cand.length; k++) { mean += (exp(cand[k], cand[k].par) - cand[k].par) / cand.length; }
    for (t = 0; t < tries.length; t++) { res = route(goal, cand, mean, tries[t][0], tries[t][1]); if (res) { return res; } }
    return null;
  }
  function route(goal, cand, mean, cap, padMax) {
    var WIDTH = 260, beam = [{ s: [], b: {}, p: {}, u: {}, c: 0, z: -1, seen: 0, par4: 0, f: 0, nb: 0 }], i, j, k, s, p, next, locked, lockB = {}, lockI = {}, leg, home, z, c, back, x, pad, bsk, per, out, h, nb, w;
    for (i = 0; i < 18; i++) { if (st.lock[i] && st.slots[i]) { h = H[st.slots[i].id]; (lockB[canon(h.bsk)] = lockB[canon(h.bsk)] || []).push(i); lockI[h.id] = i; } }
    for (i = 0; i < 18; i++) {
      locked = st.lock[i] && st.slots[i] ? H[st.slots[i].id] : null; next = [];
      nb = i < 17 && st.lock[i + 1] && st.slots[i + 1] ? H[st.slots[i + 1].id] : null;
      for (j = 0; j < beam.length; j++) {
        s = beam[j];
        for (k = 0; k < (locked ? 1 : cand.length); k++) {
          p = locked || cand[k]; pad = canon(p.pad); bsk = canon(p.bsk);
          if (!locked && (s.u[p.id] || (s.b[bsk] !== undefined && i - s.b[bsk] < GAP) || (lockB[bsk] && lockB[bsk].some(function (q) { return Math.abs(q - i) < GAP; })) || lockI[p.id] !== undefined || (s.p[pad] || 0) >= padMax)) { continue; }
          leg = 0; c = 0; z = s.z; x = 0; back = 0;
          if (p.geo) {
            h = i ? H[s.s[i - 1].id] : null;
            leg = i === 0 ? walk(GEO.park, p.geo.p) : (h.geo ? walk(h.geo.b, p.geo.p) : 0);
            if (!locked && leg > (i === 0 ? Math.max(cap, 1.5) : cap)) { continue; }
            if (!locked && nb && nb.geo && walk(p.geo.b, nb.geo.p) > cap) { continue; }
            home = walk(p.geo.b, GEO.park);
            if (!locked && i === 17 && home > Math.max(cap, 1.5)) { continue; }
            z = sect(p); if (z !== s.z && (s.seen & (1 << z)) && !(z === 0 && i >= 15)) { back = 1; }
            if (back && !locked && s.nb >= (cap < 99 ? 1 : 18)) { continue; }
            for (w = Math.max(0, i - 2); w < i; w++) { h = H[s.s[w].id]; if (h.geo) { x += crosses(h, p); } }
            c = legCost(leg) * (goal === 'walk' ? 6 : 1) + 8 * back + x * (goal === 'safe' ? 12 : goal === 'walk' ? 0.4 : 1.8) + (z !== s.z ? 1.2 : 0) + (locked ? 0 : earlyCost(p, i));
            if (i >= 15) { c += home * (i - 14) * 0.5; }
          }
          c += goalCost(goal, p.geo ? p : { geo: { d: 0 }, par: p.par, n: p.n, avg: p.avg }, mean) + (tested(p) ? 0 : 1.5) + stale(p) + (s.p[pad] ? 2 : 0) + (p.par >= 4 && s.par4 >= 3 ? 1.5 : 0);
          per = exp(p, st.lock[i] ? st.slots[i].par : p.par) - (st.lock[i] ? st.slots[i].par : p.par);
          out = s.c + c;
          if (goal === 'balance' && i === 17) { out += 4 * Math.abs(s.f - (s.r + per - s.f)); }
          next.push({ from: s, p: p, c: out, z: z, per: per, nb: s.nb + back });
        }
      }
      if (!next.length) { return null; }
      next.sort(function (a, b) { return a.c - b.c; });
      beam = []; var count = {};
      for (j = 0; j < next.length && beam.length < WIDTH; j++) {
        x = next[j]; s = x.from; p = x.p; k = p.id + '|' + x.z + '|' + x.nb;
        count[k] = (count[k] || 0) + 1; if (count[k] > 12) { continue; }
        var o = { s: s.s.concat([{ id: p.id, par: locked ? st.slots[i].par : p.par }]), b: Object.create(s.b), p: Object.create(s.p), u: Object.create(s.u), c: x.c, z: x.z, seen: s.seen | (x.z >= 0 ? 1 << x.z : 0), par4: s.par4 + (p.par >= 4 ? 1 : 0), r: (s.r || 0) + x.per, f: i < 9 ? (s.f || 0) + x.per : s.f, nb: x.nb };
        o.b[canon(p.bsk)] = i; o.p[canon(p.pad)] = (s.p[canon(p.pad)] || 0) + 1; o.u[p.id] = 1; beam.push(o);
      }
    }
    return beam[0].s;
  }
  var RP = null, PST = {}, POS = null, RD = {}, SUM = {}, USE = {}, pins = {}, marks = [], me = null, watchId = null, SB = 'https://phcpbvuqibyarpfrftgx.supabase.co/rest/v1/hbnf_studio_pins', SK = 'sb_publishable_jc_iBS62kG9OeUNVJalpZQ_-BR9ikSC', PKEY = 'hbnf-pins-v1';
  var map = null, L = window.L, layers = { all: null, route: null, ghost: null, hov: null, pins: null, marks: null, me: null, tgt: null, xs: null, qref: null }, MAPOK = false;
  function short(id) { return composed(H[id]) ? pairName(H[id]) : nf(H[id].label.replace(/\s*\(.*\)\s*$/, '')); }
  function ftOf(p) { return p.geo ? (p.geo.pf === 'a' || p.geo.bf === 'a' ? 'approx ' : '') + Math.round(p.geo.d * 3.28084 / 5) * 5 : '-'; }
  function rank(rel) { var r = 1, i; for (i = 0; i < histRel.length; i++) { if (histRel[i] < rel) { r++; } } return r; }
  function snap() { hist.push(JSON.stringify(st.slots)); if (hist.length > 50) { hist.shift(); } st.note = null; }
  function undo() { if (hist.length) { st.slots = JSON.parse(hist.pop()); st.note = null; save(); renderAll(); } }
  function dupOf(i) { var id = st.slots[i].id, j; for (j = 0; j < 18; j++) { if (j !== i && st.slots[j].id === id) { return j; } } return -1; }
  function dupTag(i) { var j = dupOf(i); return j < 0 ? '' : '<span class="dupw">Same as hole ' + (j + 1) + '</span> '; }
  function inLayout(id, except) { for (var i = 0; i < 18; i++) { if (i !== except && st.slots[i].id === id) { return true; } } return false; }
  function loadBase(d) { st.base = d; st.slots = seq[d].map(function (s) { return { id: s.id, par: s.par }; }); baseGrade = grade(st.slots); st.sel = -1; st.view = 'route'; st.pop = null; st.prev = null; st.lock = {}; st.note = null; hist = []; save(); }
  function ll2(k) { var n = GEO.nodes[k]; return [n[0], n[1]]; }
  function relColor(r, ok) { return window.HoleMap.relColor(r, ok); }
  function holeRel(s) { var h = H[s.id]; return exp(h, s.par) - s.par; }
  function setCollapsed(c) { document.body.setAttribute('data-sheet', c ? 'min' : 'open'); if (map) { setTimeout(function () { map.invalidateSize(); }, 60); } }
  function rpRec(d, k) { var r = RP && RP.rounds && RP.rounds[d]; return r ? r[String(k + 1)] || null : null; }
  function rpKey(d, k) { var r = rpRec(d, k), hd, key; if (!r || !r.pid || !POS || !POS.holes[r.hn - 1]) { return null; } key = POS.holes[r.hn - 1].udisc + '|' + r.pid; return GEO && GEO.nodes[key] ? key : null; }
  function pgeo(sl) { var g = sl && H[sl.id] ? H[sl.id].geo : null; if (g && sl.bk && GEO.nodes[sl.bk] && sl.bk !== g.b) { g = { p: g.p, b: sl.bk, pf: g.pf, bf: 'v', n: g.n, par: g.par, d: g.d, pred: g.pred, up: g.up }; } return g; }
  function drawAlts() {
    var i, h, hd, k, q, m;
    if (!GEO || !GEO.alts) { return; }
    for (i = 1; i <= 18; i++) {
      (GEO.alts[String(i)] || []).forEach(function (key) {
        var n = GEO.nodes[key], tg = POS && POS.holes[i - 1].targets.filter(function (t) { return POS.holes[i - 1].udisc + '|' + t.id === key; })[0], lt = tg ? tg.letter : '';
        if (!n) { return; }
        L.marker([n[0], n[1]], { icon: L.divIcon({ className: 'pin alt', html: '<span>' + esc(String(i) + lt.replace(/^New.*/, '+')) + '</span>', iconSize: [26, 26], iconAnchor: [13, 13] }), keyboard: false, interactive: false, zIndexOffset: -600 }).addTo(layers.pins);
      });
    }
  }
  function drawLayout(group, slots, o) {
    var i, h, p, b, cg = geoStats(slots), pts = [], prevB = GEO.park;
    group.clearLayers();
    if (!o.ghost) {
      var a1, b1, c1, d1, j1, gj1, ii, jj;
      for (ii = 0; ii < slots.length; ii++) {
        a1 = pgeo(slots[ii]); if (!a1) { continue; }
        for (jj = ii + 1; jj < slots.length && jj <= ii + 2; jj++) {
          gj1 = pgeo(slots[jj]); if (!gj1 || gj1.b === a1.b || gj1.p === a1.p) { continue; }
          b1 = ll(a1.p); c1 = ll(a1.b); d1 = ll(gj1.p); var e1 = ll(gj1.b);
          if ((o.ghost || st.sel < 0 || st.sel === ii || st.sel === jj) && segX(b1, c1, d1, e1)) {
            var den = (c1[0] - b1[0]) * (e1[1] - d1[1]) - (c1[1] - b1[1]) * (e1[0] - d1[0]), tt = ((d1[0] - b1[0]) * (e1[1] - d1[1]) - (d1[1] - b1[1]) * (e1[0] - d1[0])) / den, px = b1[0] + tt * (c1[0] - b1[0]), py = b1[1] + tt * (c1[1] - b1[1]);
            L.marker([py / 111320, px / (111320 * Math.cos(33.698 * Math.PI / 180))], { icon: L.divIcon({ className: 'pin mk xo', html: '<span>X</span>', iconSize: [16, 16], iconAnchor: [8, 8] }), interactive: false, keyboard: false }).addTo(group);
          }
        }
      }
    }
    var grp = {}, gi = {};
    var G = []; for (i = 0; i < slots.length; i++) { h = H[slots[i].id]; G[i] = pgeo(slots[i]); if (G[i]) { grp[G[i].p] = (grp[G[i].p] || 0) + 1; gi[i] = grp[G[i].p] - 1; } }
    for (i = 0; i < slots.length; i++) {
      h = H[slots[i].id]; if (!G[i]) { continue; }
      p = ll2(G[i].p); b = ll2(G[i].b);
      var col = o.ghost ? '#c9b4f0' : relColor(holeRel(slots[i]), tested(h)), sel = !o.ghost && i === st.sel, dim = !o.ghost && st.sel >= 0 && st.sel < slots.length && !sel;
      if (sel) { L.polyline([ll2(prevB), p], { color: '#f4e9d6', weight: 2, opacity: 0.85, dashArray: '2 6', interactive: false }).addTo(group); }
      var gn = grp[G[i].p], fa = 2 * Math.PI * gi[i] / gn - Math.PI / 2, fx = gn > 1 && !sel ? Math.round(Math.cos(fa) * (gn > 3 ? 26 : 19)) : 0, fy = gn > 1 && !sel ? Math.round(Math.sin(fa) * (gn > 3 ? 26 : 19)) : 0;
      /* shared hole drawing; editing is the layer added here (select, drag pad and basket) */
      (function (k, hh, isSel) {
        var nearTrees = isSel && hh.geo ? marks.filter(function (mm) { return mm.kind === 'tree' && pd(mxy([mm.lat, mm.lon]), ll(hh.geo.p), ll(hh.geo.b)) < 12; }).map(function (mm) { return [mm.lat, mm.lon]; }) : null;
        var m = window.HoleMap.hole(group, { p: p, b: b, col: col, n: o.nums ? o.nums[k] : k + 1, ft: hh.geo ? ftOf(hh).replace('approx ', '~') : '' }, {
          sel: isSel, dim: dim, ghost: o.ghost, dx: fx, dy: fy, hit: st.view !== 'pins', on: o.ghost ? null : function () { pick(k); },
          dragPad: isSel ? function (la, lo) { movePoint(hh.pad, la, lo); } : null,
          dragCup: isSel ? function (la, lo) { movePoint(hh.bsk, la, lo); } : null,
          curveTrees: nearTrees
        });
        if (isSel) { m.pad.bindTooltip('Drag to move pad', { direction: 'top', offset: [0, -14] }); m.cup.bindTooltip('Drag to move basket', { direction: 'top', offset: [0, -14] }); }
      })(i, h, sel);
      prevB = G[i].b;
    }
  }
  function drawMap() {
    if (!map) { return; }
    if (st.view === 'build') { var bc = dc(-1, -1, null); drawLayout(layers.route, bc.s, { nums: bc.ix }); } else if (st.view === 'quick') { layers.route.clearLayers(); } else { drawLayout(layers.route, st.view === 'hist' && st.hd ? [] : st.slots, {}); }
    layers.ghost.clearLayers();
    if (st.prev) { drawLayout(layers.ghost, st.prev, { ghost: true }); }
    layers.hov.clearLayers();
    if (st.hover && (st.sel >= 0 || st.view === 'build') && H[st.hover] && H[st.hover].geo) {
      var g = H[st.hover].geo;
      L.polyline([ll2(g.p), ll2(g.b)], { color: '#c9b4f0', weight: 7, opacity: 0.95, dashArray: '8 6', interactive: false }).addTo(layers.hov);
      L.circleMarker(ll2(g.p), { radius: 7, color: '#c9b4f0', weight: 3, fillColor: '#1d1812', fillOpacity: 1, interactive: false }).addTo(layers.hov);
    }
    if (st.view === 'build' && st.bp.pad && st.bp.bsk && H['H:' + st.bp.pad + '>' + st.bp.bsk] && H['H:' + st.bp.pad + '>' + st.bp.bsk].geo) {
      var pg = H['H:' + st.bp.pad + '>' + st.bp.bsk].geo;
      L.polyline([ll2(pg.p), ll2(pg.b)], { color: '#c9b4f0', weight: 7, opacity: 0.95, dashArray: '8 6', interactive: false }).addTo(layers.hov);
      L.circleMarker(ll2(pg.p), { radius: 7, color: '#c9b4f0', weight: 3, fillColor: '#1d1812', fillOpacity: 1, interactive: false }).addTo(layers.hov);
    }
    var fit = st.view !== 'build' && st.sel >= 0 && H[st.slots[st.sel].id].geo ? [ll2(H[st.slots[st.sel].id].geo.p), ll2(H[st.slots[st.sel].id].geo.b)] : null;
    if (st.fit) { st.fit = false; var pts = [], i, fs = st.view === 'build' ? dc(-1, -1, null).s : st.slots; for (i = 0; i < fs.length; i++) { if (H[fs[i].id].geo) { pts.push(ll2(H[fs[i].id].geo.p), ll2(H[fs[i].id].geo.b)); } } if (st.view === 'build' && !pts.length) { var kk, bk = []; for (kk in GEO.nodes) { if (GEO.nodes.hasOwnProperty(kk) && kk.indexOf('pin:') !== 0) { bk.push(ll2(kk)); } } pts = bk; } if (pts.length) { map.invalidateSize(); map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [40, 40], paddingBottomRight: [40, 78], animate: false }); } }
    else if (st.view !== 'build' && fit && st.focus) { st.focus = false; map.invalidateSize(); map.fitBounds(L.latLngBounds(fit), { padding: [90, 90], maxZoom: 18, animate: false }); }
  }
  function initMap() {
    if (!L || !GEO) { return; }
    map = window.HoleMap.base('map', { zoomControl: true, attributionControl: true }); attachMapX();
    layers.all = L.layerGroup().addTo(map); layers.route = L.layerGroup().addTo(map); layers.ghost = L.layerGroup().addTo(map); layers.hov = L.layerGroup().addTo(map); layers.xs = L.layerGroup().addTo(map); layers.pins = L.layerGroup().addTo(map); layers.marks = L.layerGroup().addTo(map); layers.tgt = L.layerGroup().addTo(map); layers.me = L.layerGroup().addTo(map); layers.qref = L.layerGroup().addTo(map);
    var k, kp = []; for (k in GEO.nodes) { if (GEO.nodes.hasOwnProperty(k)) { kp.push(ll2(k)); } }
    map.fitBounds(L.latLngBounds(kp), { padding: [20, 20], animate: false });
    var p = GEO.park && GEO.nodes[GEO.park] ? ll2(GEO.park) : null;
    if (p) { L.marker(p, { icon: L.divIcon({ className: 'pin park', html: '<span>P</span>', iconSize: [28, 28], iconAnchor: [14, 14] }), interactive: false, keyboard: false }).addTo(map); }
    map.on('click', function (e) {
      if (st.view === 'quick') { if (st.qplace === 'map' && st.qdraft != null) { qPlaceAt(e.latlng.lat, e.latlng.lng, st.qwhich); } return; }
      if (st.view !== 'pins' || st.tgt) { return; } if (st.pf === 'marks') { placeAt(e.latlng.lat, e.latlng.lng); } else if (st.pf === 'new') { if (!st.nn) { return; } placeAt(e.latlng.lat, e.latlng.lng); }
    });
    map.on('contextmenu', function (e) {
      if (st.view === 'quick' && st.qdraft != null && st.qr && st.qr.holes[st.qdraft] && (!st.qr.holes[st.qdraft].tee || !st.qr.holes[st.qdraft].bsk)) { qPlaceAt(e.latlng.lat, e.latlng.lng, st.qwhich); }
    });
    MAPOK = true; st.fit = true;
  }
  function dist2(u, v) { return Math.sqrt(Math.pow(u[0] - v[0], 2) + Math.pow(u[1] - v[1], 2)); }
  function drawAll() {
    if (!map) { return; }
    layers.all.clearLayers();
    if (st.view === 'build') {
      var lk0 = ll(prevKey(st.bi)), bi, bp2, ub0 = usedB(), used0 = {}, dd0 = D(); for (bi = 0; bi < 18; bi++) { if (dd0[bi] && bi !== st.bi) { used0[dd0[bi].id] = 1; } }
      for (bi = 0; bi < pool.length; bi++) {
        bp2 = pool[bi]; if (!bp2.geo || used0[bp2.id] || ub0[canon(bp2.bsk)] || isRet(bp2) || bp2.syn || dist2(ll(bp2.geo.p), lk0) > 120) { continue; }
        (function (pp) { var ln2 = L.polyline([ll2(pp.geo.p), ll2(pp.geo.b)], { color: '#d9cebb', weight: 3, opacity: 0.4 }).addTo(layers.all); ln2.bindTooltip(short(pp.id) + ' (set as hole ' + (st.bi + 1) + ')', { sticky: true }); ln2.on('mouseover', function () { st.hover = pp.id; drawMap(); }).on('mouseout', function () { st.hover = null; drawMap(); }).on('click', function () { addDraft(pp.id, pp.par); }); })(bp2);
      }
      return;
    }
    if (!(st.view === 'route' && st.sel >= 0)) { return; }
    var i, p, g, c = st.sel >= 0 && H[st.slots[st.sel].id].geo ? H[st.slots[st.sel].id].geo : null, a, d, cand = [];
    a = c ? [ll(c.p), ll(c.b)] : null;
    for (i = 0; i < pool.length; i++) {
      p = pool[i]; g = p.geo; if (!g || isRet(p) || inLayout(p.id, st.sel) || p.n < MIN_N) { continue; }
      d = a ? Math.min(dist2(ll(g.p), a[0]), dist2(ll(g.p), a[1]), dist2(ll(g.b), a[0]), dist2(ll(g.b), a[1])) : 0;
      if (d > 120) { continue; } cand.push({ p: p, d: d });
    }
    cand.sort(function (x, y) { return x.d - y.d; });
    cand.slice(0, 12).forEach(function (o) {
      var pp = o.p, pts = [ll2(pp.geo.p), ll2(pp.geo.b)];
      L.polyline(pts, { color: '#d9cebb', weight: 2, opacity: 0.4, interactive: false }).addTo(layers.all);
      var hit = L.polyline(pts, { color: '#d9cebb', weight: 18, opacity: 0, bubblingMouseEvents: false }).addTo(layers.all);
      hit.on('click', function () { swPreview(pp.id); });
    });
  }

  function mxy(a) { return [a[1] * 111320 * Math.cos(33.698 * Math.PI / 180), a[0] * 111320]; }
  function mdist(a, b) { var u = mxy(a), v = mxy(b); return Math.sqrt(Math.pow(u[0] - v[0], 2) + Math.pow(u[1] - v[1], 2)); }
  function nf(s) { return String(s).replace(/\b(main|short|long) (\d+)\b/gi, function (m, k, n) { return n + ' ' + k.toLowerCase(); }); }
  function tname(id) { if (MG.nm[id]) { return nf(MG.nm[id]); } var n = id.replace(/^(pad|bsk):/, '').replace(/^new-/, '').replace(/-/g, ' '); return nf(n.charAt(0).toUpperCase() + n.slice(1)); }
  /* Numbered spots in numerical order, then practice baskets, then named spots. */
  function spotKey(id) { var n = tname(id), m = /^(\d+)(?: (main|short|long|tall))?/.exec(n), p = /^practice (\d+)/i.exec(n); if (m) { return [0, +m[1], { main: 0, short: 1, long: 2, tall: 3 }[m[2]] || 0, n]; } return p ? [1, +p[1], 0, n] : [2, 0, 0, n.toLowerCase()]; }
  function bySpot(a, b) { var x = spotKey(a.id), y = spotKey(b.id), i; for (i = 0; i < 4; i++) { if (x[i] !== y[i]) { return x[i] < y[i] ? -1 : 1; } } return 0; }
  function tlabel(id) { var k = id.indexOf('pad:') === 0 ? 'Pad ' : id.indexOf('bsk:') === 0 ? 'Basket ' : ''; return k + nf(MG.nm[id] || id.replace(/^(pad|bsk):/, '').replace(/-/g, ' ')); }
  function composed(h) { return !!(h.syn || canon(h.pad) !== h.pad || canon(h.bsk) !== h.bsk || MG.nm[h.pad] || MG.nm[h.bsk]); }
  function pairName(h) { var bn = tname(canon(h.bsk)); return tname(canon(h.pad)) + ' to ' + (/^\d+$/.test(bn) ? 'Basket ' : '') + bn; }
  function sb(method, url, body, cb) {
    var x = new XMLHttpRequest();
    x.open(method, SB + url, true);
    x.setRequestHeader('apikey', SK); x.setRequestHeader('Content-Type', 'application/json');
    if (method === 'POST') { x.setRequestHeader('Prefer', 'resolution=merge-duplicates,return=minimal'); }
    x.onload = function () { cb(x.status >= 200 && x.status < 300 ? (x.responseText ? JSON.parse(x.responseText) : true) : null); };
    x.onerror = function () { cb(null); };
    x.send(body ? JSON.stringify(body) : null);
  }
  function savePinsLocal() { try { localStorage.setItem(PKEY, JSON.stringify({ pins: pins, marks: marks })); } catch (e) { /* storage unavailable */ } }
  function loadPinsLocal() { try { var d = JSON.parse(localStorage.getItem(PKEY) || 'null'); if (d) { pins = d.pins || {}; marks = d.marks || []; } } catch (e) { /* ignore */ } }
  function pushPin(id, kind, lat, lon) { sb('POST', '?on_conflict=id', { id: id, kind: kind, lat: lat, lon: lon, updated_at: new Date().toISOString() }, function (r) { st.sync = r ? 'saved' : 'offline'; if (st.view === 'pins') { renderSheet(); } }); }
  function pullPins(cb) {
    sb('GET', '?select=id,kind,lat,lon', null, function (rows) {
      if (!rows) { cb(); return; }
      var srv = {}, i, r, out = [];
      for (i = 0; i < rows.length; i++) {
        r = rows[i]; srv[r.id] = 1;
        if (r.kind === 'point') { pins[r.id] = [r.lat, r.lon]; } else { out.push({ id: r.id, kind: r.kind, lat: r.lat, lon: r.lon }); }
      }
      for (i = 0; i < marks.length; i++) { if (!srv[marks[i].id] && !marks[i].del) { pushPin(marks[i].id, marks[i].kind, marks[i].lat, marks[i].lon); out.push(marks[i]); } }
      marks = out;
      for (r in pins) { if (pins.hasOwnProperty(r) && !srv[r]) { pushPin(r, 'point', pins[r][0], pins[r][1]); } }
      savePinsLocal(); cb();
    });
  }
  function applyPins() {
    if (!GEO) { return; }
    var q, h, m = GEO.meta.model, pp, bp, g, d, idn = {}, idf = {}, pid, cp, cb, P;
    for (pid in pins) { if (pins.hasOwnProperty(pid)) { GEO.nodes['pin:' + pid] = [pins[pid][0], pins[pid][1], 0, 0]; } }
    for (pid in MG.at) { GEO.nodes['pin:' + pid] = [MG.at[pid][0], MG.at[pid][1], 0, 0]; }
    for (q in H) {
      if (!H.hasOwnProperty(q)) { continue; }
      h = H[q];
      if (h.geo0 === undefined) { h.geo0 = h.geo ? JSON.parse(JSON.stringify(h.geo)) : null; }
      if (h.geo0) {
        if (!idn[h.pad] || (idf[h.pad] === 'a' && h.geo0.pf === 'v')) { idn[h.pad] = h.geo0.p; idf[h.pad] = h.geo0.pf; }
        if (!idn[h.bsk] || (idf[h.bsk] === 'a' && h.geo0.bf === 'v')) { idn[h.bsk] = h.geo0.b; idf[h.bsk] = h.geo0.bf; }
      }
    }
    PN = idn;
    function over(c, raw) { if (ppos(c)) { return ['pin:' + c, 'v']; } return c !== raw && idn[c] ? [idn[c], idf[c]] : null; }
    for (q in H) {
      if (!H.hasOwnProperty(q)) { continue; }
      h = H[q];
      h.geo = h.geo0 ? JSON.parse(JSON.stringify(h.geo0)) : null;
      cp = canon(h.pad); cb = canon(h.bsk); pp = over(cp, h.pad); bp = over(cb, h.bsk);
      if (!pp && !bp && h.geo) { continue; }
      if (!h.geo) {
        P = [pp || (idn[cp] ? [idn[cp], idf[cp] || 'a'] : null), bp || (idn[cb] ? [idn[cb], idf[cb] || 'a'] : null)];
        if (!P[0] || !P[1]) { continue; }
        h.geo = { p: P[0][0], b: P[1][0], pf: P[0][1], bf: P[1][1], n: h.n, par: h.par, d: 0, pred: 0, up: 0.5 };
      } else {
        if (pp) { h.geo.p = pp[0]; h.geo.pf = pp[1]; }
        if (bp) { h.geo.b = bp[0]; h.geo.bf = bp[1]; }
      }
      g = h.geo; d = mdist(ll2(g.p), ll2(g.b)); g.d = d;
      g.pred = Math.round((m.c0 + m.per100m * d / 100 + (g.par >= 4 ? m.par4 : 0)) * 100) / 100;
    }
  }
  function targets() {
    var m = {}, i, h, k, id, t, f, c = customs();
    function ent(x) { return m[x] || (m[x] = { id: x, holes: [], need: 2, ok: false, ap: false }); }
    for (i = 0; i < pool.length; i++) {
      h = pool[i];
      for (k = 0; k < 2; k++) {
        id = k ? h.bsk : h.pad; if (!usable(id)) { continue; }
        t = ent(canon(id)); t.holes.push(h.id); f = h.geo0 ? (k ? h.geo0.bf : h.geo0.pf) : null;
        if (f && canon(id) === id) { if (f === 'a') { t.ap = true; } else { t.ok = true; } }
      }
    }
    c.forEach(function (x) { if (usable(x.pad)) { ent(canon(x.pad)); } if (usable(x.bsk)) { ent(canon(x.bsk)); } });
    [pins, MG.nm, MG.rt, MG.at].forEach(function (o) { for (var x in o) { if (usable(x)) { ent(canon(x)); } } });
    for (id in MG.m) { if (usable(id)) { ent(canon(id)); } }
    var out = [];
    for (id in m) { if (m.hasOwnProperty(id)) { t = m[id]; t.need = t.ok ? 0 : t.ap || (PN[id] && !ppos(id)) ? 1 : 2; if (ppos(id)) { t.need = -1; } t.ret = !!MG.rt[id]; out.push(t); } }
    return out;
  }
  function tpos(t) {
    if (ppos(t.id)) { return ppos(t.id); }
    if (PN[t.id] && GEO) { return ll2(PN[t.id]); }
    var i, h, g;
    for (i = 0; i < t.holes.length; i++) { h = H[t.holes[i]]; g = h.geo; if (g) { return ll2(canon(h.pad) === t.id ? g.p : g.b); } }
    return null;
  }
  function locate(follow) {
    if (!navigator.geolocation) { st.gps = 'No GPS'; $('loc').classList.add('err'); setTimeout(function () { $('loc').classList.remove('err'); }, 2500); return; }
    st.follow = follow !== false;
    if (watchId !== null) { if (me && map && st.follow) { map.setView([me.lat, me.lon], Math.max(map.getZoom(), 18), { animate: false }); } return; }
    watchId = navigator.geolocation.watchPosition(function (p) {
      var first = !me; me = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy };
      st.gps = '';
      drawMe();
      if (first && st.follow && map) { map.setView([me.lat, me.lon], 18, { animate: false }); }
      if (st.view === 'pins' || st.pop === 'auto') { renderSheet(); }
      $('loc').setAttribute('aria-pressed', 'true');
    }, function () { st.gps = 'No GPS'; watchId = null; $('loc').classList.add('err'); setTimeout(function () { $('loc').classList.remove('err'); }, 2500); $('loc').setAttribute('aria-pressed', 'false'); if (st.view === 'pins') { renderSheet(); } }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
  }
  function drawMe() {
    if (!map || !me) { return; }
    layers.me.clearLayers();
    L.circle([me.lat, me.lon], { radius: me.acc, color: '#5fd4c4', weight: 1, opacity: 0.7, fillColor: '#5fd4c4', fillOpacity: 0.12, interactive: false }).addTo(layers.me);
    L.marker([me.lat, me.lon], { icon: L.divIcon({ className: 'mx-me', html: '<b></b><span></span>', iconSize: [34, 34], iconAnchor: [17, 17] }), interactive: false, keyboard: false, zIndexOffset: 2000 }).addTo(layers.me);
  }
  function drawUnused() {
    var used = {}, i, h;
    for (i = 0; i < st.slots.length; i++) { h = H[st.slots[i].id]; used[canon(h.pad)] = 1; used[canon(h.bsk)] = 1; }
    targets().forEach(function (t) {
      var q = t.ret || used[t.id] ? null : tpos(t), pad = t.id.indexOf('pad:') === 0, m;
      if (!q) { return; }
      m = L.marker(q, { icon: L.divIcon({ className: 'pin un ' + (pad ? 'upad' : 'ucup'), html: '<span></span>', iconSize: [26, 26], iconAnchor: [13, 13] }), keyboard: false, zIndexOffset: -500 }).addTo(layers.pins);
      m.on('click', function () { st.view = 'pins'; st.tk = pad ? 'pad' : 'bsk'; st.tgt = t.id; st.sel = -1; st.rn = undefined; st.mw = st.kn = st.ks = null; st.cr = null; st.hd = null; st.prev = null; setCollapsed(false); renderAll(); map.panTo(q); });
    });
  }
  function drawPins() {
    if (!map) { return; }
    layers.pins.clearLayers(); layers.marks.clearLayers(); layers.tgt.clearLayers();
    var id, i, m, ic, L2 = { tree: TREE_SVG, ob: 'OB', overlap: 'X', note: 'N', mando: 'M' };
    for (id in pins) {
      if (!pins.hasOwnProperty(id)) { continue; }
      if (id.indexOf(':new-') > 0 && st.view === 'pins') {
        (function (nid) { var nm = L.marker(pins[nid], { icon: L.divIcon({ className: 'pin bk', html: '<span>' + esc(tlabel(nid.replace(':new-', ':'))) + '</span>', iconSize: [90, 26], iconAnchor: [45, 13] }), draggable: st.view === 'pins', keyboard: false }).addTo(layers.pins); nm.on('dragend', function (ev) { var q = ev.target.getLatLng(); setTimeout(function () { movePoint(nid, q.lat, q.lng); }, 0); }); })(id);
      }
    }
    if (st.unused) { drawUnused(); }
    if (st.alts) { drawAlts(); }
    var tedit = st.te || (st.view === 'pins' && st.pf === 'marks');
    for (i = 0; i < marks.length; i++) {
      m = marks[i]; if (m.kind === 'tree' && !st.trees && !tedit) { continue; } if (m.kind !== 'tree' && !st.obmando) { continue; }
      ic = L.divIcon({ className: 'pin mk' + (m.kind === 'tree' ? ' tr' + (tedit ? ' te' : '') + (st.te && st.tsel === m.id ? ' sel' : '') : ''), html: '<span>' + L2[m.kind] + '</span>', iconSize: [22, 22], iconAnchor: [11, 11] });
      (function (mm) {
        var mk = L.marker([mm.lat, mm.lon], { icon: ic, interactive: !!(st.te && mm.kind === 'tree'), draggable: !!(st.te && mm.kind === 'tree'), keyboard: false }).addTo(layers.marks);
        if (st.te && mm.kind === 'tree') {
          mk.on('click', function () { st.tsel = mm.id; drawPins(); });
          mk.on('dragstart', function () { st.tsel = mm.id; });
          mk.on('dragend', function () { var q = mk.getLatLng(); mm.lat = q.lat; mm.lon = q.lng; pushPin(mm.id, mm.kind, mm.lat, mm.lon); savePinsLocal(); renderAll(); });
        }
      })(m);
    }
    if (st.view === 'pins' && st.tgt) {
      var t = tgtObj(st.tgt), pos = t ? tpos(t) : null;
      if (pos) { var tid = st.tgt, tm = L.marker(pos, { icon: L.divIcon({ className: 'pin bk', html: '<span>' + esc(tname(tid)) + '</span>', iconSize: [120, 26], iconAnchor: [60, 13] }), draggable: true, keyboard: false, zIndexOffset: 1200 }).addTo(layers.tgt); tm.bindTooltip('Drag to move', { direction: 'top', offset: [0, -14] }); tm.on('dragend', function (ev) { var q = ev.target.getLatLng(); setTimeout(function () { movePoint(tid, q.lat, q.lng); }, 0); }); }
    }
    if (st.view === 'pins' && st.pf === 'dup' && !st.tgt && st.pair) {
      var pts2 = [];
      st.pair.split('|').forEach(function (x) { var o = tgtObj(x), q = o ? tpos(o) : null; if (q) { pts2.push(q); L.marker(q, { icon: L.divIcon({ className: 'pin bk', html: '<span>' + esc(tname(x)) + '</span>', iconSize: [120, 26], iconAnchor: [60, pts2.length > 1 ? -2 : 28] }), interactive: false, keyboard: false }).addTo(layers.tgt); L.circleMarker(q, { radius: 6, color: '#1d1812', weight: 2, fillColor: '#c9b4f0', fillOpacity: 1, interactive: false }).addTo(layers.tgt); } });
      if (st.pairFit && pts2.length) { st.pairFit = false; map.fitBounds(L.latLngBounds(pts2), { padding: [90, 90], maxZoom: 19, animate: false }); }
    }
    $('lgsw').hidden = !(st.hover && ((st.view === 'route' && st.sel >= 0) || st.view === 'build'));
    $('tchip').hidden = !st.te; $('tdel').disabled = !st.tsel; $('lgpast').hidden = !(st.view === 'hist' && st.hd); legendFit();
    document.body.setAttribute('data-place', (st.view === 'pins' && (st.tgt || st.pf === 'marks' || st.pf === 'new')) || (st.view === 'build' && st.cr) || (st.view === 'quick' && st.qplace === 'map') ? '1' : '0'); document.body.setAttribute('data-view', st.view);
    $('ret').hidden = !((st.view === 'pins' && (st.tgt || st.pf === 'marks' || st.pf === 'new')) || (st.view === 'build' && st.cr) || (st.view === 'quick' && st.qplace === 'map'));
    if (st.view === 'quick') { quickDrawRefs(); } else if (layers.qref) { layers.qref.clearLayers(); }
  }
  function tgtObj(id) { var a = targets(), i; for (i = 0; i < a.length; i++) { if (a[i].id === id) { return a[i]; } } return null; }
  function placeAt(lat, lon) {
    if (st.pf === 'new' && st.nn) {
      var nid2 = (st.nk === 'bsk' ? 'bsk:' : 'pad:') + 'new-' + st.nn.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); pins[nid2] = [lat, lon]; pushPin(nid2, 'point', lat, lon);
    } else if (st.pf === 'marks' && !st.tgt) {
      var mm = { id: 'mark:' + st.mk + ':' + Date.now(), kind: st.mk, lat: lat, lon: lon }; marks.push(mm); pushPin(mm.id, mm.kind, lat, lon);
    } else if (st.tgt) {
      pins[st.tgt] = [lat, lon]; pushPin(st.tgt, 'point', lat, lon); if (MG.at[st.tgt]) { mgSet('at', st.tgt, null); saveMG(); } applyPins();
    } else { return; }
    savePinsLocal(); st.placed = true; renderAll();
  }
  function movePoint(id, lat, lon) { pins[id] = [lat, lon]; pushPin(id, 'point', lat, lon); if (MG.at[id]) { mgSet('at', id, null); saveMG(); } applyPins(); savePinsLocal(); histRel = dates.map(function (x) { return grade(seq[x]).rel; }); renderAll(); }
  function delMark(id) { var i; for (i = 0; i < marks.length; i++) { if (marks[i].id === id) { marks.splice(i, 1); } } sb('DELETE', '?id=eq.' + encodeURIComponent(id), null, function () { /* best effort */ }); savePinsLocal(); renderAll(); }
  function marksOn(h) {
    var out = { tree: 0, ob: 0, overlap: 0 }, g = h.geo, i, a, b, m;
    if (!g) { return out; }
    a = ll(g.p); b = ll(g.b);
    for (i = 0; i < marks.length; i++) { m = marks[i]; if (out[m.kind] !== undefined && pd(mxy([m.lat, m.lon]), a, b) < 10) { out[m.kind]++; } }
    return out;
  }
  var TREE_SVG = '<svg viewBox="0 0 22 22" width="22" height="22" aria-hidden="true"><circle cx="11" cy="8.5" r="7" fill="#2f5d3a" stroke="#f4e9d6" stroke-width="1.2"/><rect x="9.6" y="14" width="2.8" height="6" fill="#5a4330"/></svg>';
  var SG = [], SGF = 'new', SGU = 'https://phcpbvuqibyarpfrftgx.supabase.co/rest/v1/hbnf_suggestions';
  function sgReq(m, q, body, cb) { var x = new XMLHttpRequest(); x.open(m, SGU + q, true); x.setRequestHeader('apikey', SK); x.setRequestHeader('Content-Type', 'application/json'); x.onload = function () { cb(x.status < 300 ? (x.responseText ? JSON.parse(x.responseText) : true) : null); }; x.onerror = function () { cb(null); }; x.send(body ? JSON.stringify(body) : null); }
  function sgLoad() { sgReq('GET', '?select=*&order=created_at.desc&limit=500', null, function (d) { if (d) { SG = d; renderAll(); } }); }
  var SGN = { basket: 'Basket', pad: 'Pad', other: 'Other', throw_from: 'Throw from', throw_to: 'Throw to', move: 'Wrong spot', note: 'Note' };
  function suggHtml(h) {
    var i, g, n = { 'new': 0, accepted: 0, rejected: 0 }, list;
    for (i = 0; i < SG.length; i++) { n[SG[i].status]++; }
    h += '<div class="chips">'; ['new', 'accepted', 'rejected'].forEach(function (k) { h += '<button type="button" data-sgf="' + k + '" aria-pressed="' + (SGF === k) + '">' + k.charAt(0).toUpperCase() + k.slice(1) + ' ' + n[k] + '</button>'; }); h += '</div><div class="list">';
    list = SG.filter(function (q) { return q.status === SGF; });
    for (i = 0; i < list.length; i++) { g = list[i]; h += '<div class="row"><button type="button" class="l" data-sgg="' + g.id + '">' + esc((SGN[g.kind] || g.kind) + (g.hole ? ' · hole ' + g.hole : '') + (g.note ? ' · ' + g.note : '')) + '</button><span class="v">' + (g.dist_ft ? Math.round(g.dist_ft) + ' ft' : '') + '</span><span class="v">' + esc(new Date(g.created_at).toLocaleDateString()) + '</span>' + (SGF === 'new' ? '<button type="button" data-sga="accepted" data-sgi="' + g.id + '">Accept</button><button type="button" data-sga="rejected" data-sgi="' + g.id + '">Reject</button>' : '<button type="button" data-sga="new" data-sgi="' + g.id + '">Undo</button>') + '</div>'; }
    return h + '</div>';
  }
  function sgLoad0() { setTimeout(sgLoad, 1500); }
  function sgShow() { if (!layers.sg && map) { layers.sg = L.layerGroup().addTo(map); } if (layers.sg) { layers.sg.clearLayers(); if (st.view === 'pins' && st.pf === 'sugg') { SG.filter(function (q) { return q.status === SGF; }).forEach(function (g) { L.circleMarker([g.lat, g.lon], { radius: 7, color: '#1d1812', weight: 2, fillColor: '#e9a8d4', fillOpacity: 0.95 }).addTo(layers.sg); if (g.lat2 != null) { L.polyline([[g.lat, g.lon], [g.lat2, g.lon2]], { color: '#e9a8d4', weight: 3, dashArray: '6 6' }).addTo(layers.sg); } }); } } }
  setTimeout(function () { sgLoad(); }, 1500);
  function cnt0(n) { return '<span class="rt"><b>' + n + '</b></span>'; }
  function pinsHtml() {
    if (st.pf === 'dup' && !st.tgt) { return dupHtml(); }
        var h = st.tgt ? sheetHead(tname(st.tgt), true, 'List') : courseHead(), i, a, t, pos, d, label;
    if (st.pf === 'sugg' && !st.tgt) { return suggHtml(h); }
    if (st.pf === 'qpend' && !st.tgt) { return qpendHtml(); }
    if (st.tgt) {
      t = tgtObj(st.tgt); pos = t ? tpos(t) : null;
      h += '<div class="facts"><strong>' + (st.tgt.indexOf('bsk:') === 0 ? 'Basket' : 'Pad') + '</strong><span>' + (ppos(st.tgt) ? 'Moved by you' : t && t.need === 2 ? 'No location' : t && t.need === 1 ? 'Approximate' : 'Mapped') + '</span>' + (pos ? '<span>' + pos[0].toFixed(6) + ', ' + pos[1].toFixed(6) + '</span>' : '') + (st.sync ? '<span>' + st.sync + '</span>' : '') + '</div>';
      h += '<div class="tools-bar"><button type="button" class="pri" data-a="place">Place at crosshair</button><button type="button" data-a="here"' + (me ? '' : ' disabled') + '>My location</button><button type="button" data-a="list">Done</button></div>';
      if (t) { h += manageHtml(t); }
      if (t) { h += '<div class="sub">Used by</div><div class="list">'; for (i = 0; i < t.holes.length && i < 6; i++) { h += '<div class="row"><span class="l">' + esc(short(t.holes[i])) + '</span><span class="v">P' + H[t.holes[i]].par + '</span><span class="v"></span><span class="v"></span></div>'; } h += '</div>'; }
      return h;
    }
    if (st.pf === 'new') {
      if (st.nn == null || st.nnA) { st.nn = autoName(st.nk === 'bsk' ? 'bsk' : 'pad'); st.nnA = true; }
      var nid, nl = [];
      h += '<div class="chips"><button type="button" data-nk="pad" aria-pressed="' + (st.nk !== 'bsk') + '">Pad</button><button type="button" data-nk="bsk" aria-pressed="' + (st.nk === 'bsk') + '">Basket</button></div>';
      h += '<div class="tools-bar"><input id="nn" type="text" placeholder="Spot name" aria-label="Spot name" value="' + esc(st.nn || '') + '" autocomplete="off"></div>';
      h += '<div class="tools-bar"><button type="button" class="pri" data-a="place"' + (st.nn ? '' : ' disabled') + '>Place at crosshair</button><button type="button" data-a="here"' + (me && st.nn ? '' : ' disabled') + '>My location</button></div><div class="list">';
      for (nid in pins) { if (pins.hasOwnProperty(nid) && nid.indexOf(':new-') > 0) { nl.push(nid); } }
      for (i = 0; i < nl.length; i++) { h += '<div class="row"><span class="l">' + esc(tlabel(nl[i].replace(':new-', ':'))) + '</span><span class="v">' + pins[nl[i]][0].toFixed(5) + ', ' + pins[nl[i]][1].toFixed(5) + '</span><span class="v"></span><span class="v"></span></div>'; }
      return h + '</div>';
    }
    if (st.pf === 'marks') {
      var ks = [['tree', 'Tree'], ['ob', 'OB'], ['mando', 'Mando'], ['overlap', 'Overlap'], ['note', 'Note']];
      h += '<div class="chips">'; for (i = 0; i < ks.length; i++) { h += '<button type="button" data-mk="' + ks[i][0] + '" aria-pressed="' + (st.mk === ks[i][0]) + '">' + ks[i][1] + '</button>'; } h += '</div>';
      h += '<div class="tools-bar"><button type="button" class="pri" data-a="place">Place at crosshair</button><button type="button" data-a="here"' + (me ? '' : ' disabled') + '>My location</button></div><div class="list">';
      for (i = marks.length - 1; i >= 0 && i > marks.length - 40; i--) { h += '<div class="row"><span class="l">' + marks[i].kind + ' ' + marks[i].lat.toFixed(5) + ', ' + marks[i].lon.toFixed(5) + '</span><span class="v"></span><span class="v"></span><button type="button" class="v" data-md="' + esc(marks[i].id) + '">Delete</button></div>'; }
      return h + '</div>';
    }
    var all0 = targets(), kd = st.tk === 'bsk' ? 'bsk:' : 'pad:', cn = { 'pad:': 0, 'bsk:': 0 }, kk, rs = st.pf === 'ret', need = st.pf === 'need', lq = (st.lq || '').toLowerCase();
    function shown(x) { return rs ? x.ret : !x.ret && (!need || x.need > 0); }
    all0.forEach(function (x) { kk = x.id.slice(0, 4); if (shown(x)) { cn[kk]++; } });
    h += '<div class="chips"><button type="button" data-tk="pad" aria-pressed="' + (kd === 'pad:') + '">Pads ' + cn['pad:'] + '</button><button type="button" data-tk="bsk" aria-pressed="' + (kd === 'bsk:') + '">Baskets ' + cn['bsk:'] + '</button><button type="button" data-a="lsort">' + (st.lsort === 'name' ? 'Sorted: name' : 'Sorted: nearest') + '</button></div>';
    h += '<div class="tools-bar"><input id="lq" type="search" placeholder="Search" aria-label="Search locations" value="' + esc(st.lq || '') + '" autocomplete="off"></div>';
    a = all0.filter(function (x) { return x.id.indexOf(kd) === 0 && shown(x) && (!lq || (tname(x.id) + ' ' + x.id).toLowerCase().indexOf(lq) >= 0); });
    a.forEach(function (x) { var q = tpos(x); x.dist = me && q ? mdist([me.lat, me.lon], q) : null; });
    a.sort(function (x, y) { if (st.lsort !== 'name') { if (x.dist !== null && y.dist !== null) { return x.dist - y.dist; } if (y.need !== x.need) { return y.need - x.need; } } var u = tname(x.id).toLowerCase(), v = tname(y.id).toLowerCase(); return u < v ? -1 : u > v ? 1 : 0; });
    h += '<div class="list">';
    for (i = 0; i < a.length && i < 150; i++) {
      t = a[i]; h += navRow('data-t="' + esc(t.id) + '"', esc(tname(t.id)), (t.need === 2 ? '<span class="pos">' + prov(t) + '</span>' : prov(t)) + ' \u00b7 ' + t.holes.length + (t.holes.length === 1 ? ' hole' : ' holes') + (t.dist !== null ? ' \u00b7 ' + Math.round(t.dist) + ' m away' : ''));
    }
    if (!a.length) { h += '<div class="empty">-</div>'; }
    return h + '</div>';
  }
  function prov(t) { return t.need === -1 ? 'Moved by you' : t.need === 2 ? 'Needs location' : t.need === 1 ? 'Rough spot' : 'Placed'; }
  function refText(id) { var r = refs(id); return tname(id) + ': layout ' + (r.cur.length ? r.cur.join(', ') : 'none') + ' · draft ' + (r.draft.length ? r.draft.join(', ') : 'none') + ' · past rounds ' + r.past; }
  function manageHtml(t) {
    var id = t.id, h = '', r = refs(id), others, o, x, al = Object.keys(MG.m).filter(function (k) { return canon(k) === id; });
    if (!t.ret) {
      h += '<div class="sub">Title</div><div class="tools-bar"><input id="rn" type="text" aria-label="Title" value="' + esc(st.rn === undefined ? tname(id) : st.rn) + '" autocomplete="off"><button type="button" data-a="rename">Rename</button></div>';
      others = targets().filter(function (q) { return q.id !== id && q.id.slice(0, 4) === id.slice(0, 4) && !q.ret; }).sort(bySpot);
      var here = tpos(t);
      h += '<div class="sub">Merge</div><div class="fld one"><select id="mw" aria-label="Merge with">' + opt('', 'Merge with', !st.mw);
      others.forEach(function (q) { var p = tpos(q); h += opt(q.id, tname(q.id) + (here && p ? ' · ' + Math.round(mdist(here, p) * 3.28084) + ' ft' : ''), st.mw === q.id); });
      h += '</select></div>';
      x = st.mw && st.mw !== id ? tgtObj(st.mw) : null;
      if (x && !x.ret) {
        var kn = st.kn === x.id ? x.id : id, ks = st.ks === x.id ? x.id : st.ks === id ? id : kn;
        h += '<div class="sub">Keep name</div><div class="chips">';
        [id, x.id].forEach(function (z) { h += '<button type="button" data-kn="' + esc(z) + '" aria-pressed="' + (kn === z) + '">' + esc(tname(z)) + '</button>'; });
        h += '</div><div class="sub">Keep spot</div><div class="chips">';
        [t, x].forEach(function (z) { var p = tpos(z); h += '<button type="button" data-ks="' + esc(z.id) + '" aria-pressed="' + (ks === z.id) + '"' + (p ? '' : ' disabled') + '>' + esc(tname(z.id)) + ' · ' + prov(z) + '</button>'; });
        h += '</div><div class="facts"><span>' + esc(refText(id)) + '</span><span>' + esc(refText(x.id)) + '</span></div><div class="tools-bar"><button type="button" class="pri" data-a="mgo">Merge into ' + esc(tname(kn)) + '</button><button type="button" data-a="mx">Cancel</button></div>';
      }
    }
    if (al.length) { h += '<div class="sub">Merged here</div><div class="list">'; al.forEach(function (k) { h += '<div class="row"><span class="l">' + esc(tname(k)) + '</span><span class="v"></span><span class="v"></span><button type="button" class="v" data-um="' + esc(k) + '">Unmerge</button></div>'; }); h += '</div>'; }
    o = r.cur.length || r.draft.length;
    h += '<div class="facts"><span>' + esc(refText(id)) + '</span></div><div class="tools-bar">' + (t.ret ? '<button type="button" class="pri" data-a="restore">Restore</button>' : '<button type="button" data-a="retire"' + (o ? ' disabled' : '') + '>Retire</button>') + '</div>';
    if (o && !t.ret) { h += '<div class="facts"><span class="pos">In use. Replace those holes to retire.</span></div>'; }
    return h;
  }
  var XM = null;
  function conflictTable() {
    var X = [], i, j, gi, gj;
    for (i = 0; i < 18; i++) { X.push([]); }
    for (i = 0; i < 18; i++) {
      for (j = 0; j < 18; j++) {
        gi = H[st.slots[i].id].geo; gj = H[st.slots[j].id].geo;
        X[i][j] = i !== j && gi && gj && (gi.b === gj.b || segX(ll(gi.p), ll(gi.b), ll(gj.p), ll(gj.b))) ? 1 : 0;
      }
    }
    return X;
  }
  function startPlan(n) {
    var i, g, X, S = [], W, best = null, bc = 1e9, idx = [], wrap;
    for (i = 0; i < 18; i++) { g = H[st.slots[i].id].geo; if (!g) { return null; } S.push(walk(GEO.park, g.p)); }
    X = conflictTable(); wrap = walk(H[st.slots[17].id].geo.b, H[st.slots[0].id].geo.p);
    function cost(c) {
      var t, a, b, k = 0, cf = 0, w = 0;
      for (a = 0; a < c.length; a++) { w += S[c[a]] + (c[a] > 0 ? wrap : 0); }
      for (t = 0; t < 18; t++) { for (a = 0; a < c.length; a++) { for (b = a + 1; b < c.length; b++) { cf += X[(c[a] + t) % 18][(c[b] + t) % 18]; } } }
      return { cf: cf, w: w, c: cf * 10 + w };
    }
    function rec(start, c) {
      if (c.length === n) { var r = cost(c); if (r.c < bc) { bc = r.c; best = { starts: c.slice(), cf: r.cf, w: r.w }; } return; }
      for (var k = start; k < 18; k++) { c.push(k); rec(k + 1, c); c.pop(); }
    }
    /* With 2+ cards, one must start on hole 1: the "wrap" cost above makes any
       other start finish its loop back at hole 1's tee, which the optimizer
       will trade away for a slightly shorter walk elsewhere if left free to.
       Hole 1 is fixed in the search instead of merely favored. */
    if (n > 1) { rec(1, [0]); } else { rec(0, []); }
    if (best) { best.S = S; best.wrap = wrap; }
    return best;
  }

  var MG = { m: {}, no: [], nm: {}, at: {}, rt: {}, np: {}, u: {}, t: {} }, MGK = 'hbnf-studio-merge', DDC = null, MF = ['m', 'nm', 'at', 'rt', 'np', 'u'];
  window.addEventListener('scroll', function () { if (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop) { window.scrollTo(0, 0); document.body.scrollTop = 0; document.documentElement.scrollTop = 0; } }, false);
  function normMG(r) { r = r || {}; return { m: r.m || {}, no: (r.no || []).slice(), nm: r.nm || {}, at: r.at || {}, rt: r.rt || {}, np: r.np || {}, u: r.u || {}, t: r.t || {} }; }
  function mgStr(g) { var o = [], i; function add(f) { Object.keys(g[f]).sort().forEach(function (k) { o.push(f + k + JSON.stringify(g[f][k])); }); } for (i = 0; i < MF.length; i++) { add(MF[i]); } add('t'); return o.join() + g.no.slice().sort().join(); }
  function mergeMG(remote) {
    if (!remote) { return false; }
    var r = normMG(remote), before = mgStr(MG);
    MF.forEach(function (f) {
      var keys = {}, k, a, b;
      for (k in MG[f]) { keys[k] = 1; } for (k in r[f]) { keys[k] = 1; }
      for (k in keys) {
        a = MG.t[f + ':' + k] || 0; b = r.t[f + ':' + k] || 0;
        if (b > a || (b === a && MG[f][k] === undefined)) { if (r[f][k] === undefined) { delete MG[f][k]; } else { MG[f][k] = r[f][k]; } }
      }
    });
    var all = {}; MG.no.concat(r.no).forEach(function (z) { all[z] = 1; });
    for (var z in r.t) { if (z.indexOf('no:') === 0) { all[z.slice(3)] = 1; } }
    MG.no = Object.keys(all).filter(function (p) { var a = MG.t['no:' + p] || 0, b = r.t['no:' + p] || 0, here = MG.no.indexOf(p) >= 0, there = r.no.indexOf(p) >= 0; return b > a ? there : a > b ? here : here || there; });
    for (var t in r.t) { if ((r.t[t] || 0) > (MG.t[t] || 0)) { MG.t[t] = r.t[t]; } }
    breakCycles(); DDC = null;
    return mgStr(MG) !== before;
  }
  function breakCycles() { Object.keys(MG.m).sort().forEach(function (id) { var seen = {}, x = id; while (MG.m[x]) { if (seen[x]) { delete MG.m[x]; return; } seen[x] = 1; x = MG.m[x]; } }); }
  function loadMG() { try { var r = JSON.parse(localStorage.getItem(MGK) || 'null'); if (r) { MG = normMG(r); } } catch (e) { /* none */ } DDC = null; }
  function storeMG() { try { localStorage.setItem(MGK, JSON.stringify(MG)); } catch (e) { /* storage unavailable */ } DDC = null; }
  function saveMG() { storeMG(); save(); }
  function stamp(k) { MG.t[k] = Math.max(Date.now(), (MG.t[k] || 0) + 1); }
  function mgSet(f, k, v) { if (v === null || v === undefined) { delete MG[f][k]; } else { MG[f][k] = v; } stamp(f + ':' + k); }
  function pairKey(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  function setDismiss(a, b, on) {
    var k = pairKey(a, b), i = MG.no.indexOf(k), x = k.split('|'), p, q;
    if (on) { if (i < 0) { MG.no.push(k); } p = tpos(tgtObj(x[0]) || { id: x[0], holes: [] }); q = tpos(tgtObj(x[1]) || { id: x[1], holes: [] }); mgSet('np', k, p && q ? [p, q] : null); }
    else { if (i >= 0) { MG.no.splice(i, 1); } mgSet('np', k, null); }
    stamp('no:' + k); saveMG();
  }
  function ppos(id) { return MG.at[id] || pins[id] || null; }
  function isRet(h) { return !!(MG.rt[canon(h.pad)] || MG.rt[canon(h.bsk)]); }
  function usable(id) { return id && (id.indexOf('pad:') === 0 || id.indexOf('bsk:') === 0) && id.indexOf('unresolved') < 0 && id.indexOf('temp') < 0; }
  function refs(id) {
    var o = { cur: [], draft: [], past: 0 }, i, d = D();
    function uses(hid) { var h = H[hid]; return h && (canon(h.pad) === id || canon(h.bsk) === id); }
    for (i = 0; i < st.slots.length; i++) { if (uses(st.slots[i].id)) { o.cur.push(i + 1); } if (d[i] && uses(d[i].id)) { o.draft.push(i + 1); } }
    dates.forEach(function (x) { if (seq[x].some(function (q) { return uses(q.id); })) { o.past++; } });
    return o;
  }
  function mergeInto(from, into, spot) {
    from = canon(from); into = canon(into);
    if (from === into || from.slice(0, 4) !== into.slice(0, 4) || MG.rt[from] || MG.rt[into]) { return false; }
    var prev = MG.at[into] || null, took = false, t, p;
    if (spot === from) { t = tgtObj(from); p = t ? tpos(t) : null; if (p) { mgSet('at', into, [p[0], p[1]]); took = true; } }
    mgSet('u', from, { into: into, at: took, pat: prev });
    mgSet('m', from, into); applyPins(); saveMG(); return true;
  }
  function unmerge(id) { var u = MG.u[id]; mgSet('m', id, null); if (u && u.at) { mgSet('at', u.into, u.pat); } mgSet('u', id, null); applyPins(); saveMG(); }
  var ALIAS = { 'bsk:14-tall': 'bsk:14' }; /* same physical basket, two names */
  function canon(id) { var n = 0; id = ALIAS[id] || id; while (MG.m[id] && n++ < 8) { id = ALIAS[MG.m[id]] || MG.m[id]; } return id; }
  function hkey(h) { return canon(h.pad) + '>' + canon(h.bsk); }
  function isDup(h) {
    var i, b, k;
    if (isRet(h)) { return true; }
    if (!DDC || DDC.n !== pool.length) { DDC = { n: pool.length, b: {} }; for (i = 0; i < pool.length; i++) { k = hkey(pool[i]); b = DDC.b[k]; if (!b || pool[i].n > b.n || (pool[i].n === b.n && !MG.m[pool[i].pad] && MG.m[b.pad])) { DDC.b[k] = pool[i]; } } }
    return DDC.b[hkey(h)] !== h;
  }
  function words(id) { return tname(id).toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\b(near|mod|path|temp|by|the)\b/g, ' ').replace(/\s+/g, ' ').trim(); }
  function reviewPairs(kind, dismissed) {
    var ts = targets().filter(function (t) { return t.id.indexOf(kind) === 0 && !t.ret; }), out = [], i, j, a, b, p, q, d, k, same, np, no;
    for (i = 0; i < ts.length; i++) { ts[i].xy = tpos(ts[i]); ts[i].w = words(ts[i].id); }
    for (i = 0; i < ts.length; i++) {
      for (j = i + 1; j < ts.length; j++) {
        a = ts[i]; b = ts[j]; p = a.xy; q = b.xy; d = p && q ? mdist(p, q) : null; same = a.w && a.w === b.w;
        if (!(same || (d !== null && d <= 25))) { continue; }
        if (a.id > b.id) { a = ts[j]; b = ts[i]; }
        k = pairKey(a.id, b.id); np = MG.np[k]; no = MG.no.indexOf(k) >= 0;
        if (no && np && a.xy && b.xy && (mdist(a.xy, np[0]) > 7.5 || mdist(b.xy, np[1]) > 7.5)) { no = false; }
        if (no !== !!dismissed) { continue; }
        out.push({ k: k, a: a, b: b, d: d, band: d === null ? 'Similar name, unmapped' : d <= 7.5 ? 'Close' : d <= 25 ? 'Nearby' : 'Similar name' });
      }
    }
    out.sort(function (x, y) { return (x.d === null ? 1e9 : x.d) - (y.d === null ? 1e9 : y.d) || (x.k < y.k ? -1 : 1); });
    return out;
  }
  function dupUse(id) { var r = refs(id), n = r.past, o = r.cur.length ? 'In current layout' : (n ? 'Used in ' + n + ' past round' + (n === 1 ? '' : 's') : 'Not used'); return esc(o); }
  function dupQueue() { return reviewPairs('pad:', false).concat(reviewPairs('bsk:', false)); }
  function setPf(v) { st.pf = v; st.tgt = null; st.pair = null; if (v === 'sugg') { sgLoad(); } renderAll(); }
  function courseHead() {
    var tg = targets(), n = { all: tg.filter(function (x) { return !x.ret; }).length, need: tg.filter(function (x) { return !x.ret && x.need > 0; }).length, ret: tg.filter(function (x) { return x.ret; }).length, dup: reviewPairs().length, sugg: SG.filter(function (q) { return q.status === 'new'; }).length, qpend: QPEND ? QPEND.length : 0 };
    var o = [['all', 'Pads and baskets'], ['need', 'Needs location'], ['new', 'Add a spot'], ['marks', 'Trees and OB'], ['dup', 'Duplicates'], ['sugg', 'Suggestions'], ['qpend', 'Quick spots'], ['ret', 'Retired']];
    return '<select id="pfs" class="pfs" aria-label="Course section">' + o.map(function (x) { return '<option value="' + x[0] + '"' + (st.pf === x[0] ? ' selected' : '') + '>' + x[1] + (n[x[0]] ? ' (' + n[x[0]] + ')' : '') + '</option>'; }).join('') + '</select>';
  }
  function dupHtml() {
    var q = dupQueue(), p = q[0], h = courseHead(), na, nb;
    if (!p) { st.pair = null; return h + '<div class="empty">All reviewed</div>'; }
    if (st.pair !== p.k) { st.pair = p.k; st.pairFit = true; }
    na = tname(p.a.id); nb = tname(p.b.id);
    h += '<div class="facts"><strong>' + q.length + ' left</strong><span>' + (p.a.id.indexOf('bsk:') === 0 ? 'Baskets' : 'Pads') + (p.d === null ? '' : ' · ' + Math.round(p.d * 3.28084) + ' ft apart') + '</span></div>';
    h += '<div class="dupq"><div><b>' + esc(na) + '</b><span>' + dupUse(p.a.id) + '</span></div><div><b>' + esc(nb) + '</b><span>' + dupUse(p.b.id) + '</span></div></div>';
    if (st.lm && MG.m[st.lm.from]) { h += '<div class="dupu"><span>Merged ' + esc(st.lm.a) + ' into ' + esc(st.lm.b) + '</span><button type="button" data-um="' + esc(st.lm.from) + '">Undo</button></div>'; }
    h += '<div class="dupb"><button type="button" class="pri" data-dk="a">Keep ' + esc(na) + '</button><button type="button" class="pri" data-dk="b">Keep ' + esc(nb) + '</button><button type="button" data-pn="' + esc(p.k) + '">Not the same</button></div>';
    return h;
  }
  function posKey(id) { return ppos(id) ? 'pin:' + id : (PN[id] || null); }
  function slug(n) { return n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function autoName(k, hole) { var pre = (k === 'bsk' ? 'Basket ' : 'Pad '), used = function (nm) { return !!pins[(k === 'bsk' ? 'bsk:' : 'pad:') + 'new-' + slug(nm)]; }, i, nm; if (hole) { for (i = 0; i < 26; i++) { nm = pre + hole + ' ' + String.fromCharCode(66 + i); if (!used(nm)) { return nm; } } } for (i = 1; i < 999; i++) { nm = pre + i + ' new'; if (!used(nm)) { return nm; } } return pre + Date.now(); }
  function customs() { try { return JSON.parse(localStorage.getItem(CKEY) || '[]'); } catch (e) { return []; } }
  function mkHole(pad, bsk, par) {
    var id = 'H:' + pad + '>' + bsk, bn = tname(bsk);
    if (H[id]) { return H[id]; }
    H[id] = { id: id, label: tname(pad) + ' to ' + (/^\d+$/.test(bn) ? 'Basket ' : '') + bn, par: par, pad: pad, bsk: bsk, n: 0, avg: undefined, rel: undefined, bird: undefined, bog: 0, occ: [], syn: true };
    return H[id];
  }
  function loadCustoms() {
    var c = customs(), i, h;
    for (i = 0; i < c.length; i++) { h = mkHole(c[i].pad, c[i].bsk, c[i].par); if (pool.indexOf(h) < 0) { pool.push(h); } }
  }
  function keepHole(h) {
    var c = customs(), i;
    if (!h.syn) { return; }
    if (pool.indexOf(h) < 0) { pool.push(h); }
    for (i = 0; i < c.length; i++) { if (c[i].pad === h.pad && c[i].bsk === h.bsk) { return; } }
    c.push({ pad: h.pad, bsk: h.bsk, par: h.par }); try { localStorage.setItem(CKEY, JSON.stringify(c)); } catch (e) { /* storage unavailable */ }
  }
  function D() { var o = [], i; for (i = 0; i < 18; i++) { o.push(st.draft && st.draft[i] && H[st.draft[i].id] ? st.draft[i] : null); } return o; }
  function cnt() { var c = 0, i; for (i = 0; i < 18; i++) { if (st.draft && st.draft[i] && H[st.draft[i].id]) { c++; } } return c; }
  function dc(excl, at, ins) {
    var d = D(), s0 = [], ix = [], i, item, pos = -1;
    for (i = 0; i < 18; i++) {
      item = i === at && ins ? ins : (i === excl ? null : d[i]);
      if (i === at && ins) { pos = s0.length; }
      if (item) { s0.push(item); ix.push(i + 1); }
    }
    return { s: s0, ix: ix, pos: pos };
  }
  function prevKey(i) { var d = D(), j; for (j = i - 1; j >= 0; j--) { if (d[j] && H[d[j].id].geo) { return H[d[j].id].geo.b; } } return GEO.park; }
  function usedB() { var m = {}, d = D(), i; for (i = 0; i < 18; i++) { if (d[i] && i !== st.bi) { m[canon(H[d[i].id].bsk)] = 1; } } return m; }
  function padList() {
    var seen = {}, out = [], i, k, lk = prevKey(st.bi), pid;
    function add(x) { if (!x || seen[x] || MG.m[x] || MG.rt[x] || x.indexOf('unresolved') >= 0 || x.indexOf('temp') >= 0 || x.indexOf('pad:') !== 0) { return; } seen[x] = 1; k = posKey(x); if (k) { out.push({ id: x, w: walk(lk, k) }); } }
    for (i = 0; i < pool.length; i++) { add(canon(pool[i].pad)); }
    for (pid in pins) { if (pins.hasOwnProperty(pid)) { add(pid); } }
    out.sort(bySpot);
    return out;
  }
  function bskList(padId) {
    var seen = {}, ub = usedB(), pair = [], rest = [], i, x, k, pk = posKey(padId), pid, d;
    function add(b) {
      if (!b || seen[b] || MG.m[b] || MG.rt[b] || ub[b] || b.indexOf('unresolved') >= 0 || b.indexOf('temp') >= 0 || b.indexOf('bsk:') !== 0) { return; }
      seen[b] = 1; k = posKey(b); if (!k) { return; }
      d = pk ? mdist(ll2(pk), ll2(k)) * 3.28084 : 0;
      x = { id: b, d: d, played: pool.some(function (q) { return canon(q.pad) === padId && canon(q.bsk) === b; }) };
      (x.played ? pair : rest).push(x);
    }
    for (i = 0; i < pool.length; i++) { add(canon(pool[i].bsk)); }
    for (pid in pins) { if (pins.hasOwnProperty(pid)) { add(pid); } }
    pair.sort(bySpot); rest.sort(bySpot);
    return { pair: pair, rest: rest };
  }
  function selHole() {
    var b = st.bp, h, id;
    if (!b.pad || !b.bsk) { return null; }
    id = 'H:' + b.pad + '>' + b.bsk; h = H[id];
    if (!h) { var ex = pool.filter(function (q) { return canon(q.pad) === b.pad && canon(q.bsk) === b.bsk; }).sort(function (x, y) { return y.n - x.n; })[0]; if (ex) { h = ex; } }
    if (!h) { h = mkHole(b.pad, b.bsk, b.par); applyPins(); }
    return h;
  }
  function defPar(h) { return h.geo && !h.syn ? h.par : h.geo && h.geo.d * 3.28084 > 350 ? 4 : 3; }
  function suggestNext() {
    var d = D(), ub = usedB(), used = {}, out = [], i, p, fl, c, par4 = 0, pv = null, pv2 = null, j;
    for (i = 0; i < 18; i++) { if (d[i] && i !== st.bi) { used[d[i].id] = 1; if (d[i].par >= 4) { par4++; } } }
    for (j = st.bi - 1; j >= 0; j--) { if (d[j]) { if (!pv) { pv = d[j]; } else if (!pv2) { pv2 = d[j]; } } }
    for (i = 0; i < pool.length; i++) {
      p = pool[i]; if (!p.geo || used[p.id] || ub[canon(p.bsk)] || p.syn || isDup(p) || isRet(p) || avoid(p)) { continue; }
      fl = fit(p, st.bi, d);
      c = fl.c + (st.bi === 15 || st.bi === 16 ? walk(p.geo.b, GEO.park) * (st.bi - 14) * 0.3 : 0);
      if (pv && pv2 && pv.par === p.par && pv2.par === p.par) { c += 0.8; }
      if (p.par >= 4 && par4 >= 3) { c += 1.5; }
      if (pv && holeRel(pv) > 0.1 && exp(p, p.par) - p.par > 0.1) { c += 0.6; }
      if (pv && pv.par !== p.par) { c -= 0.2; }
      if (!USE[p.id]) { c -= 0.2; }
      out.push({ p: p, c: c, fl: fl, pv: pv });
    }
    out.sort(function (a, b) { return a.c - b.c; });
    out = out.slice(0, 5);
    var minW = 1e9, minE = 1e9, maxB = -1, iw = -1, ie = -1, ib = -1;
    out.forEach(function (o, k) {
      var e = exp(o.p, o.p.par) - o.p.par;
      if (o.fl.i < minW) { minW = o.fl.i; iw = k; } if (e < minE) { minE = e; ie = k; } if (bird(o.p) > maxB) { maxB = bird(o.p); ib = k; }
    });
    out.forEach(function (o, k) {
      o.tags = k === 0 ? ['Best fit'] : [];
      if (k === iw && k !== 0) { o.tags.push('Shortest walk'); } if (k === ie && o.tags.length < 2) { o.tags.push('Easiest'); } if (k === ib && o.tags.length < 2) { o.tags.push('Most birdies'); }
      if (o.pv && o.pv.par !== o.p.par && o.tags.length < 2) { o.tags.push('Par change'); }
      if (!USE[o.p.id] && o.tags.length < 2) { o.tags.push('New hole'); }
    });
    return out;
  }
  function nextBlank(from) { var d = D(), i; for (i = from + 1; i < 18; i++) { if (!d[i]) { return i; } } for (i = 0; i < 18; i++) { if (!d[i]) { return i; } } return from; }
  function selSlot(i) {
    var d = D(), h;
    st.bi = i; st.cr = null; st.hover = null; st.bt = d[i] ? 'pick' : 'sug';
    if (d[i]) { h = H[d[i].id]; st.bp = { pad: h.pad, bsk: h.bsk, par: d[i].par }; } else { st.bp = { pad: '', bsk: '', par: 3 }; }
    st.focus = false;
  }
  function addDraft(id, par) {
    var h = H[id], d = D();
    if (!h) { return; }
    keepHole(h); d[st.bi] = { id: id, par: par }; st.draft = d; st.hover = null;
    if (cnt() === 18) {
      snap(); st.slots = d.slice(); st.draft = []; st.base = ''; st.lock = {}; baseGrade = grade(st.slots); st.view = 'route'; st.sel = -1; st.note = null; st.fit = true;
    } else { selSlot(nextBlank(st.bi)); }
    save(); renderAll();
  }
  function startBuild() { st.pop = null; st.draft = D(); st.view = 'build'; st.sel = -1; st.prev = null; st.hd = null; st.tgt = null; selSlot(st.bi >= 0 && st.bi < 18 ? st.bi : nextBlank(-1)); st.fit = true; setCollapsed(false); renderAll(); }
  function opt(v, t, sel) { return '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(t) + '</option>'; }
  function stripHtml() {
    var d = D(), i, h = '<div class="strip" role="group" aria-label="Holes">', cl0, par;
    for (i = 0; i < 18; i++) {
      par = d[i] ? d[i].par : 0;
      h += '<button type="button" class="sc' + (d[i] ? ' on' : '') + '" data-sl="' + i + '" aria-pressed="' + (st.bi === i) + '" aria-label="Hole ' + (i + 1) + (d[i] ? ', par ' + par : ', empty') + '"' + (d[i] ? ' style="background:' + relColor(holeRel(d[i]), tested(H[d[i].id])) + '"' : '') + '><b>' + (i + 1) + '</b>' + (d[i] ? '<small>P' + par + '</small>' : '') + '</button>';
    }
    return h + '</div>';
  }
  function buildHtml() {
    var d = D(), n = cnt(), c = dc(-1, -1, null), g = n ? grade(c.s) : null, h = sheetHead('New layout', true, 'Layout'), i, b = st.bp, sh, pl, bl, fl, cur = d[st.bi];
    h += '<div class="ttl"><b>' + n + ' of 18 holes set</b><span><span id="cloud">' + (st.cloud === 'saved' ? 'Saved to cloud' : st.cloud === 'offline' ? 'Offline, saved on this device' : st.cloud === 'saving' ? 'Saving' : '') + '</span></span></div>';
    h += stripHtml();
    if (n) { h += '<div class="sline"><span class="slt">' + sumText(g) + '</span></div>'; }
    h += '<div class="ttl"><b>Hole ' + (st.bi + 1) + (cur ? ': ' + esc(short(cur.id)) : '') + '</b></div>';
    if (!st.cr) { h += '<div class="seg tb">' + segBtn('data-bt="sug"', st.bt === 'sug', 'Suggested') + segBtn('data-bt="pick"', st.bt === 'pick', 'Pad and basket') + '</div>'; }
    if (st.cr) {
      h += '<div class="sub">New ' + (st.cr.k === 'pad' ? 'pad' : 'basket') + '</div><div class="tools-bar"><input id="cn" type="text" placeholder="Spot name" aria-label="Spot name" value="' + esc(st.cr.name) + '" autocomplete="off"></div>';
      h += '<div class="tools-bar"><button type="button" class="pri" data-a="crok"' + (st.cr.name ? '' : ' disabled') + '>Confirm crosshair location</button><button type="button" data-a="crme"' + (me && st.cr.name ? '' : ' disabled') + '>My location</button><button type="button" data-a="crx">Cancel</button></div>';
    } else if (st.bt === 'pick') {
      pl = padList();
      h += '<div class="sub">Pad</div><div class="fld"><select id="bpad" aria-label="Pad"><option value="">Choose pad</option>';
      for (i = 0; i < pl.length; i++) { h += opt(pl[i].id, tname(pl[i].id) + ' · ' + f(pl[i].w, 1) + ' min walk', b.pad === pl[i].id); }
      h += '</select><button type="button" data-a="newpad">New pad</button></div>';
      h += '<div class="sub">Basket</div><div class="fld"><select id="bbsk" aria-label="Basket"' + (b.pad ? '' : ' disabled') + '><option value="">Choose basket</option>';
      if (b.pad) {
        bl = bskList(b.pad);
        if (bl.pair.length) { h += '<optgroup label="Played from this pad">'; for (i = 0; i < bl.pair.length; i++) { h += opt(bl.pair[i].id, tname(bl.pair[i].id) + ' · ' + Math.round(bl.pair[i].d / 5) * 5 + ' ft', b.bsk === bl.pair[i].id); } h += '</optgroup>'; }
        h += '<optgroup label="Other baskets">'; for (i = 0; i < bl.rest.length; i++) { h += opt(bl.rest[i].id, tname(bl.rest[i].id) + ' · ' + Math.round(bl.rest[i].d / 5) * 5 + ' ft', b.bsk === bl.rest[i].id); } h += '</optgroup>';
      }
      h += '</select><button type="button" data-a="newbsk">New basket</button></div>';
      sh = selHole();
      if (sh) {
        h += '<div class="sub">Par</div><div class="chips">';
        for (i = 3; i <= 5; i++) { h += '<button type="button" data-bpar="' + i + '" aria-pressed="' + (b.par === i) + '">Par ' + i + '</button>'; }
        h += '</div><div class="list">';
        fl = sh.geo ? fit(sh, st.bi, d) : null;
        h += holeRow(sh.id, b.par, { use: true, extra: sh.syn ? 'New combination \u00b7 no history' : '' }) + '</div>';
        if (fl) { h += '<div class="facts"><span>Walk in ' + f(fl.i, 1) + ' min</span>' + (fl.o ? '<span>Walk out ' + f(fl.o, 1) + ' min</span>' : '') + '<span class="' + (fl.x ? 'pos' : '') + '">' + fl.x + ' overlap' + (fl.x === 1 ? '' : 's') + '</span></div>'; }
        h += '<div class="tools-bar"><button type="button" class="pri" data-a="dadd">' + (cur ? 'Replace hole ' : 'Set as hole ') + (st.bi + 1) + '</button>' + (cur ? '<button type="button" data-a="drm">Clear hole</button>' : '') + '</div>';
      } else if (cur) { h += '<div class="tools-bar"><button type="button" data-a="drm">Clear hole</button></div>'; }
    }
    var sg0 = st.cr || st.bt !== 'sug' ? [] : suggestNext();
    if (!st.cr && st.bt === 'sug') { h += '<div class="list">';
    for (i = 0; i < sg0.length; i++) {
      h += holeRow(sg0[i].p.id, sg0[i].p.par, { use: true, attr: 'data-sg="' + esc(sg0[i].p.id) + '"', extra: sg0[i].tags.map(function (t) { return '<span class="tg' + (t === 'Best fit' ? ' top' : '') + '">' + t + '</span>'; }).join('') + walkTxt(sg0[i].fl) + (sg0[i].fl.x ? ' · <span class="ox"><i>X</i>' + sg0[i].fl.x + ' overlap' + (sg0[i].fl.x > 1 ? 's' : '') + '</span>' : '') });
    }
    h += '</div>';
      if (cur) { h += '<div class="tools-bar"><button type="button" data-a="drm">Clear hole</button></div>'; } }
    if (n) { h += '<div class="tools-bar"><button type="button" data-a="dclr">Start over</button></div>'; }
    return h;
  }
  function startHtml() {
    var h = popHead('Start holes') + '<div class="sub">Cards</div><div class="seg">', i, p, k, g;
    for (i = 1; i <= 6; i++) { h += '<button type="button" data-sn="' + i + '" aria-pressed="' + (st.cards === i) + '">' + i + '</button>'; }
    h += '</div>';
    if (st.cards) {
      p = startPlan(st.cards);
      if (!p) { return h + '<div class="empty">-</div>'; }
      h += '<div class="facts"><span>Overlap conflicts ' + p.cf + '</span><span>Total walk ' + f(p.w, 0) + ' min</span></div><div class="list">';
      for (k = 0; k < p.starts.length; k++) {
        i = p.starts[k]; h += '<div class="row num"><span class="n">' + (k + 1) + '</span><span class="l">Start hole ' + (i + 1) + ' ' + esc(short(st.slots[i].id)) + '</span><span class="v">' + f(p.S[i], 1) + ' min walk</span><span class="v"></span></div>';
      }
      h += '</div>';
      if (st.cards === 1 && p.starts[0] > 0) { h += '<button type="button" class="wide" data-a="rot" data-s0="' + p.starts[0] + '">Rotate layout to start at hole ' + (p.starts[0] + 1) + '</button>'; }
    }
    if (me) {
      var bi = -1, bd = 1e9; for (i = 0; i < 18; i++) { g = H[st.slots[i].id].geo; if (g) { var dd2 = mdist([me.lat, me.lon], ll2(g.p)); if (dd2 < bd) { bd = dd2; bi = i; } } }
      if (bi >= 0) { h += '<div class="sub">Nearest hole to you</div>' + navRow('data-i="' + bi + '"', 'Hole ' + (bi + 1) + ' ' + esc(short(st.slots[bi].id)), Math.round(bd) + ' m'); }
    }
    return h;
  }

  function buildUse() {
    var i, j, id, seen;
    USE = {};
    for (i = 0; i < dates.length; i++) {
      seen = {};
      for (j = 0; j < 18; j++) {
        id = seq[dates[i]][j].id; if (seen[id]) { continue; } seen[id] = 1;
        USE[id] = USE[id] || { n: 0, last: -1, dates: [] };
        USE[id].n++; USE[id].dates.push(dates[i]); if (USE[id].last < 0) { USE[id].last = i; }
      }
    }
  }
  function usedTxt(id) { var u = USE[id]; return (u ? u.n : 0) + '/' + dates.length; }
  function lastTxt(id) { var u = USE[id]; return u ? String(u.last) : 'New'; }
  function relTxt(id) { var o = H[id]; return tested(o) ? sg(o.rel, 2) : '-'; }

  function fmtD(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; if (!m) { return d || ''; } return M[parseInt(m[2], 10) - 1] + ' ' + parseInt(m[3], 10) + (m[1] !== String(new Date().getFullYear()) ? ' \u2019' + m[1].slice(2) : ''); }
  function lastLbl(id) { var u = USE[id]; if (!u) { return 'New hole'; } return u.last === 0 ? 'Used last round' : 'Last used ' + u.last + (u.last === 1 ? ' round ago' : ' rounds ago'); }
  function ftLbl(h) { return h.geo ? ftOf(h) + ' ft' : 'No map'; }
  function useLbl(id) { var u = USE[id]; return u ? 'Used ' + usedTxt(id) + ' \u00b7 ' + fmtD(u.dates[0]) : '<span class="pos">New</span>'; }
  /* Buttons never carry grid or flex themselves (iOS 12 Safari ignores it): the inner span lays the row out. */
  function holeRow(id, par, o) {
    var h = H[id], ok = tested(h), col = relColor(exp(h, par) - par, ok), tag = o.attr ? 'button' : 'div', ex = o.extra || '', badge = o.n !== undefined;
    var len = o.ft ? o.ft + ' ft' : h.geo ? (h.geo.pf === 'a' || h.geo.bf === 'a' ? '~' : '') + ftOf(h).replace('approx ', '') + ' ft' : 'No map';
    var score = ok || !h.geo ? '<span class="rt"><b class="' + (ok ? cl(h.rel) : '') + '">' + (ok ? sg(h.rel, 2) : '-') + '</b><small>' + (ok ? 'avg' : 'new') + '</small></span>' : '<span class="rt"><b class="' + cl(exp(h, par) - par) + '">' + sg(exp(h, par) - par, 2) + '</b><small>new</small></span>';
    var row = '<' + tag + (o.attr ? ' type="button" ' + o.attr : '') + ' class="hr"><span class="hri' + (badge ? '' : ' nobdg') + (o.attr ? '' : ' nochev') + '">' + (badge ? '<span class="bdg" style="color:' + col + '">' + o.n + '</span>' : '') +
      '<span class="mid"><b>' + (badge ? '' : '<i class="dot" style="background:' + col + '"></i>') + esc(short(id)) + '</b><small class="met">Par ' + par + ' \u00b7 ' + len + '</small>' + (o.use ? '<small>' + useLbl(id) + '</small>' : '') + (ex ? '<small>' + ex + '</small>' : '') + '</span>' + score + (o.attr ? '<span class="chev" aria-hidden="true">&rsaquo;</span>' : '') + '</span></' + tag + '>';
    if (o.drag === undefined) { return row; }
    /* drag handle to the left: hold and drag to move this hole to a different position in the layout order */
    return '<div class="hrow" data-dragi="' + o.drag + '"><span class="grip" aria-label="Drag to reorder hole ' + o.n + '" role="button" tabindex="0"><i></i></span>' + row + '</div>';
  }
  function navRow(attr, title, sub, right, dot) {
    return '<button type="button" class="hr" ' + attr + '><span class="hri nobdg"><span class="mid"><b>' + (dot ? '<i class="dot" style="background:' + dot + '"></i>' : '') + title + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (right || '<span></span>') + '<span class="chev" aria-hidden="true">&rsaquo;</span></span></button>';
  }
  function roundRow(d, attr) {
    var r = RD[d] || SUM[d];
    return navRow(attr, esc(fmtD(d)), 'Par ' + g18(seq[d]) + ' \u00b7 ' + (r ? r.teams + ' teams \u00b7 best ' + sg(r.best_rel, 0) : 'Not scored'), r ? '<span class="rt"><b class="' + cl(r.avg_rel) + '">' + sg(r.avg_rel, 1) + '</b><small>team avg</small></span>' : '', r ? relColor(r.avg_rel / 18, true) : '#9a9a9a');
  }
  function newHtml() {
    var h = popHead('New layout'), i;
    h += '<button type="button" class="pri wide" data-a="blank">' + (cnt() ? 'Continue draft \u00b7 ' + cnt() + ' of 18' : 'Blank layout') + '</button><div class="sub">Copy a past round</div><div class="list">';
    for (i = 0; i < dates.length; i++) { h += roundRow(dates[i], 'data-base="' + dates[i] + '"'); }
    return h + '</div>';
  }
  function useBase(d) { var h0 = st.slots && st.slots[17] ? JSON.stringify(st.slots) : null; loadBase(d); if (h0) { hist = [h0]; } st.hd = null; st.prev = null; st.fit = true; renderAll(); }
  /* Weeks from the live table hbnf_week_layouts (filled by the hbnf-week-layouts worker from UDisc). Fills any week the static files lack. */
  var SBW = 'https://phcpbvuqibyarpfrftgx.supabase.co/rest/v1/hbnf_week_layouts?select=week_date,layout_name,holes&order=week_date.asc', SBN = 'https://phcpbvuqibyarpfrftgx.supabase.co/rest/v1/hbnf_hole_names?select=position_id,hole_number&kind=eq.basket', WK = {};
  function sbGet(url, cb) {
    var x = new XMLHttpRequest();
    try {
      x.open('GET', url, true); x.setRequestHeader('apikey', SK); x.setRequestHeader('Authorization', 'Bearer ' + SK);
      x.onload = function () { var j = null; try { if (x.status === 200) { j = JSON.parse(x.responseText); } } catch (e) { j = null; } cb(j); };
      x.onerror = function () { cb(null); }; x.send();
    } catch (e) { cb(null); }
  }
  function mergeWeeks(done) {
    var fin = false, to;
    sbGet('https://phcpbvuqibyarpfrftgx.supabase.co/rest/v1/rpc/hbnf_week_summaries', function (j) { if (j) { SUM = j; if (st.sheet || $('sheet')) { try { renderSheet(); } catch (e) { /* not ready */ } } } });
    function go() { if (!fin) { fin = true; clearTimeout(to); done(); } }
    to = setTimeout(go, 5000);
    sbGet(SBW, function (rows) {
      if (fin || !rows) { go(); return; }
      sbGet(SBN, function (nm) {
        if (fin) { return; }
        var bn = {}, i;
        for (i = 0; nm && i < nm.length; i++) { if (nm[i].hole_number) { bn[nm[i].position_id] = nm[i].hole_number; } }
        try { addWeeks(rows, bn); } catch (e) { if (window.console) { console.error('weeks', e); } }
        go();
      });
    });
  }
  function addWeeks(rows, bn) {
    var idx = {}, cand = [], k, g, r, i, c, d, hs, by, t, id, a, b, lbl, add = 0;
    if (!GEO) { return; }
    for (k in H) { if (H.hasOwnProperty(k) && H[k].geo && GEO.nodes[H[k].geo.p] && GEO.nodes[H[k].geo.b]) { g = H[k].geo; idx[g.p.split('|')[1] + '>' + g.b.split('|')[1]] = k; cand.push([k, g]); } }
    for (r = 0; r < rows.length; r++) {
      d = rows[r].week_date; hs = rows[r].holes;
      if (!d || !hs || seq[d] && dates.indexOf(d) >= 0) { continue; }
      by = []; for (i = 0; i < hs.length; i++) { if (hs[i] && hs[i].n >= 1 && hs[i].n <= 18) { by[hs[i].n - 1] = hs[i]; } }
      for (i = 0, k = true; i < 18; i++) { if (!by[i]) { k = false; } }
      if (!k) { continue; }
      seq[d] = []; WK[d] = by;
      for (i = 0; i < 18; i++) {
        t = by[i]; id = idx[t.tee_id + '>' + t.target_id];
        if (!id && t.tee && t.basket) {
          for (c = 0; c < cand.length && !id; c++) {
            a = GEO.nodes[cand[c][1].p]; b = GEO.nodes[cand[c][1].b];
            if (cand[c][1].par === t.par && mdist(t.tee, [a[0], a[1]]) < 12 && mdist(t.basket, [b[0], b[1]]) < 12) { id = cand[c][0]; }
          }
        }
        if (!id) {
          id = 'W:' + t.tee_id + '>' + t.target_id;
          if (!H[id]) {
            lbl = t.page_label && t.page_label !== 'Standard' ? t.page_label : (t.tee_label || 'Tee') + ' to ' + (bn && bn[t.target_id] ? 'Basket ' + bn[t.target_id] : (t.basket_label || 'basket'));
            H[id] = { id: id, label: lbl, par: t.par || 3, pad: 'W:pad:' + t.tee_id, bsk: 'W:bsk:' + t.target_id, n: 0, avg: undefined, rel: undefined, bird: undefined, bog: 0, occ: [] };
          }
        }
        seq[d][i] = { id: id, par: t.par || 3 };
      }
      dates.push(d); add++;
      enc.layouts = enc.layouts || {};
      if (!enc.layouts[d]) { enc.layouts[d] = { name: rows[r].layout_name || '' }; }
    }
    if (add) { dates.sort().reverse(); }
  }
  function histDetail(d) {
    var lay = enc.layouts || {}, sl = seq[d], g = grade(sl), rr = RD[d] || SUM[d], i, h = '<div class="inl">';
    if ((lay[d] || {}).name) { h += '<div class="sub">' + esc(lay[d].name) + '</div>'; }
    h += '<button type="button" class="pri wide" data-a="loadh">Use this layout</button>';
    h += '<div class="sline"><span class="slt">' + (rr ? 'Team avg ' + sg(rr.avg_rel, 1) + ' \u00b7 Best ' + sg(rr.best_rel, 0) + ' \u00b7 ' + rr.teams + ' teams' : '<span class="pos">Not scored</span>') + ' \u00b7 Expected ' + sg(g.rel, 1) + '</span></div><div class="list">';
    for (i = 0; i < 18; i++) { var rc = rpRec(d, i); h += holeRow(sl[i].id, sl[i].par, { n: i + 1, use: true, ft: (rc && rc.ft) || (WK[d] && WK[d][i] && WK[d][i].distance_ft), extra: rc && rc.letter ? 'Target ' + esc(rc.letter) : '' }); }
    return h + '</div></div>';
  }
  function histHtml() {
    var h = sheetHead('Past layouts', false) + '<div class="list">', i;
    for (i = 0; i < dates.length; i++) { h += roundRow(dates[i], 'data-h="' + dates[i] + '" aria-expanded="' + (st.hd === dates[i]) + '"'); if (st.hd === dates[i]) { h += histDetail(dates[i]); } }
    return h + '</div>';
  }
  function g18(sl) { var t = 0, i; for (i = 0; i < sl.length; i++) { t += sl[i].par; } return t; }
  function sheetHead(title, back, backLabel) {
    return '<div class="ph">' + (back ? '<button type="button" class="bk" data-a="back" aria-label="Back">&lsaquo; ' + (backLabel || 'Layout') + '</button>' : '') + '<h2>' + esc(title) + '</h2></div>';
  }
  function statCell(label, val, sub, cls) { return '<div class="cell"><small>' + label + '</small><strong class="' + (cls || '') + '">' + val + '</strong><small class="sb ' + (cls || '') + '">' + (sub || '') + '</small></div>'; }
  function dd(x, y) { return Math.abs(x - y) < 0.05 ? null : x - y; }
  function dsub(d, unit) { return d === null ? 'same as start' : sg(d, 1) + (unit || '') + ' vs start'; }
  function sumText(g) { return 'Par ' + g.par + ' \u00b7 <span class="' + cl(g.rel) + '">' + sg(g.rel, 1) + '</span> \u00b7 ' + f(g.walk, 0) + ' min walk \u00b7 <span class="' + (g.cross ? 'pos' : '') + '">' + g.cross + (g.cross === 1 ? ' overlap' : ' overlaps') + '</span>'; }
  function scoreHtml(g) {
    return '<button type="button" class="sline" data-a="more" aria-label="Layout stats"><span class="slt">' + sumText(g) + '</span> <span class="slm">&rsaquo;</span></button>';
  }
  function statsHtml() {
    var g = grade(st.slots), b = baseGrade || g, n = histRel.length + 1;
    return popHead('Stats') + '<div class="cards">' + statCell('Par', g.par, 'total', '') + statCell('Vs par', sg(g.rel, 1), dsub(dd(g.rel, b.rel)), cl(dd(g.rel, b.rel) || 0)) + statCell('Expected score', f(g.exp, 1), 'team strokes', '') + statCell('Rank', rank(g.rel) + ' of ' + n, '1 = easiest', '') +
      statCell('Front 9', sg(g.front, 1), 'to par', '') + statCell('Back 9', sg(g.back, 1), 'to par', '') + statCell('Birdie chances', f(g.bird, 1), 'per round', '') + statCell('Hard holes', g.hard, '15%+ bogeys', '') + statCell('Walk', f(g.walk, 0) + ' min', dsub(dd(g.walk, b.walk), ' min'), '') + statCell('Throw', Math.round(g.ft / 10) * 10, 'feet total', '') + statCell('Overlaps', g.cross, 'crossing fairways', g.cross ? 'pos' : '') + statCell('Untested', g.untested, 'few rounds', g.untested ? 'pos' : '') + '</div>';
  }
  /* ---- Print: players' layout, light placement guides, pull flags ---- */
  function bname(id) { var n = tname(id); return /^\d+$/.test(n) ? 'Basket ' + n : n; }
  function nextTue() { var d = new Date(), k = (2 - d.getDay() + 7) % 7; d.setDate(d.getDate() + k); return (d.getMonth() + 1) + '/' + d.getDate() + '/' + String(d.getFullYear()).slice(2); }
  /* Per hole: does a later hole reuse this pad or basket? keep = that later hole number, 0 = pull after this hole. */
  function pullInfo(slots) {
    var out = [], i, j, h, g, pk, bk;
    for (i = 0; i < slots.length; i++) {
      h = H[slots[i].id]; pk = 0; bk = 0;
      for (j = i + 1; j < slots.length; j++) {
        g = H[slots[j].id];
        if (!pk && canon(g.pad) === canon(h.pad)) { pk = j + 1; }
        if (!bk && canon(g.bsk) === canon(h.bsk)) { bk = j + 1; }
      }
      out.push({ pad: pk, bsk: bk });
    }
    return out;
  }
  function pullTxt(pi) {
    if (!pi.pad && !pi.bsk) { return '<span class="pl p">Pull pad + basket</span>'; }
    function one(label, k) { return k ? '<span class="pl k">Keep ' + label + ' · again H' + k + '</span>' : '<span class="pl p">Pull ' + label + '</span>'; }
    return one('pad', pi.pad) + one('basket', pi.bsk);
  }
  /* One physical light per distinct pad / basket in the layout. */
  function lightPoints(slots) {
    var m = {}, a = [], i, h, k, id, key, e;
    for (i = 0; i < slots.length; i++) {
      h = H[slots[i].id];
      for (k = 0; k < 2; k++) {
        id = canon(k ? h.bsk : h.pad); key = (k ? 'b|' : 'p|') + id;
        if (!m[key]) { m[key] = { kind: k ? 'bsk' : 'pad', id: id, name: k ? bname(id) : tname(id), holes: [], hid: [], pos: null }; a.push(m[key]); }
        e = m[key]; if (e.holes.indexOf(i + 1) < 0) { e.holes.push(i + 1); } e.hid.push(h.id);
      }
    }
    a.forEach(function (e) { e.pos = tpos({ id: e.id, holes: e.hid }); });
    return a;
  }
  var WALK = 1.25 / 1.3, PLACE = 20; /* m/s over straight-line meters with a path factor; seconds per light */
  function mkDist(P, N) {
    var n = P.length, D = [], i, j, m, v;
    for (i = 0; i < n; i++) { D.push([]); for (j = 0; j < n; j++) {
      if (i === j) { D[i].push(0); continue; }
      v = mdist(P[i], P[j]) * 1.2 / 65 * 60; m = N && GEO && N[i] && N[j] && TI[N[i]] !== undefined && TI[N[j]] !== undefined ? GEO.t[TI[N[i]]][TI[N[j]]] : null;
      if (m !== null && m !== undefined && m * 60 < v) { v = m * 60; }
      D[i].push(v * WALK);
    } }
    return D;
  }
  function pathLen(o, D) { var t = 0, i, p = 0; for (i = 0; i < o.length; i++) { t += D[p][o[i]]; p = o[i]; } return o.length ? t + D[p][0] : t; }
  /* Open path from node 0 through every index in set: nearest neighbour, then 2-opt and or-opt until no gain. */
  function solveSet(set, D) {
    if (set.length < 2) { return set.slice(); }
    var best = null, bl = 1e18, s, rest, o, cur, p, bi, bd, i, j, k;
    for (s = 0; s < Math.min(set.length, 8); s++) {
      rest = set.slice(); o = []; p = 0;
      if (s) { k = (s * 7) % rest.length; o.push(rest[k]); p = rest[k]; rest.splice(k, 1); }
      while (rest.length) { bi = 0; bd = 1e18; for (i = 0; i < rest.length; i++) { if (D[p][rest[i]] < bd) { bd = D[p][rest[i]]; bi = i; } } p = rest[bi]; o.push(p); rest.splice(bi, 1); }
      cur = pathLen(o, D); var imp = true, n = o.length, c, t2;
      while (imp) {
        imp = false;
        for (i = 0; i < n - 1; i++) { for (j = i + 1; j < n; j++) { t2 = o.slice(0, i).concat(o.slice(i, j + 1).reverse(), o.slice(j + 1)); c = pathLen(t2, D); if (c < cur - 0.01) { o = t2; cur = c; imp = true; } } }
        for (i = 0; i < n; i++) { for (j = 0; j < n; j++) { if (i === j) { continue; } t2 = o.slice(); var mv = t2.splice(i, 1)[0]; t2.splice(j, 0, mv); c = pathLen(t2, D); if (c < cur - 0.01) { o = t2; cur = c; imp = true; } } }
      }
      if (cur < bl) { bl = cur; best = o; }
    }
    return best;
  }
  function secs(o, D) { return pathLen(o, D) / WALK + o.length * PLACE; }
  /* Spots that must stay with one person: anything within NEAR m, and same-number pads or baskets within SAME m. */
  var NEAR = 30, SAME = 55;
  function lightGroups(known) {
    var g = known.map(function (_, i) { return [i + 1]; }), again = true, i, j;
    function num(p) { var m = /(\d+)/.exec(p.name); return m ? m[1] : null; }
    function tie(a, b) { var x = known[a - 1], y = known[b - 1], d = mdist(x.pos, y.pos); return d <= NEAR || (x.kind === y.kind && d <= SAME && num(x) !== null && num(x) === num(y)); }
    function span(a, b) { var u = a.concat(b), m = 0; u.forEach(function (p) { u.forEach(function (q) { m = Math.max(m, mdist(known[p - 1].pos, known[q - 1].pos)); }); }); return m; }
    while (again) {
      again = false;
      for (i = 0; i < g.length && !again; i++) {
        for (j = i + 1; j < g.length; j++) {
          if (g[i].some(function (a) { return g[j].some(function (b) { return tie(a, b); }); }) && span(g[i], g[j]) <= SAME) { g[i] = g[i].concat(g[j]); g.splice(j, 1); again = true; break; }
        }
      }
    }
    return g;
  }
  /* Closed walk from the parking lot; walked in the direction whose first light is nearest the car. */
  function walkRoute(set, D) { var o = solveSet(set, D); if (o.length > 1 && D[0][o[o.length - 1]] < D[0][o[0]]) { o.reverse(); } return o; }
  /* Two people: cut the course with one straight line so their areas never interleave; take the cut that finishes soonest. */
  function solveTwo(known, D) {
    var xy = known.map(function (p) { return mxy(p.pos); }), groups = lightGroups(known), best = null, bc = 1e18, seen = {}, deg, k;
    function mid(g, c, s) { return g.reduce(function (t, i) { return t + xy[i - 1][0] * c + xy[i - 1][1] * s; }, 0) / g.length; }
    for (deg = 0; deg < 180; deg += 5) {
      var c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
      var order = groups.slice().sort(function (a, b) { return mid(a, c, s) - mid(b, c, s); });
      for (k = 1; k < order.length; k++) {
        var A = [].concat.apply([], order.slice(0, k)), B = [].concat.apply([], order.slice(k));
        var key = A.slice().sort().join(), alt = B.slice().sort().join();
        if (seen[key] || seen[alt]) { continue; }
        seen[key] = 1;
        var ra = walkRoute(A, D), rb = walkRoute(B, D), ta = secs(ra, D), tb = secs(rb, D), cost = Math.max(ta, tb) + 0.35 * (ta + tb);
        if (cost < bc) { bc = cost; best = ta >= tb ? [ra, rb] : [rb, ra]; }
      }
    }
    return best || [walkRoute([].concat.apply([], groups), D), []];
  }
  function lightPlan() {
    var pts = lightPoints(st.slots), park = GEO && GEO.park && GEO.nodes[GEO.park] ? ll2(GEO.park) : null, known = [], unk = [];
    pts.forEach(function (p) { (p.pos && park ? known : unk).push(p); });
    var P = [park || [33.698, -118.0075]].concat(known.map(function (p) { return p.pos; })), N = [GEO && GEO.park ? GEO.park : null].concat(known.map(function (p) { return ppos(p.id) ? null : (PN[p.id] || null); })), D = mkDist(P, N), idx = known.map(function (_, i) { return i + 1; });
    var one = walkRoute(idx, D), two = known.length > 1 ? solveTwo(known, D) : [one, []];
    function mk(o, extra) { return { legs: o.map(function (i) { return { pt: known[i - 1] }; }).concat((extra || []).map(function (u) { return { pt: u }; })), sec: secs(o, D) }; }
    return { one: mk(one, unk), two: [mk(two[0], unk), mk(two[1])], unk: unk.length };
  }
  var PCSS = '@page{size:letter;margin:.35in}*{box-sizing:border-box}body{margin:0;font:11pt/1.25 -apple-system,Helvetica,Arial,sans-serif;color:#000;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    'h1{font-size:13pt;margin:0 0 4pt}' +
    '.sheet{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:4.6in 4.6in;width:7.3in;height:9.2in;overflow:hidden;break-inside:avoid}' +
    '.card{border:1px dashed #888;padding:.08in .12in;overflow:hidden;background:#fff}.card h1{display:flex;justify-content:space-between;align-items:baseline;gap:8pt;border-bottom:2px solid #000;padding-bottom:3pt;margin-bottom:3pt}' +
    '.card table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:9.5pt;line-height:1.05}.card th{font-size:7.5pt;text-align:left;color:#444;text-transform:uppercase;letter-spacing:.04em;padding:1pt 3pt}' +
    '.card td{padding:1.1pt 3pt;border-top:1px solid #bbb;overflow-wrap:anywhere}.card .c1{width:8%}.card .c4{width:14%}.card .c5{width:11%}.card td.n{font-weight:800;font-size:10.5pt}.card td.p,.card th.p{text-align:center;font-weight:800}.card td.ln,.card th.ln{text-align:right;padding-right:7pt}.card td.ln{color:#444;font-size:8pt;white-space:nowrap;padding-left:0}' +
    '.pc{display:inline-block;min-width:.2in;text-align:center;border:1.5px solid #000;border-radius:50%;padding:0 1pt;font-weight:800}.md{font-size:7pt;font-weight:800;letter-spacing:.04em;text-transform:uppercase;border:1px solid #000;border-radius:3pt;padding:0 2pt;white-space:nowrap}' +
    '.guide{min-width:0}.cols,.pg.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:.18in;width:7.3in}' +
    '.hd2{display:flex;justify-content:space-between;gap:6pt;align-items:baseline;border-bottom:2.5pt solid #000;padding:0 7pt 3pt;font-weight:800;font-size:11.5pt}.hd2 span{font-weight:600;font-size:9.5pt}' +
    'table.g{width:100%;border-collapse:collapse;font-size:11.5pt;line-height:1.15}table.g tr{break-inside:avoid}table.g td{padding:5.5pt 3pt;border-bottom:1px solid #aaa;vertical-align:middle}' +
    'table.g td.n{width:.34in;padding-left:7pt;font-size:9.5pt;color:#444;font-weight:700}table.g td.bx{width:.26in;font-size:14pt}table.g td.hs{width:1in;text-align:right;padding-right:8pt}' +
    'tr.pad td{background:#ececec;border-bottom-color:#777}tr.pad td.n{border-left:6pt solid #000;padding-left:5pt;color:#000}tr.pad .nm{font-weight:800}tr.bsk td.n{border-left:6pt solid transparent;padding-left:5pt}tr.bsk .nm{padding-left:14pt;font-weight:500}' +
    '.nm{display:block}.tg{display:inline-block;width:.5in;font-size:7pt;font-weight:800;letter-spacing:.05em;margin-right:4pt;vertical-align:1pt;background:none}.tg.pad{color:#000}.tg.bsk{color:#555}' +
    '.hn{display:inline-block;min-width:.25in;text-align:center;font-weight:800;font-size:10pt;border:1.6px solid #000;border-radius:50%;padding:0 2pt;margin:1pt 0 1pt 3pt;background:#fff}' +
    '.pg>h1{width:7.3in;padding:0 7pt}.pair{break-inside:avoid;overflow:hidden}.pair.half{height:4.55in}.pair+.pair{border-top:1px dashed #888;padding-top:.08in}.half h1{font-size:11pt;margin:0 0 2pt}.half .hd2{font-size:9.5pt}.half .hd2 span{font-size:8pt}.half table.g{font-size:9pt;line-height:1.05}.half table.g td{padding-top:1pt;padding-bottom:1pt}.half table.g td.n{font-size:8pt;width:.28in}.half table.g td.bx{font-size:9pt;line-height:1;width:.2in}.half table.g td.hs{width:.8in}.half .hn{font-size:7.5pt;margin-top:0;margin-bottom:0;min-width:.18in;border-width:1.2px}.half .tg{width:.42in;font-size:6pt}table.t1 td{padding-top:3.2pt;padding-bottom:3.2pt}table.t1 td.bx{font-size:11pt;line-height:1}table.t2{font-size:10pt}table.t2 td{padding-top:1pt;padding-bottom:1pt}table.t2 td.bx{font-size:10pt;line-height:1}table.t2 .hn{font-size:8.5pt;margin-top:0;margin-bottom:0}';
  var SCSS = '@media screen{html{-webkit-text-size-adjust:100%}body{padding:0 12px 28px;padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right))}' +
    '.tb{position:sticky;top:0;z-index:5;display:flex;gap:8px;align-items:center;margin:0 -12px 12px;padding:calc(8px + env(safe-area-inset-top,0px)) 12px 8px;background:#292119}' +
    '.tb button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:0 18px;border:1px solid #6d7354;border-radius:8px;background:#3a3024;color:#f4ecdf;font:700 16px/1 -apple-system,Helvetica,Arial,sans-serif;cursor:pointer}.tb .sp{flex:1}.tb button.pri{background:#55603f;border-color:#8fcf8f}' +
    '.sheet{display:block;width:auto;height:auto;max-width:520px;margin:0 auto}.sheet .card+.card{display:none}.card{padding:10px 10px;border-style:solid}.card h1{font-size:19px}.card table{font-size:clamp(13px,3.7vw,16px)}.card td{padding:7px 3px}.card th{font-size:10px}.card td.n{font-size:clamp(13px,3.8vw,17px)}.card td.ln{font-size:12px}.card .md{font-size:9px}' +
    '.cols,.pg.two{display:block;width:auto;max-width:640px;margin:0 auto}.pg.two .guide+.guide,.pair+.pair{display:none}.pair.half{height:auto}.half h1{font-size:19px}.half .hd2{font-size:17px}.half .hd2 span{font-size:13px}.half table.g{font-size:clamp(15px,4vw,18px)}.half table.g td{padding-top:9px;padding-bottom:9px}.half table.g td.n{font-size:13px;width:34px}.half table.g td.bx{width:28px;font-size:20px}.half table.g td.hs{width:86px}.half .hn{font-size:14px;min-width:28px}.half .tg{width:auto;font-size:10px}.cols .guide+.guide{margin-top:20px}.pg>h1{width:auto;max-width:640px;margin:0 auto 8px}' +
    'table.g{font-size:clamp(15px,4vw,18px)}table.g td{padding-top:9px;padding-bottom:9px}table.g td.n{font-size:13px;width:34px}table.g td.bx{width:28px;font-size:20px}table.g td.hs{width:86px}.tg{display:block;width:auto;font-size:10px}tr.bsk .tg{padding-left:0}.hn{min-width:28px;font-size:14px}.hd2{font-size:17px}.hd2 span{font-size:13px}}' +
    '@media print{.tb{display:none}}';
  /* The document is laid over this page and printed with it: iOS treats print() from a frame as automatic printing and blocks it. */
  function closeDoc() { var f = document.getElementById('docfr'); if (f) { f.parentNode.removeChild(f); document.documentElement.classList.remove('docopen'); } }
  /* #docfr is plain light DOM (see printDoc below), appended inside body.hbnf-studio, so the
     builder's own ".card"/".tg" rules (scoped ".hbnf-studio .card" etc.) outrank the sheet's bare
     ".card"/".tg" by specificity and bleed a dark card background and chip styling into the
     printed player sheet and light guide. Prefixing every sheet selector with "#docfr" (an ID
     selector always outranks ".hbnf-studio X") restores the isolation a shadow root used to give,
     without reintroducing the shadow-root/iOS print() bug this replaced. */
  function scopeCSS(css, prefix) {
    var out = '', i = 0, n = css.length;
    function readSelector() { var s = i; while (i < n && css[i] !== '{') { i++; } return css.slice(s, i); }
    function readBlockBody() { var s = i; i++; while (i < n && css[i] !== '}') { i++; } i++; return css.slice(s, i); }
    while (i < n) {
      while (i < n && /\s/.test(css[i])) { out += css[i]; i++; }
      if (i >= n) { break; }
      if (css[i] === '@') {
        var s = i; while (i < n && css[i] !== '{') { i++; }
        out += css.slice(s, i) + '{'; i++;
        var depth = 1, innerStart = i;
        while (i < n && depth > 0) { if (css[i] === '{') { depth++; } else if (css[i] === '}') { depth--; if (!depth) { break; } } i++; }
        out += scopeCSS(css.slice(innerStart, i), prefix) + '}'; i++;
      } else {
        var sel = readSelector();
        out += sel.split(',').map(function (p) { p = p.replace(/^\s+|\s+$/g, ''); return p ? prefix + ' ' + p : p; }).join(',');
        out += readBlockBody();
      }
    }
    return out;
  }
  var HCSS = '.doc{min-height:100%;background:#fff;color:#000;text-align:left}';
  var OCSS = '#docfr{position:fixed;left:0;top:0;right:0;bottom:0;overflow:auto;-webkit-overflow-scrolling:touch;z-index:2147483100;background:#fff}html.docopen,html.docopen body{overflow:hidden}' +
    '@media print{html.docopen,html.docopen body{overflow:visible!important;height:auto!important;min-height:0!important;margin:0!important;padding:0!important;background:#fff!important}html.docopen body>*:not(#docfr){display:none!important}#docfr{position:static!important;overflow:visible!important}}';
  function printDoc(title, body) {
    closeDoc();
    var d = document.createElement('div'); d.id = 'docfr'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', title);
    /* Light DOM, not a shadow root: Safari/iOS (incl. iPadOS) does not reliably run @media print
       rules, or print any content at all, inside a shadow root, so window.print() below produced
       a blank or unstyled page there. Everything but #docfr is still hidden at print time by OCSS. */
    var page = (PCSS.match(/^@page\{[^}]*\}/) || [''])[0];
    var css = (PCSS.slice(page.length) + SCSS).replace(/html\{-webkit-text-size-adjust:100%\}/, '').replace(/(^|[{}])body\{/g, '$1.doc{');
    css = scopeCSS(HCSS + css, '#docfr');
    d.innerHTML = '<style>' + css + '</style><div class="doc"><div class="tb"><button type="button" id="bk">Back</button><span class="sp"></span><button type="button" id="op">Open page</button><button type="button" class="pri" id="pr">Print</button></div>' + body + '</div>';
    var st0 = document.createElement('style'); st0.id = 'docfr-css'; st0.textContent = page + OCSS;
    var old = document.getElementById('docfr-css'); if (old) { old.parentNode.removeChild(old); }
    document.head.appendChild(st0);
    document.body.appendChild(d);
    document.documentElement.classList.add('docopen');
    d.querySelector('#bk').onclick = closeDoc;
    d.querySelector('#pr').onclick = function () { try { window.print(); } catch (e) { if (window.console) { console.error('print', e); } } };
    d.querySelector('#op').onclick = function () { var h = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>' + PCSS + SCSS + '</style></head><body><div class="doc">' + body + '</div></body></html>', u = URL.createObjectURL(new Blob([h], { type: 'text/html' })), w = window.open(u, '_blank'); if (!w) { location.href = u; } };
  }
  function typedName() { var e = $('ptt'); if (e) { st.pt = e.value; } return String(st.pt || '').replace(/^\s+|\s+$/g, ''); }
  /* An unedited historical round needs no name: documents are titled by its date. */
  function histTitle() {
    var b = st.base, q, i;
    if (!b || !seq[b] || !st.slots || st.slots.length !== seq[b].length) { return ''; }
    q = seq[b];
    for (i = 0; i < q.length; i++) { if (!st.slots[i] || st.slots[i].id !== q[i].id || st.slots[i].par !== q[i].par) { return ''; } }
    return 'Round ' + b;
  }
  function ptitle() { var n = new Date(), z = function (v) { return (v < 10 ? '0' : '') + v; }; return typedName() || histTitle() || 'HB Glow Layout ' + z(n.getMonth() + 1) + '.' + z(n.getDate()) + '.' + String(n.getFullYear()).slice(2); }
  function needName(strict) { if (strict ? typedName() : ptitle()) { return false; } var e = $('ptt'); if (e) { e.setAttribute('aria-invalid', 'true'); e.focus(); } return true; }
  /* Course marks (mando, OB) within 10 m of the hole line, shown as small tags beside the basket. */
  function fxTags(fx) { var o = []; if (!fx) { return o; } if (fx.m === 'L') { o.push('Mando \u2190'); } else if (fx.m === 'R') { o.push('Mando \u2192'); } else if (fx.m === 'D') { o.push('Double mando'); } if (fx.o === 'H') { o.push('Hazard'); } else if (fx.o === 'B') { o.push('OB'); } return o; }
  function fxSet(fx, k, v) { var n = { m: fx && fx.m, o: fx && fx.o }; if (k === 'clr') { return undefined; } n[k] = n[k] === v ? undefined : v; if (!n.m && !n.o) { return undefined; } var r = {}; if (n.m) { r.m = n.m; } if (n.o) { r.o = n.o; } return r; }
  function fxBtns(fx, pre) { return segBtn(pre + 'm|L"', fx && fx.m === 'L', 'Mando \u2190') + segBtn(pre + 'm|R"', fx && fx.m === 'R', 'Mando \u2192') + segBtn(pre + 'm|D"', fx && fx.m === 'D', 'Double mando') + segBtn(pre + 'o|H"', fx && fx.o === 'H', 'Hazard') + segBtn(pre + 'o|B"', fx && fx.o === 'B', 'OB') + segBtn(pre + 'c|x"', false, 'Clear'); }
  function holeMods(slot) { return fxTags(slot && slot.fx); }
  function playerSheet() {
    var t = ptitle(), g = g18(st.slots), rows = '', i, h, c = '', pr, ln, md;
    for (i = 0; i < 18; i++) {
      h = H[st.slots[i].id]; pr = st.slots[i].par; ln = h.geo ? ftOf(h).replace('approx ', '~') : ''; md = holeMods(st.slots[i]);
      rows += '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(tname(canon(h.pad))) + '</td><td>' + esc(bname(canon(h.bsk))) + md.map(function (x) { return ' <span class="md">' + esc(x) + '</span>'; }).join('') + '</td><td class="ln">' + ln + '</td><td class="p">' + (pr === 3 ? '3' : '<span class="pc">' + pr + '</span>') + '</td></tr>';
    }
    c = '<div class="card"><h1><span>' + esc(t) + '</span><span>Par ' + g + '</span></h1><table><colgroup><col class="c1"><col><col><col class="c4"><col class="c5"></colgroup><tr><th></th><th>Tee pad</th><th>Basket</th><th class="ln">Ft</th><th class="p">Par</th></tr>' + rows + '</table></div>';
    printDoc(t + ' layout', '<div class="sheet">' + c + c + c + c + '</div>');
  }
  function guideRows(legs) {
    var h = '', i, e, hs;
    for (i = 0; i < legs.length; i++) {
      e = legs[i].pt;
      hs = e.kind === 'pad' ? e.holes.map(function (n) { return '<span class="hn">' + n + '</span>'; }).join('') : '';
      h += '<tr class="' + e.kind + '"><td class="n">' + (i + 1) + '</td><td class="bx">&#9744;</td><td><span class="nm"><span class="tg ' + e.kind + '">' + (e.kind === 'pad' ? 'PAD' : 'BASKET') + '</span>' + esc(e.name) + (e.pos ? '' : ' (no location)') + '</span></td><td class="hs">' + hs + '</td></tr>';
    }
    return h;
  }
  function counts(legs) { var b = 0, p = 0; legs.forEach(function (l) { if (l.pt.kind === 'pad') { p++; } else { b++; } }); return b + ' baskets · ' + p + ' pads'; }
  function lightGuide(n) {
    var t = ptitle(), pl = lightPlan(), body, hd = esc(t) + ' · Lights · ';
    function col(label, legs) { return '<div class="guide"><div class="hd2">' + label + '<span>' + counts(legs) + '</span></div><table class="g' + (legs.length > 30 ? ' t2' : legs.length > 22 ? ' t1' : '') + '">' + guideRows(legs) + '</table></div>'; }
    if (n === 1) { var one = col(hd + '1 person', pl.one.legs); body = '<div class="pg two">' + one + one + '</div>'; }
    else {
      var half = Math.max(pl.two[0].legs.length, pl.two[1].legs.length) <= 19, set = '<div class="pair' + (half ? ' half' : '') + '"><h1>' + hd + '2 people</h1><div class="cols">' + col('Person 1', pl.two[0].legs) + col('Person 2', pl.two[1].legs) + '</div></div>';
      var rows = Math.max(pl.two[0].legs.length, pl.two[1].legs.length) || 1, rh = Math.min(0.34, 3.85 / rows);
      /* rows stretch so each copy fills its half of the sheet */
      var fill = half ? '<style>@media print{.half table.g td{height:' + rh.toFixed(3) + 'in;vertical-align:middle}.half table.g{font-size:' + Math.min(12, Math.max(9, rh * 44)).toFixed(1) + 'pt}}</style>' : '';
      body = fill + '<div class="pg">' + set + (half ? set : '') + '</div>';
    }
    printDoc(t + ' light guide', body);
  }
  function actBtn(a, label, path, extra) { return '<button type="button" data-a="' + a + '"' + (extra || '') + '><span><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="' + path + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><em>' + label + '</em></span></button>'; }
  function printBar() {
    return '<label class="nmf"><span>Layout name</span><input id="ptt" type="text" maxlength="40" placeholder="' + esc(histTitle() || 'Name this layout') + '" value="' + esc(st.pt || '') + '" autocomplete="off" autocorrect="off" autocapitalize="words" enterkeyhint="done"></label><div class="actbar">' +
      actBtn('auto', 'Auto build', "M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z", ' id="auto" class="pri"') + actBtn('newl', cnt() ? 'Draft ' + cnt() + '/18' : 'New', "M12 5v14M5 12h14") + actBtn('starts', 'Start holes', "M6 21V4M6 4h12l-3 4 3 4H6") + actBtn('pm', 'Print', "M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z", ' aria-label="Print" aria-expanded="' + (!!st.pm) + '"') + '</div>' +
      (st.pm ? '<div class="pm"><button type="button" data-a="plp">Players\' sheet</button><button type="button" data-a="plg1">Lights \u00b7 1 person</button><button type="button" data-a="plg2">Lights \u00b7 2 people</button></div>' : '');
  }
  function routeHtml() {
    if (!st.slots || !st.slots[17]) { return ''; } /* saved state can answer before the course data has loaded */
    var g = grade(st.slots), b = baseGrade || g, cg = geoStats(st.slots), h = '', i, s;
    if (st.sel >= 0) {
      s = st.slots[st.sel];
      return '<div class="list" role="list"><div class="hd"><button type="button" class="bk" data-a="hback" aria-label="Back to layout">Done</button><h2>' + (st.it === 'edit' ? 'Edit' : 'Swap') + ' hole ' + (st.sel + 1) + '</h2><span class="stp"><button type="button" data-a="hprev" aria-label="Previous hole"' + (st.sel === 0 ? ' disabled' : '') + '>&lsaquo;</button><button type="button" data-a="hnext" aria-label="Next hole"' + (st.sel === 17 ? ' disabled' : '') + '>&rsaquo;</button></span></div>' +
        holeRow(s.id, s.par, { n: st.sel + 1, attr: 'data-i="' + st.sel + '" aria-expanded="true"', extra: dupTag(st.sel) + (cg.hit[st.sel] ? '<span class="ox"><i>X</i>Overlaps ' + cg.hit[st.sel].join(', ') + '</span>' : '') + (st.lock[st.sel] ? (cg.hit[st.sel] ? ' \u00b7 ' : '') + 'Locked' : '') + (isRet(H[s.id]) ? ' \u00b7 <span class="pos">Retired location</span>' : '') }) +
        (dupOf(st.sel) >= 0 ? '<div class="dupb"><b>Same as hole ' + (dupOf(st.sel) + 1) + '</b><span>Pick a different hole ' + (st.sel + 1) + ' below, or change hole ' + (dupOf(st.sel) + 1) + ' instead.</span><button type="button" data-a="dupgo">Change hole ' + (dupOf(st.sel) + 1) + '</button></div>' : '') +
        '<div class="inl" role="group" aria-label="Hole ' + (st.sel + 1) + '">' + inlineHtml() + '</div></div>';
    }
    h += '<div class="rbar">' + printBar() + '</div>';
    if (st.note) { h += '<div class="note"><span>' + esc(st.note.t) + '</span><strong class="' + cl(st.note.d) + '">' + sg(st.note.d, 1) + ' to par</strong><button type="button" data-a="undo">Undo</button></div>'; }
    h += scoreHtml(g) + '<p class="sub reorder-help">Drag the dots on the left to reorder holes.</p><div class="list" role="list">';
    for (i = 0; i < 18; i++) {
      s = st.slots[i];
      h += holeRow(s.id, s.par, { n: i + 1, drag: i, attr: 'data-i="' + i + '" aria-expanded="' + (st.sel === i) + '"', extra: dupTag(i) + (cg.hit[i] ? '<span class="ox"><i>X</i>Overlaps ' + cg.hit[i].join(', ') + '</span>' : '') + (st.lock[i] ? (cg.hit[i] ? ' \u00b7 ' : '') + 'Locked' : '') + (isRet(H[s.id]) ? ' \u00b7 <span class="pos">Retired location</span>' : '') });
      if (st.sel === i) { h += '<div class="inl" role="group" aria-label="Hole ' + (i + 1) + '">' + inlineHtml() + '</div>'; }
    }
    return h + '</div>';
  }
  function pairHole(pad, bsk, par) {
    var cur = H[st.slots[st.sel].id], ex, id = 'H:' + pad + '>' + bsk, h;
    if (canon(cur.pad) === pad && canon(cur.bsk) === bsk) { return cur; }
    ex = pool.filter(function (q) { return canon(q.pad) === pad && canon(q.bsk) === bsk; }).sort(function (x, y) { return y.n - x.n; })[0];
    if (ex) { return ex; }
    h = H[id]; if (!h) { h = mkHole(pad, bsk, par); applyPins(); }
    return h;
  }
  function preview() { if (st.sel < 0 || !st.ep) { return null; } var cur = st.slots[st.sel], h = pairHole(st.ep.pad, st.ep.bsk, cur.par); return h.id === cur.id ? null : h; }
  function endSel(kind, val, label, domId) {
    var here = tpos(tgtObj(kind === 'pad:' ? st.ep.bsk : st.ep.pad) || { id: '', holes: [] }), a, h;
    a = targets().filter(function (t) { return t.id.indexOf(kind) === 0 && (!t.ret || t.id === val); }).map(function (t) { var p = tpos(t); return { id: t.id, d: here && p ? mdist(here, p) * 3.28084 : null }; });
    a.sort(bySpot);
    h = '<label class="end"><span>' + label + '</span><select id="' + domId + '">';
    a.forEach(function (x) { h += opt(x.id, tname(x.id) + (x.d === null ? '' : ' · ' + Math.round(x.d) + ' ft'), x.id === val); });
    return h + '</select></label>';
  }
  function previewHtml(ph) {
    var cur = st.slots[st.sel], tr = st.slots.slice(), a = grade(st.slots), b, i, dp = [], db = [], flags = [], o;
    tr[st.sel] = { id: ph.id, par: cur.par }; b = grade(tr);
    for (i = 0; i < 18; i++) { if (i !== st.sel) { o = H[st.slots[i].id]; if (canon(o.pad) === st.ep.pad) { dp.push(i + 1); } if (canon(o.bsk) === st.ep.bsk) { db.push(i + 1); } } }
    for (i = 0; i < 18; i++) { if (i !== st.sel && st.slots[i].id === ph.id) { flags.unshift('Same as hole ' + (i + 1) + '. Next, pick a new hole ' + (i + 1) + '.'); break; } }
    if (db.length) { flags.push('Basket also on hole ' + db.join(', ')); }
    if (dp.length) { flags.push('Pad also on hole ' + dp.join(', ')); }
    var h = '<div class="pv"><div class="ttl"><b>' + esc(short(ph.id)) + '</b></div><div class="tools-bar apb"><button type="button" class="pri" data-a="iapply"' + (isRet(ph) ? ' disabled' : '') + '>Apply</button><button type="button" data-a="icancel">Cancel</button></div><div class="facts">' + flags.map(function (x) { return '<span class="pos">' + x + '</span>'; }).join('') + '</div><div class="facts dl">';
    h += '<span>Length <b>' + (ph.geo ? ftOf(ph) + ' ft' : '-') + '</b></span><span>To par <b>' + sg(exp(ph, cur.par) - cur.par, 2) + '</b></span><span>Difficulty <b class="' + cl(b.rel - a.rel) + '">' + sg(b.rel - a.rel, 2) + '</b></span><span>Walk <b>' + (ph.geo ? sg(b.walk - a.walk, 1) + ' min' : '-') + '</b></span><span>Overlaps <b' + (b.cross > a.cross ? ' class="pos"' : '') + '>' + (ph.geo ? String(b.cross) : '-') + '</b></span>';
    return h + '</div></div>';
  }
  function applyPair() { var h = preview(), i0 = st.sel, b0; if (!h) { return; } b0 = grade(st.slots).rel; snap(); keepHole(h); st.slots[i0] = { id: h.id, par: st.slots[i0].par }; st.hover = null; st.ep = null; st.note = { t: 'Hole ' + (i0 + 1) + ': ' + short(h.id), d: grade(st.slots).rel - b0 }; st.flash = i0; st.sel = -1; st.pop = null; var dj = dupOf(i0); if (dj >= 0) { st.sel = dj; st.it = 'swap'; st.swn = 6; st.q = ''; st.ep = null; st.flash = null; setCollapsed(false); } save(); renderAll(); $('sheet').scrollTop = 0; }
  function segBtn(attr, on, label) { return '<button type="button" ' + attr + ' aria-pressed="' + !!on + '">' + label + '</button>'; }
  function inlineHtml() {
    var cur = st.slots[st.sel], ch = H[cur.id], cgs = geoStats(st.slots), i, h = '', m = marksOn(ch), key = st.sel + '|' + cur.id + '|' + canon(ch.pad) + '|' + canon(ch.bsk), ph;
    if (!st.ep || st.epKey !== key) { st.ep = { pad: canon(ch.pad), bsk: canon(ch.bsk) }; st.epKey = key; }
    h += '<div class="ends">' + endSel('pad:', st.ep.pad, 'Pad', 'ipad') + endSel('bsk:', st.ep.bsk, 'Basket', 'ibsk') + '</div>';
    ph = preview(); if (ph) { h += previewHtml(ph); }
    var u = USE[cur.id], info = [f(cgs.legs[st.sel], 1) + ' min walk in', u ? 'Played ' + u.n + ' of ' + dates.length + ' rounds' : '<span class="pos">New hole</span>'];
    h += '<div class="hmeta">' + info.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '<button type="button" class="lnk" data-a="detail">Details</button></div>';
    h += '<div class="seg tb" role="group" aria-label="Hole ' + (st.sel + 1) + ' tools">' + segBtn('data-it="swap"', st.it === 'swap', 'Swap') + segBtn('data-it="edit"', st.it === 'edit', 'Edit') + '</div>';
    if (st.it === 'edit') {
      h += '<div class="sub">Par</div><div class="seg" role="group" aria-label="Par">';
      for (i = 3; i <= 5; i++) { h += segBtn('data-par="' + i + '"', cur.par === i, 'Par ' + i); }
      h += '</div><div class="sub">Auto build</div><div class="seg">' + segBtn('data-a="lock"', st.lock[st.sel], st.lock[st.sel] ? 'Locked in place' : 'Lock this hole') + '</div><div class="sub">Mando and OB, this hole only</div><div class="seg" role="group" aria-label="Mando and OB">' + fxBtns(cur.fx, 'data-fx="') + '</div>';
    } else {
      h += '<div class="chips scr">' + segBtn('data-s="fit"', st.sort === 'fit', 'Best fit') + segBtn('data-s="easy"', st.sort === 'easy', 'Easier') + segBtn('data-s="hard"', st.sort === 'hard', 'Harder') + segBtn('data-s="bird"', st.sort === 'bird', 'Birdies') + segBtn('data-a="all"', st.all, 'Untested') + '</div><input id="q" type="search" placeholder="Search holes" aria-label="Search holes" value="' + esc(st.q) + '" autocomplete="off">';
      var list = swapList(), FT = list.FT, p, n = Math.min(list.length, st.swn);
      h += '<div class="list swl">';
      for (i = 0; i < n; i++) {
        p = list[i];
        h += holeRow(p.id, p.par, { use: true, attr: 'data-sw="' + esc(p.id) + '" aria-pressed="' + !!(ph && ph.id === p.id) + '"', extra: FT[p.id] ? (alsoOn(p).length ? 'Basket also on hole ' + alsoOn(p).join(', ') + ' \u00b7 ' : '') + walkTxt(FT[p.id]) + (FT[p.id].x ? ' \u00b7 <span class="ox"><i>X</i>' + FT[p.id].x + (FT[p.id].x > 1 ? ' overlaps' : ' overlap') + '</span>' : '') : '' });
      }
      if (!list.length) { h += '<div class="empty">No matches</div>'; }
      h += '</div>';
      if (list.length > n) { h += '<button type="button" class="wide" data-a="swmore">Show more</button>'; }
    }
    return h;
  }
  function alsoOn(p) { var o = [], i, b = canon(p.bsk); for (i = 0; i < 18; i++) { if (i !== st.sel && Math.abs(i - st.sel) < GAP && canon(H[st.slots[i].id].bsk) === b) { o.push(i + 1); } } return o; }
  function swapList() {
    var cur = st.slots[st.sel], FT = {};
    var q = st.q.toLowerCase();
    /* Suggestions leave out the down-the-hill spots; search finds everything. A basket already in the layout ranks lower. */
    var list = pool.filter(function (p) { return !isRet(p) && (st.all || tested(p) || q) && !inLayout(p.id, st.sel) && p.id !== cur.id && (q ? (short(p.id) + ' ' + p.label).toLowerCase().indexOf(q) >= 0 : !avoid(p)); });
    list.forEach(function (p) { var r = p.geo ? fit(p, st.sel, st.slots) : null; if (r && alsoOn(p).length) { r.c += 1.5; } FT[p.id] = r; });
    list.sort(function (a, b) {
      var x = FT[a.id], y = FT[b.id];
      if (!x || !y) { return (x ? 0 : 1) - (y ? 0 : 1); }
      if (st.sort === 'fit') { return x.c - y.c; }
      if (x.ok !== y.ok) { return x.ok ? -1 : 1; }
      if (!x.ok) { return x.c - y.c; }
      if (st.sort === 'bird') { return (b.bird || 0) - (a.bird || 0); }
      var u = exp(a, a.par) - a.par, w = exp(b, b.par) - b.par; return st.sort === 'hard' ? w - u : u - w;
    });
    list.FT = FT; return list;
  }
  function walkTxt(r) { return 'Walk ' + f(r.i, 1) + ' in' + (r.out ? ', ' + f(r.o, 1) + ' out' : '') + ' min'; }
  function swPreview(id) {
    var o = H[id], p; if (!o || st.sel < 0) { return; }
    st.ep = { pad: canon(o.pad), bsk: canon(o.bsk) }; p = preview(); st.hover = p ? p.id : null; renderAll(); $('sheet').scrollTop = 0;
  }
  function dRow(k, v, cls) { return '<div class="drow' + (cls ? ' ' + cls : '') + '"><span>' + k + '</span><b>' + v + '</b></div>'; }
  function dHero(p, label) { return '<div class="dhero"><div class="dtag">' + label + '</div><div class="dends"><div><span>Pad</span><b>' + esc(tname(canon(p.pad))) + '</b></div><div><span>Basket</span><b>' + esc(tname(canon(p.bsk))) + '</b></div></div></div>'; }
  function detailHtml() {
    var cur = st.slots[st.sel], ch = H[cur.id], u = USE[cur.id], pst = PST[cur.id] && PST[cur.id].pos, pr = [], pk, m = marksOn(ch), ph = preview(), h = popHead('Hole ' + (st.sel + 1)) + dHero(ch, 'Current');
    if (ph) { h += dHero(ph, 'Selected'); }
    h += '<div class="dsec"><h3>History</h3>' + (u ? dRow('Played', u.n + ' of ' + dates.length + ' rounds') + dRow('Last played', fmtD(u.dates[0])) : dRow('Played', 'Never')) + '</div>';
    if (pst) {
      for (pk in pst) { if (pst.hasOwnProperty(pk)) { pr.push(pk); } } pr.sort();
      h += '<div class="dsec"><h3>Average score by target</h3>' + pr.map(function (k) { return dRow('Target ' + esc(k) + (k === PST[cur.id].cur ? ' (now)' : ''), f(pst[k][1], 2) + ' <small>' + pst[k][0] + ' scores</small>', k === PST[cur.id].cur ? 'cur' : ''); }).join('') + '</div>';
    }
    if (m.tree || m.ob || m.overlap) { h += '<div class="dsec"><h3>On the line</h3>' + (m.tree ? dRow('Trees', esc(String(m.tree))) : '') + (m.ob ? dRow('Out of bounds', esc(String(m.ob))) : '') + (m.overlap ? dRow('Overlaps', esc(String(m.overlap))) : '') + '</div>'; }
    return h;
  }
  function autoHtml() {
    var h = popHead('Auto build'), i, lk = [];
    for (i = 0; i < 18; i++) { if (st.lock[i]) { lk.push(i + 1); } }
    h += '<div class="sub">' + (lk.length ? 'Locked holes stay: ' + lk.join(', ') : 'Rebuilds all 18 holes') + '</div><div class="goals">';
    for (i = 0; i < GOALS.length; i++) { h += '<button type="button" data-ag="' + GOALS[i][0] + '"' + (st.busy ? ' disabled' : '') + '><b>' + (st.busy === GOALS[i][0] ? 'Building...' : GOALS[i][1]) + '</b><small>' + GOALS[i][2] + '</small></button>'; }
    return h + '<button type="button" data-a="order"><b>Reorder</b><small>Same 18 holes, shortest walk</small></button></div>';
  }
  function renderSheet() {
    var h = st.view === 'build' ? buildHtml() : st.view === 'pins' ? pinsHtml() : st.view === 'hist' ? histHtml() : st.view === 'quick' ? quickHtml() : routeHtml();
    renderPop();
    var vk = st.view + '|' + st.tgt + '|' + st.pf + '|' + st.tk + '|' + cnt() + '|' + st.bi + '|' + (st.cr ? st.cr.k : '') + '|' + st.bt;
    $('sheet').innerHTML = h;
    document.body.setAttribute('data-mode', st.view === 'route' && st.sel >= 0 ? 'hole' : 'layout');
    if (vk !== st.vk) { st.vk = vk; $('sheet').scrollTop = 0; }
    $('layoutTab').setAttribute('aria-pressed', st.view !== 'pins' && st.view !== 'hist' && st.view !== 'quick'); $('pinsBtn').setAttribute('aria-pressed', st.view === 'pins'); $('histBtn').setAttribute('aria-pressed', st.view === 'hist'); $('quickBtn').setAttribute('aria-pressed', st.view === 'quick');
    if (st.flash !== undefined && st.flash !== null) { var fr = $('sheet').querySelector('[data-i="' + st.flash + '"]'); st.flash = null; if (fr) { fr.className += ' flash'; var sh0 = $('sheet'); sh0.scrollTop += fr.getBoundingClientRect().top - sh0.getBoundingClientRect().top - 90; } }
    if (st.focusL) { var lq = $('lq'); if (lq) { lq.focus(); lq.setSelectionRange(lq.value.length, lq.value.length); } st.focusL = false; }
    if (st.focusQ) { var q = $('q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } st.focusQ = false; }
  }
  function renderPop() {
    if (st.view !== 'route') { st.pop = null; }
    var p = st.pop, o = $('pop'), b = $('popb'), top = b.scrollTop, same = b.getAttribute('data-p') === p;
    o.hidden = !p; b.setAttribute('data-p', p || '');
    b.innerHTML = p === 'auto' ? autoHtml() : p === 'new' ? newHtml() : p === 'starts' ? sheetStarts() : p === 'stats' ? statsHtml() : p === 'detail' && st.sel >= 0 ? detailHtml() : '';
    b.scrollTop = same ? top : 0;
    if (p) { b.setAttribute('aria-label', b.querySelector('h2') ? b.querySelector('h2').textContent : 'Details'); if (!same) { b.focus(); } }
  }
  function popHead(title) { return '<div class="ph"><h2>' + title + '</h2><button type="button" class="bk" data-a="back" aria-label="Close">Close</button></div>'; }
  function sheetStarts() { return st.slots && st.slots[17] ? startHtml() : ''; }
  /* Typing on a phone: size the page to what the keyboard leaves visible and keep the field in view. */
  function keyboardFit() {
    var vv = window.visualViewport, b = document.body, field = null, timer = 0;
    if (!(window.matchMedia && window.matchMedia('(pointer: coarse), (max-width: 700px)').matches)) { return; }
    function isText(e) { return e && e.tagName === 'INPUT' && (e.type === 'text' || e.type === 'search'); }
    var full = 0, wide = 0;
    function height() { return vv ? vv.height : window.innerHeight; }
    function measure() { if (window.innerWidth !== wide) { wide = window.innerWidth; full = 0; } if (!field) { full = Math.max(window.innerHeight, height()); } }
    function fit() {
      measure();
      if (!field) { return; }
      if (full - height() < 150) { b.removeAttribute('data-kb'); b.style.top = b.style.height = b.style.bottom = ''; return; }
      b.setAttribute('data-kb', '1');
      if (vv) { b.style.top = vv.offsetTop + 'px'; b.style.height = vv.height + 'px'; b.style.bottom = 'auto'; }
      setTimeout(function () { var f = document.activeElement; if (isText(f)) { f.scrollIntoView({ block: 'center' }); window.scrollTo(0, 0); } }, 60);
    }
    function off() { field = null; b.removeAttribute('data-kb'); b.style.top = b.style.height = b.style.bottom = ''; window.scrollTo(0, 0); if (map) { setTimeout(function () { map.invalidateSize(); }, 80); } }
    document.addEventListener('focusin', function (e) { if (!isText(e.target) || !e.target.closest('#sheet')) { return; } clearTimeout(timer); field = e.target; fit(); setTimeout(fit, 350); });
    document.addEventListener('focusout', function () { clearTimeout(timer); timer = setTimeout(function () { var f = document.activeElement; if (!isText(f)) { off(); } }, 250); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && isText(e.target)) { e.target.blur(); } });
    measure(); window.addEventListener('resize', fit);
    if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  }
  keyboardFit();
  (function () {
    function home() { var f = document.activeElement; if (!(f && f.tagName === 'INPUT') && (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop)) { window.scrollTo(0, 0); document.body.scrollTop = 0; } }
    window.addEventListener('scroll', function () { setTimeout(home, 250); }, { passive: true });
    document.addEventListener('focusout', function () { setTimeout(home, 350); }); document.addEventListener('change', function () { setTimeout(home, 350); });
    window.addEventListener('orientationchange', function () { setTimeout(home, 400); });
  })();
  function renderAll() { renderSheet(); drawAll(); drawMap(); drawPins(); sgShow(); $('undo').disabled = !hist.length; shellSync(); if (FULL && FE) { fsFollowSoon(); } }
  function pick(i) { st.sel = st.sel === i ? -1 : i; st.it = 'swap'; st.swn = 6; st.q = ''; st.view = 'route'; st.pop = null; st.ep = null; st.xp = false; st.hover = null; st.focus = st.sel >= 0; setCollapsed(false); renderAll();   showInline(); }
  function showInline() { $('sheet').scrollTop = 0; }
  function replaceWith(id) { snap(); st.slots[st.sel] = { id: id, par: H[id].par }; st.hover = null; save(); st.focus = true; renderAll(); }
  function runAuto(goal) {
    st.busy = goal; renderSheet();
    setTimeout(function () {
      var before = grade(st.slots).rel, r = buildLayout(goal), lab = goal, k;
      for (k = 0; k < GOALS.length; k++) { if (GOALS[k][0] === goal) { lab = GOALS[k][1]; } }
      st.busy = null;
      if (r) { snap(); st.slots = r.slice(); st.note = { t: 'Auto build: ' + lab, d: grade(r).rel - before }; st.view = 'route'; st.pop = null; st.sel = -1; st.fit = true; save(); }
      renderAll();
    }, 40);
  }
  function applyOrder() { var r = bestOrder(); if (!r) { return; } st.pop = null; snap(); st.lock = {}; st.slots = r.perm.map(function (k) { return st.slots[k]; }); st.sel = -1; st.view = 'route'; save(); renderAll(); }
  function move(d) { var j = st.sel + d; if (j < 0 || j > 17) { return; } snap(); var t = st.slots[st.sel], lt = st.lock[st.sel]; st.slots[st.sel] = st.slots[j]; st.slots[j] = t; st.lock[st.sel] = st.lock[j]; st.lock[j] = lt; st.sel = j; save(); renderAll(); }
  /* Drag-handle reorder: move a hole from one position to any other position (not just one step), dragging locked status along with it. */
  function reorderHole(from, to) {
    if (from === to || from < 0 || from > 17 || to < 0 || to > 17 || !st.slots || st.slots.length < 18) { return; }
    snap();
    var pairs = [], i;
    for (i = 0; i < 18; i++) { pairs.push({ s: st.slots[i], l: !!st.lock[i] }); }
    var moved = pairs.splice(from, 1)[0];
    pairs.splice(to, 0, moved);
    st.slots = pairs.map(function (p) { return p.s; });
    st.lock = {};
    pairs.forEach(function (p, idx) { if (p.l) { st.lock[idx] = true; } });
    st.sel = -1;
    save(); renderAll();
  }
  /* Pointer-based drag (works with touch on iPad/iPhone, not just mouse) for the grip handle added by holeRow(o.drag). */
  function initGripDrag(root) {
    var fromI = -1, overI = -1, overEl = null, active = false;
    function rowAt(x, y) { var el = document.elementFromPoint(x, y); return el ? el.closest('.hrow[data-dragi]') : null; }
    function clear() { if (overEl) { overEl.classList.remove('drag-over'); } root.querySelectorAll('.hrow.dragging').forEach(function (r) { r.classList.remove('dragging'); }); fromI = overI = -1; overEl = null; active = false; }
    root.addEventListener('pointerdown', function (e) {
      var grip = e.target.closest('.grip'); if (!grip) { return; }
      if (e.pointerType === 'mouse' && e.button !== 0) { return; }
      var row = grip.closest('.hrow[data-dragi]'); if (!row) { return; }
      e.preventDefault(); e.stopPropagation();
      fromI = parseInt(row.getAttribute('data-dragi'), 10); active = true; row.classList.add('dragging');
      try { grip.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    }, true);
    root.addEventListener('pointermove', function (e) {
      if (!active) { return; }
      e.preventDefault();
      var row = rowAt(e.clientX, e.clientY);
      if (row === overEl) { return; }
      if (overEl) { overEl.classList.remove('drag-over'); }
      overEl = row; overI = row ? parseInt(row.getAttribute('data-dragi'), 10) : -1;
      if (row) { row.classList.add('drag-over'); }
    });
    root.addEventListener('pointerup', function (e) {
      if (!active) { return; }
      var to = overI, from = fromI;
      clear();
      if (to >= 0 && to !== from) { reorderHole(from, to); }
    });
    root.addEventListener('pointercancel', clear);
  }
  function back() { if (st.pop) { st.pop = null; renderAll(); return; } if (st.view === 'pins' && !st.tgt) { st.pf = 'all'; st.pair = null; renderAll(); return; } if (st.view === 'hist' && st.hd) { st.hd = null; st.prev = null; st.fit = true; renderAll(); return; } if (st.view === 'pins' && st.tgt) { st.tgt = null; renderAll(); return; } st.hd = null; st.view = 'route'; st.sel = -1; st.tgt = null; st.prev = null; st.pgoal = null; st.hover = null; st.fit = true; renderAll(); }
  function copyText() {
    var t = st.slots.map(function (s, i) { return (i + 1) + '. ' + guideText(s.id, s.par); }).join('\n');
    var done = function () { $('copy').textContent = 'Copied'; setTimeout(function () { $('copy').textContent = 'Copy hole list'; }, 1200); };
    try { navigator.clipboard.writeText(t).then(done, function () { fallback(t, done); }); } catch (e) { fallback(t, done); }
  }
  function fallback(t, done) {
    var a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
    document.body.removeChild(a);
  }

  /* v42 shell: collapsing map, full screen with hole strip, map help, long-press tools, overflow menu */
  var FULL = false, COMP = false, FE = false, fsRO = null;
  function curIdx() { return st.view === 'build' ? st.bi : st.view === 'route' ? st.sel : -1; }
  function slotAt(i) { if (st.view === 'build') { return D()[i]; } return st.slots[i]; }
  function focusHole(i, anim) {
    var s = slotAt(i), g = s && H[s.id] ? H[s.id].geo : null;
    if (!map || !g) { return; }
    map.invalidateSize(); map.fitBounds(L.latLngBounds([ll2(g.p), ll2(g.b)]), FULL ? { paddingTopLeft: [60, 70], paddingBottomRight: [60, 90], maxZoom: 18, animate: !!anim } : { padding: [70, 70], maxZoom: 18, animate: !!anim });
  }
  function fsGo(i) {
    if (i < 0 || i > 17) { return; }
    if (st.view === 'build') { selSlot(i); st.fit = false; renderAll(); }
    else { st.view = 'route'; st.sel = i; st.ep = null; st.xp = false; st.hover = null; st.focus = false; renderAll(); }
    focusHole(i);
  }
  function fsRender() {
    var on = FULL && (st.view === 'route' || st.view === 'build'), fs = $('fs'), i, c = curIdx(), s, h, ch = '', col, par, lab;
    fs.hidden = !on; document.body.setAttribute('data-fs', on ? '1' : '0');
    if (!on) { FE = false; document.body.setAttribute('data-fe', '0'); return; }
    $('fse').disabled = c < 0; if (c < 0) { FE = false; }
    document.body.setAttribute('data-fe', FE ? '1' : '0'); $('fse').setAttribute('aria-pressed', FE ? 'true' : 'false'); $('fse').textContent = FE ? 'Done' : 'Edit';
    s = c >= 0 ? slotAt(c) : null;
    $('fsn').textContent = c < 0 ? 'Select a hole' : s ? 'Hole ' + (c + 1) + ' · ' + guideText(s.id, s.par) : 'Hole ' + (c + 1) + ' · Empty';
    h = s ? H[s.id] : null;
    $('fsm').textContent = s ? 'Par ' + s.par + (h && h.geo ? ' · ' + ftOf(h).replace('approx ', '') + ' ft' : '') : '';
    for (i = 0; i < 18; i++) {
      s = slotAt(i);
      if (s && H[s.id]) { col = relColor(exp(H[s.id], s.par) - s.par, tested(H[s.id])); ch += '<button type="button" data-fi="' + i + '" class="' + (i === c ? 'sel' : '') + '" style="background:' + col + ';color:#1d1812;border-color:#1d1812" aria-label="Hole ' + (i + 1) + '">' + (i + 1) + '</button>'; }
      else { ch += '<button type="button" data-fi="' + i + '" class="emp' + (i === c ? ' sel' : '') + '" aria-label="Hole ' + (i + 1) + ', empty">' + (i + 1) + '</button>'; }
    }
    $('fsc').innerHTML = ch;
    $('fsp').disabled = c <= 0; $('fsx').disabled = c >= 17;
    var sel = $('fsc').querySelector('.sel'); if (sel && sel.scrollIntoView) { try { $('fsc').scrollLeft = sel.offsetLeft - $('fsc').clientWidth / 2 + sel.offsetWidth / 2; } catch (e) { /* ignore */ } }
    document.body.style.setProperty('--fsh', fs.offsetHeight + 'px');
    document.body.style.setProperty('--bot', (fs.offsetHeight + (FE ? document.querySelector('.panel').offsetHeight : 0)) + 'px');
  }
  function setFull(on) {
    FULL = on; if (!on) { FE = false; } document.body.setAttribute('data-full', on ? '1' : '0'); $('full').setAttribute('aria-pressed', on ? 'true' : 'false'); $('full').setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    fsRender();
    setTimeout(function () { if (!map) { return; } map.invalidateSize(); fsRender(); map.invalidateSize(); if (on) { var c = curIdx(); if (c >= 0 && slotAt(c)) { focusHole(c); } } }, 80);
  }
  function setComp(c) {
    if (c === COMP) { return; }
    COMP = c; document.body.setAttribute('data-mapc', c ? '1' : '0');
    var t0 = Date.now();
    (function tick() {
      if (map) { map.invalidateSize({ animate: false }); }
      if (Date.now() - t0 < 380) { requestAnimationFrame(tick); return; }
      if (c) { var i = curIdx(); if (i >= 0 && slotAt(i)) { focusHole(i, true); } }
      legendFit();
    })();
  }
  function shellSync() {
    var sh = $('sheet'), top = sh.scrollTop, room = sh.scrollHeight - sh.clientHeight;
    if (FULL) { fsRender(); return; }
    if (!COMP && top > 24 && room > 280) { setComp(true); } else if (COMP && top <= 4) { setComp(false); }
  }
  var LK = 'hbnf_layers';
  function loadLayers() { st.trees = true; st.obmando = true; try { var o = JSON.parse(localStorage.getItem(LK) || '{}'); st.trees = o.trees !== false; st.obmando = o.obmando !== false; st.unused = !!o.unused; st.alts = !!o.alts; } catch (e) { /* ignore */ } }
  function saveLayers() { try { localStorage.setItem(LK, JSON.stringify({ trees: !!st.trees, obmando: !!st.obmando, unused: !!st.unused, alts: !!st.alts })); } catch (e) { /* ignore */ } }
  function legendFit() {
    var l = document.querySelector('.legend'); if (!l || !l.offsetWidth) { return; }
    l.classList.remove('tight', 'tighter');
    if (l.scrollWidth > l.clientWidth + 1) { l.classList.add('tight'); if (l.scrollWidth > l.clientWidth + 1) { l.classList.add('tighter'); } }
  }
  function setBot() {
    var fs = $('fs'), pn = document.querySelector('.panel');
    document.body.style.setProperty('--fsh', fs.offsetHeight + 'px');
    document.body.style.setProperty('--bot', (fs.offsetHeight + (FE ? pn.offsetHeight : 0)) + 'px');
  }
  var fT = 0;
  function fsFollow() {
    if (!FULL || !map) { return; }
    var c = curIdx(), s = slotAt(c), g = s && H[s.id] ? H[s.id].geo : null, pts, hg;
    setBot(); map.invalidateSize({ animate: false });
    if (!g) { return; }
    pts = [ll2(g.p), ll2(g.b)]; hg = st.hover && H[st.hover] ? H[st.hover].geo : null;
    if (hg) { pts.push(ll2(hg.p), ll2(hg.b)); }
    map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [60, 70], paddingBottomRight: [60, 90], maxZoom: 18, animate: true, duration: 0.35 });
  }
  function fsFollowSoon() { clearTimeout(fT); fT = setTimeout(fsFollow, 90); }
  function attachMapX() {
    var n = 0, t = setInterval(function () {
      n++;
      if (window.MapX && map) {
        clearInterval(t);
        try {
          MapX.attach(map, document.querySelector('.mapwrap'), {
            holes: function () { var o = [], i, s, g; for (i = 0; i < st.slots.length; i++) { s = st.slots[i]; g = s && H[s.id] ? H[s.id].geo : null; if (g) { o.push({ n: i + 1, p: ll2(g.p), b: ll2(g.b) }); } } return o; },
            ctx: function () { return { event: 'layout-builder', layout: 'builder' }; }
          });
        } catch (e) { /* ignore */ }
      } else if (n > 40) { clearInterval(t); }
    }, 500);
  }
  function initShell() {
    var sh = $('sheet'), lastS = 0;
    var sT = 0;
    sh.addEventListener('scroll', function () { var now = Date.now(); clearTimeout(sT); sT = setTimeout(shellSync, 60); if (now - lastS < 100) { return; } lastS = now; shellSync(); }, { passive: true });
    $('fse').addEventListener('click', function () {
      if (curIdx() < 0) { return; }
      FE = !FE; fsRender();
      setTimeout(function () { fsRender(); fsFollow(); var ex = $('sheet').querySelector('.inl'); if (ex) { $('sheet').scrollTop = 0; } }, 80);
      if (window.ResizeObserver && !fsRO) { fsRO = new ResizeObserver(function () { if (FULL && FE) { setBot(); fsFollowSoon(); } }); fsRO.observe(document.querySelector('.panel')); }
    });
    $('full').addEventListener('click', function () { setFull(!FULL); });
    $('fsp').addEventListener('click', function () { fsGo(curIdx() - 1); });
    $('fsx').addEventListener('click', function () { fsGo(curIdx() < 0 ? 0 : curIdx() + 1); });
    $('fsc').addEventListener('click', function (e) { var t = e.target; while (t && t !== this && t.tagName !== 'BUTTON') { t = t.parentNode; } if (t && t.getAttribute('data-fi') !== null) { fsGo(parseInt(t.getAttribute('data-fi'), 10)); } });
    var seen = false; try { seen = localStorage.getItem('hbnf_maphelp') === '1'; } catch (e) { /* ignore */ }
    if (!seen) { $('layb').classList.add('new'); }
    $('layb').addEventListener('click', function () { this.classList.remove('new'); try { localStorage.setItem('hbnf_maphelp', '1'); } catch (e) { /* ignore */ } });
    var mb = $('more'), mn = $('menu');
    function mclose() { mn.hidden = true; mb.setAttribute('aria-expanded', 'false'); }
    mb.addEventListener('click', function (e) { e.stopPropagation(); var o = mn.hidden; mn.hidden = !o; mb.setAttribute('aria-expanded', o ? 'true' : 'false'); });
    mn.addEventListener('click', function () { setTimeout(mclose, 0); });
    document.addEventListener('click', function (e) { if (!mn.hidden && e.target !== mb && !mn.contains(e.target)) { mclose(); } });
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { legendFit(); }); }
    if (window.ResizeObserver) { var lw = document.querySelector('.mapwrap'); if (lw) { new ResizeObserver(function () { legendFit(); }).observe(lw); } }
    window.addEventListener('resize', function () { if (map) { setTimeout(function () { map.invalidateSize(); legendFit(); }, 60); } });
  }
  /* ---- Quick Round: ad hoc glow holes, stats-excluded, always saved, owner reviews any new spot ---- */
  var QRK_LS = 'hbnf_quickround_v1', QR_BASE = 'https://phcpbvuqibyarpfrftgx.supabase.co/rest/v1/', QREF = null, qT = null;
  function qApi(path, cb) {
    var x = new XMLHttpRequest(); x.open('GET', QR_BASE + path, true); x.setRequestHeader('apikey', SK);
    x.onload = function () { cb(x.status < 300 && x.responseText ? JSON.parse(x.responseText) : null); };
    x.onerror = function () { cb(null); }; x.send();
  }
  function qRpc(fn, body, cb) {
    var x = new XMLHttpRequest(); x.open('POST', QR_BASE + 'rpc/' + fn, true);
    x.setRequestHeader('apikey', SK); x.setRequestHeader('Content-Type', 'application/json');
    x.onload = function () { cb(x.status < 300 ? (x.responseText ? JSON.parse(x.responseText) : true) : null); };
    x.onerror = function () { cb(null); }; x.send(JSON.stringify(body || {}));
  }
  function qLoadRefs(cb) { if (QREF) { cb(QREF); return; } qApi('hbnf_course_reference_points?select=id,hole_n,kind,label,lat,lon&active=eq.true&order=hole_n.asc', function (d) { QREF = d || []; cb(QREF); }); }
  function qDist(a, b) { return a && b ? mdist([a.lat, a.lon], [b.lat, b.lon]) : null; }
  function qPlayersTitle(p) { return (p || []).join(' & ') || 'No players yet'; }
  function qTodayLA() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function qPersist() { try { localStorage.setItem(QRK_LS, JSON.stringify(st.qr)); } catch (e) { /* storage unavailable */ } }
  function qLoadLocal() { try { var d = JSON.parse(localStorage.getItem(QRK_LS) || 'null'); if (d && d.status === 'live') { return d; } } catch (e) { /* ignore */ } return null; }
  function qSaveSoon() { qPersist(); clearTimeout(qT); qT = setTimeout(qPush, 900); }
  function qPush(cb) {
    if (!st.qr) { return; }
    qRpc('hbnf_quick_round_upsert', { p_id: st.qr.id, p_players: st.qr.players, p_holes: st.qr.holes, p_scores: st.qr.scores || {}, p_status: st.qr.status || 'live' }, function (id) {
      if (id) { st.qr.id = id; qPersist(); } if (cb) { cb(id); }
    });
  }
  function qNewRound() { st.qr = { id: null, round_date: qTodayLA(), players: [], holes: [], scores: {}, status: 'live' }; st.qview = 'play'; st.qmode = 'build'; qPersist(); }
  function qResume() { var d = qLoadLocal(); if (d) { st.qr = d; } else { qNewRound(); } }
  function qAddPlayer(name) {
    name = String(name || '').replace(/^\s+|\s+$/g, ''); if (!name || !st.qr) { return; }
    if (st.qr.players.indexOf(name) < 0) { st.qr.players.push(name); }
    st.qnn = ''; qSaveSoon(); renderAll();
  }
  function qRmPlayer(name) { if (!st.qr) { return; } var i = st.qr.players.indexOf(name); if (i >= 0) { st.qr.players.splice(i, 1); qSaveSoon(); renderAll(); } }
  function qAddHole() { if (!st.qr) { return; } st.qr.holes.push({ tee: null, bsk: null, par: 3, feet: null }); st.qdraft = st.qr.holes.length - 1; st.qwhich = 'tee'; st.qplace = null; qSaveSoon(); renderAll(); }
  function qRmHole(i) {
    if (!st.qr || !st.qr.holes[i]) { return; }
    st.qr.holes.splice(i, 1); var ns = {};
    for (var k in st.qr.scores) { var ki = parseInt(k, 10); if (ki < i) { ns[k] = st.qr.scores[k]; } else if (ki > i) { ns[ki - 1] = st.qr.scores[k]; } }
    st.qr.scores = ns; if (st.qdraft === i) { st.qdraft = null; } qSaveSoon(); renderAll();
  }
  function qMoveHole(from, to) {
    if (!st.qr || from === to || !st.qr.holes[from] || to < 0 || to >= st.qr.holes.length) { return; }
    var moved = st.qr.holes.splice(from, 1)[0], scores = st.qr.scores || {}, next = {}, order = [];
    for (var i = 0; i < st.qr.holes.length + 1; i++) { order.push(i); }
    order.splice(from, 1); order.splice(to, 0, from);
    st.qr.holes.splice(to, 0, moved);
    order.forEach(function (old, ni) { if (scores[old]) { next[ni] = scores[old]; } });
    st.qr.scores = next; qSaveSoon(); renderAll();
  }
  function qSetPar(i, par) { if (st.qr && st.qr.holes[i]) { st.qr.holes[i].par = par; qSaveSoon(); renderAll(); } }
  function qRefit(i) { var h = st.qr.holes[i]; h.feet = (h && h.tee && h.bsk) ? Math.round(qDist(h.tee, h.bsk) * 3.28084) : null; }
  function qKindOf(which) { return which === 'tee' ? 'tee' : 'basket'; }
  function qPointLabel(pt, which) {
    var label = String(pt && pt.label || '');
    if (!pt || pt.kind === 'here' || pt.kind === 'pending') { return label; }
    if (which === 'tee' && /^main$/i.test(label)) { return 'Main ' + pt.hole_n; }
    if (which === 'basket') { return 'Basket ' + (pt.hole_n || label); }
    return label;
  }
  function qPickRef(ref) {
    var i = st.qdraft, h = st.qr && st.qr.holes[i]; if (!h) { return; }
    var pt = { kind: 'ref', id: ref.id, hole_n: ref.hole_n, label: ref.label || ('Hole ' + ref.hole_n), lat: ref.lat, lon: ref.lon };
    if (st.qwhich === 'tee') { h.tee = pt; } else { h.bsk = pt; }
    /* Once both slots end up filled - whether this filled the hole's one remaining empty slot, or swapped a slot
       that was already filled - close the picker back to the hole list instead of leaving it open; it would
       otherwise stay open indefinitely now that qPlayHtml's render gate no longer requires an empty slot. */
    qRefit(i); st.qplace = null; if (h.tee && !h.bsk) { st.qwhich = 'basket'; } else if (h.tee && h.bsk) { st.qdraft = null; } qSaveSoon(); renderAll();
  }
  /* Zero-friction hole creation: tapping a tee or basket marker on the Quick Round map with no slot already open for
     editing starts a brand-new hole right there, instead of requiring "+ Add Hole" first. Picking a tee defaults its
     basket to that hole's standard matching basket (same hole_n) immediately - no second tap for the common case.
     Picking a basket with no tee open defaults the tee to your current location (a "throw from right here" hole).
     Either default can still be swapped afterward through the existing tee/basket picker (tap that hole's tee or
     basket name to reopen just that slot, same distance-sorted suggestion list qRefList already builds). */
  function qMatchBasket(holeN) {
    var c = (QREF || []).filter(function (r) { return r.kind === 'basket' && r.hole_n === holeN; });
    if (!c.length) { return null; }
    var main = c.filter(function (r) { return (r.label || '').toLowerCase() === 'main'; })[0];
    return main || c[0];
  }
  function qDefPar(ft) { return ft > 350 ? 4 : 3; } /* same distance threshold used elsewhere for a par default when no official par is known */
  function qToPt(r) { return { kind: 'ref', id: r.id, hole_n: r.hole_n, label: r.label || ('Hole ' + r.hole_n), lat: r.lat, lon: r.lon }; }
  function qQuickAdd(ref) {
    if (!st.qr) { return; }
    var tee = null, bsk = null;
    if (ref.kind === 'tee') { tee = qToPt(ref); var mb = qMatchBasket(ref.hole_n); if (mb) { bsk = qToPt(mb); } }
    else { bsk = qToPt(ref); if (me) { tee = { kind: 'here', id: null, label: 'Here', lat: me.lat, lon: me.lon }; } }
    var ft = (tee && bsk) ? Math.round(qDist(tee, bsk) * 3.28084) : null;
    st.qr.holes.push({ tee: tee, bsk: bsk, par: ft != null ? qDefPar(ft) : 3, feet: ft });
    st.qdraft = (tee && bsk) ? null : (st.qr.holes.length - 1); st.qwhich = tee ? 'basket' : 'tee'; st.qplace = null;
    qSaveSoon(); renderAll();
  }
  function qPlaceAt(lat, lon, which) {
    var i = st.qdraft, h = st.qr && st.qr.holes[i]; if (!h) { return; }
    qRpc('hbnf_pending_location_create', { p_kind: qKindOf(which), p_lat: lat, p_lon: lon, p_source_quick_round_id: st.qr.id }, function (id) {
      var pt = { kind: 'pending', id: id, label: '(staged for review)', lat: lat, lon: lon };
      if (which === 'tee') { h.tee = pt; } else { h.bsk = pt; }
      qRefit(i); st.qplace = null; if (h.tee && !h.bsk) { st.qwhich = 'basket'; } qSaveSoon(); renderAll();
    });
  }
  function qLocMe(which) { if (!me) { return; } qPlaceAt(me.lat, me.lon, which); }
  function qFinish() {
    if (!st.qr) { return; } st.qr.status = 'finalized';
    qPush(function () { st.qr = null; try { localStorage.removeItem(QRK_LS); } catch (e) { /* ignore */ } st.qview = 'play'; renderAll(); });
  }
  function qBrowseLoad(cb) { qApi('hbnf_quick_rounds?select=id,round_date,started_at,players,hole_count,total_feet,total_par,status&order=round_date.desc,started_at.desc&limit=40', function (d) { st.qbrowse = d || []; if (cb) { cb(); } }); }
  function qOpenPast(id) {
    qApi('hbnf_quick_rounds?id=eq.' + encodeURIComponent(id) + '&select=*', function (d) {
      var r = d && d[0]; if (!r) { return; }
      if (r.status === 'live') { st.qr = { id: r.id, round_date: r.round_date, players: r.players || [], holes: r.holes || [], scores: r.scores || {}, status: 'live' }; qPersist(); st.qview = 'play'; }
      else { st.qdet = r; st.qview = 'detail'; }
      renderAll();
    });
  }
  var QPEND = null;
  function qpendLoad(cb) { qApi('hbnf_pending_locations?select=*&status=eq.pending&order=created_at.desc&limit=100', function (d) { QPEND = d || []; if (cb) { cb(); } }); }
  function qpendDecide(id, approve, name) {
    qRpc('hbnf_pending_location_decide', { p_id: id, p_approve: approve, p_name: name || null }, function () { QPEND = null; pullPins(function () { qpendLoad(renderAll); }); });
  }
  function qpendHtml() {
    var h = courseHead();
    if (!QPEND) { qpendLoad(renderAll); return h + '<div class="empty">Loading…</div>'; }
    if (!QPEND.length) { return h + '<div class="empty">No spots waiting for review</div>'; }
    h += '<div class="list">'; QPEND.forEach(function (r) {
      h += '<div class="row"><span class="l">' + (r.kind === 'tee' ? 'Tee' : 'Basket') + ' · hole ' + (r.nearest_hole || '?') + ' · ' + (r.nearest_dist_ft != null ? Math.round(r.nearest_dist_ft) + ' ft from nearest' : '') + '</span></div>';
      h += '<div class="tools-bar"><input type="text" data-qpn="' + esc(r.id) + '" value="' + esc(r.suggested_name) + '" aria-label="Name"><button type="button" class="pri" data-qpa="' + esc(r.id) + '">Approve</button><button type="button" data-qpr="' + esc(r.id) + '">Reject</button></div>';
    }); return h + '</div>';
  }
  function qRefList(which, q) {
    var c = map ? map.getCenter() : null, here = c ? { lat: c.lat, lon: c.lng } : me, k = qKindOf(which);
    var list = (QREF || []).filter(function (r) { return r.kind === k && (!q || (r.label + ' ' + r.hole_n).toLowerCase().indexOf(q) >= 0); });
    var h = st.qdraft != null && st.qr && st.qr.holes[st.qdraft], preferred = which === 'basket' && h && h.tee && h.tee.hole_n;
    list.forEach(function (r) { r.d = here ? qDist(here, r) : null; });
    list.sort(function (a, b) {
      var ap = preferred && a.hole_n === preferred ? 0 : 1, bp = preferred && b.hole_n === preferred ? 0 : 1;
      return ap - bp || (a.d === null || a.d === undefined ? 1e9 : a.d) - (b.d === null || b.d === undefined ? 1e9 : b.d);
    });
    return list.slice(0, 12);
  }
  function qScoreGet(i, p) { return st.qr && st.qr.scores[i] && st.qr.scores[i][p] != null ? st.qr.scores[i][p] : ''; }
  function qScoreSet(i, p, v) {
    if (!st.qr) { return; }
    var n = parseInt(v, 10);
    st.qr.scores[i] = st.qr.scores[i] || {};
    if (isNaN(n) || v === '') { delete st.qr.scores[i][p]; } else { st.qr.scores[i][p] = Math.max(1, Math.min(20, n)); }
    qSaveSoon();
  }
  function qPlaceBanner() {
    return '<div class="tools-bar"><button type="button" class="pri" data-qa="placehere">Place ' + (st.qwhich === 'tee' ? 'tee' : 'basket') + ' at crosshair</button><button type="button" data-qa="placeme"' + (me ? '' : ' disabled') + '>My location</button><button type="button" data-qa="placex">Cancel</button></div>';
  }
  function qRefRow(r) {
    return '<button type="button" class="hr" data-qref="' + esc(r.id) + '"><span class="hri nobdg"><span class="mid"><b>' + esc(qPointLabel(r, qKindOf(st.qwhich))) + '</b><small>Hole ' + r.hole_n + (r.d != null ? ' · ' + Math.round(r.d * 3.28084) + ' ft away' : '') + '</small></span><span class="chev" aria-hidden="true">&rsaquo;</span></span></button>';
  }
  function qPickHtml() {
    var which = st.qwhich, list = qRefList(which, (st.qq || '').toLowerCase()), h = '<div class="ttl"><b>Pick a ' + (which === 'tee' ? 'tee' : 'basket') + '</b></div>';
    h += '<div class="tools-bar"><input id="qq" type="search" placeholder="Search" aria-label="Search spots" value="' + esc(st.qq || '') + '" autocomplete="off"></div>';
    h += '<div class="tools-bar"><button type="button" class="pri" data-qa="tapmap">Tap the map</button><button type="button" data-qa="placeme"' + (me ? '' : ' disabled') + '>My location</button><button type="button" data-qa="qcancel">Cancel</button></div>';
    h += '<div class="list">'; list.forEach(function (r) { h += qRefRow(r); }); if (!list.length) { h += '<div class="empty">No nearby spots — try the map or your location</div>'; } return h + '</div>';
  }
  function qHoleRow(h, i) {
    var tn = h.tee ? esc(qPointLabel(h.tee, 'tee')) : '<span class="pos">Pick tee</span>', bn = h.bsk ? esc(qPointLabel(h.bsk, 'basket')) : '<span class="pos">Pick basket</span>';
    var sub = (h.feet ? h.feet + ' ft · ' : '') + 'Par ' + h.par;
    var pick = '<div class="qhole-pick"><button type="button" class="l" data-qh="' + i + '" data-qw="tee">' + tn + '</button>' + (h.tee ? '<button type="button" class="qclear" data-qclear="' + i + '|tee">Clear</button>' : '') + '<span class="to">to</span><button type="button" class="l" data-qh="' + i + '" data-qw="bsk">' + bn + '</button>' + (h.bsk ? '<button type="button" class="qclear" data-qclear="' + i + '|basket">Clear</button>' : '') + '</div>';
    var par = '<div class="qhole-par chips">'; [3, 4, 5].forEach(function (p) { par += '<button type="button" data-qpar="' + i + '|' + p + '" aria-pressed="' + (h.par === p) + '">Par ' + p + '</button>'; }); par += fxBtns(h.fx, 'data-qfx="' + i + '|') + '<button type="button" class="rm" data-qrm="' + i + '">Remove</button></div>';
    return '<div class="qhole" draggable="true" data-qdrag="' + i + '"><div class="qhole-top"><button type="button" class="qdrag" data-qdrag-handle="' + i + '" aria-label="Reorder hole ' + (i + 1) + '" title="Drag to reorder">⋮⋮</button><b>Hole ' + (i + 1) + '</b><small>' + sub + '</small></div>' + pick + par + '</div>';
  }
  function qScoreHtml() {
    if (!st.qr || !st.qr.holes.length || !st.qr.players.length) { return ''; }
    var h = '<div class="sub">Scores</div><table class="qsc"><tr><th></th>'; st.qr.players.forEach(function (p) { h += '<th>' + esc(p) + '</th>'; }); h += '</tr>';
    st.qr.holes.forEach(function (ho, i) { h += '<tr><td>' + (i + 1) + '</td>'; st.qr.players.forEach(function (p) { h += '<td><input type="number" min="1" max="20" inputmode="numeric" data-qsc="' + i + '|' + esc(p) + '" value="' + esc(String(qScoreGet(i, p))) + '"></td>'; }); h += '</tr>'; });
    return h + '</table>';
  }
  function qPlayHtml() {
    if (!st.qr) { qResume(); }
    var h = '<div class="ttl"><b>Quick Round</b><span>' + esc(fmtD(st.qr.round_date)) + ' · ' + esc(qPlayersTitle(st.qr.players)) + '</span></div>';
    h += '<div class="chips">'; st.qr.players.forEach(function (p) { h += '<button type="button" data-qrmp="' + esc(p) + '">' + esc(p) + ' ✕</button>'; }); h += '</div>';
    h += '<div class="tools-bar"><input id="qnn" type="text" placeholder="Player name" aria-label="Player name" value="' + esc(st.qnn || '') + '" autocomplete="off"><button type="button" data-qa="addp">Add</button></div>';
    /* Show the picker whenever a slot is explicitly open (st.qdraft set), not only when that slot is still empty.
       A hole with both tee and basket already filled must still be swappable by tapping its tee/basket name
       (data-qh click below sets st.qdraft/st.qwhich) - gating this on "slot still empty" silently did nothing
       for an already-complete hole, which was the one swap path the redesign actually depends on. */
    if (st.qdraft != null && st.qr.holes[st.qdraft]) { h += st.qplace ? qPlaceBanner() : qPickHtml(); }
    h += '<div class="sub">Holes</div><div class="seg tb qmode">' + segBtn('data-qmode="build"', st.qmode !== 'score', 'Build holes') + segBtn('data-qmode="score"', st.qmode === 'score', 'Enter scores') + '</div>';
    if (st.qmode === 'score') { h += qScoreHtml(); } else { h += '<div class="list">'; st.qr.holes.forEach(function (ho, i) { h += qHoleRow(ho, i); }); h += '</div><div class="tools-bar"><button type="button" class="pri" data-qa="addhole">+ Add Hole</button>' + (st.qr.holes.length ? '<button type="button" data-qa="finish">Finish round</button>' : '') + '</div>'; }
    return h;
  }
  function qBrowseHtml() {
    if (!st.qbrowse) { qBrowseLoad(renderAll); return '<div class="empty">Loading…</div>'; }
    var h = '<div class="list">'; st.qbrowse.forEach(function (r) {
      var sub = fmtD(r.round_date) + ' · ' + (r.hole_count || 0) + ' holes' + (r.total_feet ? ' · ' + Math.round(r.total_feet) + ' ft' : '') + (r.total_par ? ' · Par ' + r.total_par : '') + (r.status === 'live' ? ' · In progress' : '');
      h += navRow('data-qopen="' + esc(r.id) + '"', esc(qPlayersTitle(r.players)), sub);
    }); if (!st.qbrowse.length) { h += '<div class="empty">No quick rounds yet</div>'; } return h + '</div>';
  }
  function qHoleRowRO(h, i, players, scores) {
    var tn = h.tee ? esc(h.tee.label) : '-', bn = h.bsk ? esc(h.bsk.label) : '-', sc = (scores && scores[i]) || {};
    var sh = players.map(function (p) { return sc[p] != null ? esc(p) + ' ' + sc[p] : ''; }).filter(Boolean).join(' · ');
    return '<div class="row"><span class="l">Hole ' + (i + 1) + ': ' + tn + ' to ' + bn + '</span><span class="v">Par ' + h.par + (h.feet ? ' · ' + h.feet + ' ft' : '') + '</span></div>' + (sh ? '<div class="row"><span class="l">' + sh + '</span></div>' : '');
  }
  function qDetailHtml() {
    var r = st.qdet; if (!r) { return ''; }
    var h = '<div class="ttl"><b>' + esc(fmtD(r.round_date)) + '</b><span>' + esc(qPlayersTitle(r.players)) + '</span></div><div class="list">';
    (r.holes || []).forEach(function (ho, i) { h += qHoleRowRO(ho, i, r.players || [], r.scores || {}); }); return h + '</div>';
  }
  function quickHtml() {
    var h = '<div class="seg tb">' + segBtn('data-qv="play"', st.qview !== 'browse' && st.qview !== 'detail', 'Play') + segBtn('data-qv="browse"', st.qview === 'browse' || st.qview === 'detail', 'Past rounds') + '</div>';
    if (st.qview === 'browse') { return h + qBrowseHtml(); }
    if (st.qview === 'detail') { return h + '<button type="button" class="bk" data-qv="browse">&lsaquo; Past rounds</button>' + qDetailHtml(); }
    return h + qPlayHtml();
  }
  function quickDrawRefs() {
    if (!map || st.view !== 'quick') { return; }
    qLoadRefs(function (list) {
      if (st.view !== 'quick' || !layers.qref) { return; }
      layers.qref.clearLayers();
      list.forEach(function (r) {
        var mk = L.marker([r.lat, r.lon], { icon: L.divIcon({ className: 'pin mk ' + (r.kind === 'tee' ? 'qtee' : 'qbsk'), html: '<span>' + (r.kind === 'tee' ? 'T' : esc(String(r.hole_n))) + '</span>', iconSize: [20, 20], iconAnchor: [10, 10] }), keyboard: false });
        mk.on('click', function (e) {
          if (e && e.originalEvent) { L.DomEvent.stopPropagation(e); }
          if (st.qdraft != null && st.qr && st.qr.holes[st.qdraft] && qKindOf(st.qwhich) === r.kind) { qPickRef(r); return; }
          if (st.view === 'quick' && st.qr) { qQuickAdd(r); }
        });
        mk.addTo(layers.qref);
      });
      quickDrawHoles();
    });
  }
  function quickDrawHoles() {
    if (!map || !st.qr || !layers.qref) { return; }
    st.qr.holes.forEach(function (h) { if (h.tee && h.bsk) { L.polyline([[h.tee.lat, h.tee.lon], [h.bsk.lat, h.bsk.lon]], { color: '#c9b4f0', weight: 4, opacity: 0.9, dashArray: '6 6', interactive: false }).addTo(layers.qref); } });
  }
  function init() {
    $('undo').addEventListener('click', undo);
    $('reset').addEventListener('click', function () { useBase(st.base && seq[st.base] ? st.base : dates[0]); });
    $('more').addEventListener('click', function () { $('reset').textContent = 'Reset to ' + fmtD(st.base && seq[st.base] ? st.base : dates[0]); });
    $('copy').addEventListener('click', copyText);
    $('layoutTab').addEventListener('click', function () { st.pop = null; st.view = 'route'; st.sel = -1; st.prev = null; st.hd = null; st.tgt = null; st.hover = null; setCollapsed(false); st.fit = true; renderAll(); });
    $('pinsBtn').addEventListener('click', function () { st.view = 'pins'; st.pf = 'all'; st.pair = null; st.sel = -1; st.prev = null; st.tgt = null; setCollapsed(false); renderAll(); });
    $('histBtn').addEventListener('click', function () { st.view = 'hist'; st.hd = null; st.sel = -1; st.prev = null; st.tgt = null; setCollapsed(false); renderAll(); });
    $('quickBtn').addEventListener('click', function () { st.pop = null; st.view = 'quick'; st.sel = -1; st.prev = null; st.tgt = null; st.hover = null; if (!st.qr) { qResume(); } setCollapsed(false); renderAll(); });
    $('loc').addEventListener('click', function () { locate(true); });
    loadLayers(); $('fit').addEventListener('click', function () { st.fit = true; drawMap(); });
    initShell();
    var lb = $('layb'), ly = $('lay');
    function syncLay() { ['unused', 'alts', 'trees', 'obmando'].forEach(function (k) { ly.querySelector('[data-l=' + k + ']').setAttribute('aria-pressed', st[k] ? 'true' : 'false'); }); }
    lb.addEventListener('click', function (e) { e.stopPropagation(); var o = ly.hidden; ly.hidden = !o; lb.setAttribute('aria-expanded', o ? 'true' : 'false'); syncLay(); });
    ly.addEventListener('click', function (e) {
      var t = e.target; e.stopPropagation();
      while (t && t !== ly && !(t.getAttribute && (t.getAttribute('data-l') || t.id === 'treed'))) { t = t.parentNode; }
      if (!t || t === ly) { return; }
      if (t.id === 'treed') { st.te = true; st.trees = true; st.tsel = null; saveLayers(); ly.hidden = true; lb.setAttribute('aria-expanded', 'false'); drawPins(); return; }
      var k = t.getAttribute('data-l'); st[k] = !st[k]; saveLayers(); syncLay(); drawPins();
    });
    document.addEventListener('click', function (e) { if (!ly.hidden && e.target !== lb && !lb.contains(e.target) && !ly.contains(e.target)) { ly.hidden = true; lb.setAttribute('aria-expanded', 'false'); } });
    $('tchip').addEventListener('click', function (e) {
      var t = e.target.getAttribute ? e.target.getAttribute('data-t') : null; if (!t) { return; }
      if (t === 'done') { st.te = false; st.tsel = null; drawPins(); }
      else if (t === 'add') { var c = map.getCenter(), mm = { id: 'mark:tree:' + Date.now(), kind: 'tree', lat: c.lat, lon: c.lng }; marks.push(mm); pushPin(mm.id, mm.kind, mm.lat, mm.lon); savePinsLocal(); st.tsel = mm.id; renderAll(); }
      else if (t === 'del' && st.tsel) { var d = st.tsel; st.tsel = null; delMark(d); }
    });
    $('sheet').addEventListener('input', function (e) {
      var qscv = e.target.getAttribute && e.target.getAttribute('data-qsc'); if (qscv) { var qp3 = qscv.split('|'); qScoreSet(parseInt(qp3[0], 10), qp3[1], e.target.value); return; }
      if (e.target.id === 'qnn') { st.qnn = e.target.value; return; }
      if (e.target.id === 'qq') { st.qq = e.target.value; renderSheet(); return; }
      if (e.target.id === 'cn') { st.cr.name = e.target.value; var cb0 = $('sheet').querySelector('[data-a=crok]'), cm0 = $('sheet').querySelector('[data-a=crme]'); if (cb0) { cb0.disabled = !st.cr.name; } if (cm0) { cm0.disabled = !(me && st.cr.name); } return; }
      if (e.target.id === 'nn') { st.nn = e.target.value; st.nnA = false; var pb = $('sheet').querySelector('[data-a=place]'), hb = $('sheet').querySelector('[data-a=here]'); if (pb) { pb.disabled = !st.nn; } if (hb) { hb.disabled = !(me && st.nn); } return; }
      if (e.target.id === 'rn') { st.rn = e.target.value; return; }
      if (e.target.id === 'ptt') { st.pt = e.target.value; e.target.removeAttribute('aria-invalid'); st.ts = Date.now(); save2Local(); cloudSoon(); return; }
      if (e.target.id === 'lq') { st.lq = e.target.value; st.focusL = true; renderSheet(); return; }
      if (e.target.id === 'q') { st.q = e.target.value; st.focusQ = true; renderSheet(); } });
    $('sheet').addEventListener('mousedown', function (e) { if (e.target.closest && e.target.closest('button')) { e.preventDefault(); } });
    $('sheet').addEventListener('dragstart', function (e) { var t = e.target.closest ? e.target.closest('[data-qdrag]') : null; if (t && st.view === 'quick') { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.getAttribute('data-qdrag')); t.classList.add('dragging'); } });
    $('sheet').addEventListener('dragend', function (e) { var t = e.target.closest ? e.target.closest('[data-qdrag]') : null; if (t) { t.classList.remove('dragging'); } });
    $('sheet').addEventListener('dragover', function (e) { if (e.target.closest && e.target.closest('[data-qdrag]')) { e.preventDefault(); } });
    $('sheet').addEventListener('drop', function (e) { var t = e.target.closest ? e.target.closest('[data-qdrag]') : null; if (!t) { return; } e.preventDefault(); var from = parseInt(e.dataTransfer.getData('text/plain'), 10), to = parseInt(t.getAttribute('data-qdrag'), 10); if (!isNaN(from) && !isNaN(to)) { qMoveHole(from, to); } });
    $('sheet').addEventListener('touchstart', function (e) { var t = e.target.closest ? e.target.closest('[data-qdrag-handle]') : null; if (t && st.view === 'quick' && st.qmode !== 'score') { st.qTouchFrom = parseInt(t.getAttribute('data-qdrag-handle'), 10); e.preventDefault(); } }, { passive: false });
    $('sheet').addEventListener('touchmove', function (e) { if (st.qTouchFrom === null || !e.touches[0]) { return; } e.preventDefault(); var el = document.elementFromPoint(e.touches[0].clientX, e.touches[0].clientY); var row = el && el.closest ? el.closest('[data-qdrag]') : null; if (row) { var to = parseInt(row.getAttribute('data-qdrag'), 10); if (!isNaN(to) && to !== st.qTouchFrom) { qMoveHole(st.qTouchFrom, to); st.qTouchFrom = to; } } }, { passive: false });
    $('sheet').addEventListener('touchend', function () { st.qTouchFrom = null; });
    $('sheet').addEventListener('change', function (e) {
      var t = e.target, h0;
      if (t.id === 'ipad' || t.id === 'ibsk') { st.ep[t.id === 'ipad' ? 'pad' : 'bsk'] = t.value; h0 = preview(); st.hover = h0 ? h0.id : null; renderAll(); return; }
      if (t.id === 'pfs') { setPf(t.value); return; }
      if (t.id === 'mw') { st.mw = t.value; st.kn = st.ks = null; renderSheet(); return; }
      if (t.id === 'bpad') { st.bp.pad = t.value; st.bp.bsk = ''; renderAll(); return; }
      if (t.id === 'bbsk') { st.bp.bsk = t.value; h0 = selHole(); if (h0) { st.bp.par = defPar(h0); } renderAll(); }
    });
    $('sheet').addEventListener('mouseover', function (e) {
      var t = e.target; while (t && t !== this && !(t.getAttribute && (t.getAttribute('data-pick') || t.getAttribute('data-sg')))) { t = t.parentNode; }
      var id = t && t.getAttribute ? (t.getAttribute('data-pick') || t.getAttribute('data-sg')) : null; if (id !== st.hover) { st.hover = id; drawMap(); }
    });
    var onTap = function (e) {
      var t = e.target; while (t && t !== this && t.tagName !== 'BUTTON') { t = t.parentNode; }
      if (!t || t.tagName !== 'BUTTON' || t.disabled) { return; }
      var qvv = t.getAttribute('data-qv'); if (qvv) { st.qview = qvv; if (qvv === 'browse') { st.qbrowse = null; } renderAll(); return; }
      var qmv = t.getAttribute('data-qmode'); if (qmv) { st.qmode = qmv; renderAll(); return; }
      var qav = t.getAttribute('data-qa');
      if (qav === 'addp') { qAddPlayer($('qnn') ? $('qnn').value : st.qnn); return; }
      if (qav === 'addhole') { qAddHole(); return; }
      if (qav === 'finish') { qFinish(); return; }
      if (qav === 'tapmap') { st.qplace = 'map'; renderAll(); return; }
      if (qav === 'placeme') { qLocMe(st.qwhich); return; }
      if (qav === 'placehere') { if (map) { var qcc = map.getCenter(); qPlaceAt(qcc.lat, qcc.lng, st.qwhich); } return; }
      if (qav === 'placex') { st.qplace = null; renderAll(); return; }
      if (qav === 'qcancel') { st.qdraft = null; st.qwhich = null; st.qplace = null; st.qq = ''; renderAll(); return; }
      var qrmp = t.getAttribute('data-qrmp'); if (qrmp) { qRmPlayer(qrmp); return; }
      var qhv = t.getAttribute('data-qh'); if (qhv !== null) { st.qdraft = parseInt(qhv, 10); st.qwhich = t.getAttribute('data-qw') === 'bsk' ? 'basket' : 'tee'; st.qplace = null; renderAll(); return; }
      var qclearv = t.getAttribute('data-qclear'); if (qclearv) { var qcp = qclearv.split('|'), qci = parseInt(qcp[0], 10), qch = st.qr && st.qr.holes[qci]; if (qch) { qch[qcp[1] === 'tee' ? 'tee' : 'bsk'] = null; qRefit(qci); } st.qdraft = null; st.qwhich = null; st.qplace = null; qSaveSoon(); renderAll(); return; }
      var qfxv = t.getAttribute('data-qfx'); if (qfxv) { var qf = qfxv.split('|'), qh = st.qr && st.qr.holes[parseInt(qf[0], 10)]; if (qh) { if (qf[1] === 'c') { delete qh.fx; } else { qh.fx = fxSet(qh.fx, qf[1], qf[2]); if (!qh.fx) { delete qh.fx; } } qSaveSoon(); renderAll(); } return; }
      var qparv = t.getAttribute('data-qpar'); if (qparv) { var qp = qparv.split('|'); qSetPar(parseInt(qp[0], 10), parseInt(qp[1], 10)); return; }
      var qrmv = t.getAttribute('data-qrm'); if (qrmv !== null) { qRmHole(parseInt(qrmv, 10)); return; }
      var qrefv = t.getAttribute('data-qref'); if (qrefv) { var rf = (QREF || []).filter(function (x) { return x.id === qrefv; })[0]; if (rf) { qPickRef(rf); } return; }
      var qopenv = t.getAttribute('data-qopen'); if (qopenv) { qOpenPast(qopenv); return; }
      var qpav = t.getAttribute('data-qpa'); if (qpav) { var qpni = $('sheet').querySelector('[data-qpn="' + qpav + '"]'); qpendDecide(qpav, true, qpni ? qpni.value : null); return; }
      var qprv = t.getAttribute('data-qpr'); if (qprv) { qpendDecide(qprv, false); return; }
      var hv = t.getAttribute('data-h'); if (hv) { if (st.hd === hv) { back(); return; } st.hd = hv; st.prev = seq[hv].map(function (q, qi) { return { id: q.id, par: q.par, bk: rpKey(hv, qi) }; }); st.fit = true; renderAll(); var hr = $('sheet').querySelector('[data-h="' + hv + '"]'); if (hr) { $('sheet').scrollTop += hr.getBoundingClientRect().top - $('sheet').getBoundingClientRect().top - 6; } return; }
      var tg = t.getAttribute('data-t'), mkv = t.getAttribute('data-mk'), mdv = t.getAttribute('data-md'), snv = t.getAttribute('data-sn');
      if (tg) { st.rn = undefined; st.mw = st.kn = st.ks = null; }
      if (tg) { st.tgt = tg; st.pf = st.pf === 'marks' ? 'all' : st.pf; var tt0 = tgtObj(tg), pp0 = tt0 ? tpos(tt0) : null; if (pp0 && map) { map.setView(pp0, 19, { animate: false }); } renderAll(); return; }
      var sgv = t.getAttribute('data-sg'), bpv = t.getAttribute('data-bpar'), slv = t.getAttribute('data-sl'), aa = t.getAttribute('data-a');
      if (slv !== null) { selSlot(parseInt(slv, 10)); st.fit = false; renderAll(); return; }
      if (sgv) { addDraft(sgv, H[sgv].par); return; }
      if (bpv) { st.bp.par = parseInt(bpv, 10); if (D()[st.bi] && selHole() && D()[st.bi].id === selHole().id) { st.draft = D(); st.draft[st.bi].par = st.bp.par; save(); renderAll(); } else { renderSheet(); } return; }
      var kn0 = t.getAttribute('data-kn'), ks0 = t.getAttribute('data-ks'), um = t.getAttribute('data-um'), pm = t.getAttribute('data-pm'), pg = t.getAttribute('data-pg'), pn = t.getAttribute('data-pn'), pu = t.getAttribute('data-pu');
      if (kn0) { st.kn = kn0; renderSheet(); return; }
      if (ks0) { st.ks = ks0; renderSheet(); return; }
      if (um) { unmerge(um); renderAll(); return; }
      if (pm) { st.pair = pm; st.pairFit = true; renderAll(); return; }
      if (pn || pu) { var pr = (pn || pu).split('|'); st.pair = null; setDismiss(pr[0], pr[1], !!pn); renderAll(); return; }
      var dk = t.getAttribute('data-dk');
      if (dk) { var dq = dupQueue()[0]; if (dq) { var kp = dk === 'a' ? dq.a : dq.b, op = dk === 'a' ? dq.b : dq.a; var nm1 = tname(op.id), nm2 = tname(kp.id); if (mergeInto(op.id, kp.id, tpos(kp) ? kp.id : op.id)) { st.lm = { from: op.id, a: nm1, b: nm2 }; } else { setDismiss(dq.a.id, dq.b.id, true); } st.pair = null; } renderAll(); return; }
      
      if (pg) { var pr2 = pg.split('|'); st.tgt = pr2[0]; st.mw = pr2[1]; st.kn = st.ks = null; st.rn = undefined; renderAll(); return; }
      if (aa === 'dshow') { st.dshow = !st.dshow; st.pair = null; renderAll(); return; }
      if (aa === 'lsort') { st.lsort = st.lsort === 'name' ? 'near' : 'name'; renderSheet(); return; }
      if (aa === 'mx') { st.mw = null; renderSheet(); return; }
      if (aa === 'mgo' && st.tgt && st.mw) { var into = st.kn === st.mw ? st.mw : st.tgt, from = into === st.tgt ? st.mw : st.tgt; if (mergeInto(from, into, st.ks || into)) { st.tgt = into; st.mw = st.kn = st.ks = null; st.rn = undefined; } renderAll(); return; }
      if (aa === 'rename' && st.tgt) { var nv = String(st.rn === undefined ? tname(st.tgt) : st.rn).replace(/^\s+|\s+$/g, '').slice(0, 40); if (nv) { mgSet('nm', st.tgt, nv); st.rn = undefined; saveMG(); } renderAll(); return; }
      if (aa === 'retire' && st.tgt) { var rr = refs(st.tgt); if (!rr.cur.length && !rr.draft.length) { mgSet('rt', st.tgt, 1); saveMG(); } renderAll(); return; }
      if (aa === 'restore' && st.tgt) { mgSet('rt', st.tgt, null); saveMG(); renderAll(); return; }
      if (aa === 'hback') { st.sel = -1; st.ep = null; st.hover = null; st.flash = null; renderAll(); return; }
      if (aa === 'hprev' && st.sel > 0) { pick(st.sel - 1); return; }
      if (aa === 'hnext' && st.sel < 17) { pick(st.sel + 1); return; }
      if (aa === 'iapply') { applyPair(); return; }
      if (aa === 'icancel') { st.ep = null; st.hover = null; renderAll(); return; }
      if (aa === 'xp') { st.xp = !st.xp; renderAll(); return; }
      if (aa === 'newl') { st.pop = 'new'; st.sel = -1; st.pm = false; renderAll(); return; }
      if (aa === 'blank') { startBuild(); return; }
      if (aa === 'auto' || aa === 'starts') { st.pop = aa; st.sel = -1; st.pm = false; st.prev = null; renderAll(); return; }
      if (aa === 'swmore') { st.swn += 12; renderSheet(); return; }
      var bsv = t.getAttribute('data-base'), itv = t.getAttribute('data-it'), btv = t.getAttribute('data-bt');
      if (bsv) { useBase(bsv); return; }
      if (itv) { st.it = itv; renderSheet(); return; }
      if (btv) { st.bt = btv; renderSheet(); return; }
      if (aa === 'drm') { st.draft = D(); st.draft[st.bi] = null; st.bp = { pad: '', bsk: '', par: 3 }; save(); renderAll(); return; }
      if (aa === 'dclr') { st.draft = []; selSlot(0); save(); renderAll(); return; }
      if (aa === 'dadd') { var sh0 = selHole(); if (sh0) { addDraft(sh0.id, st.bp.par); } return; }
      if (aa === 'newpad' || aa === 'newbsk') { st.cr = { k: aa === 'newpad' ? 'pad' : 'bsk', name: autoName(aa === 'newpad' ? 'pad' : 'bsk', st.bi + 1) }; renderAll(); return; }
      if (aa === 'crx') { st.cr = null; renderAll(); return; }
      if (aa === 'crok' || aa === 'crme') {
        var cc = aa === 'crme' ? (me ? { lat: me.lat, lng: me.lon } : null) : map.getCenter();
        if (cc && st.cr && st.cr.name) {
          var nid = (st.cr.k === 'pad' ? 'pad:' : 'bsk:') + 'new-' + slug(st.cr.name);
          pins[nid] = [cc.lat, cc.lng]; pushPin(nid, 'point', cc.lat, cc.lng); applyPins(); savePinsLocal();
          st.bp[st.cr.k === 'pad' ? 'pad' : 'bsk'] = nid; if (st.cr.k === 'pad') { st.bp.bsk = ''; } st.cr = null; renderAll();
        }
        return;
      }
      var tkv = t.getAttribute('data-tk'); if (tkv) { st.tk = tkv; renderSheet(); return; }
      var nkv = t.getAttribute('data-nk'); if (nkv) { st.nk = nkv; renderSheet(); return; }
      var sgfv = t.getAttribute('data-sgf'), sgav = t.getAttribute('data-sga'), sggv = t.getAttribute('data-sgg');
      if (sgfv) { SGF = sgfv; renderAll(); return; }
      if (sgav) { var sgi = t.getAttribute('data-sgi'); sgReq('PATCH', '?id=eq.' + sgi, { status: sgav }, function (ok) { if (ok) { SG.forEach(function (q) { if (q.id === sgi) { q.status = sgav; } }); } renderAll(); }); return; }
      if (sggv) { SG.forEach(function (q) { if (q.id === sggv && map) { map.setView([q.lat, q.lon], 19, { animate: false }); } }); return; }
      
      if (mkv) { st.mk = mkv; renderSheet(); return; }
      if (mdv) { delMark(mdv); return; }
      if (snv) { st.cards = parseInt(snv, 10); renderSheet(); return; }
      var a = t.getAttribute('data-a'), s = t.getAttribute('data-s'), pk = t.getAttribute('data-pick'), ag = t.getAttribute('data-ag'), di = t.getAttribute('data-i');
      if (t.getAttribute('data-par')) { /* handled below */ }
      if (di !== null) { pick(parseInt(di, 10)); }
      else if (t.getAttribute('data-sw')) { swPreview(t.getAttribute('data-sw')); }
      else if (pk) { st.hover = pk; replaceWith(pk); }
      else if (ag) { runAuto(ag); }
      else if (t.getAttribute('data-par')) { var np = parseInt(t.getAttribute('data-par'), 10); if (st.slots[st.sel].par !== np) { snap(); st.slots[st.sel] = { id: st.slots[st.sel].id, par: np, fx: st.slots[st.sel].fx }; save(); renderAll(); } }
      else if (t.getAttribute('data-fx')) { var fv = t.getAttribute('data-fx').split('|'); snap(); st.slots[st.sel].fx = fv[0] === 'c' ? undefined : fxSet(st.slots[st.sel].fx, fv[0], fv[1]); if (!st.slots[st.sel].fx) { delete st.slots[st.sel].fx; } save(); renderAll(); }
      else if (a === 'lock') { if (st.lock[st.sel]) { delete st.lock[st.sel]; } else { st.lock[st.sel] = true; } save(); renderSheet(); }
      else if (a === 'undo') { undo(); }
      else if (s) { st.sort = s; st.swn = 6; renderSheet(); }
      else if (a === 'back') { back(); } else if (a === 'up') { move(-1); } else if (a === 'down') { move(1); }
      else if (a === 'all') { st.all = !st.all; renderSheet(); } else if (a === 'dupgo') { var dg = dupOf(st.sel); if (dg >= 0) { pick(dg); } } else if (a === 'detail') { st.pop = 'detail'; renderAll(); } else if (a === 'more') { st.pop = 'stats'; st.sel = -1; st.prev = null; renderAll(); }
      else if (a === 'order') { applyOrder(); }
      else if (a === 'pm') { st.pm = !st.pm; renderSheet(); }
      else if (a === 'plp' || a === 'plg1' || a === 'plg2') { st.pm = false; renderSheet(); if (needName()) { return; } if (a === 'plp') { playerSheet(); } else { lightGuide(a === 'plg1' ? 1 : 2); } }
      else if (a === 'loadh') { if (st.hd) { useBase(st.hd); } }
      else if (a === 'place') { var c0 = map.getCenter(); placeAt(c0.lat, c0.lng); }
      else if (a === 'here') { if (me) { placeAt(me.lat, me.lon); } }
      else if (a === 'list') { st.tgt = null; renderAll(); }
      else if (a === 'rot') { var s0 = parseInt(t.getAttribute('data-s0'), 10); snap(); st.lock = {}; st.slots = st.slots.slice(s0).concat(st.slots.slice(0, s0)); st.cards = 0; save(); renderAll(); }
      else if (a === 'apply') { if (st.prev) { snap(); st.slots = st.prev.map(function (q) { return { id: q.id, par: q.par }; }); st.prev = null; st.pgoal = null; st.view = 'route'; save(); renderAll(); } }
      else if (a === 'discard') { st.prev = null; st.pgoal = null; renderAll(); }
    };
    $('sheet').addEventListener('click', onTap); $('popb').addEventListener('click', onTap);
    initGripDrag($('sheet'));
    $('pop').addEventListener('click', function (e) { if (e.target === this) { back(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st.pop) { back(); } });
    get('/hbnf-holes/hole_encyclopedia.json', function (d) {
      if (!d) { return; }
      enc = d; prep();
      get('/hbnf-holes/studio/rounds.json', function (rj) { if (rj) { RD = rj.rounds || {}; } });
      get('/hbnf-holes/studio/geo.json', function (gj) {
        if (gj) { GEO = gj; var q; for (q = 0; q < gj.tkeys.length; q++) { TI[gj.tkeys[q]] = q; } for (q in gj.holes) { if (gj.holes.hasOwnProperty(q) && H[q]) { H[q].geo = gj.holes[q]; } } }
        mergeWeeks(function () { get('/hbnf-holes/studio/positions.json', function (pj) { POS = pj;
          get('/hbnf-holes/studio/round_positions.json', function (rj2) { RP = rj2; get('/hbnf-holes/studio/position_stats.json', function (ps) { PST = ps || {}; applyAdj(); liveAct(start); }); });
        }); });
      });
    });
  }
  function applyAdj() {
    var k, a;
    for (k in PST) { if (PST.hasOwnProperty(k) && H[k] && PST[k].a) { a = PST[k].a; H[k].avg = a.avg; H[k].rel = a.rel; H[k].bird = a.bird; H[k].bog = a.bog; H[k].ap = a; } }
  }
  function liveAct(done) {
    var fin = false, go = function () { if (!fin) { fin = true; done(); } };
    setTimeout(go, 2500);
    try {
      fetch('https://hbnf-positions.azworker.workers.dev/', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (p) {
        var n, k, key, md = GEO && GEO.meta && GEO.meta.model;
        if (!fin && p && p.active && GEO) {
          GEO.alts = {}; GEO.active = {};
          for (n = 1; n <= 18; n++) { if (p.active[String(n)] && POS && POS.holes[n - 1]) { key = POS.holes[n - 1].udisc + '|' + p.active[String(n)]; if (GEO.nodes[key]) { GEO.active[String(n)] = key; } } }
          for (k in GEO.holes) {
            if (GEO.holes.hasOwnProperty(k)) {
              var mm = /^H:.+>(\d+)$/.exec(k), v = GEO.holes[k], na, a0, b0, d0;
              if (mm && GEO.active[mm[1]] && v.b !== GEO.active[mm[1]]) { v.b = GEO.active[mm[1]]; a0 = GEO.nodes[v.p]; b0 = GEO.nodes[v.b]; d0 = mdist([a0[0], a0[1]], [b0[0], b0[1]]); v.d = Math.round(d0 * 10) / 10; if (md) { v.pred = Math.round((md.c0 + md.per100m * d0 / 100 + (v.par >= 4 ? md.par4 : 0)) * 100) / 100; } }
            }
          }
          if (POS) { POS.holes.forEach(function (h) { h.targets.forEach(function (t) { var kk = h.udisc + '|' + t.id; if (GEO.active[String(h.n)] !== kk && GEO.nodes[kk]) { (GEO.alts[String(h.n)] = GEO.alts[String(h.n)] || []).push(kk); } }); }); }
        }
        go();
      }).catch(go);
    } catch (e) { go(); }
  }
  function start() {
    loadMG(); loadCustoms();
    histRel = dates.map(function (x) { return grade(seq[x]).rel; });
    var saved = load();
    if (saved) { st.base = saved.base; st.slots = saved.slots; st.lock = saved.lock || {}; st.draft = (saved.draft || []).map(function (x) { return x && H[x.id] ? x : null; }); st.pt = saved.name || ''; st.ts = saved.ts || 0; baseGrade = st.base && seq[st.base] ? grade(seq[st.base]) : grade(st.slots); }
    else { loadBase(dates[0]); st.ts = 0; }
    buildUse(); loadPinsLocal(); applyPins(); initMap(); renderAll(); cloudPull(); document.addEventListener('visibilitychange', function () { if (!document.hidden) { cloudPull(); } }); pullPins(function () { applyPins(); histRel = dates.map(function (x) { return grade(seq[x]).rel; }); renderAll(); });
  }
  init();
})();

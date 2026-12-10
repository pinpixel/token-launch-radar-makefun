// Launch Radar's dashboard. It reads window.RADAR (written beside dashboard/ by main.ts) and renders
// the ranked board of every pre-token protocol, a sortable and filterable table, a per-protocol
// detail view with the model's full working and the protocol's farm plan, and a live-token view
// set apart from the ranking. No network: every byte it shows is in data.js, the model is
// recomputed in the page from the row's own figures, and every farm plan it shows is the very
// string board.json carries for that row.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { view: 'board', q: '', chain: 'all', category: 'all', minTvl: 0, maxTvl: 0, status: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  // The model, recomputed in the page from the snapshot figures the row carries: the same
  // arithmetic lib/model.ts ran, so the detail view can check board.json line by line.
  function impliedOf(row) {
    var g = row.change_7d === null || row.change_7d === undefined ? 0 : Math.min(150, Math.max(-50, row.change_7d));
    var growthMult = 1 + (g / 100) * 0.55;
    var age = row.age_days === null || row.age_days === undefined ? 365 : row.age_days;
    var maturity = 0.55 + 0.45 * Math.sqrt(Math.min(Math.max(age, 0), 1825) / 1825);
    var launchMult = 0.72 + (row.launch_score / 100) * 0.55;
    var product = row.model && row.model.product_factor ? row.model.product_factor : 1;
    return Math.max(1, Math.round(row.tvl_usd * row.model.category_multiple * growthMult * maturity * launchMult * product));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('mintvl')) state.minTvl = Number(params.get('mintvl')) || 0;
    if (params.get('maxtvl')) state.maxTvl = Number(params.get('maxtvl')) || 0;
    if (params.get('status')) state.status = params.get('status');
    if (params.get('tab') === 'live') state.tab = 'live';
    if (params.get('sort')) state.sort = params.get('sort');
    if (params.get('p')) { state.selected = params.get('p'); state.view = 'detail'; }
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.view === 'detail' && state.selected) { params.set('p', state.selected); }
    else {
      if (state.q) params.set('q', state.q);
      if (state.chain !== 'all') params.set('chain', state.chain);
      if (state.category !== 'all') params.set('category', state.category);
      if (state.minTvl > 0) params.set('mintvl', String(state.minTvl));
      if (state.maxTvl > 0) params.set('maxtvl', String(state.maxTvl));
      if (state.status !== 'all') params.set('status', state.status);
      if (state.tab === 'live') params.set('tab', 'live');
      if (state.sort !== 'implied') params.set('sort', state.sort);
    }
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function statusOf(r) { return r.product_flag ? 'product' : r.on_watchlist ? 'watchlist' : 'early'; }
  function rows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.status !== 'all' && statusOf(r) !== state.status) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (r.tvl_usd < state.minTvl) return false;
      if (state.maxTvl > 0 && r.tvl_usd > state.maxTvl) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'launch') { av = a.launch_score; bv = b.launch_score; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }
  function bySlug(slug) {
    for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === slug) return DATA.rows[i];
    return null;
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }),
        el('span', { class: 'brand-name' }, 'Launch Radar', el('small', { text: 'token launch radar' }))),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: 'DefiLlama protocol index' }),
        el('span', { text: 'Model ' + DATA.model_version }),
        el('span', { text: DATA.universe_size + ' protocols scanned' })
      )
    );
  }
  function footer() {
    return el('footer', null,
      el('span', { text: 'Data: the sealed snapshot of ' + DATA.as_of + ' (DefiLlama protocol index, fetched once by the house). Every figure on this page is computed from that snapshot by the stated model; nothing is fetched.' }),
      el('span', { text: 'Implied value is a model estimate of what a launch could be worth, not a price, a prediction or financial advice. A protocol is said to record no token, never to have none.' })
    );
  }

  function lede() {
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', null, 'Every protocol that records no token, ranked by ', el('em', { text: 'implied value' }), '.'),
        el('p', { text: 'The watchlist of ' + DATA.watchlist_size + ' is the floor, never the ceiling: this board ranks all ' + DATA.board_size + ' pre-token protocols in the snapshot, ' + DATA.early_size + ' of them finds the watchlist does not name. Protocols whose token already trades are set aside in the Live token view at the market\u2019s own values. ' + DATA.product_size + ' rows are products of a token that already trades \u2014 exchanges, wrappers, staked and bridged issues: they stay on the board, flagged, but priced at a service value, because any launch value in them would be the parent token\u2019s.' })
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Pre-token rows ranked' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Combined implied value' }), el('b', { text: fmtUsd(DATA.total_implied_usd) })),
        el('div', { class: 'fact' }, el('span', { text: 'Median launch score' }), el('b', { text: DATA.median_launch_score + ' / 100' }))
      )
    );
  }

  function selectField(id, label, options, value, onchange) {
    var sel = el('select', { id: id, 'aria-label': label },
      options.map(function (o) { return el('option', { value: o[0], text: o[1], selected: String(o[0]) === String(value) ? 'selected' : null }); }));
    sel.addEventListener('change', function () { onchange(sel.value); });
    return el('div', { class: 'field' }, el('label', { for: id, text: label }), sel);
  }

  function controls() {
    var chains = Array.from(new Set(DATA.rows.reduce(function (acc, r) { return acc.concat(r.chains || []); }, []))).sort();
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, slug, chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var pre = el('button', { type: 'button', 'aria-pressed': state.tab === 'pre-token' ? 'true' : 'false', text: 'Pre-token board', onclick: function () { state.tab = 'pre-token'; writeHash(); render(); } });
    var live = el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live tokens', onclick: function () { state.tab = 'live'; writeHash(); render(); } });
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      selectField('chain', 'Chain', [['all', 'All chains']].concat(chains.map(function (c) { return [c, c]; })), state.chain, function (v) { state.chain = v; writeHash(); render(); }),
      selectField('category', 'Category', [['all', 'All categories']].concat(categories.map(function (c) { return [c, c]; })), state.category, function (v) { state.category = v; writeHash(); render(); }),
      selectField('status', 'Status', [['all', 'All pre-token'], ['watchlist', 'Watchlist'], ['early', 'Early finds'], ['product', 'Products of traded tokens']], state.status, function (v) { state.status = v; writeHash(); render(); }),
      selectField('mintvl', 'Min TVL', [[0, 'Any TVL'], [1e7, '$10M +'], [5e7, '$50M + (floor)'], [2.5e8, '$250M +'], [1e9, '$1B +']], state.minTvl, function (v) { state.minTvl = Number(v) || 0; writeHash(); render(); }),
      selectField('maxtvl', 'Max TVL', [[0, 'Any TVL'], [5e7, 'up to $50M'], [2.5e8, 'up to $250M'], [1e9, 'up to $1B'], [5e9, 'up to $5B']], state.maxTvl, function (v) { state.maxTvl = Number(v) || 0; writeHash(); render(); }),
      el('div', { class: 'field' }, el('span', { class: 'lab', text: 'Token status' }), el('div', { class: 'tabs' }, pre, live)),
      el('span', { class: 'count', text: state.tab === 'pre-token' ? rows().length + ' of ' + DATA.board_size + ' rows shown' : DATA.live.length + ' live-token protocols' })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label, state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' \u25BC' : ' \u25B2' }) : null));
  }
  function scoreCell(r) {
    return el('td', null, el('div', { class: 'launch' },
      el('div', { class: 'bar blue', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, r.launch_score) + '%' })),
      el('span', { class: 'score', text: String(r.launch_score) })));
  }
  function statusChip(r) {
    if (r.product_flag) return el('span', { class: 'chip product', text: 'product' });
    if (r.on_watchlist) return el('span', { class: 'chip watch', text: 'watchlist' });
    return el('span', { class: 'chip', text: 'early' });
  }
  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or widen the filters to see the board again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.chain = 'all'; state.category = 'all'; state.minTvl = 0; state.maxTvl = 0; state.status = 'all'; writeHash(); render(); } })));
    }
    var max = 0;
    list.forEach(function (r) { if (r.implied_value_usd > max) max = r.implied_value_usd; });
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var tr = el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false', tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: r.change_7d === null ? 'n/a' : fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        scoreCell(r),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / (max || 1)) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) }))),
        el('td', null, statusChip(r)));
      tbody.appendChild(tr);
    });
    return el('div', { class: 'panel' }, el('div', { class: 'table-wrap' },
      el('table', null,
        el('caption', { class: 'sub', text: 'Pre-token protocols ranked by implied value. Select any row for its model breakdown and farm plan.' }),
        el('thead', null, el('tr', null,
          sortHeader('implied', 'Rank'), sortHeader('name', 'Protocol'), sortHeader('tvl', 'TVL'),
          sortHeader('growth', '7d'), sortHeader('age', 'Age'), sortHeader('launch', 'Launch score'),
          sortHeader('implied', 'Implied value'), el('th', { scope: 'col', text: 'Set' }))),
        tbody)));
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', { style: 'cursor:default' },
        el('td', null, el('span', { class: 'chip live', text: r.symbol || 'live' })),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.mcap_per_tvl === null ? 'n/a' : r.mcap_per_tvl.toFixed(2) + '\u00D7' })));
    });
    return el('div', { class: 'panel' }, el('div', { class: 'table-wrap' },
      el('table', null,
        el('caption', { class: 'sub', text: 'Already trading: these protocols have a token, so the market cap is a fact, not a model. They are never ranked with the pre-token board; their market cap per TVL is the yardstick the model\u2019s category multiples are read against.' }),
        el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Token' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'Mcap / TVL' }))),
        tbody)));
  }

  function modelPanel() {
    var mult = {};
    DATA.rows.forEach(function (r) { if (r.category && mult[r.category] === undefined) mult[r.category] = r.model.category_multiple; });
    var cats = Object.keys(mult).sort(function (a, b) { return mult[b] - mult[a]; }).slice(0, 14);
    var rowsHtml = cats.map(function (c) {
      return el('tr', null, el('td', { text: c }), el('td', { class: 'num', text: mult[c].toFixed(2) + '\u00D7' }));
    });
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How the radar scores a protocol' }),
      el('p', { class: 'sub', text: 'One function of the snapshot\u2019s own figures scores every row. No protocol name is special-cased and no row is hand-picked; change the snapshot and the board re-derives itself.' }),
      el('div', { class: 'formula', text: 'implied = round( tvl \u00D7 category_multiple \u00D7 (1 + clamp(change_7d, -50, 150)/100 \u00D7 0.55) \u00D7 (0.55 + 0.45\u00D7\u221A(min(age_days,1825)/1825)) \u00D7 (0.72 + launch_score/100 \u00D7 0.55) \u00D7 product_factor )' }),
      el('div', { class: 'model-grid' },
        el('div', null, el('h3', { text: 'Category multiple' }), el('p', { text: 'What a launched token of this kind of protocol is modelled to be worth per dollar of TVL, highest first.' }),
          el('table', { class: 'mult-table' }, rowsHtml)),
        el('div', null, el('h3', { text: 'Launch score (0-100)' }), el('p', { text: 'Scale from TVL (30) + years running with no token (25) + seven-day momentum (15) + multi-chain reach (10) + a category prior for how often this kind of protocol issues a token to its users (20). It moves the value and sets the farm plan\u2019s hold: a stronger score needs a shorter qualifying window.' })),
        el('div', null, el('h3', { text: 'The product factor (0.05)' }), el('p', { text: 'A wrapped, staked or bridged product of a token that already trades, and the exchanges\u2019 own entries, have no launch of their own to price: any token value in them would be the parent\u2019s, and the parent\u2019s already trades. The board keeps them visible, flagged as products, at five per cent of their modelled value \u2014 the custody-and-routing slice \u2014 and their farm plans farm the underlying position.' })),
        el('div', null, el('h3', { text: 'Reading the board' }), el('p', { text: 'Implied value answers \u201Cwhat would the token be worth if the record stayed as it is\u201D, not whether or when a token comes. At an assumed ' + DATA.airdrop_allocation_pct + '% community allocation, the detail view sizes the pool early users would share. Age uses 365 days when the snapshot gives no listing date, and the confidence mark in each detail view shows how much of the record the model could see.' }))
      ));
  }

  function openDetail(slug) { state.selected = slug; state.view = 'detail'; writeHash(); render(); window.scrollTo(0, 0); }
  function closeDetail() { state.selected = null; state.view = 'board'; writeHash(); render(); }

  function detailView() {
    var row = bySlug(state.selected);
    if (!row) { state.view = 'board'; return boardView(); }
    var check = impliedOf(row);
    var pool = Math.round(row.implied_value_usd * DATA.airdrop_allocation_pct / 100);
    var perTvl = row.tvl_usd > 0 ? (row.implied_value_usd / row.tvl_usd) : 0;
    var noGrowth = Math.max(1, Math.round(row.implied_value_usd / (row.model.growth_multiplier || 1)));
    var noLaunch = Math.max(1, Math.round(row.implied_value_usd / (row.model.launch_multiplier || 1)));
    var livePeers = DATA.live.filter(function (l) { return l.category === row.category && l.mcap_per_tvl !== null; });
    var liveMed = null;
    if (livePeers.length) {
      var vals = livePeers.map(function (l) { return l.mcap_per_tvl; }).sort(function (a, b) { return a - b; });
      liveMed = vals[Math.floor(vals.length / 2)];
    }
    var parts = row.model.launch_parts;
    var segCols = ['#43d68a', '#38b6c9', '#e8b93e', '#9a7ce8', '#e86a5e'];
    var segNames = [['Scale (TVL)', parts.scale, 30], ['No-token track record', parts.age, 25], ['Momentum (7d)', parts.momentum, 15], ['Multi-chain reach', parts.reach, 10], ['Category prior', parts.category, 20]];
    var bar = el('div', { class: 'scorebar', 'aria-hidden': 'true' },
      segNames.map(function (s, i) { return el('i', { style: 'width:' + (s[1] / 100 * 100) + '%;background:' + segCols[i] }); }));
    var legend = el('div', { class: 'model-grid' }, segNames.map(function (s, i) {
      return el('div', null, el('h3', { text: s[0] }), el('p', null, el('b', { class: 'num', text: s[1] + ' / ' + s[2] })));
    }));
    var peers = DATA.rows.filter(function (r) { return r.category === row.category && r.slug !== row.slug; })
      .sort(function (a, b) { return b.implied_value_usd - a.implied_value_usd; }).slice(0, 4);
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(el('button', { class: 'button back', type: 'button', text: '\u2190 Back to the board', onclick: closeDetail }));
    shell.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'kicker', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + ' \u00B7 ' + (row.category || 'Other') }),
        el('h1', { text: row.name }),
        el('p', { class: 'sub', text: 'On ' + (row.chains.length ? row.chains.join(', ') : 'an unnamed chain') + (row.listed_at ? ' \u00B7 tracked since ' + row.listed_at : ' \u00B7 no listing date on record') })),
      statusChip(row)));
    shell.appendChild(el('div', { class: 'stat-grid' },
      el('div', { class: 'fact' }, el('span', { text: 'TVL' }), el('b', { text: fmtUsd(row.tvl_usd) })),
      el('div', { class: 'fact' }, el('span', { text: 'TVL change, 7d' }), el('b', { text: fmtPct(row.change_7d) })),
      el('div', { class: 'fact' }, el('span', { text: 'Running with no token' }), el('b', { text: fmtAge(row.age_days) })),
      el('div', { class: 'fact' }, el('span', { text: 'Chains' }), el('b', { text: String(row.chains.length || 0) })),
      el('div', { class: 'fact' }, el('span', { text: 'Farm capital (plan)' }), el('b', { text: fmtUsd(row.farm_capital_usd) })),
      el('div', { class: 'fact' }, el('span', { text: 'Plan hold' }), el('b', { text: row.farm_hold_days + ' days' })),
      el('div', { class: 'fact' }, el('span', { text: 'Record confidence' }), el('b', { class: 'conf-' + row.confidence, text: row.confidence }))));
    var equation = el('div', { class: 'equation' },
      el('div', null, el('span', { text: 'Base: TVL \u00D7 ' + row.model.category_multiple.toFixed(2) + ' (' + (row.category || 'default') + ')' }), el('b', { class: 'num', text: fmtUsd(row.model.base_value_usd) })),
      el('div', null, el('span', { text: 'Growth multiplier (7d ' + fmtPct(row.change_7d) + ')' }), el('b', { class: 'num', text: '\u00D7 ' + row.model.growth_multiplier.toFixed(4) })),
      el('div', null, el('span', { text: 'Maturity multiplier (age ' + fmtAge(row.age_days) + ')' }), el('b', { class: 'num', text: '\u00D7 ' + row.model.maturity_multiplier.toFixed(4) })),
      el('div', null, el('span', { text: 'Launch multiplier (score ' + row.launch_score + ')' }), el('b', { class: 'num', text: '\u00D7 ' + row.model.launch_multiplier.toFixed(4) })));
    if (row.model.product_factor && row.model.product_factor < 1) {
      equation.appendChild(el('div', null, el('span', { text: 'Product factor (of a traded token)' }), el('b', { class: 'num', text: '\u00D7 ' + row.model.product_factor.toFixed(2) })));
    }
    equation.appendChild(el('div', null, el('span', { text: 'Implied per $1 of TVL' }), el('b', { class: 'num', text: '$' + perTvl.toFixed(3) })));
    equation.appendChild(el('div', { class: 'hero' }, el('span', { text: 'Implied value' }), el('b', { class: 'num', text: fmtUsd(row.implied_value_usd) })));
    shell.appendChild(el('section', { class: 'panel detail-sec' },
      el('h2', { text: 'Implied value: the model\u2019s working' }),
      equation,
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ', recomputed by this page as ' + fmtUsd(check) + (check === row.implied_value_usd ? ' \u2014 the same number board.json carries.' : ' \u2014 which differs from the board: the data would be stale.') +
        ' If a launch valued the protocol here and ' + DATA.airdrop_allocation_pct + '% reached early users, the pool they would share is about ' + fmtUsd(pool) + '.' +
        ' What moves it: with the seven-day growth read as flat the value would be ' + fmtUsd(noGrowth) + '; with no launch-score premium, ' + fmtUsd(noLaunch) + '.' +
        (liveMed !== null ? ' Live ' + row.category + ' protocols trade at a median ' + liveMed.toFixed(2) + '\u00D7 market cap per TVL; this row\u2019s implied ratio is ' + perTvl.toFixed(2) + '\u00D7.' : ' No live protocol of this category is in the snapshot\u2019s top set, so there is no market yardstick to read it against.') })));
    shell.appendChild(el('section', { class: 'panel detail-sec' },
      el('h2', { text: 'Launch score: ' + row.launch_score + ' / 100' }), bar, legend));
    shell.appendChild(el('section', { class: 'panel detail-sec' },
      el('h2', { text: 'Farm plan' }),
      el('ol', { class: 'steps' }, row.farm_steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return el('li', null, el('div', null, el('b', { text: action }), el('span', { class: 'cost', text: tail })));
      }))));
    if (peers.length) {
      shell.appendChild(el('section', { class: 'panel detail-sec' },
        el('h2', { text: 'Strongest peers in ' + (row.category || 'this category') }),
        el('div', { class: 'peers' }, peers.map(function (pr) {
          return el('button', { class: 'peer', type: 'button', onclick: function () { openDetail(pr.slug); } },
            el('b', { text: '#' + pr.rank + ' ' + pr.name }),
            el('span', { class: 'sub', text: 'Implied ' + fmtUsd(pr.implied_value_usd) + ' \u00B7 launch ' + pr.launch_score + ' \u00B7 TVL ' + fmtUsd(pr.tvl_usd) }));
        }))));
    }
    shell.appendChild(footer());
    return shell;
  }

  function summaryStrip() {
    var list = rows();
    var w = 0, e = 0, p = 0, sum = 0;
    list.forEach(function (r) { var s = statusOf(r); if (s === 'watchlist') w++; else if (s === 'product') p++; else e++; sum += r.implied_value_usd; });
    return el('div', { class: 'strip' },
      el('span', null, el('b', { class: 'num', text: String(w) }), ' watchlist'),
      el('span', null, el('b', { class: 'num', text: String(e) }), ' early finds'),
      el('span', null, el('b', { class: 'num', text: String(p) }), ' products of traded tokens'),
      el('span', null, 'combined implied ', el('b', { class: 'num', text: fmtUsd(sum) })),
      el('span', { class: 'strip-note', text: 'Largest set on the board: ' + (DATA.top_category || 'n/a') + '. Select a row for its breakdown and farm plan.' }));
  }

  function boardView() {
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(controls());
    if (state.tab === 'pre-token') shell.appendChild(summaryStrip());
    shell.appendChild(state.tab === 'pre-token' ? boardTable() : liveTable());
    if (state.tab === 'pre-token') shell.appendChild(modelPanel());
    shell.appendChild(footer());
    return shell;
  }

  function render() {
    app.textContent = '';
    app.appendChild(state.view === 'detail' ? detailView() : boardView());
    app.setAttribute('aria-busy', 'false');
  }

  readHash();
  render();
})();

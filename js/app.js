/* SP Stock Manager — UI wiring. All data lives in localStorage on this device.
   Pure maths lives in js/modules/stock.js (window.SPStock). */
(function () {
  'use strict';
  var S = window.SPStock;
  var KEY = 'sp-stock-manager-v1';
  var state = load();

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { products: [], movements: [], sampleLoaded: false };
      var data = JSON.parse(raw);
      return {
        products: Array.isArray(data.products) ? data.products : [],
        movements: Array.isArray(data.movements) ? data.movements : [],
        sampleLoaded: !!data.sampleLoaded
      };
    } catch (e) {
      return { products: [], movements: [], sampleLoaded: false };
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked */ }
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) {
    return '৳' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return iso; }
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function notice(msg, kind) {
    var n = $('notice');
    n.textContent = msg;
    n.className = 'notice ' + (kind || '');
    n.hidden = false;
    clearTimeout(n._h);
    n._h = setTimeout(function () { n.hidden = true; }, 6000);
  }

  /* ---------- Rendering ---------- */
  function renderAll() {
    renderStats();
    renderLowStock();
    renderTable();
    renderLog();
    renderCategoryOptions();
    renderSampleBanner();
    renderMovementSelect();
  }

  function renderStats() {
    var t = S.totals(state.products);
    $('statProducts').textContent = t.totalProducts;
    $('statUnits').textContent = t.totalUnits.toLocaleString('en-IN');
    $('statBuy').textContent = fmt(t.buyValue);
    $('statSell').textContent = fmt(t.sellValue);
    $('statProfit').textContent = fmt(t.profit);
    $('statLow').textContent = t.lowStockCount;
  }

  function renderLowStock() {
    var box = $('lowStockBox');
    var list = S.lowStockList(state.products);
    if (!list.length) {
      box.innerHTML = '<p class="muted">No low-stock items right now. Set a low-stock threshold on each product and items at or below it will appear here.</p>';
      return;
    }
    box.innerHTML = '<div class="low-grid">' + list.map(function (p) {
      var cls = p.quantity === 0 ? 'low-card out' : 'low-card';
      var label = p.quantity === 0 ? 'Out of stock' : 'Low stock — ' + p.quantity + ' left (threshold ' + p.threshold + ')';
      return '<div class="' + cls + '"><b>' + esc(p.name) + '</b><span>' + esc(p.sku) + ' · ' + esc(p.category) + '<br>' + label + '</span></div>';
    }).join('') + '</div>';
  }

  function currentView() {
    var q = $('searchInput').value;
    var cat = $('categoryFilter').value;
    var sort = $('sortSelect').value;
    var filtered = S.filterProducts(state.products, q, cat);
    var key = 'name', dir = 'asc';
    if (sort === 'name-desc') { key = 'name'; dir = 'desc'; }
    else if (sort === 'qty-asc') { key = 'quantity'; dir = 'asc'; }
    else if (sort === 'qty-desc') { key = 'quantity'; dir = 'desc'; }
    else if (sort === 'value-desc') { key = 'value'; dir = 'desc'; }
    else if (sort === 'buy-desc') { key = 'buyPrice'; dir = 'desc'; }
    else if (sort === 'sell-desc') { key = 'sellPrice'; dir = 'desc'; }
    return S.sortProducts(filtered, key, dir);
  }

  function renderTable() {
    var rows = currentView();
    var body = $('productRows');
    $('countLine').textContent = rows.length + ' product(s) shown · ' + state.products.length + ' total';
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="9"><div class="empty">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="#5b6b7c" stroke-width="1.6" aria-hidden="true"><path d="M3 8l9-5 9 5v8l-9 5-9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>' +
        (state.products.length ? 'No products match your search or filter.' : 'Your stock list is empty. Add your first product with the form, or load the labelled sample data to try the tool.') +
        '</div></td></tr>';
      return;
    }
    body.innerHTML = rows.map(function (p) {
      var low = S.isLowStock(p);
      var cls = p.quantity === 0 ? 'out' : (low ? 'low' : '');
      var badge = p.quantity === 0 ? '<span class="badge out">Out of stock</span>'
        : low ? '<span class="badge low">Low stock</span>' : '<span class="badge ok">In stock</span>';
      var sample = p.id.indexOf('sample-') === 0 ? ' <span class="badge sample">Sample</span>' : '';
      return '<tr class="' + cls + '">' +
        '<td><strong>' + esc(p.name) + '</strong>' + sample + '<br><span class="muted">' + esc(p.supplier || '—') + '</span></td>' +
        '<td>' + esc(p.sku) + '</td>' +
        '<td>' + esc(p.category) + '</td>' +
        '<td class="num">' + fmt(p.buyPrice) + '</td>' +
        '<td class="num">' + fmt(p.sellPrice) + '</td>' +
        '<td class="num"><strong>' + p.quantity + '</strong> ' + badge + '<br><span class="muted">threshold ' + p.threshold + '</span></td>' +
        '<td class="num">' + fmt(p.buyPrice * p.quantity) + '</td>' +
        '<td class="num">' + fmt(p.sellPrice * p.quantity) + '</td>' +
        '<td><div class="row-actions">' +
        '<button type="button" class="btn small ghost" data-act="in" data-id="' + p.id + '">Stock in</button>' +
        '<button type="button" class="btn small ghost" data-act="out" data-id="' + p.id + '">Stock out</button>' +
        '<button type="button" class="btn small secondary" data-act="edit" data-id="' + p.id + '">Edit</button>' +
        '<button type="button" class="btn small danger" data-act="del" data-id="' + p.id + '">Delete</button>' +
        '</div></td></tr>';
    }).join('');
  }

  function renderLog() {
    var box = $('logList');
    var list = state.movements.slice().reverse().slice(0, 30);
    $('logCount').textContent = state.movements.length + ' movement(s) recorded';
    if (!list.length) {
      box.innerHTML = '<p class="muted">No stock movements yet. Stock in or stock out to build the log.</p>';
      return;
    }
    box.innerHTML = '<ul class="log-list">' + list.map(function (m) {
      return '<li><span class="log-type ' + m.type + '">' + (m.type === 'in' ? 'Stock in' : 'Stock out') + '</span>' +
        '<strong>' + esc(m.productName) + '</strong><span>' + (m.type === 'in' ? '+' : '−') + m.quantity + '</span>' +
        '<time>' + fmtDate(m.at) + '</time>' +
        (m.note ? '<span class="note">“' + esc(m.note) + '”</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  function renderCategoryOptions() {
    var cats = [];
    state.products.forEach(function (p) { if (cats.indexOf(p.category) === -1) cats.push(p.category); });
    cats.sort();
    var sel = $('categoryFilter');
    var current = sel.value;
    sel.innerHTML = '<option value="all">All categories</option>' + cats.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');
    sel.value = current && cats.indexOf(current) !== -1 ? current : 'all';
    var dl = $('categoryList');
    dl.innerHTML = cats.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('');
  }

  function renderSampleBanner() {
    var b = $('sampleBanner');
    var hasSample = state.products.some(function (p) { return p.id.indexOf('sample-') === 0; });
    b.hidden = !hasSample;
  }

  /* ---------- Product form ---------- */
  function readForm() {
    return {
      id: $('editId').value || undefined,
      name: $('fName').value,
      sku: $('fSku').value,
      category: $('fCategory').value,
      buyPrice: $('fBuy').value,
      sellPrice: $('fSell').value,
      quantity: $('fQty').value,
      threshold: $('fThreshold').value,
      supplier: $('fSupplier').value
    };
  }
  function resetForm() {
    $('productForm').reset();
    $('editId').value = '';
    $('formTitle').textContent = 'Add a product';
    $('submitBtn').textContent = 'Add product';
    $('cancelEditBtn').hidden = true;
    $('formError').hidden = true;
  }

  function onSubmit(e) {
    e.preventDefault();
    var r = S.validateProduct(readForm());
    var err = $('formError');
    if (!r.ok) {
      err.textContent = r.errors.join(' ');
      err.hidden = false;
      return;
    }
    err.hidden = true;
    var p = r.product;
    var dup = state.products.some(function (x) { return x.sku.toLowerCase() === p.sku.toLowerCase() && x.id !== p.id; });
    if (dup) {
      err.textContent = 'Another product already uses the SKU "' + p.sku + '". SKUs must be unique.';
      err.hidden = false;
      return;
    }
    var i = state.products.findIndex(function (x) { return x.id === p.id; });
    if (i >= 0) {
      p.createdAt = state.products[i].createdAt;
      state.products[i] = p;
      notice('Product updated: ' + p.name, 'ok');
    } else {
      state.products.push(p);
      notice('Product added: ' + p.name, 'ok');
    }
    save();
    resetForm();
    renderAll();
  }

  function onTableClick(e) {
    var btn = e.target.closest('button[data-act]');
    if (!btn) return;
    var id = btn.getAttribute('data-id');
    var act = btn.getAttribute('data-act');
    var p = state.products.find(function (x) { return x.id === id; });
    if (!p) return;
    if (act === 'del') {
      if (confirm('Delete "' + p.name + '" (' + p.sku + ')? This cannot be undone.')) {
        state.products = state.products.filter(function (x) { return x.id !== id; });
        save(); renderAll();
        notice('Deleted: ' + p.name, 'warn');
      }
    } else if (act === 'edit') {
      $('editId').value = p.id;
      $('fName').value = p.name;
      $('fSku').value = p.sku;
      $('fCategory').value = p.category;
      $('fBuy').value = p.buyPrice;
      $('fSell').value = p.sellPrice;
      $('fQty').value = p.quantity;
      $('fThreshold').value = p.threshold;
      $('fSupplier').value = p.supplier || '';
      $('formTitle').textContent = 'Edit product';
      $('submitBtn').textContent = 'Save changes';
      $('cancelEditBtn').hidden = false;
      $('productForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('fName').focus();
    } else {
      // Stock in / out: prefill the movement form and focus it.
      $('mProduct').value = p.id;
      $('mType').value = act;
      $('mQty').value = '';
      $('mNote').value = '';
      $('movementForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('mQty').focus();
      toast(act === 'in' ? 'Enter the quantity to add for ' + p.name : 'Enter the quantity to take out for ' + p.name);
    }
  }

  /* ---------- Movement form ---------- */
  function renderMovementSelect() {
    var sel = $('mProduct');
    var current = sel.value;
    sel.innerHTML = state.products.length
      ? state.products.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + ' — ' + esc(p.sku) + ' (' + p.quantity + ' in stock)</option>'; }).join('')
      : '<option value="">No products yet — add one first</option>';
    if (current && state.products.some(function (p) { return p.id === current; })) sel.value = current;
  }

  function onMovement(e) {
    e.preventDefault();
    var id = $('mProduct').value;
    var p = state.products.find(function (x) { return x.id === id; });
    var err = $('moveError');
    if (!p) { err.textContent = 'Choose a product first.'; err.hidden = false; return; }
    var qty = $('mQty').value;
    var note = $('mNote').value;
    var res = $('mType').value === 'in' ? S.stockIn(p, qty, note) : S.stockOut(p, qty, note);
    if (!res.ok) { err.textContent = res.error; err.hidden = false; return; }
    err.hidden = true;
    var i = state.products.findIndex(function (x) { return x.id === id; });
    state.products[i] = res.product;
    state.movements.push(res.movement);
    save();
    renderAll();
    renderMovementSelect();
    $('mQty').value = '';
    $('mNote').value = '';
    notice(($('mType').value === 'in' ? 'Stock in: +' : 'Stock out: −') + qty + ' × ' + p.name + ' — now ' + res.product.quantity + ' in stock.', 'ok');
  }

  /* ---------- Export / import / print / sample ---------- */
  function download(filename, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function onExportCSV() {
    if (!state.products.length) { notice('Nothing to export — your stock list is empty.', 'warn'); return; }
    download('sp-stock-inventory.csv', S.toCSV(state.products), 'text/csv;charset=utf-8');
    toast('CSV downloaded.');
  }
  function onExportJSON() {
    download('sp-stock-backup.json', JSON.stringify({ products: state.products, movements: state.movements, exportedAt: new Date().toISOString() }, null, 2), 'application/json;charset=utf-8');
    toast('JSON backup downloaded.');
  }
  function onImportFile(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var r = S.parseImport(String(reader.result || ''));
      if (!r.ok) { notice('Import failed: ' + r.errors.slice(0, 3).join(' '), 'error'); return; }
      state.products = r.products;
      state.movements = r.movements;
      state.sampleLoaded = state.products.some(function (p) { return p.id.indexOf('sample-') === 0; });
      save(); renderAll(); renderMovementSelect();
      notice('Imported ' + r.products.length + ' product(s). Your previous list was replaced.', 'ok');
    };
    reader.onerror = function () { notice('Could not read that file.', 'error'); };
    reader.readAsText(file);
    e.target.value = '';
  }
  function onPrint() {
    if (!state.products.length) { notice('Nothing to print — your stock list is empty.', 'warn'); return; }
    $('printDate').textContent = new Date().toLocaleString('en-GB');
    window.print();
  }
  function onSample() {
    if (state.sampleLoaded) { notice('Sample data is already loaded. Use “Clear all data” to remove it.', 'warn'); return; }
    var samples = S.sampleProducts();
    var existing = {};
    state.products.forEach(function (p) { existing[p.sku.toLowerCase()] = true; });
    samples.forEach(function (p) { if (!existing[p.sku.toLowerCase()]) state.products.push(p); });
    state.sampleLoaded = true;
    save(); renderAll(); renderMovementSelect();
    notice('Sample data loaded — 6 clearly labelled sample products. Delete them any time from the table or with “Clear all data”.', 'ok');
  }
  function onClearAll() {
    if (!state.products.length && !state.movements.length) { notice('There is nothing to clear.', 'warn'); return; }
    if (confirm('Delete ALL products and the movement log? This cannot be undone. Export a backup first if you need the data.')) {
      state = { products: [], movements: [], sampleLoaded: false };
      save(); resetForm(); renderAll(); renderMovementSelect();
      notice('All data cleared.', 'warn');
    }
  }
  function onClearSample() {
    var before = state.products.length;
    state.products = state.products.filter(function (p) { return p.id.indexOf('sample-') !== 0; });
    state.sampleLoaded = false;
    save(); renderAll(); renderMovementSelect();
    notice('Removed ' + (before - state.products.length) + ' sample product(s).', 'ok');
  }

  /* ---------- Init ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    $('productForm').addEventListener('submit', onSubmit);
    $('cancelEditBtn').addEventListener('click', resetForm);
    $('genSkuBtn').addEventListener('click', function () {
      var prefix = ($('fName').value || 'SP').replace(/[^A-Za-z]/g, '').slice(0, 4) || 'SP';
      $('fSku').value = S.generateSKU(prefix);
      $('fSku').focus();
    });
    $('productRows').addEventListener('click', onTableClick);
    $('searchInput').addEventListener('input', renderTable);
    $('categoryFilter').addEventListener('change', renderTable);
    $('sortSelect').addEventListener('change', renderTable);
    $('movementForm').addEventListener('submit', onMovement);
    $('exportCsvBtn').addEventListener('click', onExportCSV);
    $('exportJsonBtn').addEventListener('click', onExportJSON);
    $('importFile').addEventListener('change', onImportFile);
    $('printBtn').addEventListener('click', onPrint);
    $('sampleBtn').addEventListener('click', onSample);
    $('clearSampleBtn').addEventListener('click', onClearSample);
    $('clearAllBtn').addEventListener('click', onClearAll);
    $('clearLogBtn').addEventListener('click', function () {
      if (!state.movements.length) { notice('The movement log is already empty.', 'warn'); return; }
      if (confirm('Clear the movement log? Products and quantities are not changed.')) {
        state.movements = [];
        save(); renderLog();
        notice('Movement log cleared.', 'ok');
      }
    });
    renderAll();
    renderMovementSelect();
  });
})();

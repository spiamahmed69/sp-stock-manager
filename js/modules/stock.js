/* SP Stock Manager — pure stock logic (no DOM, no localStorage).
   Used by js/app.js in the browser and by the Node test harness.
   All money is in Bangladeshi Taka (৳). */
(function (root) {
  'use strict';

  function isFiniteNumber(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function newId() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* Generate a SKU like "SP-482913". Prefix is letters only, upper-cased. */
  function generateSKU(prefix) {
    var p = String(prefix || 'SP').replace(/[^A-Za-z]/g, '').toUpperCase() || 'SP';
    return p + '-' + String(Math.floor(100000 + Math.random() * 900000));
  }

  function cleanString(v) {
    return String(v == null ? '' : v).trim();
  }

  /* Validate raw product input. Returns { ok, errors, product }.
     product is normalised; quantity/threshold are integers >= 0,
     prices are numbers >= 0 with at most 2 decimals. */
  function validateProduct(raw) {
    var errors = [];
    var name = cleanString(raw.name);
    var sku = cleanString(raw.sku);
    var category = cleanString(raw.category) || 'General';
    var supplier = cleanString(raw.supplier);
    var buy = Number(raw.buyPrice);
    var sell = Number(raw.sellPrice);
    var qty = Number(raw.quantity);
    var threshold = raw.threshold === '' || raw.threshold == null ? 5 : Number(raw.threshold);

    if (!name) errors.push('Product name is required.');
    if (name.length > 80) errors.push('Product name must be 80 characters or fewer.');
    if (!sku) errors.push('SKU is required — use the Generate button or type one.');
    if (sku.length > 30) errors.push('SKU must be 30 characters or fewer.');
    if (!isFiniteNumber(buy) || buy < 0) errors.push('Buy price must be a number of 0 or more.');
    if (!isFiniteNumber(sell) || sell < 0) errors.push('Sell price must be a number of 0 or more.');
    if (!isFiniteNumber(qty) || qty < 0 || Math.floor(qty) !== qty) errors.push('Quantity must be a whole number of 0 or more.');
    if (!isFiniteNumber(threshold) || threshold < 0 || Math.floor(threshold) !== threshold) errors.push('Low-stock threshold must be a whole number of 0 or more.');
    if (category.length > 40) errors.push('Category must be 40 characters or fewer.');

    var product = null;
    if (errors.length === 0) {
      product = {
        id: raw.id || newId(),
        name: name,
        sku: sku,
        category: category,
        buyPrice: Math.round(buy * 100) / 100,
        sellPrice: Math.round(sell * 100) / 100,
        quantity: qty,
        threshold: threshold,
        supplier: supplier,
        createdAt: raw.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    }
    return { ok: errors.length === 0, errors: errors, product: product };
  }

  /* Stock in: returns { ok, product, error }. Never mutates on failure. */
  function stockIn(product, qty, note) {
    var q = Number(qty);
    if (!isFiniteNumber(q) || q <= 0 || Math.floor(q) !== q) {
      return { ok: false, error: 'Stock-in quantity must be a whole number greater than 0.' };
    }
    var next = Object.assign({}, product, { quantity: product.quantity + q, updatedAt: new Date().toISOString() });
    return { ok: true, product: next, movement: makeMovement(next, 'in', q, note) };
  }

  /* Stock out: refuses to go below zero. */
  function stockOut(product, qty, note) {
    var q = Number(qty);
    if (!isFiniteNumber(q) || q <= 0 || Math.floor(q) !== q) {
      return { ok: false, error: 'Stock-out quantity must be a whole number greater than 0.' };
    }
    if (q > product.quantity) {
      return { ok: false, error: 'Not enough stock: only ' + product.quantity + ' unit(s) of "' + product.name + '" are available.' };
    }
    var next = Object.assign({}, product, { quantity: product.quantity - q, updatedAt: new Date().toISOString() });
    return { ok: true, product: next, movement: makeMovement(next, 'out', q, note) };
  }

  function makeMovement(product, type, qty, note) {
    return {
      id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      type: type,
      quantity: qty,
      note: cleanString(note),
      at: new Date().toISOString()
    };
  }

  function isLowStock(product) {
    return product.quantity <= product.threshold;
  }

  function lowStockList(products) {
    return products.filter(isLowStock);
  }

  /* Dashboard totals, computed live from the user's own data.
     buyValue = sum(buyPrice x quantity); sellValue = sum(sellPrice x quantity);
     profit = sellValue - buyValue. */
  function totals(products) {
    var buyValue = 0, sellValue = 0, units = 0;
    products.forEach(function (p) {
      buyValue += p.buyPrice * p.quantity;
      sellValue += p.sellPrice * p.quantity;
      units += p.quantity;
    });
    buyValue = Math.round(buyValue * 100) / 100;
    sellValue = Math.round(sellValue * 100) / 100;
    return {
      totalProducts: products.length,
      totalUnits: units,
      buyValue: buyValue,
      sellValue: sellValue,
      profit: Math.round((sellValue - buyValue) * 100) / 100,
      lowStockCount: lowStockList(products).length
    };
  }

  function sortProducts(products, key, dir) {
    var copy = products.slice();
    var d = dir === 'desc' ? -1 : 1;
    copy.sort(function (a, b) {
      if (key === 'value') return (a.buyPrice * a.quantity - b.buyPrice * b.quantity) * d;
      if (key === 'quantity' || key === 'buyPrice' || key === 'sellPrice') return (a[key] - b[key]) * d;
      return String(a[key]).localeCompare(String(b[key])) * d;
    });
    return copy;
  }

  function filterProducts(products, query, category) {
    var q = cleanString(query).toLowerCase();
    return products.filter(function (p) {
      var matchesQuery = !q || p.name.toLowerCase().indexOf(q) !== -1 || p.sku.toLowerCase().indexOf(q) !== -1;
      var matchesCat = !category || category === 'all' || p.category === category;
      return matchesQuery && matchesCat;
    });
  }

  /* CSV export — RFC 4180 escaping: quote fields containing comma, quote or newline. */
  function csvEscape(value) {
    var s = String(value == null ? '' : value);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function toCSV(products) {
    var header = ['Name', 'SKU', 'Category', 'Buy price (BDT)', 'Sell price (BDT)', 'Quantity', 'Low-stock threshold', 'Supplier'];
    var lines = [header.map(csvEscape).join(',')];
    products.forEach(function (p) {
      lines.push([p.name, p.sku, p.category, p.buyPrice, p.sellPrice, p.quantity, p.threshold, p.supplier].map(csvEscape).join(','));
    });
    return lines.join('\r\n');
  }

  /* Validate an imported JSON payload. Returns { ok, errors, products, movements }. */
  function parseImport(text) {
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { ok: false, errors: ['The file is not valid JSON.'] };
    }
    var list = Array.isArray(data) ? data : data.products;
    if (!Array.isArray(list)) {
      return { ok: false, errors: ['The file must contain a list of products, or an object with a "products" list.'] };
    }
    var errors = [];
    var products = [];
    list.forEach(function (raw, i) {
      var r = validateProduct(raw);
      if (!r.ok) errors.push('Row ' + (i + 1) + ': ' + r.errors.join(' '));
      else products.push(r.product);
    });
    if (errors.length) return { ok: false, errors: errors, products: products };
    var movements = Array.isArray(data.movements) ? data.movements : [];
    return { ok: true, errors: [], products: products, movements: movements };
  }

  /* Clearly labelled sample data — the user can delete it at any time. */
  function sampleProducts() {
    var now = new Date().toISOString();
    return [
      { id: 'sample-1', name: 'Sample — Notebook A5 (ruled)', sku: 'SP-100101', category: 'Stationery', buyPrice: 45, sellPrice: 70, quantity: 120, threshold: 20, supplier: 'Sample Supplier', createdAt: now, updatedAt: now },
      { id: 'sample-2', name: 'Sample — Ballpoint pen (blue)', sku: 'SP-100102', category: 'Stationery', buyPrice: 8, sellPrice: 15, quantity: 15, threshold: 20, supplier: 'Sample Supplier', createdAt: now, updatedAt: now },
      { id: 'sample-3', name: 'Sample — Tea (500 g pack)', sku: 'SP-100103', category: 'Grocery', buyPrice: 210, sellPrice: 260, quantity: 40, threshold: 10, supplier: 'Sample Supplier', createdAt: now, updatedAt: now },
      { id: 'sample-4', name: 'Sample — Biscuit (family pack)', sku: 'SP-100104', category: 'Grocery', buyPrice: 95, sellPrice: 120, quantity: 8, threshold: 10, supplier: 'Sample Supplier', createdAt: now, updatedAt: now },
      { id: 'sample-5', name: 'Sample — LED bulb 9W', sku: 'SP-100105', category: 'Electronics', buyPrice: 110, sellPrice: 150, quantity: 60, threshold: 15, supplier: 'Sample Supplier', createdAt: now, updatedAt: now },
      { id: 'sample-6', name: 'Sample — Mobile charger (USB)', sku: 'SP-100106', category: 'Electronics', buyPrice: 180, sellPrice: 250, quantity: 0, threshold: 5, supplier: 'Sample Supplier', createdAt: now, updatedAt: now }
    ];
  }

  var api = {
    generateSKU: generateSKU,
    validateProduct: validateProduct,
    stockIn: stockIn,
    stockOut: stockOut,
    isLowStock: isLowStock,
    lowStockList: lowStockList,
    totals: totals,
    sortProducts: sortProducts,
    filterProducts: filterProducts,
    csvEscape: csvEscape,
    toCSV: toCSV,
    parseImport: parseImport,
    sampleProducts: sampleProducts
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SPStock = api;
})(typeof window !== 'undefined' ? window : globalThis);

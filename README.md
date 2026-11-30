# SP Stock Manager

A free in-browser stock manager for small shops — track products, record stock in and out, get low-stock alerts, and see buy value, sell value and potential profit in Bangladeshi Taka (৳).

**Live site:** https://spiamahmed69.github.io/sp-stock-manager/

Part of the **SP Siam Ahmed Projects** collection (Project 20 of 30).

## What it does

- **Product inventory** — add products with name, SKU, category, buy price, sell price, quantity, low-stock threshold and supplier. Edit, delete, search by name/SKU, filter by category, sort by name, quantity, price or value.
- **Stock movements** — stock in and stock out with a note. Stock out can never take a quantity below zero; the tool refuses it and says how many units are left. A movement log keeps the date, product, quantity and note.
- **Low-stock alerts** — products at or below their threshold are highlighted and listed in a dedicated panel.
- **Live dashboard** — total products, total units, buy value, sell value and potential profit. Formulas shown on the page: buy value = buy price × quantity; sell value = sell price × quantity; potential profit = sell value − buy value.
- **Reports** — export inventory as CSV (properly escaped) or JSON backup, import JSON (validated), print a stock report.
- **SKU helper** — generate a random SKU (e.g. `SP-482913`). It does not print barcodes; that is SP Barcode Generator's job.

## Privacy

All data is stored in the browser's `localStorage` on the user's own device. There is no account, no server and no upload. The site starts empty; a clearly labelled "Load sample data" button adds six sample products that can be deleted at any time.

## Stack

HTML5 + CSS3 + Vanilla JavaScript (ES6+) only. No frameworks, no build step, no external network dependency.

## Pages

- `index.html` — the stock manager app
- `features.html` — what the tool does
- `how-to.html` — five-minute guide
- `faq.html` — frequently asked questions (FAQPage schema)
- `developer.html` — about the developer
- `404.html` — not-found page (noindex)

## Developed by

**SP Siam Ahmed** — Full Stack Web Developer, CEO Nlith Agency.
Project by Nlith Agency — https://nlith-agency.netlify.app/

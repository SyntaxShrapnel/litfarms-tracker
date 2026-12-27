#!/usr/bin/env node
/* ==========================================================================
   LitFarms Tracker — flower price and stock history recorder

   Runs from the GitHub Actions workflow in .github/workflows/price-history.yml.
   It fetches the public LitFarms flower list, compares it with the history file,
   and writes the updated history file. The workflow commits that file to the
   lit-tracker-history branch. That branch holds only the history file.

   The history is sparse: one price point per day for every tier + weight line,
   one point for every price change, and one point for every stock change.
   Points older than 365 days are dropped, except for one anchor point just
   before the window so the value at the start of the window is known.

   This script only reads public LitFarms product data. It does not use browser
   data, price targets, or Ntfy settings.

   Usage:
     node scripts/price-history.mjs --output <file> [--history <file>]
                                    [--source <url-or-file>] [--now <ISO date>]

   History file format (lit-tracker-history branch, price-history.json):
   {
     "v": 1,
     "start": "2026-12-26T17:00:00.000Z",   // time of hour 0
     "updated": "2026-12-26T17:00:00.000Z",
     "products": {
       "<handle>": {
         "<Tier>|<weight>": {
           "p": [[hour, priceCents], ...],  // 28G Smalls uses tier "28G Smalls"
           "s": [[hour, 1 | 0], ...]        // 1 = in stock, 0 = out of stock
         }
       }
     }
   }
   ========================================================================== */

import { readFile, writeFile } from 'node:fs/promises';

const PRODUCTS_URL = 'https://litfarms.com/products.json';
const USER_AGENT = 'LitFarmsTracker-PriceHistory/1.0 (+https://github.com/SyntaxShrapnel/litfarms-tracker)';
const HOUR_MS = 60 * 60 * 1000;
const DAY_HOURS = 24;
const RETENTION_HOURS = 365 * DAY_HOURS;

const PAGE_LIMIT = 250;
const MAX_PAGES = 10;
const MAX_RESPONSE_BYTES = 16 * 1024 * 1024;
const MAX_PRODUCTS = 1500;
const MAX_LINES = 20000;
const MAX_LINES_PER_PRODUCT = 40;
const MAX_POINTS_PER_LIST = 20000;
const MAX_PRICE_CENTS = 100000 * 100;

const BASE_TIERS = ['Essential', 'Preferred', 'Supreme'];
const SMALLS_TIER = '28G Smalls';
const SMALLS_WEIGHT = '28g (Smalls)';
const TIER_ORDER = [...BASE_TIERS, SMALLS_TIER];
const WEIGHT_ORDER = ['28g', '28g (Smalls)', '3.5g'];
const HANDLE_PATTERN = /^[a-z0-9][a-z0-9-]*$/i;
const LINE_KEY_PATTERN = new RegExp(
  `^(${TIER_ORDER.map(tier => tier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\|` +
  `(${WEIGHT_ORDER.map(weight => weight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`
);

function printHelp() {
  console.log(
    'Usage: node scripts/price-history.mjs --output <file> [--history <file>] ' +
    '[--source <url-or-file>] [--now <ISO date>]'
  );
}

function parseArgs(argv) {
  const options = { output: '', history: '', source: '', now: '', help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--output' || arg === '--history' || arg === '--source' || arg === '--now') {
      const value = argv[index + 1];
      if (value === undefined) throw new Error(`Missing value for ${arg}`);
      options[arg.slice(2)] = value;
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }
  if (!options.help && !options.output) throw new Error('Missing --output <file>');
  return options;
}

/* --------------------------------------------------------------------------
   Fetching and reading the LitFarms product list
   -------------------------------------------------------------------------- */

async function fetchJson(url, label) {
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      redirect: 'follow',
      signal: AbortSignal.timeout(30000)
    });
  } catch (error) {
    throw new Error(`Could not reach ${label}: ${error.message}`);
  }
  if (!response.ok) throw new Error(`${label} returned HTTP ${response.status}`);
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) {
    throw new Error(`${label} is too large (${declared} bytes)`);
  }
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) throw new Error(`${label} is too large (${text.length} bytes)`);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label} did not return valid JSON`);
  }
}

async function loadRawProducts(source) {
  if (!/^https?:\/\//i.test(source)) {
    const text = await readFile(source, 'utf8');
    if (text.length > MAX_RESPONSE_BYTES) throw new Error('The source file is too large');
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('The source file is not valid JSON');
    }
    if (!data || !Array.isArray(data.products)) throw new Error('The source file has no products list');
    return data.products;
  }

  const all = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const url = new URL(source);
    url.searchParams.set('limit', String(PAGE_LIMIT));
    url.searchParams.set('page', String(page));
    const data = await fetchJson(url.href, `LitFarms product list (page ${page})`);
    const products = data && Array.isArray(data.products) ? data.products : [];
    all.push(...products);
    if (all.length > MAX_PRODUCTS * 8) throw new Error('LitFarms returned too many products');
    if (products.length < PAGE_LIMIT) break;
  }
  return all;
}

/* --------------------------------------------------------------------------
   Turning the product list into tier + weight price lines (same rules as app.js)
   -------------------------------------------------------------------------- */

function normalizeTags(rawTags) {
  if (Array.isArray(rawTags)) return rawTags.map(tag => String(tag));
  if (rawTags === null || rawTags === undefined) return [];
  return String(rawTags).split(',').map(tag => tag.trim()).filter(Boolean);
}

function isThcCompliantFlower(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (!/^flower$/i.test(String(raw.product_type || '').trim())) return false;
  const tags = normalizeTags(raw.tags);
  if (tags.some(tag => /\bthc\s+compliant\b/i.test(tag))) return true;
  return /\bthc\s+compliant\b/i.test(String(raw.title || ''));
}

function normalizeWeight(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim().toLowerCase().replace(/\s+/g, ' ');
  if (!text) return null;
  const match = text.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const amount = parseFloat(match[1]);
  if (amount !== 3.5 && amount !== 28) return null;
  const weight = /\bsmalls?\b/.test(text) ? `${amount}g (Smalls)` : `${amount}g`;
  return WEIGHT_ORDER.includes(weight) ? weight : null;
}

function normalizeTier(value) {
  const text = String(value ?? '').trim().toLowerCase();
  return BASE_TIERS.find(tier => tier.toLowerCase() === text) || null;
}

// Returns Map<handle, Map<lineKey, { priceCents, available }>>.
// The first variant of each tier + weight slot wins, like the page card and popup.
function extractFlowerLines(rawProducts) {
  const products = new Map();
  let lineCount = 0;

  for (const raw of rawProducts) {
    if (!isThcCompliantFlower(raw)) continue;
    const handle = String(raw.handle || '').trim();
    if (!HANDLE_PATTERN.test(handle) || handle.length > 120) continue;
    if (products.has(handle)) continue;

    const lines = new Map();
    const variants = Array.isArray(raw.variants) ? raw.variants : [];
    for (const variant of variants) {
      if (!variant || typeof variant !== 'object') continue;
      let weight = null;
      let tier = null;
      for (const value of [variant.option1, variant.option2, variant.option3]) {
        if (!weight) weight = normalizeWeight(value);
        if (!tier) tier = normalizeTier(value);
      }
      if (weight && !tier) tier = 'Essential';
      if (!weight || !tier) continue;

      const priceNumber = parseFloat(variant.price);
      if (!Number.isFinite(priceNumber) || priceNumber <= 0) continue;
      const priceCents = Math.round(priceNumber * 100);
      if (!Number.isInteger(priceCents) || priceCents <= 0 || priceCents > MAX_PRICE_CENTS) continue;

      const tierName = weight === SMALLS_WEIGHT ? SMALLS_TIER : tier;
      const key = `${tierName}|${weight}`;
      if (lines.has(key)) continue;
      lines.set(key, { priceCents, available: variant.available === true });
    }

    if (!lines.size) continue;
    if (lines.size > MAX_LINES_PER_PRODUCT) throw new Error(`Too many tier and weight lines for ${handle}`);
    products.set(handle, lines);
    lineCount += lines.size;
    if (products.size > MAX_PRODUCTS || lineCount > MAX_LINES) {
      throw new Error('LitFarms returned too many products or lines');
    }
  }

  return products;
}

/* --------------------------------------------------------------------------
   History file reading, updating, and writing
   -------------------------------------------------------------------------- */

function parsePoints(list, kind, handle, key) {
  if (!Array.isArray(list)) throw new Error(`History line ${handle} ${key} has a bad ${kind} list`);
  if (list.length > MAX_POINTS_PER_LIST) throw new Error(`History line ${handle} ${key} has too many points`);
  const points = [];
  let lastHour = -1;
  for (const point of list) {
    if (!Array.isArray(point) || point.length !== 2) {
      throw new Error(`History line ${handle} ${key} has a bad ${kind} point`);
    }
    const [hour, value] = point;
    if (!Number.isInteger(hour) || hour < 0 || hour < lastHour) {
      throw new Error(`History line ${handle} ${key} has an out-of-order ${kind} point`);
    }
    if (!Number.isInteger(value)) {
      throw new Error(`History line ${handle} ${key} has a bad ${kind} value`);
    }
    if (kind === 'price' && (value <= 0 || value > MAX_PRICE_CENTS)) {
      throw new Error(`History line ${handle} ${key} has a price outside the allowed range`);
    }
    if (kind === 'stock' && value !== 0 && value !== 1) {
      throw new Error(`History line ${handle} ${key} has a bad stock value`);
    }
    points.push([hour, value]);
    lastHour = hour;
  }
  return points;
}

function parseHistory(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('The existing history file is not valid JSON');
  }
  if (!raw || typeof raw !== 'object' || raw.v !== 1) {
    throw new Error('The existing history file has an unknown format');
  }
  const startMs = Date.parse(raw.start);
  if (!Number.isFinite(startMs)) throw new Error('The existing history file has an invalid start time');
  const updatedMs = Date.parse(raw.updated);
  if (!raw.products || typeof raw.products !== 'object' || Array.isArray(raw.products)) {
    throw new Error('The existing history file has no products list');
  }

  const handles = Object.keys(raw.products);
  if (handles.length > MAX_PRODUCTS * 3) throw new Error('The existing history file has too many products');
  let lineCount = 0;
  const products = Object.create(null);
  for (const handle of handles) {
    if (!HANDLE_PATTERN.test(handle) || handle.length > 120) {
      throw new Error('The existing history file has a bad product handle');
    }
    const source = raw.products[handle];
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      throw new Error(`The existing history file has a bad line list for ${handle}`);
    }
    const lines = Object.create(null);
    for (const key of Object.keys(source)) {
      if (!LINE_KEY_PATTERN.test(key)) {
        throw new Error(`The existing history file has a bad line key "${key}" for ${handle}`);
      }
      const entry = source[key];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        throw new Error(`The existing history file has a bad line for ${handle} ${key}`);
      }
      const p = parsePoints(entry.p, 'price', handle, key);
      const s = parsePoints(entry.s, 'stock', handle, key);
      if (!p.length) throw new Error(`The existing history file has a line with no price points (${handle} ${key})`);
      lines[key] = { p, s };
      lineCount += 1;
      if (lineCount > MAX_LINES * 3) throw new Error('The existing history file has too many lines');
    }
    products[handle] = lines;
  }

  return {
    v: 1,
    start: raw.start,
    updated: Number.isFinite(updatedMs) ? raw.updated : new Date(startMs).toISOString(),
    products
  };
}

// Keeps every point in the window, plus the last point before it as the anchor.
function prunePoints(points, cutoffHour) {
  if (!points.length || points[0][0] >= cutoffHour) return points;
  let keepFrom = points.length - 1;
  for (let index = 0; index < points.length; index += 1) {
    if (points[index][0] >= cutoffHour) {
      keepFrom = Math.max(0, index - 1);
      break;
    }
  }
  return points.slice(keepFrom);
}

function compareLineKeys(a, b) {
  const [tierA, weightA] = a.split('|');
  const [tierB, weightB] = b.split('|');
  return (TIER_ORDER.indexOf(tierA) - TIER_ORDER.indexOf(tierB)) ||
    (WEIGHT_ORDER.indexOf(weightA) - WEIGHT_ORDER.indexOf(weightB));
}

function sortHistory(history) {
  const products = Object.create(null);
  for (const handle of Object.keys(history.products).sort()) {
    const source = history.products[handle];
    const lines = Object.create(null);
    for (const key of Object.keys(source).sort(compareLineKeys)) {
      lines[key] = {
        p: source[key].p,
        s: source[key].s
      };
    }
    products[handle] = lines;
  }
  history.products = products;
  return history;
}

function latestRecordedHour(history) {
  let latest = 0;
  for (const lines of Object.values(history.products)) {
    for (const line of Object.values(lines)) {
      const lastPrice = line.p[line.p.length - 1];
      const lastStock = line.s[line.s.length - 1];
      if (lastPrice && lastPrice[0] > latest) latest = lastPrice[0];
      if (lastStock && lastStock[0] > latest) latest = lastStock[0];
    }
  }
  return latest;
}

function updateHistory(history, currentProducts, nowMs) {
  const startMs = Date.parse(history.start);
  const hour = Math.max(0, Math.floor((nowMs - startMs) / HOUR_MS));
  const products = history.products;
  const stats = { newLines: 0, pricePoints: 0, stockPoints: 0, droppedLines: 0 };
  let changed = false;

  // A clock that steps backwards must not write points before the newest saved point.
  const latestHour = latestRecordedHour(history);
  if (hour < latestHour) {
    return { hour: latestHour, behind: true, changed: false, stats };
  }

  // 1. Update the lines that are on LitFarms now.
  for (const [handle, currentLines] of currentProducts) {
    if (!Object.prototype.hasOwnProperty.call(products, handle)) {
      products[handle] = Object.create(null);
      changed = true;
    }
    const historyLines = products[handle];

    for (const [lineKey, current] of currentLines) {
      let line = historyLines[lineKey];
      if (!line) {
        line = { p: [], s: [] };
        historyLines[lineKey] = line;
        stats.newLines += 1;
        changed = true;
      }

      const lastPrice = line.p[line.p.length - 1];
      if (!lastPrice) {
        line.p.push([hour, current.priceCents]);
        stats.pricePoints += 1;
        changed = true;
      } else if (lastPrice[1] !== current.priceCents) {
        if (lastPrice[0] === hour) {
          // A second run in the same hour updates this hour's point, so each hour keeps one point.
          lastPrice[1] = current.priceCents;
        } else {
          // Price change: save it at this hour.
          line.p.push([hour, current.priceCents]);
          stats.pricePoints += 1;
        }
        changed = true;
      } else if (Math.floor(hour / DAY_HOURS) > Math.floor(lastPrice[0] / DAY_HOURS)) {
        // No change: one daily point keeps the line anchored.
        line.p.push([hour, current.priceCents]);
        stats.pricePoints += 1;
        changed = true;
      }

      const stockState = current.available ? 1 : 0;
      const lastStock = line.s[line.s.length - 1];
      if (!lastStock) {
        line.s.push([hour, stockState]);
        stats.stockPoints += 1;
        changed = true;
      } else if (lastStock[1] !== stockState) {
        if (lastStock[0] === hour) {
          lastStock[1] = stockState;
        } else {
          line.s.push([hour, stockState]);
          stats.stockPoints += 1;
        }
        changed = true;
      }
    }

    // A tier or weight slot that left a product that is still listed counts as out of stock.
    for (const [lineKey, line] of Object.entries(historyLines)) {
      if (currentLines.has(lineKey)) continue;
      const lastStock = line.s[line.s.length - 1];
      if (lastStock && lastStock[1] !== 0) {
        if (lastStock[0] === hour) {
          lastStock[1] = 0;
        } else {
          line.s.push([hour, 0]);
          stats.stockPoints += 1;
        }
        changed = true;
      }
    }
  }

  // 2. Products that are no longer on LitFarms: their in-stock lines go out of stock.
  for (const [handle, historyLines] of Object.entries(products)) {
    if (currentProducts.has(handle)) continue;
    for (const line of Object.values(historyLines)) {
      const lastStock = line.s[line.s.length - 1];
      if (lastStock && lastStock[1] !== 0) {
        if (lastStock[0] === hour) {
          lastStock[1] = 0;
        } else {
          line.s.push([hour, 0]);
          stats.stockPoints += 1;
        }
        changed = true;
      }
    }
  }

  // 3. Retention: keep the last 365 days. Lines that have been gone from LitFarms
  // longer than that are dropped. Current lines always keep their anchor point.
  if (hour > RETENTION_HOURS) {
    const cutoff = hour - RETENTION_HOURS;
    for (const [handle, historyLines] of Object.entries(products)) {
      const currentLines = currentProducts.get(handle) || null;
      for (const [lineKey, line] of Object.entries(historyLines)) {
        const newPrice = prunePoints(line.p, cutoff);
        const newStock = prunePoints(line.s, cutoff);
        if (newPrice.length !== line.p.length || newStock.length !== line.s.length) changed = true;
        line.p = newPrice;
        line.s = newStock;

        const lastPrice = line.p[line.p.length - 1];
        const isCurrentLine = !!(currentLines && currentLines.has(lineKey));
        if (!isCurrentLine && (!lastPrice || lastPrice[0] < cutoff)) {
          delete historyLines[lineKey];
          stats.droppedLines += 1;
          changed = true;
        }
      }
      if (!Object.keys(historyLines).length) {
        delete products[handle];
        changed = true;
      }
    }
  }

  return { hour, changed, stats };
}

function countHistory(history) {
  const counts = { products: 0, lines: 0, pricePoints: 0, stockPoints: 0 };
  for (const lines of Object.values(history.products)) {
    counts.products += 1;
    for (const line of Object.values(lines)) {
      counts.lines += 1;
      counts.pricePoints += line.p.length;
      counts.stockPoints += line.s.length;
    }
  }
  return counts;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  const nowMs = options.now ? Date.parse(options.now) : Date.now();
  if (!Number.isFinite(nowMs)) throw new Error('Invalid --now value');

  const rawProducts = await loadRawProducts(options.source || PRODUCTS_URL);
  const currentProducts = extractFlowerLines(rawProducts);
  if (!currentProducts.size) {
    throw new Error('No THC Compliant flower products with a known tier and weight were found');
  }

  let previousText = '';
  if (options.history) {
    try {
      previousText = await readFile(options.history, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      previousText = '';
    }
  }

  let outputText;
  if (previousText.trim()) {
    const history = parseHistory(previousText);
    const before = countHistory(history);
    const result = updateHistory(history, currentProducts, nowMs);
    const after = countHistory(history);
    if (!result.changed) {
      outputText = previousText;
      console.log(
        `${result.behind ? `Clock is behind the latest recorded hour ${result.hour}; no changes` : `No new data at hour ${result.hour}`}. ` +
        `${after.products} products, ${after.lines} lines, ${after.pricePoints} price points, ${after.stockPoints} stock events.`
      );
    } else {
      history.updated = new Date(nowMs).toISOString();
      sortHistory(history);
      outputText = `${JSON.stringify(history)}\n`;
      console.log(
        `Recorded hour ${result.hour}: +${result.stats.newLines} new lines ` +
        `(${result.stats.droppedLines} dropped), +${result.stats.pricePoints} price points, ` +
        `+${result.stats.stockPoints} stock events. ` +
        `Now ${after.products} products, ${after.lines} lines, ${after.pricePoints} price points, ${after.stockPoints} stock events.`
      );
    }
  } else {
    const startMs = Math.floor(nowMs / HOUR_MS) * HOUR_MS;
    const history = {
      v: 1,
      start: new Date(startMs).toISOString(),
      updated: new Date(nowMs).toISOString(),
      products: Object.create(null)
    };
    const result = updateHistory(history, currentProducts, nowMs);
    sortHistory(history);
    outputText = `${JSON.stringify(history)}\n`;
    const after = countHistory(history);
    console.log(
      `Started history at ${history.start}: ${after.products} products, ${after.lines} lines, ` +
      `${after.pricePoints} price points, ${after.stockPoints} stock events (hour ${result.hour}).`
    );
  }

  await writeFile(options.output, outputText);
}

main().catch(error => {
  console.error(`Price history error: ${error.message}`);
  process.exitCode = 1;
});

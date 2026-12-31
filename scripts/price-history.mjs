#!/usr/bin/env node
/* ==========================================================================
   LitFarms Tracker — product history recorder

   Runs from the GitHub Actions workflow in .github/workflows/price-history.yml
   on its hourly schedule (:07 UTC, with retry slots at :17 and :27 UTC when the
   hour has no successful check yet). GitHub can delay or skip scheduled runs,
   so the checks are best-effort. It fetches the public LitFarms flower and
   merchandise lists, updates the flower price and stock history, records
   product changes for the site's notifications, and writes product-history.json.
   The workflow commits that file to the lit-tracker-history branch. That branch
   holds product-history.json and an optional README.md. The workflow keeps the
   README when it saves the history.

   File format (v2):
   {
     "v": 2,
     "start": "2026-12-27T07:00:00.000Z",   // time of hour 0
     "updated": "2026-12-28T00:24:31.000Z", // last time the file changed
     "changeId": 2,                         // id of the newest change update
     "refreshMinutes": [39],               // UTC minutes when the site refreshes
     "products": {
       "<handle>": {
         "<Tier>|<weight>": {
           "p": [[hour, priceCents], ...],  // variant tier + weight, e.g. "Supreme|28g (Smalls)"
           "s": [[hour, 1 | 0], ...]        // 1 = in stock, 0 = out of stock
         }
       }
     },
     "names": { "<handle>": "Product title" },   // flower products listed now
     "merch": {
       "<handle>": {
         "title": "Product title",
         "variants": { "<variantId>": { "label": "Black / L", "priceCents": 3500, "available": true } }
       }
     },
     "updates": [
       {
         "id": 1,
         "at": "2026-12-27T15:17:55.000Z",
         "kind": "flower" | "merch",
         "added": [ ... ],
         "changed": [ ... ],
         "removed": [ ... ]
       }
     ]
   }

   Each line is keyed by the flower's own tier and weight. A 28g (Smalls) variant keeps
   its base tier, so smalls under Essential, Preferred, and Supreme each get their own
   line (for example "Supreme|28g (Smalls)"). Older files keyed every 28g (Smalls)
   variant under "28G Smalls"; the script moves that line to the base tier it tracked.

   The history is sparse: one price point per day for every tier + weight line,
   one point for every price change, and one point for every stock change.
   Points older than 365 days are dropped, except for one anchor point just
   before the window so the value at the start of the window is known. Change
   updates are kept for 7 days (at most 500 updates).

   This script only reads public LitFarms product data. It does not use browser
   data, price targets, or Ntfy settings.

   Usage:
     node scripts/price-history.mjs --output <file> [--history <file>]
                                    [--source <url-or-file>] [--merch-source <url-or-file>]
                                    [--now <ISO date>]
   ========================================================================== */

import { readFile, writeFile } from 'node:fs/promises';

const PRODUCTS_URL = 'https://litfarms.com/products.json';
const MERCH_URL = 'https://litfarms.com/collections/lit-merchandise/products.json';
const USER_AGENT = 'LitFarmsTracker-PriceHistory/1.0 (+https://github.com/SyntaxShrapnel/litfarms-tracker)';
const HOUR_MS = 60 * 60 * 1000;
const DAY_HOURS = 24;
const RETENTION_HOURS = 365 * DAY_HOURS;
const UPDATE_RETENTION_MS = 7 * 24 * HOUR_MS;
const MAX_UPDATES = 500;
const MAX_UPDATE_ITEMS_PER_LIST = 500;
const MAX_UPDATE_VARIANTS = 200;
const MAX_TITLE_LENGTH = 300;
const MAX_LABEL_LENGTH = 200;

// The workflow is scheduled to check LitFarms at :07 UTC each hour, with retry
// slots at :17 and :27 UTC when the hour has no successful check yet. GitHub can
// delay or skip scheduled runs. The site refreshes at :39 UTC, after the retry
// slots have had time to finish. Keep this list in step with the cron line in
// .github/workflows/price-history.yml.
const REFRESH_MINUTES = [39];

const PAGE_LIMIT = 250;
const MAX_PAGES = 10;
const MAX_RESPONSE_BYTES = 16 * 1024 * 1024;
const MAX_PRODUCTS = 1500;
const MAX_LINES = 20000;
const MAX_LINES_PER_PRODUCT = 40;
const MAX_MERCH_VARIANTS_PER_PRODUCT = 400;
const MAX_POINTS_PER_LIST = 20000;
const MAX_PRICE_CENTS = 100000 * 100;

const BASE_TIERS = ['Essential', 'Preferred', 'Supreme'];
const SMALLS_TIER = '28G Smalls';
const SMALLS_WEIGHT = '28g (Smalls)';
const TIER_ORDER = [...BASE_TIERS, SMALLS_TIER];
const WEIGHT_ORDER = ['28g', '28g (Smalls)', '3.5g'];
const HANDLE_PATTERN = /^[a-z0-9][a-z0-9-]*$/i;
// Merchandise handles can carry symbols such as ™. The app escapes handles when it
// renders them, so only whitespace, URL separators, and HTML-sensitive characters are excluded.
const MERCH_HANDLE_PATTERN = /^[^\s/\\?#"'<>&]{1,120}$/;
const VARIANT_ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;
const LINE_KEY_PATTERN = new RegExp(
  `^(${TIER_ORDER.map(tier => tier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\|` +
  `(${WEIGHT_ORDER.map(weight => weight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`
);

function printHelp() {
  console.log(
    'Usage: node scripts/price-history.mjs --output <file> [--history <file>] ' +
    '[--source <url-or-file>] [--merch-source <url-or-file>] [--now <ISO date>]'
  );
}

function parseArgs(argv) {
  const options = { output: '', history: '', source: '', merchSource: '', now: '', help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--output' || arg === '--history' || arg === '--source' || arg === '--merch-source' || arg === '--now') {
      const value = argv[index + 1];
      if (value === undefined) throw new Error(`Missing value for ${arg}`);
      if (arg === '--merch-source') options.merchSource = value;
      else options[arg.slice(2)] = value;
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }
  if (!options.help && !options.output) throw new Error('Missing --output <file>');
  return options;
}

/* --------------------------------------------------------------------------
   Fetching and reading LitFarms product lists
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

async function loadRawProducts(source, label) {
  if (!/^https?:\/\//i.test(source)) {
    const text = await readFile(source, 'utf8');
    if (text.length > MAX_RESPONSE_BYTES) throw new Error(`The ${label} file is too large`);
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`The ${label} file is not valid JSON`);
    }
    if (!data || !Array.isArray(data.products)) throw new Error(`The ${label} file has no products list`);
    return data.products;
  }

  const all = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const url = new URL(source);
    url.searchParams.set('limit', String(PAGE_LIMIT));
    url.searchParams.set('page', String(page));
    const data = await fetchJson(url.href, `${label} (page ${page})`);
    const products = data && Array.isArray(data.products) ? data.products : [];
    all.push(...products);
    if (all.length > MAX_PRODUCTS * 8) throw new Error(`${label} returned too many products`);
    if (products.length < PAGE_LIMIT) break;
  }
  return all;
}

function cleanTitle(raw, handle) {
  const title = String((raw && raw.title) || '').trim();
  const text = title || String(handle || '').trim() || 'Untitled product';
  return text.length > MAX_TITLE_LENGTH ? text.slice(0, MAX_TITLE_LENGTH) : text;
}

/* --------------------------------------------------------------------------
   Flower products: same tier + weight rules as app.js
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

// Returns Map<handle, { title, lines: Map<lineKey, { priceCents, available, baseTier }> }>.
// The first variant of each tier + weight slot wins, like the page card and popup.
function extractFlowerProducts(rawProducts) {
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

      // A 28g (Smalls) variant keeps its own base tier, so smalls under Essential,
      // Preferred, and Supreme each get their own history line.
      const key = `${tier}|${weight}`;
      if (lines.has(key)) continue;
      lines.set(key, { priceCents, available: variant.available === true, baseTier: tier });
    }

    if (!lines.size) continue;
    if (lines.size > MAX_LINES_PER_PRODUCT) throw new Error(`Too many tier and weight lines for ${handle}`);
    products.set(handle, { title: cleanTitle(raw, handle), lines });
    lineCount += lines.size;
    if (products.size > MAX_PRODUCTS || lineCount > MAX_LINES) {
      throw new Error('LitFarms returned too many flower products or lines');
    }
  }

  return products;
}

/* --------------------------------------------------------------------------
   Merchandise products: same labels as app.js
   -------------------------------------------------------------------------- */

function merchOptions(product) {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const rawOptions = Array.isArray(product.options) ? product.options : [];
  const options = rawOptions.map((option, index) => {
    const key = `option${index + 1}`;
    let values = option && Array.isArray(option.values) ? option.values.filter(v => v != null && v !== '') : [];
    if (!values.length) values = [...new Set(variants.map(v => v && v[key]).filter(v => v != null && v !== ''))];
    return { name: (option && option.name) || `Option ${index + 1}`, values };
  });
  if (!options.length) {
    for (let index = 0; index < 3; index += 1) {
      const key = `option${index + 1}`;
      const values = [...new Set(variants.map(v => v && v[key]).filter(v => v != null && v !== ''))];
      if (values.length) options.push({ name: `Option ${index + 1}`, values });
    }
  }
  return options;
}

// Mirrors merchVariantChangeLabel in app.js: skips generic single values and keeps
// option values that carry information.
function merchVariantLabel(product, variant, options) {
  const values = [variant.option1 ?? '', variant.option2 ?? '', variant.option3 ?? '']
    .map(value => String(value).trim());
  const isGeneric = value => !value || /^(one size|onesize|os|default title)$/i.test(value);
  const parts = [];
  values.forEach((value, index) => {
    if (isGeneric(value)) return;
    const option = options[index];
    if (option && option.values.length <= 1 && options.length > 1) return;
    parts.push(value);
  });
  if (!parts.length) {
    const fallback = values.find(value => !isGeneric(value));
    if (fallback) parts.push(fallback);
  }
  return parts.join(' / ');
}

// Returns Map<handle, { title, variants: Map<variantId, { label, priceCents, available }> }>.
function extractMerchProducts(rawProducts) {
  const products = new Map();
  let variantCount = 0;

  for (const raw of rawProducts) {
    if (!raw || typeof raw !== 'object') continue;
    const handle = String(raw.handle || '').trim();
    if (!MERCH_HANDLE_PATTERN.test(handle)) continue;
    if (products.has(handle)) continue;

    const options = merchOptions(raw);
    const variants = new Map();
    const rawVariants = Array.isArray(raw.variants) ? raw.variants : [];
    for (const variant of rawVariants) {
      if (!variant || typeof variant !== 'object') continue;
      const id = String(variant.id ?? '').trim();
      if (!VARIANT_ID_PATTERN.test(id) || variants.has(id)) continue;
      const priceNumber = parseFloat(variant.price);
      const priceCents = Number.isFinite(priceNumber) && priceNumber >= 0 && priceNumber <= 100000
        ? Math.round(priceNumber * 100)
        : 0;
      let label = merchVariantLabel(raw, variant, options);
      if (!label) label = 'Option';
      if (label.length > MAX_LABEL_LENGTH) label = label.slice(0, MAX_LABEL_LENGTH);
      variants.set(id, { label, priceCents, available: variant.available === true });
    }

    if (variants.size > MAX_MERCH_VARIANTS_PER_PRODUCT) throw new Error(`Too many merchandise options for ${handle}`);
    products.set(handle, { title: cleanTitle(raw, handle), variants });
    variantCount += variants.size;
    if (products.size > MAX_PRODUCTS || variantCount > MAX_LINES * 4) {
      throw new Error('LitFarms returned too many merchandise products or options');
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

function invalidUpdate(message) {
  throw new Error(`The existing history file has a bad change update: ${message}`);
}

function validateLineEntry(handle, line) {
  if (!line || typeof line !== 'object' || Array.isArray(line)) invalidUpdate(`bad line for ${handle}`);
  if (typeof line.key !== 'string' || !LINE_KEY_PATTERN.test(line.key)) invalidUpdate(`bad line key for ${handle}`);
  if (!Number.isInteger(line.priceCents) || line.priceCents <= 0 || line.priceCents > MAX_PRICE_CENTS) invalidUpdate(`bad line price for ${handle}`);
  if (typeof line.available !== 'boolean') invalidUpdate(`bad line stock state for ${handle}`);
  if (line.baseTier !== undefined && !BASE_TIERS.includes(line.baseTier)) invalidUpdate(`bad line base tier for ${handle}`);
}

function validateChangedLine(handle, variant) {
  if (!variant || typeof variant !== 'object' || Array.isArray(variant)) invalidUpdate(`bad changed line for ${handle}`);
  if (typeof variant.key !== 'string' || !LINE_KEY_PATTERN.test(variant.key)) invalidUpdate(`bad changed line key for ${handle}`);
  if (!Number.isInteger(variant.priceCents) || variant.priceCents <= 0 || variant.priceCents > MAX_PRICE_CENTS) invalidUpdate(`bad changed line price for ${handle}`);
  if (typeof variant.available !== 'boolean' || typeof variant.oldAvailable !== 'boolean') invalidUpdate(`bad changed line stock state for ${handle}`);
  if (!Number.isInteger(variant.oldPriceCents) || variant.oldPriceCents < 0 || variant.oldPriceCents > MAX_PRICE_CENTS) invalidUpdate(`bad changed line old price for ${handle}`);
  if (typeof variant.isNew !== 'boolean' || typeof variant.isRemoved !== 'boolean') invalidUpdate(`bad changed line flags for ${handle}`);
  if (variant.baseTier !== undefined && !BASE_TIERS.includes(variant.baseTier)) invalidUpdate(`bad changed line base tier for ${handle}`);
}

function validateMerchAddedVariant(handle, variant) {
  if (!variant || typeof variant !== 'object' || Array.isArray(variant)) invalidUpdate(`bad merchandise option for ${handle}`);
  if (variant.id !== undefined && (typeof variant.id !== 'string' || !VARIANT_ID_PATTERN.test(variant.id))) invalidUpdate(`bad merchandise option id for ${handle}`);
  if (typeof variant.label !== 'string' || !variant.label || variant.label.length > MAX_LABEL_LENGTH) invalidUpdate(`bad merchandise option label for ${handle}`);
  if (!Number.isInteger(variant.priceCents) || variant.priceCents < 0 || variant.priceCents > MAX_PRICE_CENTS) invalidUpdate(`bad merchandise option price for ${handle}`);
  if (typeof variant.available !== 'boolean') invalidUpdate(`bad merchandise option stock state for ${handle}`);
}

function validateMerchChangedVariant(handle, variant) {
  if (!variant || typeof variant !== 'object' || Array.isArray(variant)) invalidUpdate(`bad changed merchandise option for ${handle}`);
  if (typeof variant.id !== 'string' || !VARIANT_ID_PATTERN.test(variant.id)) invalidUpdate(`bad changed merchandise option id for ${handle}`);
  if (typeof variant.label !== 'string' || !variant.label || variant.label.length > MAX_LABEL_LENGTH) invalidUpdate(`bad changed merchandise option label for ${handle}`);
  if (!Number.isInteger(variant.priceCents) || variant.priceCents < 0 || variant.priceCents > MAX_PRICE_CENTS) invalidUpdate(`bad changed merchandise option price for ${handle}`);
  if (typeof variant.available !== 'boolean' || typeof variant.oldAvailable !== 'boolean') invalidUpdate(`bad changed merchandise option stock state for ${handle}`);
  if (!Number.isInteger(variant.oldPriceCents) || variant.oldPriceCents < 0 || variant.oldPriceCents > MAX_PRICE_CENTS) invalidUpdate(`bad changed merchandise option old price for ${handle}`);
  if (typeof variant.isNew !== 'boolean' || typeof variant.isRemoved !== 'boolean') invalidUpdate(`bad changed merchandise option flags for ${handle}`);
}

function validateUpdateItem(kind, listName, item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) invalidUpdate('bad item');
  const handlePattern = kind === 'merch' ? MERCH_HANDLE_PATTERN : HANDLE_PATTERN;
  if (typeof item.handle !== 'string' || !handlePattern.test(item.handle) || item.handle.length > 120) invalidUpdate('bad product handle');
  if (typeof item.title !== 'string' || !item.title || item.title.length > MAX_TITLE_LENGTH) invalidUpdate(`bad title for ${item.handle}`);
  if (kind === 'flower' && listName !== 'changed') {
    if (!Array.isArray(item.lines) || item.lines.length > MAX_UPDATE_VARIANTS) invalidUpdate(`bad lines for ${item.handle}`);
    item.lines.forEach(line => validateLineEntry(item.handle, line));
  } else if (kind === 'flower') {
    if (!Array.isArray(item.variants) || item.variants.length > MAX_UPDATE_VARIANTS) invalidUpdate(`bad variants for ${item.handle}`);
    item.variants.forEach(variant => validateChangedLine(item.handle, variant));
  } else if (listName === 'added') {
    if (!Array.isArray(item.variants) || item.variants.length > MAX_UPDATE_VARIANTS) invalidUpdate(`bad variants for ${item.handle}`);
    item.variants.forEach(variant => validateMerchAddedVariant(item.handle, variant));
  } else if (listName === 'changed') {
    if (!Array.isArray(item.variants) || item.variants.length > MAX_UPDATE_VARIANTS) invalidUpdate(`bad variants for ${item.handle}`);
    item.variants.forEach(variant => validateMerchChangedVariant(item.handle, variant));
  }
}

function parseHistory(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('The existing history file is not valid JSON');
  }
  if (!raw || typeof raw !== 'object' || (raw.v !== 1 && raw.v !== 2)) {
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

  const history = {
    v: 2,
    start: raw.start,
    updated: Number.isFinite(updatedMs) ? raw.updated : new Date(startMs).toISOString(),
    changeId: 0,
    refreshMinutes: REFRESH_MINUTES.slice(),
    products,
    names: Object.create(null),
    merch: Object.create(null),
    updates: []
  };

  // Version 1 held only the flower price and stock history. The next run adds the
  // product names, merchandise state, and change updates and saves version 2.
  if (raw.v === 1) return { history, migrated: true };

  if (!Number.isInteger(raw.changeId) || raw.changeId < 0 || raw.changeId > 1000000000) {
    throw new Error('The existing history file has a bad change id');
  }
  history.changeId = raw.changeId;

  if (!Array.isArray(raw.refreshMinutes) || !raw.refreshMinutes.length || raw.refreshMinutes.length > 8 ||
      raw.refreshMinutes.some(minute => !Number.isInteger(minute) || minute < 0 || minute > 59)) {
    throw new Error('The existing history file has a bad refresh schedule');
  }
  history.refreshMinutes = raw.refreshMinutes.slice().sort((a, b) => a - b);

  if (!raw.names || typeof raw.names !== 'object' || Array.isArray(raw.names)) {
    throw new Error('The existing history file has no product names list');
  }
  if (Object.keys(raw.names).length > MAX_PRODUCTS) throw new Error('The existing history file has too many product names');
  for (const handle of Object.keys(raw.names)) {
    if (!HANDLE_PATTERN.test(handle) || handle.length > 120) throw new Error('The existing history file has a bad product name handle');
    const title = raw.names[handle];
    if (typeof title !== 'string' || !title || title.length > MAX_TITLE_LENGTH) {
      throw new Error(`The existing history file has a bad product name for ${handle}`);
    }
    history.names[handle] = title;
  }

  if (!raw.merch || typeof raw.merch !== 'object' || Array.isArray(raw.merch)) {
    throw new Error('The existing history file has no merchandise list');
  }
  if (Object.keys(raw.merch).length > MAX_PRODUCTS) throw new Error('The existing history file has too many merchandise products');
  for (const handle of Object.keys(raw.merch)) {
    if (!MERCH_HANDLE_PATTERN.test(handle)) throw new Error('The existing history file has a bad merchandise handle');
    const entry = raw.merch[handle];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new Error(`The existing history file has a bad merchandise entry for ${handle}`);
    }
    if (typeof entry.title !== 'string' || !entry.title || entry.title.length > MAX_TITLE_LENGTH) {
      throw new Error(`The existing history file has a bad merchandise title for ${handle}`);
    }
    if (!entry.variants || typeof entry.variants !== 'object' || Array.isArray(entry.variants)) {
      throw new Error(`The existing history file has a bad merchandise option list for ${handle}`);
    }
    const variants = Object.create(null);
    const ids = Object.keys(entry.variants);
    if (ids.length > MAX_MERCH_VARIANTS_PER_PRODUCT) throw new Error(`The existing history file has too many merchandise options for ${handle}`);
    for (const id of ids) {
      if (!VARIANT_ID_PATTERN.test(id)) throw new Error(`The existing history file has a bad merchandise option id for ${handle}`);
      const variant = entry.variants[id];
      if (!variant || typeof variant !== 'object' || Array.isArray(variant)) {
        throw new Error(`The existing history file has a bad merchandise option for ${handle}`);
      }
      if (typeof variant.label !== 'string' || !variant.label || variant.label.length > MAX_LABEL_LENGTH) {
        throw new Error(`The existing history file has a bad merchandise option label for ${handle}`);
      }
      if (!Number.isInteger(variant.priceCents) || variant.priceCents < 0 || variant.priceCents > MAX_PRICE_CENTS) {
        throw new Error(`The existing history file has a bad merchandise option price for ${handle}`);
      }
      if (typeof variant.available !== 'boolean') {
        throw new Error(`The existing history file has a bad merchandise option stock state for ${handle}`);
      }
      variants[id] = { label: variant.label, priceCents: variant.priceCents, available: variant.available };
    }
    history.merch[handle] = { title: entry.title, variants };
  }

  if (!Array.isArray(raw.updates) || raw.updates.length > MAX_UPDATES) {
    throw new Error('The existing history file has a bad change update list');
  }
  const seenIds = new Set();
  for (const update of raw.updates) {
    if (!update || typeof update !== 'object' || Array.isArray(update)) invalidUpdate('bad entry');
    if (!Number.isInteger(update.id) || update.id <= 0 || update.id > 1000000000 || seenIds.has(update.id)) invalidUpdate('bad id');
    seenIds.add(update.id);
    if (typeof update.at !== 'string' || !Number.isFinite(Date.parse(update.at))) invalidUpdate('bad time');
    if (update.kind !== 'flower' && update.kind !== 'merch') invalidUpdate('bad kind');
    for (const listName of ['added', 'changed', 'removed']) {
      const list = update[listName];
      if (!Array.isArray(list) || list.length > MAX_UPDATE_ITEMS_PER_LIST) invalidUpdate(`bad ${listName} list`);
      list.forEach(item => validateUpdateItem(update.kind, listName, item));
    }
    if (update.id > history.changeId) throw new Error('The existing history file has a change update above its change id');
    history.updates.push({
      id: update.id,
      at: update.at,
      kind: update.kind,
      added: update.added,
      changed: update.changed,
      removed: update.removed
    });
  }

  return { history, migrated: false };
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

const LEGACY_SMALLS_KEY = `${SMALLS_TIER}|${SMALLS_WEIGHT}`;

// Joins two point lists for the same line. `primary` wins when both have the same hour.
function mergePoints(primary, secondary) {
  const byHour = new Map();
  for (const point of secondary) byHour.set(point[0], point[1]);
  for (const point of primary) byHour.set(point[0], point[1]);
  return [...byHour.entries()].sort((a, b) => a[0] - b[0]);
}

// The base tier that the newest saved change update recorded for a product's old
// "28G Smalls" line, if any. Older versions stored the first smalls variant's real tier
// beside each changed or added line.
function lastLegacySmallsBaseTier(history, handle) {
  const updates = Array.isArray(history.updates) ? history.updates : [];
  for (let index = updates.length - 1; index >= 0; index -= 1) {
    const update = updates[index];
    if (!update || update.kind !== 'flower') continue;
    for (const listName of ['changed', 'added']) {
      const items = Array.isArray(update[listName]) ? update[listName] : [];
      for (const item of items) {
        if (!item || item.handle !== handle) continue;
        const lines = Array.isArray(item.variants) ? item.variants : (Array.isArray(item.lines) ? item.lines : []);
        for (const line of lines) {
          if (line && line.key === LEGACY_SMALLS_KEY && BASE_TIERS.includes(line.baseTier)) return line.baseTier;
        }
      }
    }
  }
  return null;
}

// Older files keyed every 28g (Smalls) variant under the "28G Smalls" tier, so a product
// with smalls in more than one base tier shared one line and only the first variant was
// tracked. Move that line to the base tier it tracked: the base tier in the newest saved
// change update, or the first 28g (Smalls) variant in the LitFarms list when no update
// records it (the variant the old first-match rule used).
function migrateLegacySmallsLines(history, flowerCurrent) {
  const migrated = new Set();
  for (const [handle, historyLines] of Object.entries(history.products)) {
    const legacy = historyLines[LEGACY_SMALLS_KEY];
    if (!legacy) continue;
    const current = flowerCurrent.get(handle);
    if (!current) continue;
    let baseTier = lastLegacySmallsBaseTier(history, handle);
    if (!baseTier) {
      for (const [lineKey, line] of current.lines) {
        if (lineKey.endsWith(`|${SMALLS_WEIGHT}`)) {
          baseTier = line.baseTier;
          break;
        }
      }
    }
    if (!baseTier) continue;
    const targetKey = `${baseTier}|${SMALLS_WEIGHT}`;
    const existing = historyLines[targetKey];
    if (existing) {
      historyLines[targetKey] = {
        p: mergePoints(existing.p, legacy.p),
        s: mergePoints(existing.s, legacy.s)
      };
    } else {
      historyLines[targetKey] = legacy;
    }
    delete historyLines[LEGACY_SMALLS_KEY];
    migrated.add(handle);
  }
  return migrated;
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

function buildFlowerNames(flowerCurrent) {
  const names = Object.create(null);
  [...flowerCurrent.keys()].sort().forEach(handle => {
    names[handle] = flowerCurrent.get(handle).title;
  });
  return names;
}

function buildMerchState(merchCurrent) {
  const merch = Object.create(null);
  [...merchCurrent.keys()].sort().forEach(handle => {
    const current = merchCurrent.get(handle);
    const variants = Object.create(null);
    [...current.variants.keys()].sort().forEach(id => {
      const variant = current.variants.get(id);
      variants[id] = { label: variant.label, priceCents: variant.priceCents, available: variant.available };
    });
    merch[handle] = { title: current.title, variants };
  });
  return merch;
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

function updateHistory(history, flowerCurrent, merchCurrent, nowMs, options = {}) {
  const migrated = !!options.migrated;
  const fresh = !!options.fresh;
  const startMs = Date.parse(history.start);
  const hour = Math.max(0, Math.floor((nowMs - startMs) / HOUR_MS));
  const products = history.products;
  const stats = { newLines: 0, pricePoints: 0, stockPoints: 0, droppedLines: 0, updates: 0 };
  let changed = false;

  // A clock that steps backwards must not write points before the newest saved point.
  const latestHour = latestRecordedHour(history);
  if (hour < latestHour) {
    return { hour: latestHour, behind: true, changed: false, stats };
  }

  // Lines saved by older versions under the "28G Smalls" tier move to the base tier
  // they tracked before the new lines are compared with LitFarms.
  const migratedSmalls = migrateLegacySmallsLines(history, flowerCurrent);
  if (migratedSmalls.size) changed = true;

  const nowIso = new Date(nowMs).toISOString();
  const oldNames = history.names || Object.create(null);
  const oldListed = new Set(fresh || migrated ? flowerCurrent.keys() : Object.keys(oldNames));

  const flowerAdded = [];
  const flowerRemoved = [];
  const flowerChanged = new Map();

  const addFlowerChange = (handle, title, variant) => {
    if (!flowerChanged.has(handle)) flowerChanged.set(handle, { handle, title, variants: [] });
    flowerChanged.get(handle).variants.push(variant);
  };

  // 1. Update the flower lines that are on LitFarms now and collect change events.
  for (const [handle, current] of flowerCurrent) {
    const isNewProduct = !oldListed.has(handle);
    if (!Object.prototype.hasOwnProperty.call(products, handle)) {
      products[handle] = Object.create(null);
      changed = true;
    }
    const historyLines = products[handle];

    if (isNewProduct) {
      const lines = [];
      for (const [key, line] of current.lines) {
        lines.push({ key, priceCents: line.priceCents, available: line.available, baseTier: line.baseTier });
      }
      if (lines.length) flowerAdded.push({ handle, title: current.title, lines });
    }

    for (const [lineKey, line] of current.lines) {
      let entry = historyLines[lineKey];
      const createdLine = !entry;
      if (!entry) {
        entry = { p: [], s: [] };
        historyLines[lineKey] = entry;
        stats.newLines += 1;
        changed = true;
      }

      const lastPrice = entry.p[entry.p.length - 1];
      const lastStock = entry.s[entry.s.length - 1];
      const oldPrice = lastPrice ? lastPrice[1] : null;
      const oldAvailable = !!lastStock && lastStock[1] === 1;

      if (!fresh && !isNewProduct) {
        if (!lastPrice) {
          // A product that just moved its smalls line keeps its other 28g (Smalls)
          // variants out of the "new size" notices; they were listed before.
          if (!(createdLine && migratedSmalls.has(handle))) addFlowerChange(handle, current.title, {
            key: lineKey,
            priceCents: line.priceCents,
            available: line.available,
            oldPriceCents: 0,
            oldAvailable: false,
            baseTier: line.baseTier,
            isNew: true,
            isRemoved: false
          });
        } else {
          const availabilityChanged = oldAvailable !== line.available;
          const priceChanged = oldPrice !== line.priceCents && (oldAvailable || line.available);
          if (availabilityChanged || priceChanged) {
            addFlowerChange(handle, current.title, {
              key: lineKey,
              priceCents: line.priceCents,
              available: line.available,
              oldPriceCents: oldPrice,
              oldAvailable,
              baseTier: line.baseTier,
              isNew: false,
              isRemoved: false
            });
          }
        }
      }

      if (!lastPrice) {
        entry.p.push([hour, line.priceCents]);
        stats.pricePoints += 1;
        changed = true;
      } else if (lastPrice[1] !== line.priceCents) {
        if (lastPrice[0] === hour) {
          // A second run in the same hour updates this hour's point, so each hour keeps one point.
          lastPrice[1] = line.priceCents;
        } else {
          // Price change: save it at this hour.
          entry.p.push([hour, line.priceCents]);
          stats.pricePoints += 1;
        }
        changed = true;
      } else if (Math.floor(hour / DAY_HOURS) > Math.floor(lastPrice[0] / DAY_HOURS)) {
        // No change: one daily point keeps the line anchored.
        entry.p.push([hour, line.priceCents]);
        stats.pricePoints += 1;
        changed = true;
      }

      const stockState = line.available ? 1 : 0;
      if (!lastStock) {
        entry.s.push([hour, stockState]);
        stats.stockPoints += 1;
        changed = true;
      } else if (lastStock[1] !== stockState) {
        if (lastStock[0] === hour) lastStock[1] = stockState;
        else {
          entry.s.push([hour, stockState]);
          stats.stockPoints += 1;
        }
        changed = true;
      }
    }

    // A tier or weight slot that left a product that is still listed counts as out of stock.
    for (const [lineKey, entry] of Object.entries(historyLines)) {
      if (current.lines.has(lineKey)) continue;
      const lastStock = entry.s[entry.s.length - 1];
      if (lastStock && lastStock[1] !== 0) {
        if (!fresh && !isNewProduct && lastStock[1] === 1) {
          const lastPrice = entry.p[entry.p.length - 1];
          const oldPrice = lastPrice ? lastPrice[1] : 0;
          addFlowerChange(handle, current.title, {
            key: lineKey,
            priceCents: oldPrice,
            available: false,
            oldPriceCents: oldPrice,
            oldAvailable: true,
            baseTier: undefined,
            isNew: false,
            isRemoved: true
          });
        }
        if (lastStock[0] === hour) lastStock[1] = 0;
        else {
          entry.s.push([hour, 0]);
          stats.stockPoints += 1;
        }
        changed = true;
      }
    }
  }

  // 2. Products that were listed at the last check and are gone now.
  for (const handle of oldListed) {
    if (flowerCurrent.has(handle)) continue;
    const historyLines = products[handle];
    const lines = [];
    if (historyLines) {
      for (const [lineKey, entry] of Object.entries(historyLines)) {
        const lastPrice = entry.p[entry.p.length - 1];
        const lastStock = entry.s[entry.s.length - 1];
        if (lastPrice) {
          lines.push({ key: lineKey, priceCents: lastPrice[1], available: !!(lastStock && lastStock[1] === 1) });
        }
        if (lastStock && lastStock[1] !== 0) {
          if (lastStock[0] === hour) lastStock[1] = 0;
          else {
            entry.s.push([hour, 0]);
            stats.stockPoints += 1;
          }
          changed = true;
        }
      }
    }
    flowerRemoved.push({ handle, title: oldNames[handle] || handle, lines });
  }

  // Products that were already gone: their in-stock lines go out of stock (no new update).
  for (const [handle, historyLines] of Object.entries(products)) {
    if (flowerCurrent.has(handle) || oldListed.has(handle)) continue;
    for (const entry of Object.values(historyLines)) {
      const lastStock = entry.s[entry.s.length - 1];
      if (lastStock && lastStock[1] !== 0) {
        if (lastStock[0] === hour) lastStock[1] = 0;
        else {
          entry.s.push([hour, 0]);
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
      const currentLines = flowerCurrent.get(handle) || null;
      for (const [lineKey, entry] of Object.entries(historyLines)) {
        const newPrice = prunePoints(entry.p, cutoff);
        const newStock = prunePoints(entry.s, cutoff);
        if (newPrice.length !== entry.p.length || newStock.length !== entry.s.length) changed = true;
        entry.p = newPrice;
        entry.s = newStock;

        const lastPrice = entry.p[entry.p.length - 1];
        const isCurrentLine = !!(currentLines && currentLines.lines.has(lineKey));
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

  // 4. Merchandise changes (all products in the merchandise collection).
  const oldMerch = history.merch || Object.create(null);
  const merchAdded = [];
  const merchChanged = [];
  const merchRemoved = [];

  if (!migrated && !fresh) {
    for (const [handle, current] of merchCurrent) {
      const previous = Object.prototype.hasOwnProperty.call(oldMerch, handle) ? oldMerch[handle] : null;
      if (!previous) {
        const variants = [...current.variants.entries()].map(([id, variant]) => ({
          id,
          label: variant.label,
          priceCents: variant.priceCents,
          available: variant.available
        }));
        merchAdded.push({ handle, title: current.title, variants });
        continue;
      }

      const previousVariants = previous.variants || {};
      const variants = [];
      for (const [id, variant] of current.variants) {
        const before = Object.prototype.hasOwnProperty.call(previousVariants, id) ? previousVariants[id] : null;
        if (!before) {
          variants.push({
            id,
            label: variant.label,
            priceCents: variant.priceCents,
            available: variant.available,
            oldPriceCents: 0,
            oldAvailable: false,
            isNew: true,
            isRemoved: false
          });
          continue;
        }
        const availabilityChanged = !!before.available !== !!variant.available;
        const priceChanged = before.priceCents !== variant.priceCents && (before.available || variant.available);
        if (availabilityChanged || priceChanged) {
          variants.push({
            id,
            label: variant.label,
            priceCents: variant.priceCents,
            available: variant.available,
            oldPriceCents: before.priceCents,
            oldAvailable: !!before.available,
            isNew: false,
            isRemoved: false
          });
        }
      }
      for (const [id, before] of Object.entries(previousVariants)) {
        if (current.variants.has(id) || !before.available) continue;
        variants.push({
          id,
          label: before.label,
          priceCents: before.priceCents,
          available: false,
          oldPriceCents: before.priceCents,
          oldAvailable: true,
          isNew: false,
          isRemoved: true
        });
      }
      if (variants.length) merchChanged.push({ handle, title: current.title, variants });
    }
    for (const handle of Object.keys(oldMerch)) {
      if (merchCurrent.has(handle)) continue;
      merchRemoved.push({ handle, title: (oldMerch[handle] && oldMerch[handle].title) || handle });
    }
  }

  // 5. Save the current flower names and merchandise state. A title or state change
  // also makes the file different, even when no price or stock changed.
  const newNames = buildFlowerNames(flowerCurrent);
  const newMerch = buildMerchState(merchCurrent);
  if (JSON.stringify(newNames) !== JSON.stringify(history.names || {})) changed = true;
  if (JSON.stringify(newMerch) !== JSON.stringify(history.merch || {})) changed = true;
  history.names = newNames;
  history.merch = newMerch;

  // 6. Append change updates, one for flower and one for merchandise per run.
  const updates = Array.isArray(history.updates) ? history.updates : [];
  let changeId = Number.isInteger(history.changeId) ? history.changeId : 0;
  const flowerChangedList = [...flowerChanged.values()].map(entry => ({
    handle: entry.handle,
    title: entry.title,
    variants: entry.variants.slice().sort((a, b) => compareLineKeys(a.key, b.key))
  })).sort((a, b) => a.handle.localeCompare(b.handle));
  flowerAdded.sort((a, b) => a.handle.localeCompare(b.handle));
  flowerRemoved.sort((a, b) => a.handle.localeCompare(b.handle));
  merchAdded.sort((a, b) => a.handle.localeCompare(b.handle));
  merchChanged.sort((a, b) => a.handle.localeCompare(b.handle));
  merchRemoved.sort((a, b) => a.handle.localeCompare(b.handle));

  const pushUpdate = (kind, added, changedList, removed) => {
    if (!added.length && !changedList.length && !removed.length) return;
    changeId += 1;
    updates.push({ id: changeId, at: nowIso, kind, added, changed: changedList, removed });
    stats.updates += 1;
    changed = true;
  };
  pushUpdate('flower', flowerAdded, flowerChangedList, flowerRemoved);
  pushUpdate('merch', merchAdded, merchChanged, merchRemoved);

  // 7. Keep change updates for 7 days and at most 500 entries.
  const updateCutoff = nowMs - UPDATE_RETENTION_MS;
  let keptUpdates = updates.filter(update => Date.parse(update.at) >= updateCutoff);
  if (keptUpdates.length > MAX_UPDATES) keptUpdates = keptUpdates.slice(keptUpdates.length - MAX_UPDATES);
  if (keptUpdates.length !== updates.length) changed = true;
  history.updates = keptUpdates;
  history.changeId = changeId;
  // The site refresh times move with the check schedule. Mark the file changed
  // when the list is new, so a history file from an older schedule is saved once
  // with the current times.
  const refreshMinutes = REFRESH_MINUTES.slice();
  if (JSON.stringify(history.refreshMinutes) !== JSON.stringify(refreshMinutes)) changed = true;
  history.refreshMinutes = refreshMinutes;
  history.v = 2;

  return { hour, changed, behind: false, stats };
}

function countHistory(history) {
  const counts = { products: 0, lines: 0, pricePoints: 0, stockPoints: 0, updates: 0 };
  for (const lines of Object.values(history.products)) {
    counts.products += 1;
    for (const line of Object.values(lines)) {
      counts.lines += 1;
      counts.pricePoints += line.p.length;
      counts.stockPoints += line.s.length;
    }
  }
  counts.updates = Array.isArray(history.updates) ? history.updates.length : 0;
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

  const rawFlower = await loadRawProducts(options.source || PRODUCTS_URL, 'LitFarms flower product list');
  const flowerCurrent = extractFlowerProducts(rawFlower);
  if (!flowerCurrent.size) {
    throw new Error('No THC Compliant flower products with a known tier and weight were found');
  }

  const rawMerch = await loadRawProducts(options.merchSource || MERCH_URL, 'LitFarms merchandise product list');
  const merchCurrent = extractMerchProducts(rawMerch);
  if (!merchCurrent.size) throw new Error('No LitFarms merchandise products were found');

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
    const parsed = parseHistory(previousText);
    const history = parsed.history;
    const before = countHistory(history);
    const result = updateHistory(history, flowerCurrent, merchCurrent, nowMs, { migrated: parsed.migrated, fresh: false });
    const after = countHistory(history);
    if (result.behind || !result.changed) {
      outputText = previousText;
      console.log(
        `${result.behind ? `Clock is behind the latest recorded hour ${result.hour}; no changes` : `No new data at hour ${result.hour}`}. ` +
        `${after.products} products, ${after.lines} lines, ${after.pricePoints} price points, ${after.stockPoints} stock events, ` +
        `${after.updates} change updates.`
      );
    } else {
      history.updated = new Date(nowMs).toISOString();
      sortHistory(history);
      outputText = `${JSON.stringify(history)}\n`;
      console.log(
        `Recorded hour ${result.hour}${parsed.migrated ? ' (updated to format v2)' : ''}: +${result.stats.newLines} new lines ` +
        `(${result.stats.droppedLines} dropped), +${result.stats.pricePoints} price points, ` +
        `+${result.stats.stockPoints} stock events, +${result.stats.updates} change updates. ` +
        `Now ${after.products} products, ${after.lines} lines, ${after.pricePoints} price points, ` +
        `${after.stockPoints} stock events, ${after.updates} change updates.`
      );
    }
  } else {
    const startMs = Math.floor(nowMs / HOUR_MS) * HOUR_MS;
    const history = {
      v: 2,
      start: new Date(startMs).toISOString(),
      updated: new Date(nowMs).toISOString(),
      changeId: 0,
      refreshMinutes: REFRESH_MINUTES.slice(),
      products: Object.create(null),
      names: Object.create(null),
      merch: Object.create(null),
      updates: []
    };
    const result = updateHistory(history, flowerCurrent, merchCurrent, nowMs, { migrated: false, fresh: true });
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

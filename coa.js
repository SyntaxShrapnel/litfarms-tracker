/* ==========================================================================
   LitFarms Tracker — COA reader
   Reads the "Certificate of Analysis" PDF that LitFarms links on flower
   products and pulls out the cannabinoid table, the batch number, and the lab
   name. No third-party libraries: PDF streams are inflated with the browser's
   DecompressionStream.
   Exposes window.LitFarmsCoa = { load, parsePdf, clearCache }.
   ========================================================================== */

(() => {
  'use strict';

  const CACHE_KEY = 'litFarmsCoaCacheV3';
  const CACHE_LIMIT = 60;
  const memoryCache = new Map();

  // Drop old cache formats: V1 skipped ND rows and V2 stored a fixed lab name.
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('litFarmsCoaCacheV1');
      localStorage.removeItem('litFarmsCoaCacheV2');
    }
  } catch {
    /* ignore storage errors */
  }

  /* ------------------------------------------------------------------------
     Cache
     ------------------------------------------------------------------------ */

  function readCache() {
    try {
      if (typeof localStorage === 'undefined') return {};
      const raw = localStorage.getItem(CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeCache(cache) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch {
      /* ignore storage errors */
    }
  }

  function remember(url, data) {
    memoryCache.set(url, data);
    const cache = readCache();
    cache[url] = { data, savedAt: Date.now() };
    const keys = Object.keys(cache);
    if (keys.length > CACHE_LIMIT) {
      keys
        .sort((a, b) => (cache[a].savedAt || 0) - (cache[b].savedAt || 0))
        .slice(0, keys.length - CACHE_LIMIT)
        .forEach(key => delete cache[key]);
    }
    writeCache(cache);
  }

  function clearCache(url) {
    if (url) {
      memoryCache.delete(url);
      const cache = readCache();
      if (Object.prototype.hasOwnProperty.call(cache, url)) {
        delete cache[url];
        writeCache(cache);
      }
      return;
    }
    memoryCache.clear();
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(CACHE_KEY);
    } catch {
      /* ignore storage errors */
    }
  }

  /* ------------------------------------------------------------------------
     Small byte helpers
     ------------------------------------------------------------------------ */

  function bytesToLatin1(bytes) {
    let out = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return out;
  }

  function decodePdfBytes(bytes) {
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
      let out = '';
      for (let i = 2; i + 1 < bytes.length; i += 2) {
        out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
      }
      return out;
    }
    return bytesToLatin1(bytes);
  }

  async function inflateStream(bytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser cannot read COA files');
    }
    const blob = new Blob([bytes]);
    const stream = blob.stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /* ------------------------------------------------------------------------
     PDF object scanning (the certificates are flat PDF 1.3 files)
     ------------------------------------------------------------------------ */

  function splitObjects(latin1) {
    const objects = new Map();
    const re = /(^|[\r\n])(\d+)[ \t]+\d+[ \t]+obj\b/g;
    const found = [];
    let match;
    while ((match = re.exec(latin1))) {
      found.push({ num: Number(match[2]), start: match.index + match[1].length, bodyStart: re.lastIndex });
    }
    for (let i = 0; i < found.length; i += 1) {
      const limit = i + 1 < found.length ? found[i + 1].start : latin1.length;
      let end = latin1.indexOf('endobj', found[i].bodyStart);
      if (end < 0 || end > limit) end = limit;
      objects.set(found[i].num, latin1.slice(found[i].bodyStart, end));
    }
    return objects;
  }

  function getDictPart(body) {
    const streamAt = body.indexOf('stream');
    return (streamAt >= 0 ? body.slice(0, streamAt) : body).replace(/\s+/g, ' ');
  }

  function resolveLength(header, objects) {
    const direct = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(header);
    if (direct) return Number(direct[1]);
    const indirect = /\/Length\s+(\d+)\s+\d+\s+R/.exec(header);
    if (indirect) {
      const ref = objects.get(Number(indirect[1]));
      const value = ref ? parseInt(ref.trim(), 10) : NaN;
      if (Number.isFinite(value)) return value;
    }
    return null;
  }

  function getFlateStreamBytes(body, objects) {
    const streamAt = body.indexOf('stream');
    if (streamAt < 0) return null;
    const header = body.slice(0, streamAt);
    if (!/\/Filter\s*(\[\s*)?\/FlateDecode\b/.test(header)) return null;
    if (/\/Subtype\s*\/Image\b/.test(header) || /\/Subtype\s*\/Form\b/.test(header)) return null;
    let dataStart = streamAt + 6;
    if (body[dataStart] === '\r') dataStart += 1;
    if (body[dataStart] === '\n') dataStart += 1;
    const declared = resolveLength(header, objects);
    let dataEnd;
    if (declared !== null && dataStart + declared <= body.length) {
      dataEnd = dataStart + declared;
    } else {
      dataEnd = body.lastIndexOf('endstream');
      if (dataEnd < dataStart) dataEnd = body.length;
    }
    const str = body.slice(dataStart, dataEnd);
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i += 1) bytes[i] = str.charCodeAt(i) & 0xFF;
    return bytes;
  }

  /* ------------------------------------------------------------------------
     PDF strings and form fields
     ------------------------------------------------------------------------ */

  function readLiteralString(source, openIndex) {
    const bytes = [];
    let depth = 1;
    let i = openIndex + 1;
    while (i < source.length && depth > 0) {
      const ch = source[i];
      if (ch === '\\') {
        const next = source[i + 1];
        i += 2;
        if (next === undefined) break;
        if (next === 'n') bytes.push(10);
        else if (next === 'r') bytes.push(13);
        else if (next === 't') bytes.push(9);
        else if (next === 'b') bytes.push(8);
        else if (next === 'f') bytes.push(12);
        else if (next === '(' || next === ')' || next === '\\') bytes.push(next.charCodeAt(0));
        else if (next >= '0' && next <= '7') {
          let oct = next;
          while (oct.length < 3 && source[i] >= '0' && source[i] <= '7') {
            oct += source[i];
            i += 1;
          }
          bytes.push(parseInt(oct, 8) & 0xFF);
        } else if (next === '\r') {
          if (source[i] === '\n') i += 1;
        } else if (next !== '\n') {
          bytes.push(next.charCodeAt(0) & 0xFF);
        }
        continue;
      }
      if (ch === '(') {
        depth += 1;
        bytes.push(40);
        i += 1;
        continue;
      }
      if (ch === ')') {
        depth -= 1;
        i += 1;
        if (depth > 0) bytes.push(41);
        continue;
      }
      bytes.push(ch.charCodeAt(0) & 0xFF);
      i += 1;
    }
    return { bytes: Uint8Array.from(bytes), end: i };
  }

  function readHexString(source, openIndex) {
    const close = source.indexOf('>', openIndex + 1);
    const end = close < 0 ? source.length : close;
    let hex = source.slice(openIndex + 1, end).replace(/[^0-9a-fA-F]/g, '');
    if (hex.length % 2) hex += '0';
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return { bytes, end: end + 1 };
  }

  function readPdfEntry(dict, key) {
    const re = new RegExp(`/${key}(?![A-Za-z0-9])\\s*`);
    const match = re.exec(dict);
    if (!match) return null;
    const index = match.index + match[0].length;
    const ch = dict[index];
    if (ch === '(') return decodePdfBytes(readLiteralString(dict, index).bytes);
    if (ch === '<' && dict[index + 1] !== '<') return decodePdfBytes(readHexString(dict, index).bytes);
    const token = /^[^\s/<>\[\]()]+/.exec(dict.slice(index));
    return token ? token[0] : null;
  }

  /* ------------------------------------------------------------------------
     Page content text scanner (positions only; enough for the table labels)
     ------------------------------------------------------------------------ */

  const SPECIAL_GLYPHS = { 0x1D: 'Δ', 0x1E: 'fi', 0x1F: 'Th' };

  function showBytesToText(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 1) {
      const code = bytes[i];
      if (SPECIAL_GLYPHS[code]) out += SPECIAL_GLYPHS[code];
      else if (code === 9 || code >= 0x20) out += String.fromCharCode(code);
    }
    return out;
  }

  function extractTextItems(content) {
    const items = [];
    let a = 1, b = 0, c = 0, d = 1, e = 0, f = 0;
    let fontSize = 1;
    let leading = 0;
    let stack = [];
    let i = 0;
    const n = content.length;
    const isSpace = ch => ch === ' ' || ch === '\n' || ch === '\r' || ch === '\t' || ch === '\f' || ch === '\0';
    const isDelim = ch => ch === '(' || ch === ')' || ch === '<' || ch === '>' || ch === '[' || ch === ']' || ch === '{' || ch === '}' || ch === '/' || ch === '%';

    const translateLine = (tx, ty) => {
      e = tx * a + ty * c + e;
      f = tx * b + ty * d + f;
    };

    const pushItem = text => {
      const trimmed = text.replace(/\s+/g, ' ').trim();
      if (trimmed) items.push({ text: trimmed, x: e, y: f, size: Math.abs(d) || fontSize });
    };

    const numbersInStack = () => stack.filter(token => token.type === 'number').map(token => token.value);

    const handleOperator = op => {
      switch (op) {
        case 'BT':
          a = 1; b = 0; c = 0; d = 1; e = 0; f = 0;
          break;
        case 'Tm': {
          const values = numbersInStack().slice(-6);
          if (values.length === 6) [a, b, c, d, e, f] = values;
          break;
        }
        case 'Td':
        case 'TD': {
          const values = numbersInStack().slice(-2);
          if (values.length === 2) {
            translateLine(values[0], values[1]);
            if (op === 'TD') leading = -values[1];
          }
          break;
        }
        case 'TL': {
          const values = numbersInStack();
          leading = values.length ? values[values.length - 1] : 0;
          break;
        }
        case 'Tf': {
          const values = numbersInStack();
          fontSize = values.length ? values[values.length - 1] : fontSize;
          break;
        }
        case 'T*':
          translateLine(0, -leading);
          break;
        case 'Tj': {
          const token = stack[stack.length - 1];
          if (token && token.type === 'string') pushItem(showBytesToText(token.bytes));
          break;
        }
        case 'TJ': {
          const token = stack[stack.length - 1];
          if (token && token.type === 'array') pushItem(token.text);
          break;
        }
        case "'":
        case '"': {
          translateLine(0, -leading);
          const token = stack[stack.length - 1];
          if (token && token.type === 'string') pushItem(showBytesToText(token.bytes));
          break;
        }
        default:
          break;
      }
      stack = [];
    };

    while (i < n) {
      const ch = content[i];
      if (isSpace(ch)) {
        i += 1;
        continue;
      }
      if (ch === '%') {
        while (i < n && content[i] !== '\n' && content[i] !== '\r') i += 1;
        continue;
      }
      if (ch === '(') {
        const result = readLiteralString(content, i);
        stack.push({ type: 'string', bytes: result.bytes });
        i = result.end;
        continue;
      }
      if (ch === '<') {
        if (content[i + 1] === '<') {
          i += 2;
          continue;
        }
        const result = readHexString(content, i);
        stack.push({ type: 'string', bytes: result.bytes });
        i = result.end;
        continue;
      }
      if (ch === '>') {
        i += content[i + 1] === '>' ? 2 : 1;
        continue;
      }
      if (ch === '[') {
        let arrayText = '';
        i += 1;
        while (i < n && content[i] !== ']') {
          const inner = content[i];
          if (inner === '(') {
            const result = readLiteralString(content, i);
            arrayText += showBytesToText(result.bytes);
            i = result.end;
            continue;
          }
          if (inner === '<' && content[i + 1] !== '<') {
            const result = readHexString(content, i);
            arrayText += showBytesToText(result.bytes);
            i = result.end;
            continue;
          }
          i += 1;
        }
        i += 1;
        stack.push({ type: 'array', text: arrayText });
        continue;
      }
      if (ch === '/' ) {
        i += 1;
        while (i < n && !isSpace(content[i]) && !isDelim(content[i])) i += 1;
        stack.push({ type: 'name' });
        continue;
      }
      if (ch === "'" || ch === '"') {
        handleOperator(ch);
        i += 1;
        continue;
      }
      if (ch === ']' || ch === '>' || ch === '}' || ch === '{') {
        i += 1;
        continue;
      }
      if (ch === '-' || ch === '+' || ch === '.' || (ch >= '0' && ch <= '9')) {
        const match = /^[-+]?(?:\d+\.?\d*|\.\d+)/.exec(content.slice(i, i + 32));
        if (match) {
          stack.push({ type: 'number', value: parseFloat(match[0]) });
          i += match[0].length;
        } else {
          i += 1;
        }
        continue;
      }
      let j = i;
      while (j < n && !isSpace(content[j]) && !isDelim(content[j])) j += 1;
      if (j === i) {
        i += 1;
        continue;
      }
      handleOperator(content.slice(i, j));
      i = j;
    }

    return items;
  }

  /* ------------------------------------------------------------------------
     Build the cannabinoid result
     ------------------------------------------------------------------------ */

  function toNumber(raw) {
    const cleaned = String(raw ?? '').replace(/[%,\s]/g, '');
    if (!cleaned || /^nd$/i.test(cleaned)) return null;
    const value = parseFloat(cleaned);
    return Number.isFinite(value) ? value : null;
  }

  function normalizeRowName(name) {
    return String(name || '').replace(/\s+/g, ' ').trim();
  }

  // Reads the lab name from the certificate text (top-of-page letterhead,
  // legal footer, or a form field) instead of using a fixed name.
  function detectLabName(items, fields) {
    const format = value => normalizeRowName(value)
      .split(' ')
      .filter(Boolean)
      .map(word => (word.length <= 3 && word === word.toUpperCase() ? word : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()))
      .join(' ');

    const letterhead = items.find(item => Number(item.y) > 600 && item.text.length <= 40 && /^[A-Z0-9&.,'\s-]{2,40}\bLABS?\b/i.test(item.text));
    if (letterhead) return format(letterhead.text);

    for (const item of items) {
      const match = /\b(?:is|by|from|of)\s+(?:(?:a|an|the)\s+)?([A-Za-z0-9&.\s-]{2,30}?)\s+certificate\s+of\s+analysis/i.exec(item.text);
      if (match) return format(match[1]);
    }

    const fieldMatch = Object.values(fields || {}).find(value => {
      const text = String(value ?? '').trim();
      return text.length >= 3 && text.length <= 40 && /^[A-Za-z0-9&.,'\s-]{2,40}\bLabs?\b/i.test(text) && !/^https?:/i.test(text);
    });
    return fieldMatch ? format(fieldMatch) : '';
  }

  function buildResult(fields, labelNames, labName) {
    const rows = [];
    for (let index = 1; index <= 14; index += 1) {
      const name = normalizeRowName(labelNames[index - 1]);
      if (!name) continue;
      rows.push({
        name,
        weightRaw: String(fields[`POT_WV${index}`] ?? '').trim(),
        mgRaw: String(fields[`POT_OV${index}`] ?? '').trim()
      });
    }
    if (rows.length < 11) return null;

    // Keep every cannabinoid row from the certificate. Rows reported as ND
    // (not detected) stay in the list with a weight of 0 so the chart can show
    // them at the bottom as 0%.
    const cannabinoids = [];
    rows.forEach((row, index) => {
      if (index >= 11 || /^total\b/i.test(row.name)) return;
      const weight = toNumber(row.weightRaw);
      const detected = weight !== null && weight > 0;
      cannabinoids.push({
        name: row.name,
        weight: detected ? weight : 0,
        weightRaw: row.weightRaw,
        mg: toNumber(row.mgRaw),
        mgRaw: row.mgRaw,
        detected
      });
    });
    cannabinoids.sort((left, right) => right.weight - left.weight || left.name.localeCompare(right.name));

    const totals = {};
    rows.forEach(row => {
      if (!/^total\b/i.test(row.name)) return;
      totals[row.name.replace(/\s+/g, '').toLowerCase()] = {
        weightRaw: row.weightRaw,
        mgRaw: row.mgRaw
      };
    });

    return {
      cannabinoids,
      totals: {
        totalCannabinoids: String(fields.H3V ?? '').trim()
      },
      batch: String(fields.POT_BATCH ?? '').trim(),
      lab: String(labName || '').trim(),
      parsedAt: Date.now()
    };
  }

  async function parsePdf(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const latin1 = bytesToLatin1(bytes);
    if (!latin1.startsWith('%PDF')) throw new Error('COA file is not a PDF');

    const objects = splitObjects(latin1);
    const fields = {};
    let pageContentId = null;

    objects.forEach((body, num) => {
      const dict = getDictPart(body);
      if (/\/Subtype\s*\/Widget\b/.test(dict)) {
        const name = readPdfEntry(dict, 'T');
        if (name) fields[name] = readPdfEntry(dict, 'V') ?? '';
      }
      if (/\/Type\s*\/Page(?![A-Za-z])/.test(dict) && !/\/Type\s*\/Pages\b/.test(dict)) {
        const contentMatch = /\/Contents\s+(\d+)\s+0\s+R/.exec(dict);
        if (contentMatch && pageContentId === null) pageContentId = Number(contentMatch[1]);
      }
    });

    if (!pageContentId || !objects.has(pageContentId)) throw new Error('COA page content was not found');
    const streamBytes = getFlateStreamBytes(objects.get(pageContentId), objects);
    if (!streamBytes) throw new Error('COA page content could not be read');
    const content = bytesToLatin1(await inflateStream(streamBytes));

    const textItems = extractTextItems(content);
    const labels = [];
    textItems
      .filter(item => item.x >= 40 && item.x <= 130 && item.y >= 180 && item.y <= 350 && item.size >= 6 && item.size <= 10)
      .sort((left, right) => right.y - left.y || left.x - right.x)
      .forEach(item => {
        const last = labels[labels.length - 1];
        if (last && Math.abs(last.y - item.y) < 2) {
          last.name = normalizeRowName(`${last.name} ${item.text}`);
        } else {
          labels.push({ y: item.y, name: normalizeRowName(item.text) });
        }
      });

    const result = buildResult(fields, labels.map(label => label.name), detectLabName(textItems, fields));
    if (!result) throw new Error('COA cannabinoid table was not found');
    return result;
  }

  async function load(url) {
    if (!url) throw new Error('Missing COA URL');
    if (memoryCache.has(url)) return memoryCache.get(url);

    const cache = readCache();
    const cached = cache[url];
    if (cached && cached.data && Array.isArray(cached.data.cannabinoids)) {
      memoryCache.set(url, cached.data);
      return cached.data;
    }

    if (typeof fetch !== 'function') throw new Error('COA download is not supported');
    const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!response.ok) throw new Error(`COA request failed (${response.status})`);
    const buffer = await response.arrayBuffer();
    const head = bytesToLatin1(new Uint8Array(buffer.slice(0, 5)));
    if (head !== '%PDF-') throw new Error('COA file is not a PDF');

    const data = await parsePdf(buffer);
    remember(url, data);
    return data;
  }

  const api = { load, parsePdf, clearCache };
  if (typeof window !== 'undefined') window.LitFarmsCoa = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();

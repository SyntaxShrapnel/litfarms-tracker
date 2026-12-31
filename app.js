/* ==========================================================================
   LitFarms Tracker
   Shared logic for the Flower page (index.html) and Merchandise page (merch.html).
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     Constants and simple helpers
     ------------------------------------------------------------------------ */

  const STORE_URL = 'https://litfarms.com';
  const PRODUCTS_URL = `${STORE_URL}/products.json`;
  const MERCH_URL = `${STORE_URL}/collections/lit-merchandise/products.json`;
  const PAGE = document.body.dataset.page || 'flower';
  const SETTINGS_KEY = 'litFarmsSettingsV2';
  const FILTER_KEY = 'litFarmsFilterStateV2';
  const LEGACY_SETTINGS_KEY = 'litFarmsNotificationSettings';
  const LEGACY_FILTER_KEY = 'litFarmsFilterState';
  // Old product cache, error, and countdown keys. They are removed once at startup.
  const LEGACY_STORAGE_KEYS = ['litFarmsProducts', 'litFarmsLastUpdate', 'lastFetchError', 'litFarmsNextCheckAt'];
  const COLLAPSED_TIERS_KEY = 'litFarmsCollapsedTiersV1';
  const MERCH_FILTER_KEY = 'litFarmsMerchFiltersV1';
  const PRODUCT_CHANGE_SEEN_KEY = 'litFarmsProductChangeSeenV1';
  const LAST_VISIT_KEY = 'litFarmsLastVisitV1';
  const FILTER_DEFAULTS_VERSION = 3;
  const PAGE_TRANSITION_KEY = 'litFarmsPageTransition';
  // Colors presets, Theme styles, and Filter Bar Location options live in
  // appearance.js. The early script in each page reads the same lists before first paint,
  // so the lists cannot drift apart.
  const THEME_LIST = Array.isArray(window.LIT_THEMES) && window.LIT_THEMES.length
    ? window.LIT_THEMES
    : [{ id: 'red', label: 'Classic Red (Default)' }];
  const DESIGN_LIST = Array.isArray(window.LIT_DESIGN_THEMES) && window.LIT_DESIGN_THEMES.length
    ? window.LIT_DESIGN_THEMES
    : [{ id: 'classic', label: 'Classic' }];
  const LAYOUT_LIST = Array.isArray(window.LIT_LAYOUTS) && window.LIT_LAYOUTS.length
    ? window.LIT_LAYOUTS
    : [{ id: 'classic', label: 'Classic' }];
  const THEMES = THEME_LIST.map(theme => theme.id);
  const THEME_META = Object.fromEntries(THEME_LIST.map(theme => [theme.id, theme]));
  const DESIGNS = DESIGN_LIST.map(design => design.id);
  const DESIGN_META = Object.fromEntries(DESIGN_LIST.map(design => [design.id, design]));
  const LAYOUTS = LAYOUT_LIST.map(layout => layout.id);
  // Settings saved before the Theme option existed keep the style of their old preset.
  const LEGACY_DESIGN_BY_THEME = window.LIT_LEGACY_DESIGN || {};
  // Style classes for the Theme option: modern (rounded, clean sans), flat (square, no
  // shadows), neon (strong glow). Classic uses none.
  const VIBE_CLASSES = DESIGN_LIST.map(design => design.vibe).filter(Boolean);

  const CACHE_KEYS = {
    flower: { data: 'litFarmsFlowerCacheV2', time: 'litFarmsFlowerCacheTimeV2' },
    merch: { data: 'litFarmsMerchCacheV2', time: 'litFarmsMerchCacheTimeV2' }
  };

  // Tier option values from LitFarms. 28G Smalls can also be shown as its own tier.
  const BASE_TIERS = ['Essential', 'Preferred', 'Supreme'];
  const SMALLS_TIER = '28G Smalls';
  const SMALLS_WEIGHT = '28g (Smalls)';
  const TIERS = [...BASE_TIERS, SMALLS_TIER];
  // 28G Smalls leads the grouped view; tier tabs and dropdowns keep the base-first order.
  const TIER_GROUP_ORDER = [SMALLS_TIER, ...BASE_TIERS];
  const TIER_TAGLINES = {
    Essential: 'Everyday quality',
    Preferred: 'Elevated selection',
    Supreme: 'Top shelf',
    [SMALLS_TIER]: 'Big value'
  };
  const VIEW_OPTION_LABELS = {
    groupTiers: 'Group Tiers',
    stock: 'In Stock Only',
    sale: 'On Sale Only',
    smallsTier: '28G Smalls as a Tier'
  };
  const WEIGHTS = ['28g', '28g (Smalls)', '3.5g'];
  const WEIGHT_ORDER = ['28g', '28g (Smalls)', '3.5g'];
  const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  // CSS-safe tier name for ids and class names ("28G Smalls" -> "28g-smalls").
  const tierSlug = tier => String(tier || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  const PLACEHOLDER_IMAGE = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">' +
    '<rect width="600" height="600" fill="#080808"/>' +
    '<text x="300" y="312" fill="#2a2a2a" font-family="Arial Black,Arial,sans-serif" font-size="50" font-weight="900" font-style="italic" text-anchor="middle">LIT FARMS</text>' +
    '</svg>'
  );

  const EMPTY_STATE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m21 21-4.35-4.35"></path></svg>';

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function htmlToText(html) {
    const temp = document.createElement('div');
    temp.innerHTML = html || '';
    return (temp.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function formatPrice(value) {
    const number = Number(value);
    return Number.isFinite(number) ? `$${number.toFixed(2)}` : '$—';
  }

  function stripReferralParams(href) {
    if (!href) return '';
    const trimmed = String(href).trim();
    if (!trimmed || /^(javascript|data|vbscript):/i.test(trimmed)) return '';
    try {
      const url = new URL(trimmed, `${STORE_URL}/`);
      if (!/^https?:$/i.test(url.protocol)) return '';
      Array.from(url.searchParams.keys()).forEach(key => {
        if (/^sca/i.test(key) || /^(ref|aff|affiliate|affiliate_id)$/i.test(key)) {
          url.searchParams.delete(key);
        }
      });
      return url.href;
    } catch {
      return '';
    }
  }

  function sanitizeHtml(html) {
    const template = document.createElement('template');
    template.innerHTML = html || '';

    template.content.querySelectorAll('script, style, iframe, object, embed, form').forEach(el => el.remove());

    template.content.querySelectorAll('*').forEach(el => {
      Array.from(el.attributes).forEach(attr => {
        const name = attr.name.toLowerCase();
        if (name.startsWith('on')) el.removeAttribute(attr.name);
        if ((name === 'src' || name === 'href') && /^\s*javascript:/i.test(attr.value)) el.removeAttribute(attr.name);
      });
    });

    template.content.querySelectorAll('a').forEach(link => {
      const href = stripReferralParams(link.getAttribute('href') || '');
      if (href) {
        link.setAttribute('href', href);
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      } else {
        link.replaceWith(...link.childNodes);
      }
    });

    return template.innerHTML;
  }

  /* ------------------------------------------------------------------------
     Manual strain data (fallback descriptions and strain types)
     ------------------------------------------------------------------------ */

  const MANUAL_STRAIN_DATA = {
    "zereal": {
      "description": "Zerealz is a slightly indica dominant hybrid strain (60% indica/40% sativa) created through crossing the powerful Zkittlez X Cereal Milk strains. Looking for an insanely delicious flavor and a super euphoric yet relaxing high? Zerealz is definitely made for you. This bud packs a sweet and creamy fruity berry flavor into each and every toke, sharpened slightly by a sour citrus exhale. The aroma is earthy and herbal at the onset before settling into a sweet and fruity effect as the nugs are broken apart and burned away.",
      "category": "indica"
    },
    "white linen": {
      "description": "White Linen is an indica dominant hybrid strain (70% indica/30% sativa) created through crossing the delicious Wedding Cake #13 X Melonade strains. Named for its gorgeous appearance and soft, soothing high, White Linen is the perfect choice for any lover of classic flavorful indicas. This bud has beautiful fat heart-shaped bright neon green nugs with minty green undertones, lots of thin yellow-orange hairs and a frosty thick coating of slightly golden-white crystal trichomes.",
      "category": "indica"
    },
    "lit og": {
      "description": "LIT OG: Where Tahoe OG meets Runtz in a legendary clash of titans. This unforgettable strain packs a powerful punch, leaving you feeling euphoric and blissful. But LIT OG isn't just about brute force. Its flavor profile is a delightful surprise, exploding with gassy OG terps that linger on the palate. It's the perfect choice for experienced users seeking a potent and flavorful experience that lives up to its name.",
      "category": "sativa"
    },
    "lemon cherry belts": {
      "description": "Delivers a vibrant blend of sweet lemon zest and ripe cherries, with a smooth, creamy finish.",
      "category": "hybrid"
    },
    "glitter bomb": {
      "description": "Glitter Bomb THCa Flower will enchant you with its dazzling trichomes and hypnotic purple buds! It is a 70/30 indica dominant hybrid type 1 hemp flower that was indoor grown with living soil. This genetic gem of a strain is from crossing Grape Gas with OG Kush Breath Blueberry Headband, and exhibits notes of sweet, gas, and berries! This strain will have you dimension hopping with euphoria, transcendental thinking, and powerful relaxation!",
      "category": "indica"
    },
    "apple banana zoap": {
      "description": "Apple Banana Zoap from LIT Farms is a cannabis strain that combines the flavors of apples, bananas, and zoap. The strain's unique flavor profile blends sweet, creamy notes of apples and bananas with earthy, floral undertones of zoap, creating a rich and aromatic experience. This combination makes Apple Banana highly appealing to cannabis users. This strain offers a balanced high, combining relaxation and a gentle cerebral stimulation, making it suitable for both recreational and medicinal use. The potent levels of THC in Apple Banana provide a strong and long-lasting effect, helping to relieve stress, anxiety, and chronic pain.",
      "category": "indica"
    },
    "bubblegum runtz": {
      "description": "Bubble Runtz, also known as Bubblegum Runtz and Bubble Gum Runtz, is a hybrid weed strain made by crossing Runtz and Bubble Gum.",
      "category": "hybrid"
    }
  };

  /* ------------------------------------------------------------------------
     Product normalization and parsing
     ------------------------------------------------------------------------ */

  function normalizeProduct(raw) {
    const product = raw || {};
    const images = Array.isArray(product.images)
      ? product.images.map(image => ({
          src: image.src || '',
          variant_ids: Array.isArray(image.variant_ids) ? image.variant_ids : []
        })).filter(image => image.src)
      : [];

    const variants = Array.isArray(product.variants)
      ? product.variants.map(variant => ({
          id: variant.id,
          title: variant.title || '',
          option1: variant.option1 ?? null,
          option2: variant.option2 ?? null,
          option3: variant.option3 ?? null,
          price: variant.price,
          compare_at_price: variant.compare_at_price ?? null,
          available: !!variant.available,
          featured_image: variant.featured_image && variant.featured_image.src
            ? { src: variant.featured_image.src }
            : null
        }))
      : [];

    const tags = Array.isArray(product.tags)
      ? product.tags.map(tag => String(tag))
      : (product.tags ? String(product.tags).split(',').map(tag => tag.trim()).filter(Boolean) : []);

    const options = Array.isArray(product.options)
      ? product.options.map(option => ({
          name: option.name || '',
          values: Array.isArray(option.values) ? option.values.map(value => String(value)) : []
        }))
      : [];

    return {
      id: product.id,
      title: product.title || '',
      handle: product.handle || '',
      body_html: product.body_html || '',
      published_at: product.published_at || product.created_at || '',
      product_type: product.product_type || '',
      vendor: product.vendor || '',
      tags,
      options,
      variants,
      images,
      image: images[0] ? images[0].src : ''
    };
  }

  function isThcCompliant(product) {
    if (!product) return false;
    // Only main flower products belong on the flower page, even if merch is tagged THC Compliant.
    if (!/^flower$/i.test(String(product.product_type || '').trim())) return false;
    const tags = Array.isArray(product.tags) ? product.tags : [];
    if (tags.some(tag => /\bthc\s+compliant\b/i.test(String(tag)))) return true;
    return /\bthc\s+compliant\b/i.test(product.title || '');
  }

  function cleanStrainKey(title) {
    return String(title || '')
      .replace(/\s*[-—–]?\s*Total\s+THC\s+Compliant\s*$/i, '')
      .replace(/\s*[-—–]?\s*THC\s+Compliant\s*$/i, '')
      .replace(/\s*[-—–]?\s*THCA\s+Flower\s*$/i, '')
      .replace(/\s*[-—–]?\s*Flower\s*$/i, '')
      .replace(/\s*[-—–]?\s*\d+\.?\d*\s*g\s*$/i, '')
      .replace(/-/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function cleanProductTitle(product) {
    const title = String(product?.title || '').trim();
    if (!title) return '';

    if (PAGE === 'flower') {
      return title
        .replace(/\s*[-—–]?\s*Total\s+THC\s+Compliant\s*$/i, '')
        .replace(/\s*[-—–]?\s*THC\s+Compliant\s*$/i, '')
        .replace(/\s*[-—–]?\s*THCA\s+Flower\s*$/i, '')
        .replace(/\s*[-—–]?\s*Flower\s*$/i, '')
        .trim() || title;
    }

    // Merchandise: shorten "LIT T-Shirt — Strain" / "LIT Hoodie — Strain" style names.
    const prefixMatch = title.match(/^LIT\s+(T-Shirt|Hoodie)\s*[—–-]\s*(.+)$/i);
    if (prefixMatch) return prefixMatch[2].trim();
    return title;
  }

  function normalizeTier(raw) {
    if (raw == null) return null;
    const value = String(raw).trim().toLowerCase();
    return BASE_TIERS.find(tier => tier.toLowerCase() === value) || null;
  }

  function normalizeWeight(raw) {
    if (raw == null) return null;
    const value = String(raw).trim().toLowerCase().replace(/\s+/g, ' ');
    if (!value) return null;
    const numberMatch = value.match(/(\d+(?:\.\d+)?)/);
    if (!numberMatch) return null;
    const amount = parseFloat(numberMatch[1]);
    if (amount !== 3.5 && amount !== 28) return null;
    if (/\bsmalls?\b/.test(value)) return `${amount}g (Smalls)`;
    return `${amount}g`;
  }

  function isKnownWeight(raw) {
    const weight = normalizeWeight(raw);
    return weight && WEIGHTS.includes(weight) ? weight : null;
  }

  function formatWeight(weight) {
    if (!weight) return '';
    return String(weight)
      .replace(/\s*\(smalls\)$/i, ' SMALLS')
      .replace(/^(\d+(?:\.\d+)?)g$/i, '$1G')
      .replace(/^(\d+(?:\.\d+)?)g\s+smalls$/i, '$1G SMALLS')
      .toUpperCase();
  }

  function processFlowerVariants(product, options = {}) {
    // When the option is on, 28G Smalls variants get their own tier instead of their base tier.
    const splitSmalls = options.splitSmalls !== undefined ? !!options.splitSmalls : state.filters.smallsTier !== false;
    return (product.variants || []).map(variant => {
      const optionValues = [variant.option1, variant.option2, variant.option3];
      let weight = null;
      let tier = null;

      optionValues.forEach(value => {
        if (!weight) {
          const matchedWeight = isKnownWeight(value);
          if (matchedWeight) weight = matchedWeight;
        }
        if (!tier) {
          const matchedTier = normalizeTier(value);
          if (matchedTier) tier = matchedTier;
        }
      });

      if (weight && !tier) tier = 'Essential';

      const baseTier = tier;
      const correctedTier = splitSmalls && weight === SMALLS_WEIGHT ? SMALLS_TIER : baseTier;

      const priceNumber = parseFloat(variant.price);
      const compareNumber = variant.compare_at_price ? parseFloat(variant.compare_at_price) : 0;
      const hasPrice = Number.isFinite(priceNumber) && priceNumber > 0;
      const isOnSale = Number.isFinite(compareNumber) && compareNumber > priceNumber;

      return {
        ...variant,
        correctedWeight: weight,
        correctedTier,
        baseTier,
        priceNumber,
        hasPrice,
        isOnSale,
        compareAtPrice: isOnSale ? compareNumber : 0,
        price: hasPrice ? priceNumber.toFixed(2) : variant.price
      };
    }).filter(variant => variant.correctedWeight && variant.correctedTier && variant.hasPrice);
  }

  const descriptionCache = new WeakMap();

  function parseDescription(product) {
    let coaUrl = '';
    let html = '';

    if (product.body_html) {
      const temp = document.createElement('div');
      temp.innerHTML = sanitizeHtml(product.body_html);

      const links = Array.from(temp.querySelectorAll('a'));
      let coaLink = links.find(link => /\bcoa\b|certificate\s+of\s+analysis/i.test(link.textContent || ''));
      if (!coaLink) {
        coaLink = links.find(link => /coa|certificate/i.test(link.getAttribute('href') || '') || /click here/i.test(link.textContent || ''));
      }

      if (coaLink) {
        const href = coaLink.getAttribute('href') || '';
        if (/^https?:\/\//i.test(href)) coaUrl = href;
        const parent = coaLink.parentElement;
        coaLink.remove();
        if (parent && parent !== temp && parent.tagName === 'P' && !parent.textContent.trim() && !parent.querySelector('img')) {
          parent.remove();
        }
      }

      temp.querySelectorAll('p').forEach(paragraph => {
        const text = (paragraph.textContent || '').trim();
        if (/^click here (for|to see) product coa\.?$/i.test(text)) paragraph.remove();
        else if (!text && !paragraph.querySelector('img, br, iframe')) paragraph.remove();
      });

      html = temp.innerHTML.trim();
      const plainText = (temp.textContent || '')
        .replace(/click here (for|to see) product coa/gi, '')
        .replace(/\s+/g, ' ')
        .trim();

      if (plainText.length < 8) html = '';

      if (html && !/<[a-z][\s\S]*>/i.test(html)) {
        html = html.split(/\n{2,}/).map(block => `<p>${block.replace(/\n/g, '<br>')}</p>`).join('');
      }
    }

    if (!html) {
      const key = cleanStrainKey(product.title);
      const manual = MANUAL_STRAIN_DATA[key] || (key.endsWith('s') ? MANUAL_STRAIN_DATA[key.slice(0, -1)] : null);
      html = `<p>${escapeHtml(manual ? manual.description : 'No description available for this product yet.')}</p>`;
    }

    return { html, coaUrl };
  }

  function getProductDescription(product) {
    if (!descriptionCache.has(product)) descriptionCache.set(product, parseDescription(product));
    return descriptionCache.get(product);
  }

  const STRAIN_TYPE_LABELS = {
    indica: 'Indica',
    hybrid: 'Hybrid',
    sativa: 'Sativa',
    unknown: 'Unknown Type'
  };

  const strainTypeCache = new WeakMap();

  function classifyStrainType(product) {
    const tags = (product.tags || []).map(tag => String(tag).trim().toLowerCase());
    const hasTypeTag = type => tags.some(tag => tag === type || new RegExp(`(^|[^a-z])${type}([^a-z]|$)`).test(tag));
    if (hasTypeTag('sativa')) return 'sativa';
    if (hasTypeTag('indica')) return 'indica';
    if (hasTypeTag('hybrid')) return 'hybrid';

    if (product.body_html) {
      const plain = htmlToText(product.body_html).toLowerCase();
      if (/\bsativa[-\s]?dominant\b/.test(plain)) return 'sativa';
      if (/\bindica[-\s]?dominant\b/.test(plain)) return 'indica';
      if (/\bhybrid\b/.test(plain)) return 'hybrid';
      if (/\bsativa\b/.test(plain)) return 'sativa';
      if (/\bindica\b/.test(plain)) return 'indica';
    }

    const key = cleanStrainKey(product.title);
    const manual = MANUAL_STRAIN_DATA[key] || (key.endsWith('s') ? MANUAL_STRAIN_DATA[key.slice(0, -1)] : null);
    return manual && STRAIN_TYPE_LABELS[manual.category] ? manual.category : 'unknown';
  }

  function getStrainType(product) {
    if (!product) return 'unknown';
    if (!strainTypeCache.has(product)) strainTypeCache.set(product, classifyStrainType(product));
    return strainTypeCache.get(product);
  }

  function getStrainTypeLabel(product) {
    return STRAIN_TYPE_LABELS[getStrainType(product)] || STRAIN_TYPE_LABELS.unknown;
  }

  /* ------------------------------------------------------------------------
     Images and external links
     ------------------------------------------------------------------------ */

  function thumbUrl(src, width = 640) {
    if (!src || src.startsWith('data:')) return src || PLACEHOLDER_IMAGE;
    try {
      const url = new URL(src);
      if (url.hostname.includes('cdn.shopify.com')) {
        url.searchParams.set('width', String(width));
        return url.toString();
      }
      return src;
    } catch {
      return src;
    }
  }

  function pickImage(product, variant, tierVariants) {
    if (variant && variant.featured_image && variant.featured_image.src) return variant.featured_image.src;
    const images = product.images || [];
    if (!images.length) return PLACEHOLDER_IMAGE;

    if (variant) {
      const byVariant = images.find(image => (image.variant_ids || []).includes(variant.id));
      if (byVariant) return byVariant.src;
    }

    if (Array.isArray(tierVariants) && tierVariants.length) {
      const ids = new Set(tierVariants.map(v => v.id));
      const byTier = images.find(image => (image.variant_ids || []).some(id => ids.has(id)));
      if (byTier) return byTier.src;
    }

    const nonLogo = images.find(image => !/litfarms-logo-circle-profile/i.test(image.src));
    return (nonLogo || images[0]).src;
  }

  function buildProductUrl(product, variantId) {
    const base = `${STORE_URL}/products/${encodeURIComponent(product.handle || '')}`;
    return variantId ? `${base}?variant=${encodeURIComponent(variantId)}` : base;
  }

  /* ------------------------------------------------------------------------
     Fetching and caching
     ------------------------------------------------------------------------ */

  async function fetchAllProducts(baseUrl) {
    const allProducts = [];

    for (let page = 1; page <= 10; page += 1) {
      const response = await fetch(`${baseUrl}?limit=250&page=${page}`, {
        headers: { Accept: 'application/json' }
      });

      if (!response.ok) {
        const error = new Error(`Request failed (${response.status})`);
        error.status = response.status;
        throw error;
      }

      const data = await response.json();
      const products = Array.isArray(data.products) ? data.products : [];
      allProducts.push(...products);

      if (products.length < 250) break;
    }

    return allProducts;
  }

  function prepareProducts(kind, rawProducts) {
    const normalized = rawProducts.map(normalizeProduct);
    if (kind === 'flower') return normalized.filter(isThcCompliant);
    return normalized;
  }

  function readCache(kind) {
    const keys = CACHE_KEYS[kind];
    try {
      const raw = localStorage.getItem(keys.data);
      if (!raw) return null;
      let products = JSON.parse(raw);
      if (!Array.isArray(products)) return null;
      if (kind === 'flower') products = products.filter(isThcCompliant);
      if (!products.length) return null;
      const time = Number(localStorage.getItem(keys.time)) || 0;
      return { products, time };
    } catch {
      return null;
    }
  }

  function writeCache(kind, products) {
    const keys = CACHE_KEYS[kind];
    try {
      localStorage.setItem(keys.data, JSON.stringify(products));
      localStorage.setItem(keys.time, String(Date.now()));
    } catch (error) {
      console.warn('Unable to cache products:', error);
    }
  }

  async function fetchFreshProducts(kind) {
    const rawProducts = await fetchAllProducts(kind === 'flower' ? PRODUCTS_URL : MERCH_URL);
    const products = prepareProducts(kind, rawProducts);
    if (!products.length) {
      const error = new Error('No matching products were returned');
      error.status = 0;
      throw error;
    }
    writeCache(kind, products);
    return products;
  }

  function productSignature(products) {
    return (products || []).map(product => {
      const variants = (product.variants || []).map(v =>
        `${v.id}:${v.price}:${v.compare_at_price ?? ''}:${v.available ? 1 : 0}`
      ).join(',');
      return `${product.id}:${product.handle}:${variants}`;
    }).join('|');
  }

  /* ------------------------------------------------------------------------
     App state and settings
     ------------------------------------------------------------------------ */

  const DEFAULT_SETTINGS = {
    notificationTiers: ['all'],
    notificationWeights: ['all'],
    appNotifyNew: true,
    appNotifyStock: true,
    appNotifyRemoved: true,
    emailNotifyNew: true,
    emailNotifyStock: true,
    emailNotifyRemoved: true,
    browserNotifyNew: true,
    browserNotifyStock: true,
    browserNotifyRemoved: true,
    browserCleanRead: true,
    specificProducts: [],
    ntfyTopic: '',
    ntfyServer: 'https://ntfy.sh',
    ntfyEmail: '',
    performanceMode: false,
    theme: 'red',
    design: 'classic',
    layout: 'classic',
    browserNotificationsEnabled: true
  };

  let currentSettings = { ...DEFAULT_SETTINGS };

  const state = {
    products: [],
    filters: defaultFlowerFilters(),
    collapsedTiers: new Set()
  };

  const merchState = {
    products: [],
    filters: defaultMerchFilters()
  };

  function applyTheme(theme) {
    const active = THEMES.includes(theme) ? theme : 'red';
    const meta = THEME_META[active] || {};
    const root = document.documentElement;
    THEMES.forEach(id => root.classList.toggle(`theme-${id}`, id === active));
    root.classList.toggle('theme-light', !!meta.light);
    root.classList.toggle('theme-tonal', !!meta.tonal);
  }

  // Theme option (Classic, Modern, Flat, Neon) sets the shape and motion style only.
  // It works on top of every Colors preset.
  function applyDesign(design) {
    const active = DESIGNS.includes(design) ? design : 'classic';
    const meta = DESIGN_META[active] || {};
    const root = document.documentElement;
    VIBE_CLASSES.forEach(name => root.classList.toggle(name, name === meta.vibe));
  }

  function applyLayout(layout) {
    const active = LAYOUTS.includes(layout) ? layout : 'classic';
    const root = document.documentElement;
    LAYOUTS.forEach(id => root.classList.toggle(`layout-${id}`, id === active));
  }

  function applyPerformanceMode() {
    document.documentElement.classList.toggle('perf-mode', !!currentSettings.performanceMode);
  }

  function motionDisabled() {
    return document.documentElement.classList.contains('perf-mode') ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // Clean up storage from the old single-page (v2) version:
  // - remove its product cache and fetch error keys
  // - move its settings and filter keys to the new keys, then delete the old keys
  function cleanupLegacyStorage() {
    try {
      LEGACY_STORAGE_KEYS.forEach(key => localStorage.removeItem(key));
    } catch {
      /* ignore storage errors */
    }

    try {
      let currentValid = false;
      const currentRaw = localStorage.getItem(SETTINGS_KEY);
      if (currentRaw) {
        try {
          const current = JSON.parse(currentRaw);
          currentValid = !!current && typeof current === 'object';
        } catch {
          currentValid = false;
        }
      }
      if (!currentValid) {
        const oldRaw = localStorage.getItem(LEGACY_SETTINGS_KEY);
        if (oldRaw) {
          const oldSettings = JSON.parse(oldRaw);
          if (oldSettings && typeof oldSettings === 'object') {
            // The old theme is intentionally dropped so the new red design stays the default.
            const migrated = { ...DEFAULT_SETTINGS, ...oldSettings };
            delete migrated.theme;
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(migrated));
          }
        }
      }
    } catch {
      /* ignore unreadable legacy settings */
    }

    try {
      localStorage.removeItem(LEGACY_SETTINGS_KEY);
    } catch {
      /* ignore storage errors */
    }

    try {
      if (!localStorage.getItem(FILTER_KEY)) {
        const oldRaw = localStorage.getItem(LEGACY_FILTER_KEY);
        if (oldRaw) {
          const old = JSON.parse(oldRaw);
          if (old && typeof old === 'object') {
            localStorage.setItem(FILTER_KEY, JSON.stringify({
              search: '',
              tier: old.strainFilter || 'all',
              strainType: old.strainTypeFilter || 'all',
              weight: old.weightFilter || 'all',
              sort: old.sortFilter || 'alpha-asc',
              stock: old.stockFilter ? 'all' : 'in-stock',
              sale: !!old.saleFilter
            }));
          }
        }
      }
    } catch {
      /* ignore unreadable legacy filter data */
    }

    try {
      localStorage.removeItem(LEGACY_FILTER_KEY);
    } catch {
      /* ignore storage errors */
    }
  }

  function loadSettings() {
    let parsed = null;

    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) parsed = JSON.parse(raw);
      if (parsed && typeof parsed !== 'object') parsed = null;
    } catch {
      parsed = null;
    }

    const merged = { ...DEFAULT_SETTINGS, ...(parsed || {}) };
    const legacySettingKeys = ['notifyNew', 'notifyStock', 'notifyRemoved', 'ntfyAppEnabled', 'ntfyEmailEnabled'];
    const needsSettingsRewrite = !!parsed && legacySettingKeys.some(key => Object.prototype.hasOwnProperty.call(parsed, key));

    const validTiers = ['all', ...TIERS];
    if (!Array.isArray(merged.notificationTiers) || !merged.notificationTiers.length) {
      merged.notificationTiers = ['all'];
    } else {
      merged.notificationTiers = merged.notificationTiers.filter(value => validTiers.includes(value));
      if (!merged.notificationTiers.length) merged.notificationTiers = ['all'];
    }

    const validWeights = ['all', ...WEIGHTS];
    if (!Array.isArray(merged.notificationWeights) || !merged.notificationWeights.length) {
      merged.notificationWeights = ['all'];
    } else {
      merged.notificationWeights = merged.notificationWeights.filter(value => validWeights.includes(value));
      if (!merged.notificationWeights.length) merged.notificationWeights = ['all'];
    }

    merged.specificProducts = Array.isArray(merged.specificProducts)
      ? merged.specificProducts.filter(value => typeof value === 'string')
      : [];

    // Older versions saved one shared set of event switches (notifyNew/notifyStock/notifyRemoved).
    // Each alert type now has its own switches; start them from the old choices when new keys are missing.
    const legacyNotify = key => (parsed && parsed[key] !== undefined ? parsed[key] !== false : true);
    const pickEvent = (key, legacyKey) => {
      if (parsed && typeof parsed[key] === 'boolean') return parsed[key];
      return legacyNotify(legacyKey);
    };
    merged.appNotifyNew = pickEvent('appNotifyNew', 'notifyNew');
    merged.appNotifyStock = pickEvent('appNotifyStock', 'notifyStock');
    merged.appNotifyRemoved = pickEvent('appNotifyRemoved', 'notifyRemoved');
    merged.emailNotifyNew = pickEvent('emailNotifyNew', 'notifyNew');
    merged.emailNotifyStock = pickEvent('emailNotifyStock', 'notifyStock');
    merged.emailNotifyRemoved = pickEvent('emailNotifyRemoved', 'notifyRemoved');
    merged.browserNotifyNew = pickEvent('browserNotifyNew', 'notifyNew');
    merged.browserNotifyStock = pickEvent('browserNotifyStock', 'notifyStock');
    merged.browserNotifyRemoved = pickEvent('browserNotifyRemoved', 'notifyRemoved');
    merged.browserCleanRead = merged.browserCleanRead !== false;
    delete merged.notifyNew;
    delete merged.notifyStock;
    delete merged.notifyRemoved;
    // A Ntfy channel turns on when its field is set, so the old method switches are not kept.
    delete merged.ntfyAppEnabled;
    delete merged.ntfyEmailEnabled;
    // The refresh timer follows the GitHub check schedule now, so the old interval setting is dropped.
    delete merged.checkInterval;
    merged.ntfyTopic = String(merged.ntfyTopic || '');
    merged.ntfyEmail = String(merged.ntfyEmail || '');
    merged.ntfyServer = String(merged.ntfyServer || DEFAULT_SETTINGS.ntfyServer);
    merged.performanceMode = !!merged.performanceMode;
    merged.theme = THEMES.includes(merged.theme) ? merged.theme : 'red';
    // Before the Theme option existed, some presets included a style (Modern, Flat, Neon).
    // When no Theme is saved yet, start from that style so the look stays the same.
    const storedDesign = parsed ? parsed.design : undefined;
    merged.design = DESIGNS.includes(storedDesign)
      ? storedDesign
      : (parsed && storedDesign === undefined && LEGACY_DESIGN_BY_THEME[merged.theme]) || 'classic';
    merged.layout = LAYOUTS.includes(merged.layout) ? merged.layout : 'classic';
    merged.browserNotificationsEnabled = merged.browserNotificationsEnabled !== false;

    currentSettings = merged;
    applyTheme(currentSettings.theme);
    applyDesign(currentSettings.design);
    applyLayout(currentSettings.layout);
    applyPerformanceMode();
    if (!currentSettings.browserNotificationsEnabled) clearBrowserNotifications();
    // Store the migrated shape once so the old shared event keys and method switches are gone.
    if (needsSettingsRewrite) saveSettingsToStorage();
  }

  function saveSettingsToStorage() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings));
    } catch (error) {
      console.warn('Unable to save settings:', error);
    }
  }

  /* ------------------------------------------------------------------------
     Toast and status helpers
     ------------------------------------------------------------------------ */

  let toastTimer = null;

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  function showStatus(message, type = 'error', showRetry = true) {
    const bar = $('#site-status');
    if (!bar) return;
    bar.className = `site-status show ${type}`;
    const messageEl = $('#status-message');
    if (messageEl) messageEl.textContent = message;
    const retryButton = $('#retry-button');
    if (retryButton) retryButton.hidden = !showRetry;
  }

  function hideStatus() {
    const bar = $('#site-status');
    if (bar) bar.className = 'site-status';
  }

  function setLoading(loading) {
    const loader = $('#loader');
    const grid = $('#product-grid');
    if (loader) loader.hidden = !loading;
    if (grid) grid.hidden = loading;
  }

  /* ------------------------------------------------------------------------
     Modals and lightbox
     ------------------------------------------------------------------------ */

  let modalReturnFocus = null;
  let modalReturnHandle = '';
  let lightboxReturnFocus = null;
  let activeProductPopup = null;
  let activePriceHistoryResizeCleanup = null;
  let productDetailsTab = 'description';

  function focusFirstIn(container, preferredSelector = '.close-modal') {
    if (!container) return;
    const preferred = preferredSelector ? $(preferredSelector, container) : null;
    const target = preferred || $(FOCUSABLE_SELECTOR, container);
    if (target) setTimeout(() => target.focus({ preventScroll: true }), 0);
  }

  function restoreModalFocus(wasOpen) {
    if (!wasOpen) return;
    let target = modalReturnFocus && document.contains(modalReturnFocus) ? modalReturnFocus : null;
    // The grid may have re-rendered while the popup was open, so fall back to the card's new Details button.
    if (!target && modalReturnHandle) {
      const card = Array.from(document.querySelectorAll('.product-card')).find(el => el.dataset.handle === modalReturnHandle);
      target = card ? $('.details-button', card) : null;
    }
    if (target) target.focus({ preventScroll: true });
    modalReturnFocus = null;
    modalReturnHandle = '';
  }

  // On wide screens the top bar and filter bar slide up out of view while a modal is
  // open (see style.css). Measure how far each bar must move to clear the top edge
  // before the modal-open class starts the slide, so the bars always leave the screen.
  function measureModalBarLift() {
    const root = document.documentElement;
    const setLift = (selector, variable) => {
      const bar = document.querySelector(selector);
      if (!bar) return;
      // When this runs on a resize while a modal is open, the bar is already moved up.
      // Subtract its current slide offset to measure where it sits before the slide.
      const transform = getComputedStyle(bar).transform;
      let translateY = 0;
      if (transform && transform !== 'none') {
        const match = transform.match(/matrix.*\((.+)\)/);
        const parts = match ? match[1].split(', ') : [];
        if (parts.length === 6) translateY = parseFloat(parts[5]) || 0;
      }
      const lift = Math.max(0, Math.ceil(bar.getBoundingClientRect().bottom - translateY + 16));
      root.style.setProperty(variable, `${lift}px`);
    };
    setLift('.site-header', '--modal-header-lift');
    setLift('.filters-container', '--modal-filters-lift');
  }

  function openModal(modal) {
    if (!modal) return;
    closeCustomSelect();
    closeBrowserNotificationMenu();
    if (!document.querySelector('.modal-overlay.open, .lightbox.open')) {
      modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    if (!document.documentElement.classList.contains('modal-open')) measureModalBarLift();
    modal.classList.add('open');
    // The scroll lock goes on the root element so the sticky bars keep their place (see style.css).
    document.documentElement.classList.add('modal-open');
    focusFirstIn(modal);
  }

  function closeModal(modal) {
    if (!modal) return;
    closeCustomSelect();
    const wasOpen = modal.classList.contains('open');
    if (modal.id === 'product-modal') {
      activeProductPopup = null;
      if (activePriceHistoryResizeCleanup) {
        activePriceHistoryResizeCleanup();
        activePriceHistoryResizeCleanup = null;
      }
    }
    modal.classList.remove('open');
    if (!document.querySelector('.modal-overlay.open, .lightbox.open')) {
      document.documentElement.classList.remove('modal-open');
      restoreModalFocus(wasOpen);
    }
  }

  function openLightbox(imageSrc, caption) {
    const lightbox = $('#image-lightbox');
    if (!lightbox) return;
    lightboxReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const image = $('#lightbox-img');
    const captionEl = $('#lightbox-caption');
    if (image) {
      image.src = imageSrc || PLACEHOLDER_IMAGE;
      image.alt = caption || '';
    }
    if (captionEl) captionEl.textContent = caption || '';
    if (!document.documentElement.classList.contains('modal-open')) measureModalBarLift();
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('modal-open');
    focusFirstIn(lightbox, '.lightbox-close');
  }

  function closeLightbox() {
    const lightbox = $('#image-lightbox');
    if (!lightbox) return;
    const wasOpen = lightbox.classList.contains('open');
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    const image = $('#lightbox-img');
    if (image) image.removeAttribute('src');

    const target = lightboxReturnFocus;
    lightboxReturnFocus = null;

    // A modal can stay open behind the lightbox (for example, the product popup).
    if (document.querySelector('.modal-overlay.open')) {
      if (target && document.contains(target)) target.focus({ preventScroll: true });
      return;
    }

    document.documentElement.classList.remove('modal-open');
    if (target && document.contains(target)) target.focus({ preventScroll: true });
    else restoreModalFocus(wasOpen);
  }

  /* ------------------------------------------------------------------------
     Theme-matched custom dropdowns
     Native select popups do not open reliably in some embedded browsers, so
     every select gets a click-to-open listbox that uses the storefront theme.
     ------------------------------------------------------------------------ */

  let openCustomSelect = null;
  let customSelectSeq = 0;

  function getSelectAccessibleName(select) {
    const ariaLabel = select.getAttribute('aria-label');
    if (ariaLabel) return ariaLabel;
    const labels = select.labels ? Array.from(select.labels) : [];
    const labelText = labels.map(label => (label.textContent || '').trim()).filter(Boolean).join(' ');
    if (labelText) return labelText;
    return select.name || 'Select option';
  }

  function closeCustomSelect(restoreFocus = false) {
    if (!openCustomSelect) return false;
    const active = openCustomSelect;
    openCustomSelect = null;
    if (active.menu && active.menu.parentNode) active.menu.parentNode.removeChild(active.menu);
    active.menu = null;
    active.activeIndex = -1;
    active.button.setAttribute('aria-expanded', 'false');
    active.button.removeAttribute('aria-activedescendant');
    active.wrapper.classList.remove('open');
    if (restoreFocus && document.contains(active.button)) active.button.focus({ preventScroll: true });
    return true;
  }

  // Places a fixed-position dropdown menu next to its trigger: below it when there is
  // room and above it otherwise.
  function positionFloatingMenu(menu, trigger, minWidth = 0) {
    const rect = trigger.getBoundingClientRect();
    const margin = 8;
    const gap = 4;
    menu.style.minWidth = `${Math.max(Math.round(rect.width), minWidth)}px`;
    menu.style.width = 'max-content';
    menu.style.maxWidth = `${Math.max(140, window.innerWidth - margin * 2)}px`;
    menu.style.maxHeight = '300px';
    menu.style.visibility = 'hidden';
    menu.style.left = `${margin}px`;
    menu.style.top = '0px';

    const spaceBelow = Math.max(0, window.innerHeight - rect.bottom - margin - gap);
    const spaceAbove = Math.max(0, rect.top - margin - gap);
    const maxHeight = Math.min(300, Math.max(72, Math.max(spaceBelow, spaceAbove)));
    menu.style.maxHeight = `${maxHeight}px`;
    const menuHeight = Math.min(menu.scrollHeight, maxHeight);
    const menuWidth = menu.offsetWidth;

    let left = rect.left;
    if (left + menuWidth > window.innerWidth - margin) left = window.innerWidth - margin - menuWidth;
    left = Math.max(margin, left);

    let top;
    if (spaceBelow >= menuHeight || spaceBelow >= spaceAbove) {
      top = Math.min(rect.bottom + gap, window.innerHeight - margin - menuHeight);
    } else {
      top = Math.max(margin, rect.top - gap - menuHeight);
    }

    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(Math.max(margin, top))}px`;
    menu.style.visibility = '';
  }

  function enhanceSelect(select, options = {}) {
    if (!select || select.dataset.enhanced === '1') return null;

    const optionData = Array.from(select.options).map(option => ({
      value: option.value,
      label: (option.textContent || '').trim(),
      disabled: !!option.disabled
    }));
    if (!optionData.length) return null;

    const isMultiple = !!options.multiple;
    const allValue = isMultiple ? String(options.allValue !== undefined ? options.allValue : optionData[0].value) : null;
    const defaultValue = isMultiple
      ? allValue
      : (options.defaultValue !== undefined
        ? String(options.defaultValue)
        : (select.dataset.defaultValue !== undefined ? select.dataset.defaultValue : optionData[0].value));
    const selectId = select.id || `lit-select-${++customSelectSeq}`;
    const triggerId = `${selectId}-trigger`;
    const menuId = `${selectId}-menu`;
    const accessibleName = getSelectAccessibleName(select);
    const isSettings = select.classList.contains('settings-input');
    const isOption = select.classList.contains('option-select');

    const wrapper = document.createElement('div');
    wrapper.className = 'custom-select';
    if (isMultiple) wrapper.classList.add('custom-select--multi');
    if (isSettings) wrapper.classList.add('custom-select--settings');
    if (isOption) wrapper.classList.add('custom-select--option');

    select.parentNode.insertBefore(wrapper, select);
    wrapper.appendChild(select);

    select.dataset.enhanced = '1';
    select.dataset.defaultValue = defaultValue;
    select.classList.add('native-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const button = document.createElement('button');
    button.type = 'button';
    button.id = triggerId;
    button.className = 'custom-select-trigger';
    if (isSettings) button.classList.add('custom-select-trigger--settings');
    if (isOption) button.classList.add('custom-select-trigger--option');
    button.setAttribute('role', 'combobox');
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', menuId);
    button.setAttribute('aria-label', accessibleName);
    button.innerHTML = `
      <span class="custom-select-labels">
        <span class="custom-select-value"></span>
        <span class="custom-select-sizer" aria-hidden="true"></span>
      </span>
      <svg class="custom-select-chevron" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
    wrapper.appendChild(button);

    const valueEl = $('.custom-select-value', button);
    const sizerEl = $('.custom-select-sizer', button);
    if (isMultiple) {
      // Reserve room for two selections so the filter bar does not jump when values change.
      const selectableLabels = optionData.filter(option => option.value !== allValue).map(option => option.label);
      const longest = [...selectableLabels].sort((a, b) => b.length - a.length);
      let sizerText = longest.length >= 2 ? `${longest[0]}, ${longest[1]}` : (longest[0] || optionData[0].label);
      if (optionData[0].label.length > sizerText.length) sizerText = optionData[0].label;
      sizerEl.textContent = sizerText;
    } else {
      sizerEl.textContent = optionData.reduce((longest, option) => (option.label.length > longest.length ? option.label : longest), '');
    }

    // Point associated labels at the visible trigger so clicking the label works.
    if (select.labels) {
      Array.from(select.labels).forEach(label => { label.htmlFor = triggerId; });
    }

    let multiSelection = [];
    if (isMultiple) {
      const initial = Array.isArray(options.value) ? options.value : [];
      multiSelection = initial
        .map(String)
        .filter(value => value !== allValue && optionData.some(option => option.value === value && !option.disabled));
    } else {
      // Keep the trigger label in sync when code sets select.value directly.
      const nativeValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
      Object.defineProperty(select, 'value', {
        configurable: true,
        get() { return nativeValue.get.call(this); },
        set(next) {
          nativeValue.set.call(this, next);
          instance.sync();
        }
      });
    }

    const instance = {
      select, wrapper, button, menuId, accessibleName, optionData, defaultValue, allValue,
      isMultiple,
      menu: null, activeIndex: -1, typeBuffer: '', typeTimer: null,

      getValues() {
        return isMultiple ? [...multiSelection] : [select.value];
      },

      setValues(values) {
        if (!isMultiple) {
          select.value = values;
          return;
        }
        const next = (Array.isArray(values) ? values : [])
          .map(String)
          .filter(value => value !== allValue && optionData.some(option => option.value === value && !option.disabled));
        multiSelection = [...new Set(next)];
        instance.sync();
        instance.syncMenuSelection();
      },

      isSelected(option) {
        if (!isMultiple) return option.value === select.value;
        if (option.value === allValue) return multiSelection.length === 0;
        return multiSelection.includes(option.value);
      },

      sync() {
        if (isMultiple) {
          const selectedOptions = optionData.filter(option => multiSelection.includes(option.value));
          let label;
          if (!selectedOptions.length) {
            const fallback = optionData.find(option => option.value === allValue) || optionData[0];
            label = fallback.label;
          } else if (selectedOptions.length <= 2) {
            label = selectedOptions.map(option => option.label).join(', ');
          } else {
            label = `${selectedOptions[0].label} +${selectedOptions.length - 1}`;
          }
          valueEl.textContent = label;
          const selectedNames = selectedOptions.map(option => option.label).join(', ');
          button.title = selectedNames;
          button.setAttribute('aria-label', selectedNames ? `${accessibleName}: ${selectedNames}` : accessibleName);
          wrapper.classList.toggle('has-selection', selectedOptions.length > 0);
          return;
        }
        const selected = optionData.find(option => option.value === select.value) || optionData[0];
        valueEl.textContent = selected ? selected.label : '';
        button.setAttribute('aria-label', selected ? `${accessibleName}: ${selected.label}` : accessibleName);
        wrapper.classList.toggle('has-selection', select.value !== defaultValue);
      },

      isOpen() {
        return openCustomSelect === instance;
      },

      open() {
        if (instance.isOpen()) return;
        if (openCustomSelect) closeCustomSelect();

        const menu = document.createElement('div');
        menu.className = `custom-select-menu${isMultiple ? ' custom-select-menu--multi' : ''}`;
        menu.id = menuId;
        menu.setAttribute('role', 'listbox');
        menu.setAttribute('aria-label', accessibleName);
        if (isMultiple) menu.setAttribute('aria-multiselectable', 'true');
        menu.innerHTML = optionData.map((option, index) => {
          const selected = instance.isSelected(option);
          const classes = ['custom-select-option'];
          if (isMultiple) classes.push('custom-select-option--multi');
          if (isMultiple && option.value === allValue) classes.push('custom-select-option--all');
          if (selected) classes.push('selected');
          if (option.disabled) classes.push('disabled');
          const content = isMultiple
            ? `<span class="custom-select-check" aria-hidden="true"></span><span class="custom-select-option-label">${escapeHtml(option.label)}</span>`
            : escapeHtml(option.label);
          return `<div class="${classes.join(' ')}" id="${menuId}-opt-${index}" role="option" data-index="${index}" aria-selected="${selected}"${option.disabled ? ' aria-disabled="true"' : ''}>${content}</div>`;
        }).join('');
        document.body.appendChild(menu);

        instance.menu = menu;
        instance.activeIndex = -1;
        instance.typeBuffer = '';
        openCustomSelect = instance;
        button.setAttribute('aria-expanded', 'true');
        wrapper.classList.add('open');

        menu.addEventListener('mousedown', event => event.preventDefault());
        menu.addEventListener('click', event => {
          const optionEl = event.target.closest('.custom-select-option');
          if (!optionEl) return;
          event.preventDefault();
          event.stopPropagation();
          instance.choose(Number(optionEl.dataset.index));
        });
        menu.addEventListener('mousemove', event => {
          const optionEl = event.target.closest('.custom-select-option');
          if (!optionEl) return;
          const index = Number(optionEl.dataset.index);
          if (index !== instance.activeIndex) instance.highlight(index, false);
        });

        // Place the fixed menu before highlighting, so scrolling the active option
        // never scrolls the page to the end of the document.
        instance.position();
        let startIndex = optionData.findIndex(option => instance.isSelected(option) && !option.disabled && (!isMultiple || option.value !== allValue));
        if (startIndex < 0) startIndex = optionData.findIndex(option => instance.isSelected(option) && !option.disabled);
        if (startIndex < 0) startIndex = optionData.findIndex(option => !option.disabled);
        if (startIndex >= 0) instance.highlight(startIndex, true);
      },

      position() {
        if (!instance.menu) return;
        positionFloatingMenu(instance.menu, button, isMultiple ? 196 : 0);
      },

      highlight(index, scroll = true) {
        const menu = instance.menu;
        if (!menu) return;
        const optionEls = $$('.custom-select-option', menu);
        if (!optionEls[index] || optionData[index].disabled) return;
        instance.activeIndex = index;
        optionEls.forEach((el, i) => el.classList.toggle('active', i === index));
        button.setAttribute('aria-activedescendant', optionEls[index].id);
        if (scroll) optionEls[index].scrollIntoView({ block: 'nearest' });
      },

      moveActive(delta) {
        if (!instance.menu) return;
        let probe = delta > 0 ? instance.activeIndex + 1 : (instance.activeIndex < 0 ? optionData.length - 1 : instance.activeIndex - 1);
        while (probe >= 0 && probe < optionData.length) {
          if (!optionData[probe].disabled) {
            instance.highlight(probe, true);
            return;
          }
          probe += delta > 0 ? 1 : -1;
        }
      },

      moveToEdge(fromStart) {
        if (!instance.menu) return;
        let probe = fromStart ? 0 : optionData.length - 1;
        while (probe >= 0 && probe < optionData.length) {
          if (!optionData[probe].disabled) {
            instance.highlight(probe, true);
            return;
          }
          probe += fromStart ? 1 : -1;
        }
      },

      // Single-choice dropdowns step to the previous or next value with Left and Right.
      stepSelection(delta) {
        if (isMultiple) return false;
        const enabled = optionData
          .map((option, index) => ({ option, index }))
          .filter(entry => !entry.option.disabled);
        if (!enabled.length) return false;
        const current = enabled.findIndex(entry => entry.option.value === select.value);
        const nextIndex = current < 0
          ? (delta > 0 ? 0 : enabled.length - 1)
          : (current + delta + enabled.length) % enabled.length;
        const next = enabled[nextIndex];
        if (!next || next.option.value === select.value) return false;
        select.value = next.option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      },

      typeAhead(char) {
        clearTimeout(instance.typeTimer);
        instance.typeBuffer += char.toLowerCase();
        instance.typeTimer = setTimeout(() => { instance.typeBuffer = ''; }, 650);
        if (!instance.menu) return;
        const match = optionData.findIndex(option => !option.disabled && option.label.toLowerCase().startsWith(instance.typeBuffer));
        if (match >= 0) instance.highlight(match, true);
      },

      syncMenuSelection() {
        const menu = instance.menu;
        if (!menu || !isMultiple) return;
        $$('.custom-select-option', menu).forEach((optionEl, index) => {
          const option = optionData[index];
          const selected = option ? instance.isSelected(option) : false;
          optionEl.classList.toggle('selected', selected);
          optionEl.setAttribute('aria-selected', String(selected));
        });
      },

      choose(index) {
        const option = optionData[index];
        if (!option || option.disabled) return;
        if (isMultiple) {
          if (option.value === allValue) {
            if (!multiSelection.length) return;
            multiSelection = [];
          } else if (multiSelection.includes(option.value)) {
            multiSelection = multiSelection.filter(value => value !== option.value);
          } else {
            multiSelection = [...multiSelection, option.value];
          }
          instance.sync();
          instance.syncMenuSelection();
          select.dispatchEvent(new Event('change', { bubbles: true }));
          return;
        }
        const changed = select.value !== option.value;
        select.value = option.value;
        closeCustomSelect(true);
        if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };

    button.addEventListener('click', event => {
      event.stopPropagation();
      if (instance.isOpen()) closeCustomSelect(true);
      else instance.open();
    });

    button.addEventListener('keydown', event => {
      const { key } = event;
      const isOpen = instance.isOpen();

      if (!isOpen) {
        if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          instance.open();
        } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && !isMultiple) {
          // Single-choice dropdowns step through their values with Left and Right, even while closed.
          event.preventDefault();
          event.stopPropagation();
          instance.stepSelection(key === 'ArrowRight' ? 1 : -1);
        }
        return;
      }

      if (key === 'ArrowDown') {
        event.preventDefault();
        event.stopPropagation();
        instance.moveActive(1);
      } else if (key === 'ArrowUp') {
        event.preventDefault();
        event.stopPropagation();
        instance.moveActive(-1);
      } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && !isMultiple) {
        // While the menu is open, Left and Right move the highlight like Up and Down.
        event.preventDefault();
        event.stopPropagation();
        instance.moveActive(key === 'ArrowRight' ? 1 : -1);
      } else if (key === 'PageDown') {
        event.preventDefault();
        event.stopPropagation();
        for (let step = 0; step < 5; step += 1) instance.moveActive(1);
      } else if (key === 'PageUp') {
        event.preventDefault();
        event.stopPropagation();
        for (let step = 0; step < 5; step += 1) instance.moveActive(-1);
      } else if (key === 'Home') {
        event.preventDefault();
        event.stopPropagation();
        instance.moveToEdge(true);
      } else if (key === 'End') {
        event.preventDefault();
        event.stopPropagation();
        instance.moveToEdge(false);
      } else if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        if (instance.activeIndex >= 0) instance.choose(instance.activeIndex);
        else closeCustomSelect(true);
      } else if (key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeCustomSelect(true);
      } else if (key === 'Tab') {
        closeCustomSelect();
      } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        instance.typeAhead(key);
      }
    });

    select._customSelect = instance;
    instance.sync();
    return instance;
  }

  function setCustomSelectValues(select, values) {
    if (!select) return;
    const instance = select._customSelect;
    if (instance && instance.isMultiple) instance.setValues(values);
    else select.value = values;
  }

  function initCustomSelects() {
    enhanceSelect($('#strain-filter'), { defaultValue: 'all', multiple: true, allValue: 'all' });
    enhanceSelect($('#strain-type-filter'), { defaultValue: 'all', multiple: true, allValue: 'all' });
    enhanceSelect($('#weight-filter'), { defaultValue: 'all', multiple: true, allValue: 'all' });
    enhanceSelect($('#sort-filter'), { defaultValue: 'alpha-asc' });
    enhanceSelect($('#merch-sort'), { defaultValue: 'featured' });
  }

  // Keeps the full-bleed filter bar aligned with the page grid when a classic
  // scrollbar takes width away from the viewport (Windows / Linux).
  function syncViewportMetrics() {
    const scrollbar = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    const value = `${scrollbar}px`;
    if (document.documentElement.style.getPropertyValue('--scrollbar-width') !== value) {
      document.documentElement.style.setProperty('--scrollbar-width', value);
    }
  }

  function initCustomSelectBehavior() {
    document.addEventListener('pointerdown', event => {
      if (openCustomSelect) {
        if (openCustomSelect.menu && openCustomSelect.menu.contains(event.target)) return;
        if (openCustomSelect.button.contains(event.target)) return;
        closeCustomSelect();
      }
      if (viewOptionsOpen) {
        const { trigger, menu } = getViewOptionsEls();
        if (menu && menu.contains(event.target)) return;
        if (trigger && trigger.contains(event.target)) return;
        closeViewOptions();
      }
    }, true);

    window.addEventListener('resize', () => {
      syncViewportMetrics();
      // Re-measure the bar slide distance so a resize while a popup is open still hides the bars fully.
      if (document.documentElement.classList.contains('modal-open')) measureModalBarLift();
      closeCustomSelect();
      closeViewOptions();
    });
    window.addEventListener('scroll', event => {
      if (openCustomSelect && event.target !== openCustomSelect.menu) closeCustomSelect();
      if (viewOptionsOpen) {
        const { menu } = getViewOptionsEls();
        if (!menu || event.target !== menu) closeViewOptions();
      }
    }, true);
  }

  /* ------------------------------------------------------------------------
     View Options dropdown
     One filter-bar slot for Group Tiers, In Stock Only, On Sale Only, and the
     28G Smalls tier switch.
     ------------------------------------------------------------------------ */

  let viewOptionsOpen = false;

  function getViewOptionsEls() {
    return {
      wrapper: $('#view-options'),
      trigger: $('#view-options-trigger'),
      menu: $('#view-options-menu')
    };
  }

  function closeViewOptions(restoreFocus = false) {
    const { trigger, menu } = getViewOptionsEls();
    if (!menu || menu.hidden) return false;
    menu.hidden = true;
    viewOptionsOpen = false;
    if (trigger) {
      trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus && document.contains(trigger)) trigger.focus({ preventScroll: true });
    }
    return true;
  }

  function openViewOptions(focusIndex = 0) {
    const { trigger, menu } = getViewOptionsEls();
    if (!trigger || !menu) return;
    if (openCustomSelect) closeCustomSelect();
    if (!menu.hidden) return;
    menu.hidden = false;
    viewOptionsOpen = true;
    trigger.setAttribute('aria-expanded', 'true');
    positionFloatingMenu(menu, trigger, 230);
    const options = $$('.view-options-option', menu);
    if (options.length) {
      const target = focusIndex < 0 ? options[options.length - 1] : options[0];
      target.focus({ preventScroll: true });
    }
  }

  function syncViewOptions() {
    const { wrapper, trigger, menu } = getViewOptionsEls();
    if (!menu) return;
    const filters = state.filters;
    const values = {
      groupTiers: !!filters.groupTiers,
      stock: filters.stock === 'in-stock',
      sale: !!filters.sale,
      smallsTier: filters.smallsTier !== false
    };
    $$('.view-options-option', menu).forEach(option => {
      option.setAttribute('aria-checked', String(!!values[option.dataset.viewOption]));
    });
    if (!trigger) return;
    // The trigger lights up when any choice differs from the default view.
    const isDefault = values.groupTiers && values.stock && !values.sale && values.smallsTier;
    if (wrapper) wrapper.classList.toggle('has-selection', !isDefault);
    const activeNames = Object.keys(values).filter(key => values[key]).map(key => VIEW_OPTION_LABELS[key]);
    trigger.setAttribute('aria-label', `View options: ${activeNames.join(', ') || 'none selected'}`);
  }

  function toggleViewOption(key) {
    const filters = state.filters;
    if (key === 'groupTiers') {
      filters.groupTiers = !filters.groupTiers;
    } else if (key === 'stock') {
      filters.stock = filters.stock === 'in-stock' ? 'all' : 'in-stock';
    } else if (key === 'sale') {
      filters.sale = !filters.sale;
    } else if (key === 'smallsTier') {
      filters.smallsTier = filters.smallsTier === false;
      // 28G Smalls is no longer a tier when the option is off, so drop it from the tier filter.
      if (!filters.smallsTier && Array.isArray(filters.tiers) && filters.tiers.includes(SMALLS_TIER)) {
        filters.tiers = filters.tiers.filter(tier => tier !== SMALLS_TIER);
        syncFlowerFilterInputs();
      }
    }
  }

  function initViewOptions() {
    const { trigger, menu } = getViewOptionsEls();
    if (!trigger || !menu) return;

    // The menu sits on the body, so the blurred filter bar cannot trap its fixed position.
    document.body.appendChild(menu);

    trigger.addEventListener('click', event => {
      event.stopPropagation();
      if (menu.hidden) openViewOptions();
      else closeViewOptions(true);
    });
    trigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        event.stopPropagation();
        openViewOptions(event.key === 'ArrowUp' ? -1 : 0);
      }
    });

    menu.addEventListener('click', event => {
      const option = event.target.closest('.view-options-option');
      if (!option) return;
      toggleViewOption(option.dataset.viewOption);
      syncViewOptions();
      saveFlowerFilterState();
      renderFlower();
    });

    menu.addEventListener('keydown', event => {
      const options = $$('.view-options-option', menu);
      const index = options.indexOf(document.activeElement);
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeViewOptions(true);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        options[(index + step + options.length) % options.length].focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        options[0].focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        options[options.length - 1].focus();
      } else if (event.key === 'Tab') {
        // Put focus back on the trigger so Tab continues from the filter bar.
        closeViewOptions(true);
      }
    });

    syncViewOptions();
  }

  /* ------------------------------------------------------------------------
     Product popup (uses the same modal styling as the cart popup)
     ------------------------------------------------------------------------ */

  function guardImageFallback(image) {
    if (!image) return;
    image.addEventListener('error', () => {
      if (image.dataset.fallbackApplied === '1') return;
      image.dataset.fallbackApplied = '1';
      image.src = PLACEHOLDER_IMAGE;
    });
  }

  function buildProductModalFooterHtml() {
    return `
      <button type="button" class="checkout-button product-modal-add">Add to Cart</button>
      <p class="cart-note">Items go to your cart. Checkout finishes on litfarms.com.</p>`;
  }

  function buildCoaPdfViewerUrl(url) {
    return `https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`;
  }

  // Keeps the product image vertically centered in the visible popup body on
  // desktop while the details column scrolls.
  function syncProductModalMedia() {
    const modal = $('#product-modal');
    if (!modal || !modal.classList.contains('open')) return;
    const body = $('#product-modal-body');
    const inner = $('.product-modal-media-inner', modal);
    if (!body || !inner) return;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 680px)').matches) {
      inner.style.top = '';
      return;
    }
    const padTop = parseFloat(getComputedStyle(body).paddingTop) || 0;
    const offset = Math.max(0, Math.round((body.clientHeight - inner.offsetHeight) / 2 - padTop));
    inner.style.top = `${offset}px`;
  }

  function setProductModalContent(title, bodyHtml) {
    const modal = $('#product-modal');
    const body = $('#product-modal-body');
    const footer = $('#product-modal-footer');
    if (!modal || !body || !footer) return null;
    const titleEl = $('#product-modal-title');
    if (titleEl) titleEl.textContent = title;
    body.classList.remove('has-product-tabs');
    body.innerHTML = bodyHtml;
    footer.innerHTML = buildProductModalFooterHtml();
    body.scrollTop = 0;
    return { modal, body, footer };
  }

  let coaLoadSeq = 0;

  function weightInGrams(weight) {
    const match = /(\d+(?:\.\d+)?)\s*g/i.exec(String(weight || ''));
    return match ? parseFloat(match[1]) : null;
  }

  function formatCoaPercent(raw) {
    const text = String(raw ?? '').replace(/\s+/g, '');
    if (!text) return '—';
    if (/^nd$/i.test(text)) return 'Not detected';
    return /%$/.test(text) ? text : `${text}%`;
  }

  function buildCoaAxis(maxValue) {
    const safeMax = Math.max(Number(maxValue) || 0, 0.0001);
    const rawStep = safeMax / 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const multiplier = [1, 2, 2.5, 5, 10].find(candidate => candidate * magnitude >= rawStep - 1e-12) || 10;
    const step = multiplier * magnitude;
    let axisMax = Math.ceil(safeMax / step - 1e-9) * step;
    if (axisMax <= safeMax) axisMax += step;
    const ticks = [];
    const count = Math.round(axisMax / step);
    for (let i = 0; i <= count; i += 1) ticks.push(Number((i * step).toFixed(6)));
    return { axisMax, ticks };
  }

  function formatCoaTick(value) {
    return `${Number(Number(value).toFixed(4))}%`;
  }

  function buildCoaChartHtml(data) {
    const items = data.cannabinoids || [];
    if (!items.length) return '';
    const hasAnyValue = items.some(item => Number(item.weight) > 0);
    const axis = hasAnyValue ? buildCoaAxis(items[0].weight) : { axisMax: 1, ticks: [0, 0.25, 0.5, 0.75, 1] };
    const { axisMax, ticks } = axis;
    const rowsHtml = items.map(item => {
      const hasValue = Number(item.weight) > 0;
      const widthPercent = hasValue ? Math.min(100, Math.max(0.8, (item.weight / axisMax) * 100)) : 0;
      const valueLabel = hasValue ? `${item.weightRaw || item.weight}%` : '0%';
      const mgSuffix = hasValue && item.mgRaw && !/^nd$/i.test(item.mgRaw) ? `, ${item.mgRaw} mg/g` : '';
      const rowTitle = hasValue ? `${item.name}: ${valueLabel}${mgSuffix}` : `${item.name}: not detected (0%)`;
      return `
        <div class="coa-chart-row${hasValue ? '' : ' is-zero'}" title="${escapeHtml(rowTitle)}">
          <span class="coa-chart-name">${escapeHtml(item.name)}</span>
          <span class="coa-chart-track"><span class="coa-chart-bar" style="width:${widthPercent.toFixed(2)}%"></span></span>
          <span class="coa-chart-value">${escapeHtml(valueLabel)}</span>
        </div>`;
    }).join('');
    const ticksHtml = ticks.map((tick, index) => {
      const position = axisMax ? (tick / axisMax) * 100 : 0;
      const edgeClass = index === 0 ? ' is-first' : (index === ticks.length - 1 ? ' is-last' : '');
      return `<span class="coa-axis-tick${edgeClass}" style="left:${position.toFixed(2)}%">${escapeHtml(formatCoaTick(tick))}</span>`;
    }).join('');
    const ariaLabel = `Cannabinoid weight percentages: ${items.map(item => `${item.name} ${Number(item.weight) > 0 ? `${item.weightRaw || item.weight}%` : '0%'}`).join(', ')}`;
    return `
      <div class="coa-chart" role="img" aria-label="${escapeHtml(ariaLabel)}">
        ${rowsHtml}
        <div class="coa-chart-axis" aria-hidden="true">
          <span></span>
          <div class="coa-axis-scale">${ticksHtml}</div>
          <span></span>
        </div>
      </div>`;
  }

  function loadCoaPanel(panel, coaUrl, onData, onError) {
    if (!panel) return;
    const token = ++coaLoadSeq;
    const statusEl = $('[data-coa-status]', panel);
    const contentEl = $('[data-coa-content]', panel);
    const reader = window.LitFarmsCoa;
    panel.classList.remove('is-ready', 'is-error');
    if (statusEl) statusEl.textContent = 'Loading…';
    if (contentEl) {
      contentEl.innerHTML = '<div class="coa-loading" role="status"><span class="coa-spinner" aria-hidden="true"></span><span>Reading certificate of analysis…</span></div>';
    }
    const request = reader && coaUrl ? reader.load(coaUrl) : Promise.reject(new Error('COA reader unavailable'));
    request.then(data => {
      if (token !== coaLoadSeq || !document.contains(panel)) return;
      const items = (data && data.cannabinoids) || [];
      panel.classList.add('is-ready');
      const detectedCount = items.filter(item => Number(item.weight) > 0).length;
      if (statusEl) {
        statusEl.textContent = items.length
          ? `${data.lab || 'Lab'} · ${detectedCount}/${items.length} detected${data.batch ? ` · Batch ${data.batch}` : ''}`
          : 'No results';
      }
      if (contentEl) {
        contentEl.innerHTML = items.length
          ? buildCoaChartHtml(data)
          : '<p class="coa-panel-message">No cannabinoids were detected on this certificate.</p>';
      }
      syncProductModalMedia();
      if (onData) onData(data);
    }).catch(error => {
      if (token !== coaLoadSeq || !document.contains(panel)) return;
      panel.classList.add('is-error');
      if (statusEl) statusEl.textContent = 'Unavailable';
      if (contentEl) {
        contentEl.innerHTML = '<p class="coa-panel-message">COA values are not available for this product.</p>' +
          (reader && coaUrl ? '<button type="button" class="coa-retry" data-coa-retry>Try again</button>' : '');
        const retry = $('[data-coa-retry]', contentEl);
        if (retry) retry.addEventListener('click', () => {
          if (reader.clearCache) reader.clearCache(coaUrl);
          loadCoaPanel(panel, coaUrl, onData, onError);
        });
      }
      syncProductModalMedia();
      if (onError) onError(error);
    });
  }

  /* ------------------------------------------------------------------------
     Product history and target price alerts (Flower page)

     The GitHub job in .github/workflows/price-history.yml checks LitFarms once an
     hour and writes product-history.json on the lit-tracker-history branch.
     That branch holds product-history.json and an optional README.md. The
     workflow keeps the README when it saves the history. The history file holds
     the flower price and stock history for the popup charts, the change updates
     for notifications, and the UTC minutes when the pages refresh. Target prices
     and Ntfy settings stay in this browser only.
     ------------------------------------------------------------------------ */

  const PRODUCT_HISTORY_BRANCH = 'lit-tracker-history';
  const PRODUCT_HISTORY_FILE = 'product-history.json';
  const PRODUCT_HISTORY_REPO = { owner: 'SyntaxShrapnel', repo: 'litfarms-tracker' };
  const PRODUCT_HISTORY_TIMEOUT_MS = 20000;
  const PRODUCT_HISTORY_MAX_TEXT = 20 * 1024 * 1024;
  const PRODUCT_HISTORY_MAX_PRODUCTS = 5000;
  const PRODUCT_HISTORY_MAX_LINES = 50000;
  const PRODUCT_HISTORY_MAX_POINTS = 20000;
  const PRODUCT_HISTORY_MAX_UPDATES = 500;
  const PRODUCT_HISTORY_MAX_UPDATE_ITEMS = 500;
  const PRODUCT_HISTORY_MAX_UPDATE_VARIANTS = 200;
  const PRODUCT_HISTORY_MAX_TITLE = 300;
  const PRODUCT_HISTORY_MAX_LABEL = 200;
  const PRICE_HISTORY_HOUR_MS = 60 * 60 * 1000;
  const PRICE_HISTORY_DAY_MS = 24 * PRICE_HISTORY_HOUR_MS;
  // The workflow is scheduled to check LitFarms at :07 UTC each hour, with retry slots at
  // :17 and :27 UTC if no check has succeeded yet, and the pages refresh at :39 UTC.
  // GitHub can start scheduled runs late or skip them, so the check time is best-effort.
  // The file sets its own list in refreshMinutes; this is the fallback when no file is there yet.
  const DEFAULT_REFRESH_MINUTES = [39];
  const PRICE_HISTORY_RANGES = [
    { days: 30, label: '30D' },
    { days: 90, label: '90D' },
    { days: 365, label: '1Y' }
  ];
  const PRICE_HISTORY_DEFAULT_RANGE_DAYS = 90;
  const PRICE_TARGETS_KEY = 'litFarmsPriceTargetsV1';
  const NTFY_WATCHES_KEY = 'litFarmsNtfyWatchesV1';
  const MAX_PRICE_TARGET_CENTS = 100000 * 100;
  const PRODUCT_DETAIL_TABS = [
    { id: 'description', label: 'Description' },
    { id: 'coa', label: 'COA' },
    { id: 'price', label: 'Price History' },
    { id: 'stock', label: 'Stock History' },
    { id: 'ntfy', label: 'Ntfy Settings' }
  ];
  const HANDLE_KEY_PATTERN = /^[a-z0-9][a-z0-9-]*$/i;
  // Merchandise handles can carry symbols such as ™. Rendering escapes them, so only
  // whitespace, URL separators, and HTML-sensitive characters are excluded.
  const MERCH_HANDLE_KEY_PATTERN = /^[^\s/\\?#"'<>&]{1,120}$/;
  const HISTORY_LINE_KEY_PATTERN = new RegExp(
    `^(${TIERS.map(tier => tier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\|` +
    `(${WEIGHTS.map(weight => weight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`
  );

  // Forks on GitHub Pages resolve their own owner and repository from the page address.
  function getProductHistoryUrl() {
    const host = String(window.location.hostname || '');
    const pagesOwner = /^([a-z0-9-]+)\.github\.io$/i.exec(host);
    const firstPath = String(window.location.pathname || '').split('/').filter(Boolean)[0] || '';
    const owner = pagesOwner ? pagesOwner[1] : PRODUCT_HISTORY_REPO.owner;
    let repo = PRODUCT_HISTORY_REPO.repo;
    if (pagesOwner) repo = firstPath || `${pagesOwner[1]}.github.io`;
    return `https://raw.githubusercontent.com/${owner}/${repo}/${PRODUCT_HISTORY_BRANCH}/${PRODUCT_HISTORY_FILE}`;
  }

  const productHistoryStore = {
    status: 'idle', // idle | loading | ready | empty | error
    data: null,
    fetchedAt: 0,
    failed: false,
    promise: null
  };

  // The UTC minute list when the pages refresh. It comes from the history file so every
  // open page counts down to the same times; DEFAULT_REFRESH_MINUTES is the fallback.
  function getRefreshMinutes() {
    const data = productHistoryStore.data;
    return data && Array.isArray(data.refreshMinutes) && data.refreshMinutes.length
      ? data.refreshMinutes
      : DEFAULT_REFRESH_MINUTES;
  }

  // Most recent UTC refresh time at or before now.
  function refreshSlotBefore(nowMs) {
    const date = new Date(nowMs);
    const hourStart = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours());
    const minutes = getRefreshMinutes();
    let latest = 0;
    minutes.forEach(minute => {
      const slot = hourStart + minute * 60 * 1000;
      if (slot <= nowMs) latest = slot;
    });
    if (latest) return latest;
    return hourStart - 60 * 60 * 1000 + minutes[minutes.length - 1] * 60 * 1000;
  }

  // Next UTC refresh time after now.
  function nextRefreshSlot(nowMs) {
    const date = new Date(nowMs);
    const hourStart = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours());
    const minutes = getRefreshMinutes();
    for (const minute of minutes) {
      const slot = hourStart + minute * 60 * 1000;
      if (slot > nowMs) return slot;
    }
    return hourStart + 60 * 60 * 1000 + minutes[0] * 60 * 1000;
  }

  function isHistoryCacheFresh() {
    if (!productHistoryStore.fetchedAt) return false;
    return productHistoryStore.fetchedAt >= refreshSlotBefore(Date.now());
  }

  function sanitizeHistoryPoints(list, isStock) {
    if (!Array.isArray(list)) return [];
    const points = [];
    let lastHour = -1;
    for (const point of list) {
      if (points.length >= PRODUCT_HISTORY_MAX_POINTS) break;
      if (!Array.isArray(point) || point.length < 2) continue;
      const hour = Number(point[0]);
      const value = Number(point[1]);
      if (!Number.isInteger(hour) || hour < 0 || hour < lastHour) continue;
      if (isStock) {
        if (value !== 0 && value !== 1) continue;
      } else if (!Number.isInteger(value) || value <= 0 || value > MAX_PRICE_TARGET_CENTS) {
        continue;
      }
      points.push([hour, value]);
      lastHour = hour;
    }
    return points;
  }

  function sanitizeHistoryTitle(value) {
    if (typeof value !== 'string') return '';
    const text = value.trim();
    return text.length > PRODUCT_HISTORY_MAX_TITLE ? text.slice(0, PRODUCT_HISTORY_MAX_TITLE) : text;
  }

  function sanitizeHistoryLabel(value) {
    if (typeof value !== 'string') return '';
    const text = value.trim();
    return text.length > PRODUCT_HISTORY_MAX_LABEL ? text.slice(0, PRODUCT_HISTORY_MAX_LABEL) : text;
  }

  function validHistoryPrice(value) {
    return Number.isInteger(value) && value > 0 && value <= MAX_PRICE_TARGET_CENTS;
  }

  function sanitizeHistoryOldPrice(value) {
    const price = Number(value);
    return Number.isInteger(price) && price >= 0 && price <= MAX_PRICE_TARGET_CENTS ? price : null;
  }

  function sanitizeFlowerChangeLine(item, withOld) {
    if (!item || typeof item !== 'object') return null;
    if (typeof item.key !== 'string' || !HISTORY_LINE_KEY_PATTERN.test(item.key)) return null;
    const priceCents = Number(item.priceCents);
    if (!validHistoryPrice(priceCents)) return null;
    const line = {
      key: item.key,
      priceCents,
      available: item.available === true,
      baseTier: BASE_TIERS.includes(item.baseTier) ? item.baseTier : ''
    };
    if (withOld) {
      const oldPriceCents = sanitizeHistoryOldPrice(item.oldPriceCents);
      if (oldPriceCents === null) return null;
      line.oldPriceCents = oldPriceCents;
      line.oldAvailable = item.oldAvailable === true;
      line.isNew = item.isNew === true;
      line.isRemoved = item.isRemoved === true;
    }
    return line;
  }

  function sanitizeMerchChangeVariant(item, withOld) {
    if (!item || typeof item !== 'object') return null;
    const label = sanitizeHistoryLabel(item.label);
    if (!label) return null;
    const priceCents = Number(item.priceCents);
    if (!Number.isInteger(priceCents) || priceCents < 0 || priceCents > MAX_PRICE_TARGET_CENTS) return null;
    const id = typeof item.id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(item.id) ? item.id : '';
    const variant = { id, label, priceCents, available: item.available === true };
    if (withOld) {
      if (!id) return null;
      const oldPriceCents = sanitizeHistoryOldPrice(item.oldPriceCents);
      if (oldPriceCents === null) return null;
      variant.oldPriceCents = oldPriceCents;
      variant.oldAvailable = item.oldAvailable === true;
      variant.isNew = item.isNew === true;
      variant.isRemoved = item.isRemoved === true;
    }
    return variant;
  }

  function sanitizeHistoryUpdateItem(kind, listName, item) {
    if (!item || typeof item !== 'object') return null;
    const handle = typeof item.handle === 'string' ? item.handle : '';
    if (kind === 'merch') {
      if (!MERCH_HANDLE_KEY_PATTERN.test(handle)) return null;
    } else if (!HANDLE_KEY_PATTERN.test(handle) || handle.length > 120) {
      return null;
    }
    const title = sanitizeHistoryTitle(item.title) || handle;
    if (kind === 'flower' && listName !== 'changed') {
      if (!Array.isArray(item.lines)) return null;
      const lines = [];
      item.lines.slice(0, PRODUCT_HISTORY_MAX_UPDATE_VARIANTS).forEach(line => {
        const clean = sanitizeFlowerChangeLine(line, false);
        if (clean) lines.push(clean);
      });
      return lines.length ? { handle, title, lines } : null;
    }
    if (kind === 'flower') {
      if (!Array.isArray(item.variants)) return null;
      const variants = [];
      item.variants.slice(0, PRODUCT_HISTORY_MAX_UPDATE_VARIANTS).forEach(variant => {
        const clean = sanitizeFlowerChangeLine(variant, true);
        if (clean) variants.push(clean);
      });
      return variants.length ? { handle, title, variants } : null;
    }
    if (listName === 'removed') return { handle, title };
    if (!Array.isArray(item.variants)) return null;
    const withOld = listName === 'changed';
    const variants = [];
    item.variants.slice(0, PRODUCT_HISTORY_MAX_UPDATE_VARIANTS).forEach(variant => {
      const clean = sanitizeMerchChangeVariant(variant, withOld);
      if (clean) variants.push(clean);
    });
    return variants.length ? { handle, title, variants } : null;
  }

  // Keeps only known fields, numbers, handles, and line keys from the change updates, so
  // the notification panel can treat everything in them as plain data.
  function sanitizeHistoryUpdates(rawUpdates) {
    if (!Array.isArray(rawUpdates)) return [];
    const updates = [];
    rawUpdates.slice(0, PRODUCT_HISTORY_MAX_UPDATES).forEach(raw => {
      if (!raw || typeof raw !== 'object') return;
      const id = Number(raw.id);
      const atMs = Date.parse(raw.at);
      const kind = raw.kind === 'flower' ? 'flower' : raw.kind === 'merch' ? 'merch' : '';
      if (!Number.isInteger(id) || id <= 0 || !kind || !Number.isFinite(atMs)) return;
      const update = { id, atMs, kind, added: [], changed: [], removed: [] };
      ['added', 'changed', 'removed'].forEach(listName => {
        const list = Array.isArray(raw[listName]) ? raw[listName].slice(0, PRODUCT_HISTORY_MAX_UPDATE_ITEMS) : [];
        list.forEach(item => {
          const clean = sanitizeHistoryUpdateItem(kind, listName, item);
          if (clean) update[listName].push(clean);
        });
      });
      if (update.added.length || update.changed.length || update.removed.length) updates.push(update);
    });
    return updates;
  }

  function sanitizeRefreshMinutes(value) {
    if (!Array.isArray(value)) return DEFAULT_REFRESH_MINUTES.slice();
    const minutes = [...new Set(value.filter(minute => Number.isInteger(minute) && minute >= 0 && minute <= 59))];
    minutes.sort((a, b) => a - b);
    return minutes.length ? minutes.slice(0, 8) : DEFAULT_REFRESH_MINUTES.slice();
  }

  // Keeps only numbers, known flower line keys, and known update fields from the history
  // file, so the chart and notifications can treat everything in it as plain data.
  function sanitizeProductHistory(raw) {
    if (!raw || typeof raw !== 'object' || (raw.v !== 1 && raw.v !== 2)) return null;
    const startMs = Date.parse(raw.start);
    if (!Number.isFinite(startMs)) return null;
    if (!raw.products || typeof raw.products !== 'object' || Array.isArray(raw.products)) return null;
    const updatedMs = Date.parse(raw.updated);
    const products = Object.create(null);
    let productCount = 0;
    let lineCount = 0;
    Object.keys(raw.products).forEach(handle => {
      if (productCount >= PRODUCT_HISTORY_MAX_PRODUCTS || lineCount >= PRODUCT_HISTORY_MAX_LINES) return;
      if (!HANDLE_KEY_PATTERN.test(handle) || handle.length > 120) return;
      const sourceLines = raw.products[handle];
      if (!sourceLines || typeof sourceLines !== 'object' || Array.isArray(sourceLines)) return;
      const lines = Object.create(null);
      Object.keys(sourceLines).forEach(key => {
        if (lineCount >= PRODUCT_HISTORY_MAX_LINES) return;
        if (!HISTORY_LINE_KEY_PATTERN.test(key)) return;
        const entry = sourceLines[key];
        if (!entry || typeof entry !== 'object') return;
        const points = sanitizeHistoryPoints(entry.p, false);
        if (!points.length) return;
        lines[key] = { p: points, s: sanitizeHistoryPoints(entry.s, true) };
        lineCount += 1;
      });
      products[handle] = lines;
      productCount += 1;
    });
    const base = {
      startMs,
      updatedMs: Number.isFinite(updatedMs) ? updatedMs : startMs,
      products
    };
    if (raw.v === 1) {
      return { ...base, changeId: 0, refreshMinutes: DEFAULT_REFRESH_MINUTES.slice(), updates: [] };
    }
    const changeId = Number(raw.changeId);
    return {
      ...base,
      changeId: Number.isInteger(changeId) && changeId >= 0 ? changeId : 0,
      refreshMinutes: sanitizeRefreshMinutes(raw.refreshMinutes),
      updates: sanitizeHistoryUpdates(raw.updates)
    };
  }

  // Loads product-history.json. The cached copy stays fresh until the next shared refresh
  // time; force = true fetches the file again at once. The query text keeps the GitHub
  // raw cache (up to 5 minutes) from serving an older copy.
  function loadProductHistory(force = false) {
    if (!force && (productHistoryStore.status === 'ready' || productHistoryStore.status === 'empty') &&
        isHistoryCacheFresh()) {
      return Promise.resolve(productHistoryStore.data);
    }
    if (productHistoryStore.promise) return productHistoryStore.promise;
    if (!productHistoryStore.data && productHistoryStore.status !== 'error') productHistoryStore.status = 'loading';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PRODUCT_HISTORY_TIMEOUT_MS);
    const url = `${getProductHistoryUrl()}?t=${Date.now()}`;
    productHistoryStore.promise = fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store'
    }).then(response => {
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`Product history request failed (${response.status})`);
      return response.text();
    }).then(text => {
      productHistoryStore.failed = false;
      if (text === null) {
        productHistoryStore.data = null;
        productHistoryStore.status = 'empty';
        productHistoryStore.fetchedAt = Date.now();
        return null;
      }
      if (text.length > PRODUCT_HISTORY_MAX_TEXT) throw new Error('Product history file is too large');
      const data = sanitizeProductHistory(JSON.parse(text));
      if (!data) throw new Error('Product history file has an unknown format');
      productHistoryStore.data = data;
      productHistoryStore.status = 'ready';
      productHistoryStore.fetchedAt = Date.now();
      return data;
    }).catch(error => {
      productHistoryStore.failed = true;
      console.warn('Product history could not be loaded:', error);
      if (productHistoryStore.data) {
        productHistoryStore.status = 'ready';
      } else if (productHistoryStore.status !== 'empty') {
        productHistoryStore.status = 'error';
      }
      return productHistoryStore.data;
    }).finally(() => {
      clearTimeout(timer);
      productHistoryStore.promise = null;
      syncScheduleFromHistory();
    });
    return productHistoryStore.promise;
  }

  /* ---- Target prices (saved in this browser only) ---- */

  // 28G Smalls is a view grouping, not a LitFarms tier. A 28g (Smalls) variant sits in its
  // base tier (Essential, Preferred, or Supreme), and history lines, targets, and watches
  // key it by that base tier. Older files and saved browser data used the "28G Smalls"
  // tier for every 28g (Smalls) variant; those entries stay readable as a fallback.
  function historySizeFor(tier, weight, baseTier) {
    if (weight !== SMALLS_WEIGHT) return { tier, weight };
    if (BASE_TIERS.includes(baseTier)) return { tier: baseTier, weight };
    if (BASE_TIERS.includes(tier)) return { tier, weight };
    return { tier: SMALLS_TIER, weight };
  }

  function isLegacySmallsSize(tier, weight) {
    return weight === SMALLS_WEIGHT && tier === SMALLS_TIER;
  }

  // Older "28G Smalls" targets, watches, alerts, and history lines pointed at the first
  // 28g (Smalls) variant in the product list.
  function legacySmallsBaseTierFor(product) {
    const first = processFlowerVariants(product, { splitSmalls: true })
      .find(candidate => candidate.correctedWeight === SMALLS_WEIGHT);
    return first ? first.baseTier : null;
  }

  function readPriceTargets() {
    let raw;
    try {
      raw = JSON.parse(localStorage.getItem(PRICE_TARGETS_KEY) || '[]');
    } catch {
      return [];
    }
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const targets = [];
    raw.forEach(item => {
      if (!item || typeof item !== 'object') return;
      const handle = String(item.handle || '');
      const rawTier = String(item.tier || '');
      const weight = String(item.weight || '');
      const target = Number(item.target);
      if (!HANDLE_KEY_PATTERN.test(handle) || !TIERS.includes(rawTier) || !WEIGHTS.includes(weight)) return;
      if (!Number.isInteger(target) || target <= 0 || target > MAX_PRICE_TARGET_CENTS) return;
      const key = `${handle}|${rawTier}|${weight}`;
      if (seen.has(key)) return;
      seen.add(key);
      targets.push({ handle, tier: rawTier, weight, target, armed: item.armed !== false });
    });
    return targets;
  }

  function writePriceTargets(targets) {
    try {
      localStorage.setItem(PRICE_TARGETS_KEY, JSON.stringify(targets));
      return true;
    } catch (error) {
      console.warn('Unable to save price targets:', error);
      showToast('The target price could not be saved.');
      return false;
    }
  }

  // `legacy` is an older "28G Smalls" entry that this save replaces: the target moves to
  // the base tier it now uses.
  function updatePriceTarget(handle, tier, weight, updater, legacy = null) {
    const targets = readPriceTargets();
    let index = targets.findIndex(item => item.handle === handle && item.tier === tier && item.weight === weight);
    if (index < 0 && legacy) {
      index = targets.findIndex(item => item.handle === handle && item.tier === legacy.tier && item.weight === legacy.weight);
    }
    const next = updater(index >= 0 ? targets[index] : null);
    let stored = null;
    if (next) {
      stored = { ...next, handle, tier, weight };
      if (index >= 0) targets[index] = stored;
      else targets.push(stored);
    } else if (index >= 0) {
      targets.splice(index, 1);
    }
    writePriceTargets(targets);
    return stored;
  }

  // Flips armed to false in storage before a Ntfy send, so two checks cannot send the same alert.
  function claimPriceTargetAlert(handle, tier, weight, targetCents) {
    const targets = readPriceTargets();
    const index = targets.findIndex(item => item.handle === handle && item.tier === tier && item.weight === weight);
    if (index < 0) return false;
    const current = targets[index];
    if (!current.armed || current.target !== targetCents) return false;
    targets[index] = { ...current, armed: false };
    return writePriceTargets(targets);
  }

  // Puts the alert back after a failed send so the next check can try again.
  function releasePriceTargetAlert(handle, tier, weight, targetCents) {
    const targets = readPriceTargets();
    const index = targets.findIndex(item => item.handle === handle && item.tier === tier && item.weight === weight);
    if (index < 0) return;
    const current = targets[index];
    if (current.armed || current.target !== targetCents) return;
    targets[index] = { ...current, armed: true };
    writePriceTargets(targets);
  }

  /* ---- Per-size Ntfy alerts (back in stock and price drop), saved in this browser only ---- */

  function readNtfyWatches() {
    let raw;
    try {
      raw = JSON.parse(localStorage.getItem(NTFY_WATCHES_KEY) || '[]');
    } catch {
      return [];
    }
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const watches = [];
    raw.forEach(item => {
      if (!item || typeof item !== 'object') return;
      const handle = String(item.handle || '');
      const rawTier = String(item.tier || '');
      const weight = String(item.weight || '');
      if (!HANDLE_KEY_PATTERN.test(handle) || !TIERS.includes(rawTier) || !WEIGHTS.includes(weight)) return;
      const backInStock = item.backInStock === true;
      const priceDrop = item.priceDrop === true;
      if (!backInStock && !priceDrop) return;
      const lastAvailable = item.lastAvailable === true ? true : item.lastAvailable === false ? false : null;
      const lastPrice = Number.isInteger(item.lastPrice) && item.lastPrice > 0 && item.lastPrice <= MAX_PRICE_TARGET_CENTS
        ? item.lastPrice
        : null;
      const key = `${handle}|${rawTier}|${weight}`;
      if (seen.has(key)) return;
      seen.add(key);
      watches.push({ handle, tier: rawTier, weight, backInStock, priceDrop, lastAvailable, lastPrice });
    });
    return watches;
  }

  function writeNtfyWatches(watches) {
    try {
      localStorage.setItem(NTFY_WATCHES_KEY, JSON.stringify(watches));
      return true;
    } catch (error) {
      console.warn('Unable to save Ntfy size alerts:', error);
      showToast('The Ntfy alert settings could not be saved.');
      return false;
    }
  }

  // `legacy` is an older "28G Smalls" entry that this save replaces: the watch moves to
  // the base tier it now uses.
  function updateNtfyWatch(handle, tier, weight, updater, legacy = null) {
    const watches = readNtfyWatches();
    let index = watches.findIndex(item => item.handle === handle && item.tier === tier && item.weight === weight);
    if (index < 0 && legacy) {
      index = watches.findIndex(item => item.handle === handle && item.tier === legacy.tier && item.weight === legacy.weight);
    }
    const next = updater(index >= 0 ? watches[index] : null);
    let stored = null;
    if (next && (next.backInStock || next.priceDrop)) {
      stored = {
        handle,
        tier,
        weight,
        backInStock: next.backInStock === true,
        priceDrop: next.priceDrop === true,
        lastAvailable: next.lastAvailable === true ? true : next.lastAvailable === false ? false : null,
        lastPrice: Number.isInteger(next.lastPrice) && next.lastPrice > 0 ? next.lastPrice : null
      };
      if (index >= 0) watches[index] = stored;
      else watches.push(stored);
    } else if (index >= 0) {
      watches.splice(index, 1);
    }
    writeNtfyWatches(watches);
    return stored;
  }

  // A Ntfy email alert needs a real address; empty text or plain words do not count as setup.
  function isValidNtfyEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
  }

  // Returns a config with only the Ntfy channels that are fully set up, or null when none are.
  // App alerts turn on when a topic is set; email alerts turn on when a valid email is set.
  function buildTargetNotificationConfig(settings = currentSettings) {
    const appReady = !!String(settings.ntfyTopic || '').trim();
    const emailReady = isValidNtfyEmail(settings.ntfyEmail);
    if (!appReady && !emailReady) return null;
    return {
      ntfyAppEnabled: appReady,
      ntfyEmailEnabled: emailReady,
      ntfyTopic: appReady ? String(settings.ntfyTopic).trim() : '',
      ntfyServer: String(settings.ntfyServer || DEFAULT_SETTINGS.ntfyServer).trim() || DEFAULT_SETTINGS.ntfyServer,
      ntfyEmail: emailReady ? String(settings.ntfyEmail).trim() : ''
    };
  }

  // Short size text for messages. The 28G Smalls tier already names the weight.
  function formatTargetSizeLabel(tier, weight) {
    if (tier === '28G Smalls' || !weight) return tier;
    return `${tier} ${formatWeight(weight)}`;
  }

  async function sendPriceTargetAlert(product, variant, item) {
    const config = buildTargetNotificationConfig();
    if (!config) throw new Error('No Ntfy alert channel is set up');
    const title = cleanProductTitle(product);
    const message = [
      '🎯 TARGET PRICE HIT 🎯',
      '',
      `🌿 ${title}`,
      `   • ${formatTargetSizeLabel(item.tier, item.weight)}`,
      `     Target: ${formatPrice(item.target / 100)}`,
      `     Now: ${formatPrice(variant.priceNumber)} (${variant.available ? 'In Stock' : 'Out of Stock'})`,
      '',
      `🔗 ${buildProductUrl(product, variant.id)}`,
      '',
      `🕒 Updated: ${new Date().toLocaleString()}`
    ].join('\n');
    return sendNotification(config, 'LitFarms Target Price', message, 4);
  }

  async function sendNtfyWatchAlert(kind, product, variant, size, previousPriceCents) {
    const config = buildTargetNotificationConfig();
    if (!config) throw new Error('No Ntfy alert channel is set up');
    const title = cleanProductTitle(product);
    const sizeLabel = formatTargetSizeLabel(size.tier, size.weight);
    const lines = kind === 'backInStock'
      ? ['🔔 BACK IN STOCK 🔔', '', `🌿 ${title}`, `   • ${sizeLabel}`, `     Now: ${formatPrice(variant.priceNumber)} (In Stock)`]
      : ['📉 PRICE DROP 📉', '', `🌿 ${title}`, `   • ${sizeLabel}`, `     Was: ${formatPrice((previousPriceCents || 0) / 100)}`, `     Now: ${formatPrice(variant.priceNumber)} (${variant.available ? 'In Stock' : 'Out of Stock'})`];
    const message = [...lines, '', `🔗 ${buildProductUrl(product, variant.id)}`, '', `🕒 Updated: ${new Date().toLocaleString()}`].join('\n');
    return sendNotification(config, kind === 'backInStock' ? 'LitFarms Back in Stock' : 'LitFarms Price Drop', message, kind === 'backInStock' ? 4 : 3);
  }

  // Finds the live variant for a saved size. Base tiers match the variant's own tier, so
  // 28g (Smalls) under Supreme stays apart from 28g (Smalls) under Essential. A legacy
  // "28G Smalls" entry matches the first 28g (Smalls) variant, as older versions did.
  function findAlertVariant(product, tier, weight) {
    const variants = processFlowerVariants(product, { splitSmalls: true });
    if (isLegacySmallsSize(tier, weight)) {
      return variants.find(candidate => candidate.correctedWeight === SMALLS_WEIGHT) || null;
    }
    return variants.find(candidate => candidate.baseTier === tier && candidate.correctedWeight === weight) || null;
  }

  // A target alerts once when the variant is in stock at or below the target, goes quiet,
  // and arms again after the price rises above the target or the target is changed.
  async function evaluatePriceTargetsOnce(products) {
    const targets = readPriceTargets();
    if (!targets.length) return;
    for (const item of targets) {
      const product = products.find(candidate => candidate.handle === item.handle);
      if (!product) continue;
      const size = { tier: item.tier, weight: item.weight };
      const variant = findAlertVariant(product, item.tier, item.weight);
      if (!variant || !variant.hasPrice) continue;
      const priceCents = Math.round(variant.priceNumber * 100);
      if (priceCents > item.target) {
        if (!item.armed) {
          updatePriceTarget(item.handle, size.tier, size.weight, current => (current ? { ...current, armed: true } : null));
        }
        continue;
      }
      if (!item.armed || !variant.available) continue;
      const config = buildTargetNotificationConfig();
      if (!config) continue;
      // Claim the alert first so an overlapping check cannot send it a second time.
      if (!claimPriceTargetAlert(item.handle, size.tier, size.weight, item.target)) continue;
      try {
        await sendPriceTargetAlert(product, variant, { ...item, tier: size.tier, weight: size.weight });
      } catch (error) {
        console.warn('Target price alert failed:', error);
        releasePriceTargetAlert(item.handle, size.tier, size.weight, item.target);
        continue;
      }
      showToast(`${cleanProductTitle(product)} (${formatTargetSizeLabel(size.tier, size.weight)}) is ${formatPrice(variant.priceNumber)}, at or below your ${formatPrice(item.target / 100)} target.`);
    }
  }

  // Back-in-stock and price-drop watches compare fresh flower data with the last saved
  // state for each size. The saved state moves first, so an alert goes out at most once.
  async function evaluateNtfyWatchesOnce(products) {
    const watches = readNtfyWatches();
    if (!watches.length) return;
    if (!buildTargetNotificationConfig()) return; // Keep the saved state until a channel is set up.
    for (const watch of watches) {
      const product = products.find(candidate => candidate.handle === watch.handle);
      if (!product) continue;
      const size = { tier: watch.tier, weight: watch.weight };
      const variant = findAlertVariant(product, watch.tier, watch.weight);
      if (!variant || !variant.hasPrice) continue;
      const priceCents = Math.round(variant.priceNumber * 100);
      const available = variant.available === true;
      const sizeLabel = formatTargetSizeLabel(size.tier, size.weight);
      // The baseline moves only after an alert sends. A failed send keeps the old
      // baseline, so the next check tries again instead of losing the alert.
      let nextAvailable = available;
      let nextPrice = priceCents;
      if (watch.backInStock && available && watch.lastAvailable === false) {
        try {
          await sendNtfyWatchAlert('backInStock', product, variant, size, null);
          showToast(`${cleanProductTitle(product)} (${sizeLabel}) is back in stock.`);
        } catch (error) {
          console.warn('Back-in-stock alert failed:', error);
          nextAvailable = watch.lastAvailable;
        }
      }
      if (watch.priceDrop && watch.lastPrice !== null && priceCents < watch.lastPrice) {
        try {
          await sendNtfyWatchAlert('priceDrop', product, variant, size, watch.lastPrice);
          showToast(`${cleanProductTitle(product)} (${sizeLabel}) dropped to ${formatPrice(variant.priceNumber)}.`);
        } catch (error) {
          console.warn('Price drop alert failed:', error);
          nextPrice = watch.lastPrice;
        }
      }
      if (nextAvailable !== watch.lastAvailable || nextPrice !== watch.lastPrice) {
        updateNtfyWatch(watch.handle, size.tier, size.weight, current =>
          (current ? { ...current, lastAvailable: nextAvailable, lastPrice: nextPrice } : current));
      }
    }
  }

  // Runs every product alert check in this browser only, one run at a time.
  let productAlertRun = null;
  let productAlertRerun = false;

  function evaluateProductAlerts(products) {
    if (PAGE !== 'flower' || !Array.isArray(products) || !products.length) return Promise.resolve();
    if (productAlertRun) {
      // Another check is running. Run once more with the newest data when it finishes.
      productAlertRerun = true;
      return productAlertRun;
    }
    productAlertRun = (async () => {
      await evaluatePriceTargetsOnce(products);
      await evaluateNtfyWatchesOnce(products);
    })().finally(() => {
      productAlertRun = null;
      if (productAlertRerun) {
        productAlertRerun = false;
        runPriceTargetCheck();
      }
    });
    return productAlertRun;
  }

  function runPriceTargetCheck() {
    if (PAGE !== 'flower') return;
    evaluateProductAlerts(state.products).catch(error => console.warn('Product alert check failed:', error));
  }

  /* ---- Chart model and drawing ---- */

  // Looks up the history line for the selected variant. A 28g (Smalls) variant uses its
  // base tier's line. An older file without that line falls back to the pooled "28G Smalls"
  // line only for the base tier that line tracked (the first smalls variant), until the
  // next check moves it; other smalls tiers do not borrow that pooled line.
  function getPriceHistoryLine(history, handle, tier, weight, baseTier, legacyBaseTier) {
    if (!history || !history.products) return null;
    const product = history.products[handle];
    if (!product) return null;
    const size = historySizeFor(tier, weight, baseTier);
    const keys = [`${size.tier}|${size.weight}`];
    if (size.weight === SMALLS_WEIGHT && size.tier !== SMALLS_TIER &&
        legacyBaseTier && size.tier === legacyBaseTier) {
      keys.push(`${SMALLS_TIER}|${SMALLS_WEIGHT}`);
    }
    for (const key of keys) {
      const line = product[key];
      if (line && line.p.length) return line;
    }
    return null;
  }

  function formatChartAxisDate(ms, spanMs) {
    const date = new Date(ms);
    const options = spanMs > 200 * PRICE_HISTORY_DAY_MS
      ? { month: 'short', year: 'numeric' }
      : { month: 'short', day: 'numeric' };
    try { return date.toLocaleString('en-US', options); } catch { return date.toLocaleDateString(); }
  }

  function formatHistoryDate(ms) {
    const date = new Date(ms);
    const options = date.getFullYear() === new Date().getFullYear()
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', year: 'numeric' };
    try { return date.toLocaleString('en-US', options); } catch { return date.toLocaleDateString(); }
  }

  function formatChartTooltipDate(ms) {
    try {
      return new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    } catch { return new Date(ms).toLocaleString(); }
  }

  function formatHistoryUpdated(ms) {
    const date = new Date(ms);
    const options = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' };
    if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric';
    try { return date.toLocaleString([], options); } catch { return date.toLocaleString(); }
  }

  function formatAxisPrice(cents) {
    const value = cents / 100;
    return Number.isInteger(value) ? `$${value}` : `$${value.toFixed(2)}`;
  }

  function nicePriceStepCents(rawStep) {
    if (!(rawStep > 0)) return 100;
    const power = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const fraction = rawStep / power;
    const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
    return Math.max(100, Math.round(nice * power));
  }

  function buildPriceHistoryModel(history, line, options) {
    const nowMs = options.nowMs;
    const rangeDays = options.rangeDays;
    const targetCents = options.targetCents > 0 ? options.targetCents : 0;
    const hourToTime = hour => history.startMs + hour * PRICE_HISTORY_HOUR_MS;
    const rangeStart = Math.max(nowMs - rangeDays * PRICE_HISTORY_DAY_MS, history.startMs);
    const domainEnd = Math.max(nowMs, rangeStart + PRICE_HISTORY_HOUR_MS);

    const pricePoints = [];
    for (const [hour, price] of line.p) {
      const time = hourToTime(hour);
      if (time <= domainEnd) pricePoints.push({ time, price, hour });
    }
    if (!pricePoints.length) return null;

    let anchorPrice = null;
    const windowPoints = [];
    pricePoints.forEach(point => {
      if (point.time <= rangeStart) anchorPrice = point.price;
      else windowPoints.push(point);
    });
    const points = [];
    if (anchorPrice !== null) points.push({ time: rangeStart, price: anchorPrice });
    windowPoints.forEach(point => points.push(point));
    if (!points.length) return null;

    const stockEvents = [];
    for (const [hour, state] of line.s || []) {
      const time = hourToTime(hour);
      if (time <= domainEnd) stockEvents.push({ time, state });
    }
    let stockAtStart = null;
    const visibleStockEvents = [];
    stockEvents.forEach(event => {
      if (event.time <= rangeStart) stockAtStart = event.state;
      else visibleStockEvents.push(event);
    });
    const stockSegments = [];
    let cursor = rangeStart;
    let state = stockAtStart;
    let known = stockAtStart !== null;
    visibleStockEvents.forEach(event => {
      if (event.time > cursor) stockSegments.push({ from: cursor, to: event.time, state: known ? state : null });
      cursor = event.time;
      state = event.state;
      known = true;
    });
    if (cursor < domainEnd) stockSegments.push({ from: cursor, to: domainEnd, state: known ? state : null });
    const lastStockEvent = stockEvents.length ? stockEvents[stockEvents.length - 1] : null;
    const recentStockEvents = stockEvents.filter(event => event.time >= rangeStart).slice(-4).reverse();
    let trackedMs = 0;
    let outMs = 0;
    stockSegments.forEach(segment => {
      if (segment.state === null) return;
      const duration = Math.max(0, segment.to - segment.from);
      trackedMs += duration;
      if (segment.state === 0) outMs += duration;
    });

    const values = points.map(point => point.price);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const last = points[points.length - 1].price;
    const lowPoint = points.find(point => point.price === low);
    const highPoint = points.find(point => point.price === high);

    return {
      rangeStart,
      domainEnd,
      points,
      stockSegments,
      visibleStockEvents,
      stockChangeCount: visibleStockEvents.length,
      recentStockEvents,
      trackedMs,
      outPercent: trackedMs > 0 ? Math.round((outMs / trackedMs) * 100) : null,
      currentStock: lastStockEvent ? lastStockEvent.state : null,
      stockSince: lastStockEvent ? lastStockEvent.time : null,
      low,
      high,
      last,
      lowTime: lowPoint ? lowPoint.time : null,
      highTime: highPoint ? highPoint.time : null,
      targetCents
    };
  }

  // ---- Smooth chart helpers for the history tabs ----

  function historyChartFrame(width) {
    const W = Math.max(240, Math.round(width || 360));
    const padL = 46;
    const padR = 10;
    const padT = 12;
    const plotW = W - padL - padR;
    const plotH = 110;
    const plotBottom = padT + plotH;
    const labelY = plotBottom + 16;
    return { W, padL, padR, padT, plotW, plotH, plotBottom, labelY, H: labelY + 6 };
  }

  function buildHistoryXLabels(model, frame, span) {
    const midTime = model.rangeStart + span / 2;
    return [
      { time: model.rangeStart, anchor: 'start', x: frame.padL },
      { time: midTime, anchor: 'middle', x: frame.padL + frame.plotW / 2 },
      { time: model.domainEnd, anchor: 'end', x: frame.W - frame.padR }
    ].map(item =>
      `<text class="ph-axis-label" x="${item.x.toFixed(1)}" y="${frame.labelY}" text-anchor="${item.anchor}">${escapeHtml(formatChartAxisDate(item.time, span))}</text>`
    ).join('');
  }

  // Collapses price points into flat runs: { from, to, value }.
  function buildPriceRuns(model) {
    const runs = [];
    model.points.forEach((point, index) => {
      const nextTime = index + 1 < model.points.length ? model.points[index + 1].time : model.domainEnd;
      const last = runs[runs.length - 1];
      if (last && last.value === point.price) {
        last.to = nextTime;
      } else {
        runs.push({ from: point.time, to: nextTime, value: point.price });
      }
    });
    if (runs.length) runs[runs.length - 1].to = model.domainEnd;
    return runs;
  }

  // Stock segments as runs on a 0-100 scale: 100 = in stock, 0 = out of stock.
  function buildStockRuns(model) {
    return model.stockSegments
      .filter(segment => segment.state === 0 || segment.state === 1)
      .map(segment => ({ from: segment.from, to: segment.to, value: segment.state === 1 ? 100 : 0 }));
  }

  // Holds each run's value until just before the next change, then eases into the new
  // value. A smooth curve through these points stays flat between changes and bends
  // around the change time, so it reads as a smooth line without hard steps.
  function buildCurvePoints(runs, rangeStart, domainEnd, span) {
    const points = [];
    const pushPoint = (time, value) => {
      const t = Math.max(rangeStart, Math.min(domainEnd, Math.round(time)));
      const last = points[points.length - 1];
      if (last && t <= last.time) {
        last.value = value;
        return;
      }
      points.push({ time: t, value });
    };
    runs.forEach((run, index) => {
      if (!points.length) pushPoint(run.from, run.value);
      if (index === runs.length - 1) {
        pushPoint(domainEnd, run.value);
        return;
      }
      const next = runs[index + 1];
      const lastTime = points[points.length - 1].time;
      const room = next.from - lastTime;
      const delta = Math.min((next.from - run.from) * 0.3, span * 0.02, room * 0.8);
      if (delta >= 2 && next.from - delta > lastTime) pushPoint(next.from - delta, run.value);
      pushPoint(next.from, next.value);
    });
    return points;
  }

  // Monotone cubic curve (Fritsch-Carlson) written as SVG cubic Beziers through pixel points.
  function buildSmoothPath(pixelPoints) {
    if (!pixelPoints.length) return '';
    const fmt = value => value.toFixed(1);
    if (pixelPoints.length === 1) return `M${fmt(pixelPoints[0].x)} ${fmt(pixelPoints[0].y)}`;
    const n = pixelPoints.length;
    const dx = [];
    const slope = [];
    for (let i = 0; i < n - 1; i += 1) {
      dx[i] = Math.max(0.0001, pixelPoints[i + 1].x - pixelPoints[i].x);
      slope[i] = (pixelPoints[i + 1].y - pixelPoints[i].y) / dx[i];
    }
    const tangent = new Array(n).fill(0);
    if (n === 2) {
      tangent[0] = slope[0];
      tangent[1] = slope[0];
    } else {
      for (let i = 1; i < n - 1; i += 1) {
        if (slope[i - 1] * slope[i] <= 0) {
          tangent[i] = 0;
        } else {
          const w1 = 2 * dx[i] + dx[i - 1];
          const w2 = dx[i] + 2 * dx[i - 1];
          tangent[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
        }
      }
      tangent[0] = slope[0];
      tangent[n - 1] = slope[n - 2];
      // Keep every curve segment between its two end values (no overshoot).
      for (let i = 0; i < n - 1; i += 1) {
        if (slope[i] === 0) {
          tangent[i] = 0;
          tangent[i + 1] = 0;
          continue;
        }
        const alpha = tangent[i] / slope[i];
        const beta = tangent[i + 1] / slope[i];
        const magnitude = Math.hypot(alpha, beta);
        if (magnitude > 3) {
          const scale = 3 / magnitude;
          tangent[i] = scale * alpha * slope[i];
          tangent[i + 1] = scale * beta * slope[i];
        }
      }
    }
    let d = `M${fmt(pixelPoints[0].x)} ${fmt(pixelPoints[0].y)}`;
    for (let i = 0; i < n - 1; i += 1) {
      const c1x = pixelPoints[i].x + dx[i] / 3;
      const c1y = pixelPoints[i].y + tangent[i] * dx[i] / 3;
      const c2x = pixelPoints[i + 1].x - dx[i] / 3;
      const c2y = pixelPoints[i + 1].y - tangent[i + 1] * dx[i] / 3;
      d += ` C${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(pixelPoints[i + 1].x)} ${fmt(pixelPoints[i + 1].y)}`;
    }
    return d;
  }

  function renderPriceHistoryChart(model, width, rangeLabel, sizeLabel = '') {
    const frame = historyChartFrame(width);
    const { W, padL, padR, padT, plotW, plotH, plotBottom, H } = frame;
    const span = Math.max(1, model.domainEnd - model.rangeStart);
    const xOf = time => padL + ((time - model.rangeStart) / span) * plotW;

    const prices = model.points.map(point => point.price);
    let minPrice = Math.min(...prices);
    let maxPrice = Math.max(...prices);
    const priceSpread = Math.max(maxPrice - minPrice, maxPrice * 0.05, 100);
    // A target far outside the price range would squash the price line, so it stays off
    // the axis and its line is pinned to the top or bottom edge of the chart.
    let targetOffAxis = '';
    if (model.targetCents) {
      const margin = priceSpread * 0.35;
      if (model.targetCents >= minPrice - margin && model.targetCents <= maxPrice + margin) {
        minPrice = Math.min(minPrice, model.targetCents);
        maxPrice = Math.max(maxPrice, model.targetCents);
      } else {
        targetOffAxis = model.targetCents < minPrice ? 'below' : 'above';
      }
    }
    const spread = Math.max(maxPrice - minPrice, maxPrice * 0.05, 100);
    minPrice = Math.max(0, minPrice - spread * 0.1);
    maxPrice += spread * 0.1;
    const step = nicePriceStepCents((maxPrice - minPrice) / 3);
    let yMin = Math.floor(minPrice / step) * step;
    if (yMin < 0) yMin = 0;
    const yMax = Math.max(yMin + step, Math.ceil(maxPrice / step) * step);
    const ticks = [];
    for (let value = yMin; value <= yMax + step / 2; value += step) ticks.push(Math.round(value));
    const yOf = price => padT + (1 - (price - yMin) / Math.max(1, yMax - yMin)) * plotH;

    const gridHtml = ticks.map(value => {
      const y = yOf(value);
      return `<line class="ph-grid-line" x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"></line>` +
        `<text class="ph-axis-label" x="${padL - 6}" y="${(y + 3.2).toFixed(1)}" text-anchor="end">${escapeHtml(formatAxisPrice(value))}</text>`;
    }).join('');

    const curve = buildCurvePoints(buildPriceRuns(model), model.rangeStart, model.domainEnd, span);
    const pixel = curve.map(point => ({ x: xOf(point.time), y: yOf(point.value) }));
    const linePath = buildSmoothPath(pixel);
    const first = pixel[0];
    const last = pixel[pixel.length - 1];
    const areaPath = `${linePath} L${last.x.toFixed(1)} ${plotBottom} L${first.x.toFixed(1)} ${plotBottom} Z`;

    let targetHtml = '';
    if (model.targetCents) {
      const targetY = targetOffAxis === 'below' ? plotBottom : targetOffAxis === 'above' ? padT : yOf(model.targetCents);
      const targetLabelY = targetY - padT < 14 ? targetY + 12 : targetY - 5;
      targetHtml =
        `<line class="ph-target-line" x1="${padL}" y1="${targetY.toFixed(1)}" x2="${W - padR}" y2="${targetY.toFixed(1)}"></line>` +
        `<text class="ph-target-label" x="${W - padR - 2}" y="${targetLabelY.toFixed(1)}" text-anchor="end">Target ${escapeHtml(formatPrice(model.targetCents / 100))}</text>`;
    }

    const contextLabel = sizeLabel ? `${sizeLabel}, ${rangeLabel}` : rangeLabel;
    const ariaLabel = `Price history for ${contextLabel}: low ${formatPrice(model.low / 100)}, ` +
      `high ${formatPrice(model.high / 100)}, last ${formatPrice(model.last / 100)}.`;
    const html = `<svg class="history-chart-svg price-chart-svg" role="img" aria-label="${escapeHtml(ariaLabel)}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" focusable="false">` +
      `<defs><linearGradient id="priceAreaRamp" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0%" style="stop-color: var(--accent); stop-opacity: 0.3"></stop>` +
      `<stop offset="100%" style="stop-color: var(--accent); stop-opacity: 0"></stop>` +
      `</linearGradient></defs>` +
      `${gridHtml}` +
      `<path class="ph-area" d="${areaPath}" fill="url(#priceAreaRamp)"></path>` +
      `<path class="ph-line" d="${linePath}"></path>` +
      `${targetHtml}` +
      `<circle class="ph-dot" cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="3.6"></circle>` +
      `<line class="ph-hover-guide" x1="0" y1="${padT}" x2="0" y2="${plotBottom}" hidden></line>` +
      `${buildHistoryXLabels(model, frame, span)}</svg>`;

    return {
      html,
      geometry: { W, padL, padR, plotW, plotH, padT, plotBottom, span }
    };
  }

  function renderStockHistoryChart(model, width, rangeLabel, sizeLabel = '') {
    const frame = historyChartFrame(width);
    const { W, padL, padR, padT, plotW, plotH, plotBottom, H } = frame;
    const span = Math.max(1, model.domainEnd - model.rangeStart);
    const xOf = time => padL + ((time - model.rangeStart) / span) * plotW;
    const yOf = value => padT + (1 - value / 100) * plotH;

    const stockTicks = [{ value: 100, label: '100%' }, { value: 50, label: '50%' }, { value: 0, label: '0%' }];
    const gridHtml = stockTicks.map(tick => {
      const y = yOf(tick.value);
      return `<line class="ph-grid-line" x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}"></line>` +
        `<text class="ph-axis-label" x="${padL - 6}" y="${(y + 3.2).toFixed(1)}" text-anchor="end">${tick.label}</text>`;
    }).join('');

    const bandsHtml = model.stockSegments.filter(segment => segment.state === 0).map(segment => {
      const x1 = xOf(segment.from);
      const x2 = xOf(segment.to);
      return `<rect class="sh-band" x="${x1.toFixed(1)}" y="${padT}" width="${Math.max(1, x2 - x1).toFixed(1)}" height="${plotH}"></rect>`;
    }).join('');

    const curve = buildCurvePoints(buildStockRuns(model), model.rangeStart, model.domainEnd, span);
    const pixel = curve.map(point => ({ x: xOf(point.time), y: yOf(point.value) }));
    if (!pixel.length) return null;
    const linePath = buildSmoothPath(pixel);
    const first = pixel[0];
    const last = pixel[pixel.length - 1];
    const areaPath = `${linePath} L${last.x.toFixed(1)} ${plotBottom} L${first.x.toFixed(1)} ${plotBottom} Z`;

    const dotsHtml = (model.visibleStockEvents || []).map(event => {
      const rawY = yOf(event.state === 1 ? 100 : 0);
      const cy = Math.min(plotBottom - 2.5, Math.max(padT + 2.5, rawY));
      return `<circle class="sh-dot ${event.state === 1 ? 'is-in' : 'is-out'}" cx="${xOf(event.time).toFixed(1)}" cy="${cy.toFixed(1)}" r="2.6"></circle>`;
    }).join('');
    const endDotHtml = model.currentStock === 0 || model.currentStock === 1
      ? `<circle class="sh-end-dot ${model.currentStock === 1 ? 'is-in' : 'is-out'}" cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="3.6"></circle>`
      : '';

    const inPercent = model.outPercent === null ? null : 100 - model.outPercent;
    const stateText = model.currentStock === 1 ? ' Currently in stock.' : model.currentStock === 0 ? ' Currently out of stock.' : '';
    const contextLabel = sizeLabel ? `${sizeLabel}, ${rangeLabel}` : rangeLabel;
    const ariaLabel = `Stock history for ${contextLabel}: in stock ${inPercent === null ? 'for an unknown time' : `${inPercent}% of tracked time`}, ` +
      `${model.stockChangeCount} stock ${model.stockChangeCount === 1 ? 'change' : 'changes'}.${stateText}`;
    const html = `<svg class="history-chart-svg stock-chart-svg" role="img" aria-label="${escapeHtml(ariaLabel)}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" focusable="false">` +
      `<defs><linearGradient id="stockAreaRamp" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0%" style="stop-color: var(--success); stop-opacity: 0.26"></stop>` +
      `<stop offset="100%" style="stop-color: var(--success); stop-opacity: 0"></stop>` +
      `</linearGradient></defs>` +
      `${bandsHtml}${gridHtml}` +
      `<path class="sh-area" d="${areaPath}" fill="url(#stockAreaRamp)"></path>` +
      `<path class="sh-line" d="${linePath}"></path>` +
      `${dotsHtml}${endDotHtml}` +
      `<line class="ph-hover-guide" x1="0" y1="${padT}" x2="0" y2="${plotBottom}" hidden></line>` +
      `${buildHistoryXLabels(model, frame, span)}</svg>`;

    return {
      html,
      geometry: { W, padL, padR, plotW, plotH, padT, plotBottom, span }
    };
  }

  function bindHistoryChartHover(container, chart, model, kind) {
    const svgEl = $('.history-chart-svg', container);
    const tooltip = $('[data-history-tooltip]', container);
    const guide = svgEl ? $('.ph-hover-guide', svgEl) : null;
    if (!svgEl || !tooltip || !guide) return;
    const geometry = chart.geometry;
    const hideTooltip = () => {
      tooltip.hidden = true;
      guide.setAttribute('hidden', '');
    };
    svgEl.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const rect = svgEl.getBoundingClientRect();
      if (!rect.width) return;
      const svgX = ((event.clientX - rect.left) / rect.width) * geometry.W;
      if (svgX < geometry.padL || svgX > geometry.W - geometry.padR) {
        hideTooltip();
        return;
      }
      const hoverTime = model.rangeStart + ((svgX - geometry.padL) / geometry.plotW) * geometry.span;
      let text = '';
      if (kind === 'price') {
        let price = null;
        for (const point of model.points) {
          if (point.time <= hoverTime) price = point.price;
          else break;
        }
        if (price === null) {
          hideTooltip();
          return;
        }
        text = `${formatChartTooltipDate(hoverTime)} · ${formatPrice(price / 100)}`;
      } else {
        const segment = model.stockSegments.find(item =>
          (item.state === 0 || item.state === 1) && hoverTime >= item.from && hoverTime <= item.to);
        if (!segment) {
          hideTooltip();
          return;
        }
        text = `${formatChartTooltipDate(hoverTime)} · ${segment.state === 1 ? 'In stock' : 'Out of stock'}`;
      }
      guide.removeAttribute('hidden');
      guide.setAttribute('x1', svgX.toFixed(1));
      guide.setAttribute('x2', svgX.toFixed(1));
      tooltip.textContent = text;
      tooltip.hidden = false;
      // Tooltip left is set from the plot area (the SVG box), which sits inside the
      // padded chart card, so the horizontal offset is measured against the parent box.
      const host = tooltip.offsetParent || container;
      const hostRect = host.getBoundingClientRect();
      const px = rect.left - hostRect.left + (svgX / geometry.W) * rect.width;
      const half = (tooltip.offsetWidth || 120) / 2;
      const maxLeft = Math.max(half, hostRect.width - half);
      const clamped = Math.min(Math.max(px, half), maxLeft);
      tooltip.style.left = `${clamped.toFixed(1)}px`;
    });
    svgEl.addEventListener('pointerleave', hideTooltip);
  }

  function buildHistoryRangeButtonsHtml(label) {
    return `<div class="price-range-group" role="group" aria-label="${label}">
      ${PRICE_HISTORY_RANGES.map(range =>
        `<button type="button" class="price-range-btn history-range-btn" data-range-days="${range.days}" aria-pressed="false">${range.label}</button>`).join('')}
    </div>`;
  }

  function buildProductTabsHtml({ description, factsHtml }) {
    const coaHtml = description.coaUrl ? `
      <section class="coa-section" aria-label="Cannabinoid profile">
        <div class="coa-section-head">
          <h4 class="tab-block-title">Cannabinoid Profile</h4>
          <a class="coa-pdf-link" href="${escapeHtml(buildCoaPdfViewerUrl(description.coaUrl))}" target="_blank" rel="noopener noreferrer" title="Open the COA PDF in Google's PDF viewer">
            View actual COA PDF
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"></path><path d="M8 7h9v9"></path></svg>
          </a>
        </div>
        <div class="coa-panel">
          <div class="coa-panel-body">
            <p class="coa-panel-status" data-coa-status role="status" aria-live="polite">Loading…</p>
            <div class="coa-panel-content" data-coa-content>
              <div class="coa-loading" role="status"><span class="coa-spinner" aria-hidden="true"></span><span>Reading certificate of analysis…</span></div>
            </div>
          </div>
        </div>
      </section>` : `
      <div class="coa-panel coa-panel--empty">
        <div class="coa-panel-body">
          <p class="coa-panel-message">No COA is linked for this product.</p>
        </div>
      </div>`;

    return `
      <div class="product-modal-tabs">
        <div class="product-tab-bar" role="tablist" aria-label="Product details sections">
          ${PRODUCT_DETAIL_TABS.map(tab =>
            `<button type="button" class="product-tab" id="product-tab-${tab.id}" role="tab" aria-selected="false" aria-controls="product-panel-${tab.id}" tabindex="-1" data-product-tab="${tab.id}">${tab.label}</button>`).join('')}
        </div>
        <div class="product-tab-panels">
          <section class="product-tab-panel" id="product-panel-description" role="tabpanel" aria-labelledby="product-tab-description" data-product-panel="description" hidden>
            <div class="product-description product-modal-description">${description.html}</div>
            <section class="product-facts" aria-label="Product details">
              <h4 class="tab-block-title">Details</h4>
              <dl class="product-facts-grid">${factsHtml}</dl>
            </section>
          </section>
          <section class="product-tab-panel" id="product-panel-coa" role="tabpanel" aria-labelledby="product-tab-coa" data-product-panel="coa" hidden>
            ${coaHtml}
          </section>
          <section class="product-tab-panel" id="product-panel-price" role="tabpanel" aria-labelledby="product-tab-price" data-product-panel="price" hidden>
            <div class="history-panel">
              <div class="history-head">
                <span class="history-status" data-history-status="price" role="status" aria-live="polite">Loading…</span>
                ${buildHistoryRangeButtonsHtml('Price history range')}
              </div>
              <div class="history-content" data-history-content="price"></div>
            </div>
          </section>
          <section class="product-tab-panel" id="product-panel-stock" role="tabpanel" aria-labelledby="product-tab-stock" data-product-panel="stock" hidden>
            <div class="history-panel">
              <div class="history-head">
                <span class="history-status" data-history-status="stock" role="status" aria-live="polite">Loading…</span>
                ${buildHistoryRangeButtonsHtml('Stock history range')}
              </div>
              <div class="history-content" data-history-content="stock"></div>
            </div>
          </section>
          <section class="product-tab-panel" id="product-panel-ntfy" role="tabpanel" aria-labelledby="product-tab-ntfy" data-product-panel="ntfy" hidden>
            <div class="ntfy-tab">
              <section class="ntfy-card">
                <div class="ntfy-card-head">
                  <div class="ntfy-card-heading">
                    <h4 class="tab-block-title">Target price</h4>
                    <p class="ntfy-size" data-target-size></p>
                  </div>
                  <span class="ntfy-status-pill is-off" data-target-status>Off</span>
                </div>
                <form class="price-target-form" data-price-target-form novalidate>
                  <div class="price-target-row">
                    <label class="price-target-label" for="price-target-input">Alert me at or below</label>
                    <div class="price-target-controls">
                      <span class="price-target-field">
                        <span class="price-target-currency" aria-hidden="true">$</span>
                        <input class="price-target-input" id="price-target-input" data-price-target-input type="number" inputmode="decimal" min="0.01" max="100000" step="0.01" placeholder="120.00" autocomplete="off">
                      </span>
                      <button class="price-target-set" type="submit" data-price-target-set>Set Target</button>
                      <button class="price-target-clear" type="button" data-price-target-clear hidden>Clear</button>
                    </div>
                  </div>
                  <p class="price-target-note" data-price-target-note></p>
                </form>
              </section>
              <section class="ntfy-card">
                <h4 class="tab-block-title">Alerts for this size</h4>
                <div class="ntfy-watch-list">
                  <label class="toggle-row ntfy-watch-row" for="watch-back-in-stock">
                    <span class="toggle-copy">
                      <span class="toggle-title">Back-in-stock alert</span>
                      <span class="toggle-desc">Send an Ntfy alert when this size comes back in stock.</span>
                    </span>
                    <input type="checkbox" id="watch-back-in-stock" class="toggle-input" data-watch-toggle="backInStock">
                    <span class="toggle-switch" aria-hidden="true"></span>
                  </label>
                  <label class="toggle-row ntfy-watch-row" for="watch-price-drop">
                    <span class="toggle-copy">
                      <span class="toggle-title">Price drop alert</span>
                      <span class="toggle-desc">Send an Ntfy alert when this size drops to a lower price.</span>
                    </span>
                    <input type="checkbox" id="watch-price-drop" class="toggle-input" data-watch-toggle="priceDrop">
                    <span class="toggle-switch" aria-hidden="true"></span>
                  </label>
                </div>
              </section>
              <section class="ntfy-card">
                <h4 class="tab-block-title">Ntfy channels</h4>
                <dl class="ntfy-channel-list">
                  <div class="ntfy-channel"><dt>App notifications</dt><dd data-channel-app>Off</dd></div>
                  <div class="ntfy-channel"><dt>Email notifications</dt><dd data-channel-email>Off</dd></div>
                </dl>
                <p class="ntfy-channel-note" data-channel-note></p>
                <button type="button" class="ntfy-settings-btn" data-open-notification-settings>Open Ntfy Settings</button>
              </section>
            </div>
          </section>
        </div>
      </div>`;
  }

  function openFlowerProductModal(product, initialVariant, options = {}) {
    const variants = getFilteredFlowerVariants(product, state.filters);
    const variantsByTier = {};
    TIERS.forEach(tier => { variantsByTier[tier] = variants.filter(v => v.correctedTier === tier); });
    const tiers = TIERS.filter(tier => variantsByTier[tier].length > 0);
    if (!tiers.length) return;

    const displayTitle = cleanProductTitle(product);
    const description = getProductDescription(product);
    const getTierVariants = tier => variants.filter(v => v.correctedTier === tier);

    let activeTier = initialVariant && tiers.includes(initialVariant.correctedTier) ? initialVariant.correctedTier : tiers[0];
    let activeWeight = initialVariant && initialVariant.correctedTier === activeTier
      ? initialVariant.correctedWeight
      : pickInitialWeight(variantsByTier[activeTier]);
    // The 28G Smalls tier can hold the same weight in more than one base tier, so keep
    // the exact variant chosen on the card until the tier or weight changes.
    let activeVariantId = initialVariant && initialVariant.correctedTier === activeTier &&
      initialVariant.correctedWeight === activeWeight ? initialVariant.id : null;

    // Strain type, tier, weight, and stock are already shown by the image badge, the
    // active tier tab, the weight chips, and the stock label by the price. Only list
    // the facts that are not shown anywhere else.
    const factRows = [
      { label: 'Total Cannabinoids', value: '—', fact: 'totalCannabinoids' },
      { label: 'Price per Gram', value: '—', fact: 'pricePerGram' }
    ];
    const factsHtml = factRows.map(row =>
      `<div class="product-fact"><dt>${escapeHtml(row.label)}</dt><dd${row.fact ? ` data-fact="${row.fact}"` : ''}>${escapeHtml(row.value)}</dd></div>`
    ).join('');

    const bodyHtml = `
      <div class="product-modal-media">
        <div class="product-modal-media-inner">
          <span class="card-badge card-badge--${escapeHtml(getStrainType(product))}">${escapeHtml(getStrainTypeLabel(product))}</span>
          <span class="sale-flag" hidden>Sale</span>
          <img class="product-image" alt="${escapeHtml(displayTitle)}" decoding="async">
        </div>
      </div>
      <div class="product-modal-controls">
        <div class="tier-tabs" role="tablist" aria-label="Select tier">${tiers.map(tier =>
          `<button type="button" class="tier-tab" role="tab" aria-selected="false" data-tier="${tier}">${tier}</button>`).join('')}</div>
        <div class="weight-chips" role="group" aria-label="Select weight"></div>
        <div class="product-modal-price-row">
          <span class="product-modal-price-wrap">
            <s class="compare-price" hidden></s>
            <span class="cart-total product-modal-price"></span>
          </span>
          <div class="stock-state"><span class="stock-dot" aria-hidden="true"></span><span class="stock-text"></span></div>
        </div>
      </div>
      ${buildProductTabsHtml({ description, factsHtml })}`;

    const shell = setProductModalContent(displayTitle, bodyHtml);
    if (!shell) return;
    const { modal, body, footer } = shell;
    body.classList.add('has-product-tabs');
    const siteLink = $('#product-modal-site-link');
    if (siteLink) {
      siteLink.hidden = false;
      siteLink.href = '#';
    }

    const image = $('.product-image', body);
    const tierTabsEl = $('.tier-tabs', body);
    const weightChipsEl = $('.weight-chips', body);
    const stockText = $('.stock-text', body);
    const stockState = $('.product-modal-controls .stock-state', body);
    const saleFlag = $('.sale-flag', body);
    const priceEl = $('.product-modal-price', body);
    const compareEl = $('.product-modal-price-row .compare-price', body);
    const addButton = $('.product-modal-add', footer);
    const coaPanel = $('.coa-panel', body);
    const factsEls = {
      pricePerGram: $('[data-fact="pricePerGram"]', body),
      totalCannabinoids: $('[data-fact="totalCannabinoids"]', body)
    };

    const tabsRoot = $('.product-modal-tabs', body);
    const tabBar = $('.product-tab-bar', body);
    const tabButtons = $$('.product-tab', body);
    const tabPanels = $$('.product-tab-panel', body);
    const priceHistoryContent = $('[data-history-content="price"]', body);
    const stockHistoryContent = $('[data-history-content="stock"]', body);
    const priceHistoryStatus = $('[data-history-status="price"]', body);
    const stockHistoryStatus = $('[data-history-status="stock"]', body);
    const historyRangeButtons = $$('.history-range-btn', body);
    const priceTargetForm = $('[data-price-target-form]', body);
    const priceTargetInput = $('[data-price-target-input]', body);
    const priceTargetSet = $('[data-price-target-set]', body);
    const priceTargetClear = $('[data-price-target-clear]', body);
    const priceTargetNote = $('[data-price-target-note]', body);
    const targetSizeEl = $('[data-target-size]', body);
    const targetStatusEl = $('[data-target-status]', body);
    const watchToggles = $$('[data-watch-toggle]', body);
    const channelAppEl = $('[data-channel-app]', body);
    const channelEmailEl = $('[data-channel-email]', body);
    const channelNoteEl = $('[data-channel-note]', body);
    const openNotificationSettingsBtn = $('[data-open-notification-settings]', body);

    const TAB_NAMES = PRODUCT_DETAIL_TABS.map(tab => tab.id);
    const isHistoryTab = name => name === 'price' || name === 'stock';
    let activeTab = TAB_NAMES.includes(productDetailsTab) ? productDetailsTab : 'description';
    let priceHistoryRangeDays = PRICE_HISTORY_DEFAULT_RANGE_DAYS;
    let priceHistoryDrawToken = 0;
    let stockHistoryDrawToken = 0;
    let historyResizeFrame = null;

    const currentSize = () => historySizeFor(activeTier, activeWeight, currentVariant ? currentVariant.baseTier : null);
    // Older versions saved every 28g (Smalls) target and watch under the "28G Smalls" tier
    // and pointed it at the first smalls variant. Accept that entry on the variant it
    // covered and move it to the base tier on the next save.
    const legacySmallsBaseTier = legacySmallsBaseTierFor(product);
    const legacySmallsEntry = size => (
      size.weight === SMALLS_WEIGHT && size.tier === legacySmallsBaseTier
        ? { tier: SMALLS_TIER, weight: SMALLS_WEIGHT }
        : null
    );
    const findStoredSize = (items, size) => {
      const exact = items.find(item => item.handle === product.handle && item.tier === size.tier && item.weight === size.weight);
      if (exact) return exact;
      const legacy = legacySmallsEntry(size);
      return legacy
        ? items.find(item => item.handle === product.handle && item.tier === legacy.tier && item.weight === legacy.weight) || null
        : null;
    };

    const readCurrentTarget = () => findStoredSize(readPriceTargets(), currentSize());

    const readCurrentWatch = () => findStoredSize(readNtfyWatches(), currentSize());

    const sizeSummaryText = () => {
      const size = currentSize();
      const parts = [formatTargetSizeLabel(size.tier, size.weight)];
      if (currentVariant) {
        parts.push(`Now ${formatPrice(currentVariant.priceNumber)}`);
        parts.push(currentVariant.available ? 'In stock' : 'Out of stock');
      }
      return parts.join(' · ');
    };

    const syncPriceTargetUi = () => {
      if (!priceTargetForm) return;
      const target = readCurrentTarget();
      if (priceTargetInput && document.activeElement !== priceTargetInput) {
        priceTargetInput.value = target ? (target.target / 100).toFixed(2) : '';
      }
      if (priceTargetSet) priceTargetSet.textContent = target ? 'Update Target' : 'Set Target';
      if (priceTargetClear) priceTargetClear.hidden = !target;
      if (targetSizeEl) targetSizeEl.textContent = sizeSummaryText();
      if (targetStatusEl) {
        const state = !target ? 'off' : target.armed ? 'armed' : 'sent';
        targetStatusEl.textContent = state === 'off' ? 'Off' : state === 'armed' ? 'Armed' : 'Alert sent';
        targetStatusEl.classList.toggle('is-off', state === 'off');
        targetStatusEl.classList.toggle('is-armed', state === 'armed');
        targetStatusEl.classList.toggle('is-sent', state === 'sent');
      }
      if (!priceTargetNote) return;
      if (!target) {
        priceTargetNote.textContent = 'Get an Ntfy alert when this size drops to your price. Alerts send while this page is open.';
        return;
      }
      const priceText = formatPrice(target.target / 100);
      let note = target.armed
        ? `Alert when the price drops to ${priceText} or less. Alerts send while this page is open.`
        : `Alert sent at ${priceText} or less. It arms again when the price goes back above ${priceText}, or when you set a new target.`;
      if (!buildTargetNotificationConfig()) {
        note += ' Set up an Ntfy topic or email in Settings to get alerts.';
      }
      priceTargetNote.textContent = note;
    };

    const syncWatchUi = () => {
      const watch = readCurrentWatch();
      watchToggles.forEach(toggle => {
        toggle.checked = !!(watch && watch[toggle.dataset.watchToggle]);
      });
    };

    const syncNtfyChannelUi = () => {
      const config = buildTargetNotificationConfig();
      const appOn = !!(config && config.ntfyAppEnabled);
      const emailOn = !!(config && config.ntfyEmailEnabled);
      if (channelAppEl) {
        channelAppEl.textContent = appOn ? 'On' : 'Off';
        channelAppEl.classList.toggle('is-on', appOn);
      }
      if (channelEmailEl) {
        channelEmailEl.textContent = emailOn ? 'On' : 'Off';
        channelEmailEl.classList.toggle('is-on', emailOn);
      }
      if (channelNoteEl) {
        channelNoteEl.textContent = appOn || emailOn
          ? 'Alerts send while this page is open.'
          : 'No Ntfy channel is set up yet. Add an Ntfy topic or email in Settings to get alerts.';
      }
    };

    const setHistoryMessage = (kind, statusLabel, message, withRetry = false) => {
      const statusEl = kind === 'price' ? priceHistoryStatus : stockHistoryStatus;
      const contentEl = kind === 'price' ? priceHistoryContent : stockHistoryContent;
      if (statusEl) statusEl.textContent = statusLabel;
      if (!contentEl) return;
      contentEl.innerHTML = `<p class="price-history-message">${escapeHtml(message)}</p>` +
        (withRetry ? '<button type="button" class="coa-retry" data-history-retry>Try again</button>' : '');
      const retry = $('[data-history-retry]', contentEl);
      if (retry) retry.addEventListener('click', () => {
        productHistoryStore.status = 'idle';
        productHistoryStore.fetchedAt = 0;
        productHistoryStore.failed = false;
        drawHistoryPanel(kind);
      });
    };

    const drawHistoryPanel = kind => {
      const isPrice = kind === 'price';
      const contentEl = isPrice ? priceHistoryContent : stockHistoryContent;
      const statusEl = isPrice ? priceHistoryStatus : stockHistoryStatus;
      if (!contentEl) return;
      const token = isPrice ? ++priceHistoryDrawToken : ++stockHistoryDrawToken;
      const isCurrent = () => token === (isPrice ? priceHistoryDrawToken : stockHistoryDrawToken) && document.contains(contentEl);
      const thing = isPrice ? 'price' : 'stock';

      if ((productHistoryStore.status === 'idle' || productHistoryStore.status === 'loading') && !productHistoryStore.data) {
        if (statusEl) statusEl.textContent = 'Loading…';
        contentEl.innerHTML = `<div class="coa-loading" role="status"><span class="coa-spinner" aria-hidden="true"></span><span>Loading ${thing} history…</span></div>`;
        loadProductHistory().then(() => {
          if (isCurrent()) drawHistoryPanel(kind);
        });
        return;
      }
      if (!productHistoryStore.data) {
        if (productHistoryStore.status === 'empty') {
          setHistoryMessage(kind, 'History', `No ${thing} history yet. The GitHub check adds the first points when it runs.`);
        } else {
          setHistoryMessage(kind, 'History', `${isPrice ? 'Price' : 'Stock'} history is unavailable right now.`, true);
        }
        return;
      }

      const history = productHistoryStore.data;
      const line = getPriceHistoryLine(history, product.handle, activeTier, activeWeight, currentVariant ? currentVariant.baseTier : null, legacySmallsBaseTier);
      if (statusEl) {
        statusEl.textContent = history.updatedMs
          ? `GitHub check · Updated ${formatHistoryUpdated(history.updatedMs)}`
          : 'GitHub check';
      }
      const historySize = currentSize();
      const sizeLabel = formatTargetSizeLabel(historySize.tier, historySize.weight);
      const target = readCurrentTarget();
      const model = line ? buildPriceHistoryModel(history, line, {
        nowMs: Date.now(),
        rangeDays: priceHistoryRangeDays,
        targetCents: target ? target.target : 0
      }) : null;
      if (!model) {
        contentEl.innerHTML = `<p class="price-history-message">No ${thing} history for ${escapeHtml(sizeLabel)} yet.</p>`;
        return;
      }

      const rangeLabel = priceHistoryRangeDays === 365 ? 'the last year' : `the last ${priceHistoryRangeDays} days`;
      const sizeHeaderHtml = `<p class="history-size" data-history-size>${escapeHtml(sizeLabel)}</p>`;
      const chartWidth = Math.max(contentEl.clientWidth || 0, 240);
      const chart = isPrice
        ? renderPriceHistoryChart(model, chartWidth, rangeLabel, sizeLabel)
        : renderStockHistoryChart(model, chartWidth, rangeLabel, sizeLabel);
      if (!chart) {
        contentEl.innerHTML = `<p class="price-history-message">No stock history for ${escapeHtml(sizeLabel)} yet.</p>`;
        return;
      }

      if (isPrice) {
        const lowTitle = `Lowest in this range: ${formatPrice(model.low / 100)}${model.lowTime ? ` on ${formatHistoryDate(model.lowTime)}` : ''}`;
        const highTitle = `Highest in this range: ${formatPrice(model.high / 100)}${model.highTime ? ` on ${formatHistoryDate(model.highTime)}` : ''}`;
        const targetRowHtml = target
          ? `<p class="history-target-row"><span class="history-target-text">Target ${escapeHtml(formatPrice(target.target / 100))}${target.armed ? '' : ' · alert sent'}</span><button type="button" class="history-link-btn" data-open-tab="ntfy">Edit in Ntfy Settings</button></p>`
          : `<p class="history-target-row"><span class="history-target-text">No target price set.</span><button type="button" class="history-link-btn" data-open-tab="ntfy">Set a target in Ntfy Settings</button></p>`;
        contentEl.innerHTML = `
          ${sizeHeaderHtml}
          <div class="price-chart-wrap">
            ${chart.html}
            <div class="price-chart-tooltip" data-history-tooltip hidden></div>
          </div>
          <div class="history-stats price-history-stats">
            <div class="price-stat" title="${escapeHtml(lowTitle)}">
              <span class="price-stat-label">Low</span>
              <span class="price-stat-value">${escapeHtml(formatPrice(model.low / 100))}</span>
              <span class="price-stat-meta">${escapeHtml(model.lowTime ? formatHistoryDate(model.lowTime) : '—')}</span>
            </div>
            <div class="price-stat" title="${escapeHtml(highTitle)}">
              <span class="price-stat-label">High</span>
              <span class="price-stat-value">${escapeHtml(formatPrice(model.high / 100))}</span>
              <span class="price-stat-meta">${escapeHtml(model.highTime ? formatHistoryDate(model.highTime) : '—')}</span>
            </div>
            <div class="price-stat">
              <span class="price-stat-label">Last</span>
              <span class="price-stat-value">${escapeHtml(formatPrice(model.last / 100))}</span>
              <span class="price-stat-meta">Latest</span>
            </div>
          </div>
          ${targetRowHtml}`;
      } else {
        const stockNowText = model.currentStock === 1 ? 'In stock' : model.currentStock === 0 ? 'Out of stock' : 'Unknown';
        let stockNowMeta = 'Stock history starts soon';
        if (model.currentStock === 0 || model.currentStock === 1) {
          stockNowMeta = model.stockSince ? `Since ${formatHistoryDate(model.stockSince)}` : 'Tracked now';
        }
        const outValue = model.outPercent === null ? '—' : `${model.outPercent}%`;
        const outMeta = model.outPercent === null ? 'Tracked time unknown' : 'of tracked time';
        const changesValue = String(model.stockChangeCount);
        const changesMeta = 'in this range';
        const eventsHtml = model.recentStockEvents.length
          ? `<div class="stock-recent">
              <h5 class="stock-recent-title">Recent stock activity</h5>
              <ul class="stock-event-list">${model.recentStockEvents.map(event =>
                `<li class="stock-event"><span class="stock-event-dot ${event.state === 1 ? 'is-in' : 'is-out'}" aria-hidden="true"></span><span class="stock-event-label">${event.state === 1 ? 'Back in stock' : 'Out of stock'}</span><span class="stock-event-date">${escapeHtml(formatHistoryDate(event.time))}</span></li>`).join('')}</ul>
            </div>`
          : '';
        contentEl.innerHTML = `
          ${sizeHeaderHtml}
          <div class="price-chart-wrap">
            ${chart.html}
            <div class="price-chart-tooltip" data-history-tooltip hidden></div>
          </div>
          <div class="history-stats stock-history-stats">
            <div class="price-stat">
              <span class="price-stat-label">Now</span>
              <span class="price-stat-value">${escapeHtml(stockNowText)}</span>
              <span class="price-stat-meta">${escapeHtml(stockNowMeta)}</span>
            </div>
            <div class="price-stat">
              <span class="price-stat-label">Out of stock</span>
              <span class="price-stat-value">${escapeHtml(outValue)}</span>
              <span class="price-stat-meta">${escapeHtml(outMeta)}</span>
            </div>
            <div class="price-stat">
              <span class="price-stat-label">Stock changes</span>
              <span class="price-stat-value">${escapeHtml(changesValue)}</span>
              <span class="price-stat-meta">${escapeHtml(changesMeta)}</span>
            </div>
          </div>
          <div class="stock-legend-row">
            <span class="stock-legend"><span class="stock-legend-dot is-in" aria-hidden="true"></span>In stock</span>
            <span class="stock-legend"><span class="stock-legend-dot is-out" aria-hidden="true"></span>Out of stock</span>
            <span class="stock-legend-note">Share of tracked time in stock</span>
          </div>
          ${eventsHtml}`;
      }

      bindHistoryChartHover(contentEl, chart, model, kind);
      const tabLink = $('[data-open-tab="ntfy"]', contentEl);
      if (tabLink) tabLink.addEventListener('click', () => activateProductTab('ntfy', { scroll: true }));
    };

    const syncHistoryRangeUi = () => {
      historyRangeButtons.forEach(button => {
        const active = Number(button.dataset.rangeDays) === priceHistoryRangeDays;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
    };

    const activateProductTab = (name, options = {}) => {
      if (!TAB_NAMES.includes(name)) return;
      const changed = name !== activeTab;
      activeTab = name;
      productDetailsTab = name;
      tabButtons.forEach(button => {
        const selected = button.dataset.productTab === name;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-selected', String(selected));
        button.tabIndex = selected ? 0 : -1;
      });
      tabPanels.forEach(panel => {
        panel.hidden = panel.dataset.productPanel !== name;
      });
      syncHistoryRangeUi();
      if (name === 'ntfy') {
        syncPriceTargetUi();
        syncWatchUi();
        syncNtfyChannelUi();
      }
      if (!document.contains(tabsRoot)) return;
      if (isHistoryTab(name)) drawHistoryPanel(name);
      if (options.focus) {
        const button = tabButtons.find(item => item.dataset.productTab === name);
        if (button) button.focus();
      }
      if (changed && options.scroll !== false) body.scrollTop = 0;
      window.requestAnimationFrame(() => {
        if (document.contains(tabsRoot)) syncProductModalMedia();
      });
    };

    tabButtons.forEach(button => button.addEventListener('click', () => {
      activateProductTab(button.dataset.productTab);
    }));
    if (tabBar) {
      tabBar.addEventListener('keydown', event => {
        const current = event.target.closest('.product-tab');
        if (!current) return;
        const index = TAB_NAMES.indexOf(current.dataset.productTab);
        if (index < 0) return;
        let nextIndex = -1;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_NAMES.length;
        else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_NAMES.length) % TAB_NAMES.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = TAB_NAMES.length - 1;
        if (nextIndex < 0) return;
        event.preventDefault();
        activateProductTab(TAB_NAMES[nextIndex], { focus: true });
      });
    }

    historyRangeButtons.forEach(button => button.addEventListener('click', () => {
      const days = Number(button.dataset.rangeDays);
      if (!PRICE_HISTORY_RANGES.some(range => range.days === days) || days === priceHistoryRangeDays) return;
      priceHistoryRangeDays = days;
      syncHistoryRangeUi();
      if (isHistoryTab(activeTab) && document.contains(tabsRoot)) drawHistoryPanel(activeTab);
    }));

    if (priceTargetForm) {
      priceTargetForm.addEventListener('submit', event => {
        event.preventDefault();
        const value = priceTargetInput ? parseFloat(priceTargetInput.value) : NaN;
        const cents = Math.round(value * 100);
        if (!Number.isFinite(value) || !Number.isInteger(cents) || cents <= 0 || cents > MAX_PRICE_TARGET_CENTS) {
          showToast('Enter a target price above $0.');
          if (priceTargetInput) priceTargetInput.focus();
          return;
        }
        const size = currentSize();
        const existing = readCurrentTarget();
        // Saving the same value again does not arm an alert that already fired, so a
        // double click cannot send the same alert twice. A new value arms it again.
        if (existing && existing.target === cents) {
          syncPriceTargetUi();
          showToast(`Target unchanged: ${formatTargetSizeLabel(size.tier, size.weight)} at ${formatPrice(cents / 100)} or less.`);
          evaluateProductAlerts(state.products).then(() => {
            if (document.contains(tabsRoot)) { syncPriceTargetUi(); if (activeTab === 'price') drawHistoryPanel('price'); }
          }).catch(error => console.warn('Target price check failed:', error));
          return;
        }
        updatePriceTarget(product.handle, size.tier, size.weight, () => ({
          handle: product.handle,
          tier: size.tier,
          weight: size.weight,
          target: cents,
          armed: true
        }), legacySmallsEntry(size));
        const channelReady = !!buildTargetNotificationConfig();
        syncPriceTargetUi();
        showToast(channelReady
          ? `Target set: ${formatTargetSizeLabel(size.tier, size.weight)} at ${formatPrice(cents / 100)} or less.`
          : 'Target saved. Set up an Ntfy topic or email in Settings to get alerts.');
        evaluateProductAlerts(state.products).then(() => {
          if (document.contains(tabsRoot)) { syncPriceTargetUi(); if (activeTab === 'price') drawHistoryPanel('price'); }
        }).catch(error => console.warn('Target price check failed:', error));
      });
      if (priceTargetClear) {
        priceTargetClear.addEventListener('click', () => {
          const size = currentSize();
          updatePriceTarget(product.handle, size.tier, size.weight, () => null, legacySmallsEntry(size));
          syncPriceTargetUi();
          showToast('Target alert removed.');
        });
      }
    }

    watchToggles.forEach(toggle => toggle.addEventListener('change', () => {
      const key = toggle.dataset.watchToggle;
      const size = currentSize();
      const checked = toggle.checked;
      updateNtfyWatch(product.handle, size.tier, size.weight, current => {
        const base = current || {
          handle: product.handle,
          tier: size.tier,
          weight: size.weight,
          backInStock: false,
          priceDrop: false,
          lastAvailable: null,
          lastPrice: null
        };
        const next = { ...base, [key]: checked };
        if (checked && currentVariant) {
          // Turning a switch on starts that alert from the current state, so only later
          // changes alert. The other switch keeps its saved baseline.
          if (key === 'backInStock') next.lastAvailable = currentVariant.available === true;
          if (key === 'priceDrop') next.lastPrice = Math.round(currentVariant.priceNumber * 100);
        }
        return next;
      }, legacySmallsEntry(size));
      syncWatchUi();
      const sizeLabel = formatTargetSizeLabel(size.tier, size.weight);
      const alertName = key === 'backInStock' ? 'Back-in-stock alert' : 'Price drop alert';
      if (!checked) {
        showToast(`${alertName} off for ${sizeLabel}.`);
      } else if (!buildTargetNotificationConfig()) {
        showToast(`${alertName} on for ${sizeLabel}. Set up an Ntfy topic or email in Settings to get alerts.`);
      } else {
        showToast(`${alertName} on for ${sizeLabel}.`);
      }
    }));

    if (openNotificationSettingsBtn) {
      openNotificationSettingsBtn.addEventListener('click', () => {
        closeModal(modal);
        openSettingsModal();
        const settingsModal = $('#settings-modal');
        if (settingsModal) {
          activateSettingsTab(settingsModal, 'notifications');
          activateNotifTypeTab(settingsModal, 'ntfy');
        }
      });
    }

    const stopHistoryResize = () => window.removeEventListener('resize', onHistoryResize);
    const onHistoryResize = () => {
      if (!document.contains(tabsRoot)) {
        stopHistoryResize();
        if (activePriceHistoryResizeCleanup === stopHistoryResize) activePriceHistoryResizeCleanup = null;
        return;
      }
      if (historyResizeFrame !== null) return;
      historyResizeFrame = window.requestAnimationFrame(() => {
        historyResizeFrame = null;
        if (isHistoryTab(activeTab) && document.contains(tabsRoot)) drawHistoryPanel(activeTab);
      });
    };
    if (activePriceHistoryResizeCleanup) activePriceHistoryResizeCleanup();
    window.addEventListener('resize', onHistoryResize);
    activePriceHistoryResizeCleanup = stopHistoryResize;

    let currentVariant = null;
    let currentImageSrc = '';
    let imageToken = 0;

    guardImageFallback(image);
    makeImageKeyboardAccessible(image, displayTitle, () => currentImageSrc);

    const syncModal = (initial = false) => {
      const tierVariants = getTierVariants(activeTier);
      if (!tierVariants.length) return;
      let variant = activeVariantId
        ? tierVariants.find(v => sameVariantId(v.id, activeVariantId) && v.correctedWeight === activeWeight) || null
        : null;
      if (!variant) {
        if (!tierVariants.some(v => v.correctedWeight === activeWeight)) {
          activeWeight = tierSwitchWeight(tierVariants, activeWeight);
        }
        // Match the card: in 28G Smalls, pick the same base tier as the card (cheapest
        // in-stock one, or the cheapest one when all are out of stock).
        variant = pickTierVariant(tierVariants, activeWeight, getPriceSortDirection()) || tierVariants[0];
      }
      if (!variant) return;
      activeWeight = variant.correctedWeight;
      activeVariantId = variant.id;
      currentVariant = variant;
      if (activeProductPopup && activeProductPopup.kind === 'flower' && activeProductPopup.handle === product.handle) {
        activeProductPopup.tier = activeTier;
        activeProductPopup.weight = activeWeight;
        activeProductPopup.variantId = activeVariantId;
      }

      $$('.tier-tab', tierTabsEl).forEach(tab => {
        const isActive = tab.dataset.tier === activeTier;
        tab.classList.toggle('active', isActive);
        tab.setAttribute('aria-selected', String(isActive));
      });

      const weightList = [...new Set(tierVariants.map(v => v.correctedWeight))]
        .sort((a, b) => WEIGHT_ORDER.indexOf(a) - WEIGHT_ORDER.indexOf(b));
      // 28G Smalls is the only weight of the 28G Smalls tier and the active tab already
      // names it, so that chip is left out. A single weight in any other tier shows as a
      // plain label (not a dead button); two or more weights stay clickable buttons.
      weightChipsEl.setAttribute('aria-label', weightList.length > 1 ? 'Select weight' : 'Weight');
      if (activeTier === SMALLS_TIER && weightList.length === 1) {
        weightChipsEl.hidden = true;
        weightChipsEl.innerHTML = '';
      } else if (weightList.length === 1) {
        weightChipsEl.hidden = false;
        weightChipsEl.innerHTML = `<span class="weight-chip active is-static">${formatWeight(weightList[0])}</span>`;
      } else {
        weightChipsEl.hidden = false;
        weightChipsEl.innerHTML = weightList.map(weight =>
          `<button type="button" class="weight-chip${weight === activeWeight ? ' active' : ''}" aria-pressed="${weight === activeWeight}" data-weight="${escapeHtml(weight)}">${formatWeight(weight)}</button>`
        ).join('');
      }

      priceEl.textContent = formatPrice(variant.priceNumber);
      if (variant.isOnSale && variant.compareAtPrice) {
        compareEl.hidden = false;
        compareEl.textContent = formatPrice(variant.compareAtPrice);
      } else {
        compareEl.hidden = true;
        compareEl.textContent = '';
      }

      saleFlag.hidden = !variant.isOnSale;
      stockText.textContent = variant.available ? 'In Stock' : 'Out of Stock';
      stockState.classList.toggle('is-out', !variant.available);
      // The stock label by the price shows the state, so the button keeps its label
      // and is disabled when the variant is out of stock.
      addButton.disabled = !variant.available;
      if (siteLink) siteLink.href = buildProductUrl(product, variant.id);

      if (factsEls.pricePerGram) {
        const grams = weightInGrams(activeWeight);
        factsEls.pricePerGram.textContent = grams ? `${formatPrice(variant.priceNumber / grams)}/g` : '—';
      }

      const newImageSrc = pickImage(product, variant, tierVariants);
      if (newImageSrc !== currentImageSrc) {
        currentImageSrc = newImageSrc;
        const token = ++imageToken;
        const applyImage = () => {
          if (token !== imageToken) return;
          delete image.dataset.fallbackApplied;
          image.src = thumbUrl(newImageSrc, 640);
          image.classList.remove('is-switching');
        };
        if (initial) {
          applyImage();
        } else {
          image.classList.add('is-switching');
          setTimeout(applyImage, 120);
        }
      }

      syncPriceTargetUi();
      syncWatchUi();
      syncNtfyChannelUi();
      // History tabs draw after the dialog opens (see the open sequence below), so the
      // first chart uses the real panel width.
      if (isHistoryTab(activeTab) && modal.classList.contains('open') && document.contains(tabsRoot)) drawHistoryPanel(activeTab);
    };

    tierTabsEl.addEventListener('click', event => {
      const tab = event.target.closest('.tier-tab');
      if (!tab) return;
      activeTier = tab.dataset.tier;
      activeVariantId = null;
      const tierVariants = getTierVariants(activeTier);
      activeWeight = tierSwitchWeight(tierVariants, activeWeight);
      syncModal();
    });

    weightChipsEl.addEventListener('click', event => {
      const chip = event.target.closest('button.weight-chip');
      if (!chip || !chip.dataset.weight) return;
      activeWeight = chip.dataset.weight;
      activeVariantId = null;
      syncModal();
    });

    addButton.addEventListener('click', () => {
      if (!currentVariant || !currentVariant.available) return;
      virtualCart.addItem({
        productId: product.id,
        productTitle: displayTitle,
        handle: product.handle,
        variantId: currentVariant.id,
        variantTitle: formatWeight(currentVariant.correctedWeight),
        tier: currentVariant.correctedTier,
        baseTier: currentVariant.baseTier,
        price: currentVariant.priceNumber,
        image: currentImageSrc,
        button: addButton
      });
      showToast(`${displayTitle} (${activeTier} ${formatWeight(currentVariant.correctedWeight)}) added to cart.`);
    });

    modalReturnHandle = product.handle;
    activeProductPopup = { kind: 'flower', handle: product.handle, tier: activeTier, weight: activeWeight, variantId: activeVariantId };
    syncModal(true);
    if (options.fromRefresh && modal.classList.contains('open')) {
      if (!modal.contains(document.activeElement)) focusFirstIn(modal);
    } else {
      openModal(modal);
    }
    activateProductTab(activeTab, { scroll: false });
    syncProductModalMedia();
    // The first draw runs before the dialog is visible, so redraw at its real width.
    window.requestAnimationFrame(() => {
      if (!document.contains(tabsRoot)) return;
      syncProductModalMedia();
      if (isHistoryTab(activeTab)) drawHistoryPanel(activeTab);
    });

    if (coaPanel && description.coaUrl) {
      loadCoaPanel(coaPanel, description.coaUrl, data => {
        const totals = (data && data.totals) || {};
        if (factsEls.totalCannabinoids) factsEls.totalCannabinoids.textContent = formatCoaPercent(totals.totalCannabinoids);
      }, () => {
        if (factsEls.totalCannabinoids) factsEls.totalCannabinoids.textContent = 'Unavailable';
      });
    }
  }

  function openMerchProductModal(product, initialSelection, modalOptions = {}) {
    const displayTitle = cleanProductTitle(product);
    const description = getProductDescription(product);
    const options = getMerchOptions(product);
    const defaultVariant = pickDefaultMerchVariant(product, options);
    const fallbackSelection = options.map((option, optionIndex) => {
      if (defaultVariant) {
        const value = getVariantOptionValues(defaultVariant)[optionIndex];
        if (value !== undefined && value !== null && value !== '') return value;
      }
      return option.values[0] || '';
    });
    const selection = fallbackSelection.map((value, index) =>
      (Array.isArray(initialSelection) && initialSelection[index] !== undefined && initialSelection[index] !== null
        ? initialSelection[index]
        : value));

    const selectableOptions = options
      .map((option, optionIndex) => ({ option, optionIndex }))
      .filter(item => item.option.values.length > 1);

    const optionHtml = selectableOptions.length
      ? `<div class="option-grid">${selectableOptions.map(({ option, optionIndex }) => `
          <div class="option-field">
            <span class="option-label">${escapeHtml(option.name)}</span>
            <select class="option-select" data-option-index="${optionIndex}" aria-label="${escapeHtml(option.name)}">
              ${option.values.map(value => `<option value="${escapeHtml(value)}"${selection[optionIndex] === value ? ' selected' : ''}>${escapeHtml(value)}</option>`).join('')}
            </select>
          </div>`).join('')}
        </div>`
      : '';

    // Options with more than one value are selectors above the price, the badge names the
    // type, and the stock label sits by the price. Only fixed options such as
    // "Size: One size" add new information, so the Details grid lists just those.
    const merchFactRows = options
      .filter(option => option.values.length === 1)
      .map(option => ({ label: option.name, value: option.values[0] }));
    const merchFactsHtml = merchFactRows.map(row =>
      `<div class="product-fact"><dt>${escapeHtml(row.label)}</dt><dd>${escapeHtml(row.value)}</dd></div>`
    ).join('');
    const merchFactsSectionHtml = merchFactRows.length ? `
        <section class="product-facts" aria-label="Product details">
          <h3 class="modal-section-title">Details</h3>
          <dl class="product-facts-grid">${merchFactsHtml}</dl>
        </section>` : '';

    const bodyHtml = `
      <div class="product-modal-media">
        <div class="product-modal-media-inner">
          <span class="card-badge">${escapeHtml(getMerchBadge(product))}</span>
          <span class="sale-flag" hidden>Sale</span>
          <img class="product-image" alt="${escapeHtml(displayTitle)}" decoding="async">
        </div>
      </div>
      <div class="product-modal-controls">
        ${optionHtml}
        <div class="product-modal-price-row">
          <span class="product-modal-price-wrap">
            <s class="compare-price" hidden></s>
            <span class="cart-total product-modal-price"></span>
          </span>
          <div class="stock-state"><span class="stock-dot" aria-hidden="true"></span><span class="stock-text"></span></div>
        </div>
      </div>
      <div class="product-modal-details">
        <section class="product-description-block" aria-label="Description">
          <h3 class="modal-section-title">Description</h3>
          <div class="product-description product-modal-description">${description.html}</div>
        </section>${merchFactsSectionHtml}
      </div>`;

    const shell = setProductModalContent(displayTitle, bodyHtml);
    if (!shell) return;
    const { modal, body, footer } = shell;
    const siteLink = $('#product-modal-site-link');
    if (siteLink) {
      siteLink.hidden = true;
      siteLink.href = '#';
    }

    $$('.option-select', body).forEach(select => {
      const index = Number(select.dataset.optionIndex);
      enhanceSelect(select, { defaultValue: selection[index] !== undefined ? selection[index] : select.value });
    });

    const image = $('.product-image', body);
    const optionGrid = $('.option-grid', body);
    const stockText = $('.stock-text', body);
    const stockState = $('.product-modal-controls .stock-state', body);
    const saleFlag = $('.sale-flag', body);
    const priceEl = $('.product-modal-price', body);
    const compareEl = $('.product-modal-price-row .compare-price', body);
    const addButton = $('.product-modal-add', footer);

    let currentVariant = null;
    let currentImageSrc = '';
    let imageToken = 0;

    guardImageFallback(image);
    makeImageKeyboardAccessible(image, displayTitle, () => currentImageSrc);

    const syncModal = (initial = false) => {
      const variant = findMerchVariant(product, options, selection);
      currentVariant = variant;
      if (activeProductPopup && activeProductPopup.kind === 'merch' && activeProductPopup.handle === product.handle) {
        activeProductPopup.selection = [...selection];
      }

      if (!variant) {
        priceEl.textContent = '$—';
        compareEl.hidden = true;
        saleFlag.hidden = true;
        stockText.textContent = 'Combination unavailable';
        stockState.classList.add('is-unavailable');
        stockState.classList.remove('is-out');
        addButton.disabled = true;
        if (siteLink) siteLink.hidden = true;
        return;
      }

      const priceNumber = parseFloat(variant.price);
      const compareNumber = variant.compare_at_price ? parseFloat(variant.compare_at_price) : 0;
      const isOnSale = Number.isFinite(compareNumber) && compareNumber > priceNumber;

      priceEl.textContent = formatPrice(priceNumber);
      if (isOnSale) {
        compareEl.hidden = false;
        compareEl.textContent = formatPrice(compareNumber);
      } else {
        compareEl.hidden = true;
        compareEl.textContent = '';
      }
      saleFlag.hidden = !isOnSale;
      stockText.textContent = variant.available ? 'In Stock' : 'Out of Stock';
      stockState.classList.remove('is-unavailable');
      stockState.classList.toggle('is-out', !variant.available);
      addButton.disabled = !variant.available;
      if (siteLink) {
        siteLink.hidden = false;
        siteLink.href = buildProductUrl(product, variant.id);
      }

      const newImageSrc = pickImage(product, variant, null);
      if (newImageSrc !== currentImageSrc) {
        currentImageSrc = newImageSrc;
        const token = ++imageToken;
        const applyImage = () => {
          if (token !== imageToken) return;
          delete image.dataset.fallbackApplied;
          image.src = thumbUrl(newImageSrc, 640);
          image.classList.remove('is-switching');
        };
        if (initial) {
          applyImage();
        } else {
          image.classList.add('is-switching');
          setTimeout(applyImage, 120);
        }
      }
    };

    if (optionGrid) {
      optionGrid.addEventListener('change', event => {
        const select = event.target.closest('.option-select');
        if (!select) return;
        selection[Number(select.dataset.optionIndex)] = select.value;
        syncModal();
      });
    }

    addButton.addEventListener('click', () => {
      if (!currentVariant || !currentVariant.available) return;
      const label = merchVariantLabel(selection, options) || currentVariant.title || 'Standard';
      virtualCart.addItem({
        productId: product.id,
        productTitle: displayTitle,
        handle: product.handle,
        variantId: currentVariant.id,
        variantTitle: label,
        tier: '',
        price: parseFloat(currentVariant.price),
        image: currentImageSrc,
        button: addButton
      });
      showToast(`${displayTitle} added to cart.`);
    });

    modalReturnHandle = product.handle;
    activeProductPopup = { kind: 'merch', handle: product.handle, selection: [...selection] };
    syncModal(true);
    if (modalOptions.fromRefresh && modal.classList.contains('open')) {
      if (!modal.contains(document.activeElement)) focusFirstIn(modal);
    } else {
      openModal(modal);
    }
    syncProductModalMedia();
  }

  /* ------------------------------------------------------------------------
     Virtual cart
     ------------------------------------------------------------------------ */

  const virtualCart = {
    items: [],

    addItem(item) {
      if (!item || item.variantId == null) return;

      if (item.button && (item.button.classList.contains('add-to-cart-button') || item.button.classList.contains('product-modal-add'))) {
        item.button.classList.add('clicked');
        setTimeout(() => item.button.classList.remove('clicked'), 430);
      }

      const existingIndex = this.items.findIndex(cartItem => String(cartItem.variantId) === String(item.variantId));
      if (existingIndex !== -1) {
        this.items[existingIndex].quantity += 1;
      } else {
        this.items.push({
          productId: item.productId,
          productTitle: item.productTitle,
          handle: item.handle || '',
          variantId: item.variantId,
          variantTitle: item.variantTitle || '',
          tier: item.tier || '',
          baseTier: item.baseTier || '',
          price: Number(item.price) || 0,
          image: item.image || '',
          quantity: 1
        });
      }

      const cartButton = $('#virtual-cart-button');
      if (cartButton) {
        cartButton.classList.add('pulse');
        setTimeout(() => cartButton.classList.remove('pulse'), 500);
      }

      this.updateUI();
      this.saveToLocalStorage();

      // Send a small copy of the product from the button to the floating cart, then bump the cart.
      const floatingCart = $('#floating-cart');
      if (floatingCart) {
        if (item.button && item.button.isConnected && !motionDisabled()) {
          flyToCart(item.button, item.image || '', floatingCart, bumpFloatingCart);
        } else {
          bumpFloatingCart();
        }
      }
    },

    updateQuantity(index, quantity) {
      if (!this.items[index]) return;
      if (quantity > 0) {
        this.items[index].quantity = quantity;
      } else {
        this.items.splice(index, 1);
      }
      this.updateUI();
      this.saveToLocalStorage();
    },

    removeItem(index) {
      this.items.splice(index, 1);
      this.updateUI();
      this.saveToLocalStorage();
    },

    clearCart() {
      this.items = [];
      this.updateUI();
      this.saveToLocalStorage();
    },

    updateUI() {
      const count = this.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
      const total = this.items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);
      $$('.cart-count').forEach(el => { el.textContent = String(count); });
      this.updateFloatingCart(count, total);

      const cartItems = $('#cart-items');
      const cartTotal = $('#cart-total');
      const checkoutButton = $('#checkout-button');
      if (!cartItems) return;

      if (!this.items.length) {
        cartItems.innerHTML = '<div class="empty-cart-message">Your cart is empty.</div>';
        if (cartTotal) cartTotal.textContent = '0.00';
        if (checkoutButton) checkoutButton.disabled = true;
        return;
      }

      if (checkoutButton) checkoutButton.disabled = false;

      cartItems.innerHTML = this.items.map((item, index) => {
        // 28G Smalls cart badges follow the current 28G Smalls tier option. Older cart
        // items have no baseTier, so their stored tier is used as the base tier.
        let tier = item.tier || '';
        if (/smalls/i.test(item.variantTitle || '')) {
          const baseTier = item.baseTier || (normalizeTier(tier) ? tier : '');
          if (baseTier) tier = state.filters.smallsTier !== false ? SMALLS_TIER : baseTier;
        }
        const tierBadge = tier
          ? `<span class="cart-tier-badge tier-${escapeHtml(tierSlug(tier))}">${escapeHtml(tier)}</span>`
          : '';
        const thumbnail = item.image
          ? `<img class="cart-item-thumb" src="${escapeHtml(thumbUrl(item.image, 140))}" alt="" loading="lazy">`
          : '';
        const price = Number(item.price) || 0;
        const priceDisplay = item.quantity > 1
          ? `<span class="price-unit">${formatPrice(price)}</span> <span class="price-multiply">&times;</span> <span class="price-qty">${item.quantity}</span> <span class="price-equals">=</span> <span class="price-total">${formatPrice(price * item.quantity)}</span>`
          : `<span class="price-single">${formatPrice(price)}</span>`;

        return `
          <div class="cart-item">
            ${thumbnail}
            <div class="cart-item-info">
              <div class="cart-item-title">${escapeHtml(item.productTitle)}</div>
              <div class="cart-item-variant">
                ${tierBadge}
                <span>${escapeHtml(item.variantTitle || '')}</span>
              </div>
              <div class="cart-item-price">${priceDisplay}</div>
            </div>
            <div class="cart-item-controls">
              <div class="quantity-controls">
                <button class="quantity-btn" type="button" data-cart-action="dec" data-index="${index}" aria-label="Decrease quantity">&minus;</button>
                <span class="quantity-display">${item.quantity}</span>
                <button class="quantity-btn" type="button" data-cart-action="inc" data-index="${index}" aria-label="Increase quantity">+</button>
              </div>
              <button class="remove-from-cart" type="button" data-cart-action="remove" data-index="${index}" aria-label="Remove item">&times;</button>
            </div>
          </div>`;
      }).join('');

      if (cartTotal) cartTotal.textContent = total.toFixed(2);
    },

    updateFloatingCart(count, total) {
      const widget = $('#floating-cart');
      if (!widget) return;
      const button = $('#floating-cart-button');
      const itemsEl = $('#floating-cart-items');
      const subtitle = $('#floating-cart-subtitle');
      const totalEl = $('#floating-cart-total');
      widget.classList.toggle('has-items', count > 0);
      if (button) button.setAttribute('aria-label', count ? `Open cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Open cart');
      if (subtitle) subtitle.textContent = count ? `${count} ${count === 1 ? 'item' : 'items'}` : 'Empty';
      if (totalEl) totalEl.textContent = formatPrice(total);
      if (!itemsEl) return;
      if (!this.items.length) {
        itemsEl.innerHTML = '<p class="floating-cart-empty">Your cart is empty.</p>';
        return;
      }
      const rows = this.items.slice(0, 3).map(item => {
        const qty = Number(item.quantity) || 0;
        const lineTotal = (Number(item.price) || 0) * qty;
        const thumb = item.image
          ? `<img class="floating-cart-thumb" src="${escapeHtml(thumbUrl(item.image, 80))}" alt="" loading="lazy">`
          : '<span class="floating-cart-thumb floating-cart-thumb--empty" aria-hidden="true"></span>';
        const details = [item.variantTitle || '', qty > 1 ? `×${qty}` : ''].filter(Boolean).join(' · ');
        return `
          <div class="floating-cart-item">
            ${thumb}
            <span class="floating-cart-item-text">
              <span class="floating-cart-item-name">${escapeHtml(item.productTitle || 'Item')}</span>
              ${details ? `<span class="floating-cart-item-meta">${escapeHtml(details)}</span>` : ''}
            </span>
            <span class="floating-cart-item-price">${formatPrice(lineTotal)}</span>
          </div>`;
      });
      if (this.items.length > 3) {
        const extra = this.items.length - 3;
        rows.push(`<p class="floating-cart-more">+${extra} more ${extra === 1 ? 'item' : 'items'}</p>`);
      }
      itemsEl.innerHTML = rows.join('');
    },

    saveToLocalStorage() {
      try {
        localStorage.setItem('virtualCart', JSON.stringify(this.items));
      } catch (error) {
        console.warn('Unable to save cart:', error);
      }
    },

    loadFromLocalStorage() {
      try {
        const saved = localStorage.getItem('virtualCart');
        if (!saved) {
          this.updateUI();
          return;
        }
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          this.items = parsed
            .filter(item => item && item.variantId != null && Number(item.quantity) > 0)
            .map(item => ({
              productId: item.productId,
              productTitle: item.productTitle || '',
              handle: item.handle || '',
              variantId: item.variantId,
              variantTitle: item.variantTitle || '',
              tier: item.tier || '',
              price: Number(item.price) || 0,
              image: item.image || '',
              quantity: Number(item.quantity) || 1
            }));
        }
      } catch (error) {
        console.warn('Unable to load cart:', error);
        this.items = [];
      }
      this.updateUI();
    },

    // Carts saved by the old v2 page kept only the variant ID and title. Fill in the
    // missing handle, image, tier, and current price from the flower catalog.
    enrichFromProducts(products) {
      if (!this.items.length || !Array.isArray(products) || !products.length) return;
      if (!this.items.some(item => !item.handle || !item.image || !item.tier)) return;
      let changed = false;
      const entries = products.map(product => ({ product, variants: processFlowerVariants(product, { splitSmalls: true }) }));

      this.items.forEach(item => {
        if (item.handle && item.image && item.tier) return;
        for (const entry of entries) {
          const variant = entry.variants.find(candidate => String(candidate.id) === String(item.variantId));
          if (!variant) continue;
          if (!item.handle) item.handle = entry.product.handle || '';
          if (!item.image) item.image = pickImage(entry.product, variant, entry.variants) || '';
          if (!item.tier) {
            item.tier = variant.correctedTier || '';
            item.baseTier = variant.baseTier || '';
            item.variantTitle = formatWeight(variant.correctedWeight);
          }
          if (!item.variantTitle) item.variantTitle = formatWeight(variant.correctedWeight);
          if (!item.productTitle) item.productTitle = cleanProductTitle(entry.product);
          if (Number.isFinite(variant.priceNumber) && variant.priceNumber > 0) item.price = variant.priceNumber;
          changed = true;
          break;
        }
      });

      if (changed) {
        this.updateUI();
        this.saveToLocalStorage();
      }
    },

    checkout() {
      if (!this.items.length) return;
      const cartPath = this.items
        .map(item => `${item.variantId}:${item.quantity}`)
        .join(',');
      const checkoutUrl = `${STORE_URL}/cart/${cartPath}`;
      window.open(checkoutUrl, '_blank', 'noopener');
      this.clearCart();
      closeModal($('#cart-modal'));
    }
  };

  function openCartModal() {
    const modal = $('#cart-modal');
    if (!modal) return;
    virtualCart.updateUI();
    openModal(modal);
  }

  let floatingCartBumpTimer = null;

  function bumpFloatingCart() {
    const widget = $('#floating-cart');
    if (!widget || motionDisabled()) return;
    widget.classList.remove('is-bumping');
    void widget.offsetWidth;
    widget.classList.add('is-bumping');
    if (floatingCartBumpTimer) clearTimeout(floatingCartBumpTimer);
    floatingCartBumpTimer = setTimeout(() => {
      widget.classList.remove('is-bumping');
      floatingCartBumpTimer = null;
    }, 780);
  }

  const CART_FLYER_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>';

  // Flying thumbnail that arcs from the Add to Cart button to the floating cart.
  function flyToCart(sourceEl, imageSrc, floating, onArrive) {
    if (!sourceEl || !floating || motionDisabled()) {
      if (onArrive) onArrive();
      return;
    }
    const targetEl = $('.floating-cart-icon', floating) || floating;
    const from = sourceEl.getBoundingClientRect();
    const to = targetEl.getBoundingClientRect();
    if (!from.width || !from.height || !to.width) {
      if (onArrive) onArrive();
      return;
    }
    const startX = from.left + from.width / 2;
    const startY = from.top + from.height / 2;
    const endX = to.left + to.width / 2;
    const endY = to.top + to.height / 2;
    const dx = endX - startX;
    const dy = endY - startY;
    const peakY = Math.min(startY - 64, startY + dy * 0.2);

    const flyer = document.createElement('span');
    flyer.className = 'cart-flyer';
    flyer.setAttribute('aria-hidden', 'true');
    const src = imageSrc ? thumbUrl(imageSrc, 120) : '';
    flyer.innerHTML = src ? `<img src="${escapeHtml(src)}" alt="">` : CART_FLYER_ICON;
    document.body.appendChild(flyer);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      flyer.remove();
      if (onArrive) onArrive();
    };

    if (typeof flyer.animate === 'function') {
      const animation = flyer.animate([
        { transform: `translate(${startX}px, ${startY}px) translate(-50%, -50%) scale(1) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${startX + dx * 0.45}px, ${peakY}px) translate(-50%, -50%) scale(0.82) rotate(-12deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${endX}px, ${endY}px) translate(-50%, -50%) scale(0.22) rotate(10deg)`, opacity: 0.4 }
      ], { duration: 580, easing: 'cubic-bezier(0.3, 0.05, 0.25, 1)', fill: 'forwards' });
      animation.onfinish = finish;
      animation.oncancel = finish;
      setTimeout(finish, 820);
    } else {
      finish();
    }
  }

  /* ------------------------------------------------------------------------
     Flower page: filters, cards and rendering
     ------------------------------------------------------------------------ */

  function defaultFlowerFilters() {
    return {
      search: '',
      tiers: [],
      strainTypes: [],
      weights: [],
      sort: 'alpha-asc',
      stock: 'in-stock',
      sale: false,
      groupTiers: true,
      smallsTier: true
    };
  }

  function refreshSelectStyle(select, defaultValue) {
    if (!select) return;
    select.classList.toggle('has-selection', select.value !== defaultValue);
  }

  function syncFlowerFilterInputs() {
    const searchInput = $('#product-search-filter');
    const clearSearch = $('#clear-search');
    const tierFilter = $('#strain-filter');
    const strainTypeFilter = $('#strain-type-filter');
    const weightFilter = $('#weight-filter');
    const sortFilter = $('#sort-filter');

    if (searchInput) searchInput.value = state.filters.search;
    if (clearSearch) clearSearch.hidden = !state.filters.search;
    setCustomSelectValues(tierFilter, state.filters.tiers);
    setCustomSelectValues(strainTypeFilter, state.filters.strainTypes);
    setCustomSelectValues(weightFilter, state.filters.weights);
    if (sortFilter) { sortFilter.value = state.filters.sort; refreshSelectStyle(sortFilter, 'alpha-asc'); }
    syncViewOptions();
  }

  function loadFlowerFilterState() {
    let saved = null;
    try {
      const raw = localStorage.getItem(FILTER_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch {
      saved = null;
    }

    const filters = { ...defaultFlowerFilters(), ...(saved || {}) };
    const toSelection = (value, allowed) => {
      const list = Array.isArray(value) ? value : (value && value !== 'all' ? [value] : []);
      return [...new Set(list.map(String).filter(item => allowed.includes(item)))];
    };
    // Read the older single-value keys too, so saved filters keep working.
    const savedTiers = saved ? (saved.tiers !== undefined ? saved.tiers : saved.tier) : [];
    const savedTypes = saved ? (saved.strainTypes !== undefined ? saved.strainTypes : saved.strainType) : [];
    const savedWeights = saved ? (saved.weights !== undefined ? saved.weights : saved.weight) : [];
    filters.tiers = toSelection(savedTiers, TIERS);
    filters.strainTypes = toSelection(savedTypes, ['sativa', 'indica', 'hybrid', 'unknown']);
    filters.weights = toSelection(savedWeights, ['28g', '28g (Smalls)', '3.5g']);
    delete filters.tier;
    delete filters.strainType;
    delete filters.weight;
    if (!['alpha-asc', 'alpha-desc', 'price-asc', 'price-desc', 'date-desc', 'date-asc'].includes(filters.sort)) filters.sort = 'alpha-asc';
    if (!['in-stock', 'all'].includes(filters.stock)) filters.stock = 'in-stock';
    filters.sale = !!filters.sale;
    // 28G Smalls is its own tier by default, including for filters saved before this option existed.
    filters.smallsTier = filters.smallsTier !== false;
    if (!filters.smallsTier) filters.tiers = filters.tiers.filter(tier => tier !== SMALLS_TIER);
    // Group Tiers is on by default. A saved choice counts only once it was saved with the new default.
    filters.groupTiers = saved && saved.defaultsVersion === FILTER_DEFAULTS_VERSION ? !!saved.groupTiers : true;
    filters.search = '';
    delete filters.defaultsVersion;

    state.filters = filters;
    syncFlowerFilterInputs();
  }

  function saveFlowerFilterState() {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify({ ...state.filters, search: '', defaultsVersion: FILTER_DEFAULTS_VERSION }));
    } catch {
      /* ignore storage errors */
    }
  }

  function getFilteredFlowerVariants(product, filters = state.filters) {
    let variants = processFlowerVariants(product, { splitSmalls: filters.smallsTier !== false });
    const tiers = Array.isArray(filters.tiers) ? filters.tiers : [];
    const weights = Array.isArray(filters.weights) ? filters.weights : [];
    if (tiers.length) variants = variants.filter(v => tiers.includes(v.correctedTier));
    if (weights.length) variants = variants.filter(v => weights.includes(v.correctedWeight));
    if (filters.stock === 'in-stock') variants = variants.filter(v => v.available);
    if (filters.sale) variants = variants.filter(v => v.isOnSale);
    return variants;
  }

  // Price sorts use the variant that puts the product in the right place: the cheapest
  // variant for Low to High and the most expensive one for High to Low. In-stock variants
  // are used when a product has any, so a card never lists an out-of-stock price over an
  // in-stock one. Only variants that pass the current tier, weight, stock, and sale
  // filters take part.
  function getPriceSortDirection(sort = state.filters.sort) {
    if (sort === 'price-asc') return 1;
    if (sort === 'price-desc') return -1;
    return 0;
  }

  function pickPriceSortVariant(variants, direction) {
    if (!variants || !variants.length) return null;
    const available = variants.filter(v => v.available);
    const pool = available.length ? available : variants;
    return [...pool].sort((a, b) =>
      direction * (a.priceNumber - b.priceNumber) ||
      direction * (TIER_GROUP_ORDER.indexOf(a.correctedTier) - TIER_GROUP_ORDER.indexOf(b.correctedTier)) ||
      (WEIGHT_ORDER.indexOf(a.correctedWeight) - WEIGHT_ORDER.indexOf(b.correctedWeight))
    )[0];
  }

  function getPriceSortVariant(product, direction = getPriceSortDirection()) {
    if (!direction) return null;
    return pickPriceSortVariant(getFilteredFlowerVariants(product, state.filters), direction);
  }

  // Variant shown for a chosen weight inside a tier. The 28G Smalls tier can hold the same
  // weight in more than one base tier, so the card shows the cheapest in-stock one, or the
  // most expensive one while sorting High to Low. The sort uses the same pick, so the
  // price on the card always matches the place of the product in the list.
  function pickTierVariant(tierVariants, weight, direction = 0) {
    const matches = tierVariants.filter(v => v.correctedWeight === weight);
    if (!matches.length) return null;
    const available = matches.filter(v => v.available);
    const pool = available.length ? available : matches;
    return [...pool].sort((a, b) =>
      (direction < 0 ? -1 : 1) * (a.priceNumber - b.priceNumber) ||
      (TIER_GROUP_ORDER.indexOf(a.correctedTier) - TIER_GROUP_ORDER.indexOf(b.correctedTier)) ||
      (WEIGHT_ORDER.indexOf(a.correctedWeight) - WEIGHT_ORDER.indexOf(b.correctedWeight))
    )[0];
  }

  function sortPriceForProduct(product, mode) {
    const direction = getPriceSortDirection(mode);
    const variant = getPriceSortVariant(product, direction) || getDefaultFlowerVariant(product, state.filters);
    if (!variant) return mode === 'price-asc' ? Infinity : -Infinity;
    return variant.priceNumber;
  }

  function getTierDefaultVariant(product, tier) {
    const variants = getFilteredFlowerVariants(product, state.filters).filter(v => v.correctedTier === tier);
    if (!variants.length) return null;
    const direction = getPriceSortDirection();
    if (direction) return pickPriceSortVariant(variants, direction);
    const activeWeight = pickInitialWeight(variants);
    return pickTierVariant(variants, activeWeight, 0) || variants[0];
  }

  // Groups the filtered products by tier, with 28G Smalls first. Name and date sorts
  // keep the grid order; price sorts show the lowest (or highest) price first inside
  // each tier and also order the tiers by price: High to Low starts with the highest
  // priced tier and Low to High starts with the lowest priced tier. The first card of
  // a sorted tier is its highest (or lowest) price, so it sets the tier's place.
  function buildTierGroups(products) {
    const filters = state.filters;
    const sort = filters.sort;
    const priceSort = sort === 'price-asc' || sort === 'price-desc';
    const direction = sort === 'price-asc' ? 1 : -1;
    const emptyPrice = sort === 'price-asc' ? Infinity : -Infinity;
    const tierPrice = (product, tier) => {
      const variant = getTierDefaultVariant(product, tier);
      return variant ? variant.priceNumber : emptyPrice;
    };
    const groups = [];
    TIER_GROUP_ORDER.forEach(tier => {
      const members = products.filter(product =>
        getFilteredFlowerVariants(product, filters).some(variant => variant.correctedTier === tier)
      );
      if (!members.length) return;
      if (priceSort) {
        members.sort((a, b) =>
          direction * (tierPrice(a, tier) - tierPrice(b, tier)) || cleanProductTitle(a).localeCompare(cleanProductTitle(b))
        );
      }
      groups.push({ tier, products: members });
    });
    if (priceSort) {
      groups.sort((a, b) =>
        direction * (tierPrice(a.products[0], a.tier) - tierPrice(b.products[0], b.tier)) ||
        TIER_GROUP_ORDER.indexOf(a.tier) - TIER_GROUP_ORDER.indexOf(b.tier)
      );
    }
    return groups;
  }

  function loadCollapsedTiers() {
    try {
      const raw = JSON.parse(localStorage.getItem(COLLAPSED_TIERS_KEY) || '[]');
      state.collapsedTiers = new Set(Array.isArray(raw) ? raw.filter(tier => TIERS.includes(tier)) : []);
    } catch {
      state.collapsedTiers = new Set();
    }
  }

  function saveCollapsedTiers() {
    try {
      localStorage.setItem(COLLAPSED_TIERS_KEY, JSON.stringify(Array.from(state.collapsedTiers)));
    } catch {
      /* ignore storage errors */
    }
  }

  function filterAndSortFlower() {
    const filters = state.filters;
    const query = filters.search.trim().toLowerCase();

    const filtered = state.products.filter(product => {
      const allVariants = processFlowerVariants(product, { splitSmalls: filters.smallsTier !== false });
      if (!allVariants.length) return false;

      const variants = getFilteredFlowerVariants(product, filters);
      if (!variants.length) return false;

      if (filters.strainTypes.length && !filters.strainTypes.includes(getStrainType(product))) return false;

      if (query) {
        const title = cleanProductTitle(product).toLowerCase();
        const rawTitle = product.title.toLowerCase();
        const tags = (product.tags || []).map(tag => String(tag).toLowerCase());
        const strainType = getStrainType(product);
        const typeText = `${strainType} ${getStrainTypeLabel(product)}`.toLowerCase();
        const variantMatch = allVariants.some(variant =>
          variant.correctedWeight.toLowerCase().includes(query) ||
          formatWeight(variant.correctedWeight).toLowerCase().includes(query) ||
          variant.correctedTier.toLowerCase().includes(query)
        );
        if (!title.includes(query) && !rawTitle.includes(query) && !variantMatch && !tags.some(tag => tag.includes(query)) && !typeText.includes(query)) {
          return false;
        }
      }

      return true;
    });

    const sorted = [...filtered];
    const sort = filters.sort;

    sorted.sort((a, b) => {
      switch (sort) {
        case 'alpha-asc':
          return cleanProductTitle(a).localeCompare(cleanProductTitle(b));
        case 'alpha-desc':
          return cleanProductTitle(b).localeCompare(cleanProductTitle(a));
        case 'date-desc':
          return new Date(b.published_at || 0) - new Date(a.published_at || 0) || cleanProductTitle(a).localeCompare(cleanProductTitle(b));
        case 'date-asc':
          return new Date(a.published_at || 0) - new Date(b.published_at || 0) || cleanProductTitle(a).localeCompare(cleanProductTitle(b));
        case 'price-asc': {
          const diff = sortPriceForProduct(a, 'price-asc') - sortPriceForProduct(b, 'price-asc');
          return diff || cleanProductTitle(a).localeCompare(cleanProductTitle(b));
        }
        case 'price-desc': {
          const diff = sortPriceForProduct(b, 'price-desc') - sortPriceForProduct(a, 'price-desc');
          return diff || cleanProductTitle(a).localeCompare(cleanProductTitle(b));
        }
        default:
          return 0;
      }
    });

    return sorted;
  }

  function pickInitialWeight(tierVariants, preferredWeight = null) {
    if (!tierVariants || !tierVariants.length) return null;

    if (preferredWeight) {
      const preferred = tierVariants.find(v => v.correctedWeight === preferredWeight);
      const hasAvailable = tierVariants.some(v => v.available);
      if (preferred && (preferred.available || !hasAvailable)) return preferredWeight;
    }

    const available = tierVariants.filter(v => v.available);
    const pool = available.length ? available : tierVariants;
    const sorted = [...pool].sort((a, b) =>
      (a.priceNumber - b.priceNumber) ||
      (WEIGHT_ORDER.indexOf(a.correctedWeight) - WEIGHT_ORDER.indexOf(b.correctedWeight))
    );
    return sorted[0] ? sorted[0].correctedWeight : null;
  }

  // Keeps the 28g weight on a 28G Smalls tier switch when the next tier lists it. 28G
  // Smalls uses the 28g weight, so a base tier without 28g (Smalls) keeps 28g when that
  // tier has it (for example Supreme 28G instead of 3.5G), even while 28g is out of stock.
  function tierSwitchWeight(tierVariants, currentWeight) {
    if (tierVariants && tierVariants.length && currentWeight === SMALLS_WEIGHT) {
      if (tierVariants.some(v => v.correctedWeight === SMALLS_WEIGHT)) return SMALLS_WEIGHT;
      if (tierVariants.some(v => v.correctedWeight === '28g')) return '28g';
    }
    return pickInitialWeight(tierVariants, currentWeight);
  }

  function sameVariantId(a, b) {
    return a != null && b != null && String(a) === String(b);
  }

  function getDefaultFlowerVariant(product, filters = state.filters) {
    const variants = getFilteredFlowerVariants(product, filters);
    if (!variants.length) return null;

    const variantsByTier = {};
    TIERS.forEach(tier => { variantsByTier[tier] = variants.filter(v => v.correctedTier === tier); });
    const tiers = TIERS.filter(tier => variantsByTier[tier].length > 0);
    if (!tiers.length) return null;

    const preferredTier = (filters.tiers || []).find(tier => tiers.includes(tier)) || null;
    const activeTier = preferredTier || tiers.find(tier => variantsByTier[tier].some(v => v.available)) || tiers[0];
    const tierVariants = variantsByTier[activeTier];
    const activeWeight = pickInitialWeight(tierVariants);
    return tierVariants.find(v => v.correctedWeight === activeWeight) || tierVariants[0];
  }

  function makeImageKeyboardAccessible(image, displayTitle, getSrc, onActivate) {
    image.tabIndex = 0;
    image.setAttribute('role', 'button');
    image.setAttribute('aria-label', onActivate ? `View details for ${displayTitle}` : `View ${displayTitle} image larger`);
    const activate = () => {
      if (onActivate) onActivate();
      else openLightbox(getSrc(), displayTitle);
    };
    image.addEventListener('click', event => {
      event.stopPropagation();
      activate();
    });
    image.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      event.stopPropagation();
      activate();
    });
  }

  function createFlowerCard(product, index, options = {}) {
    const variants = getFilteredFlowerVariants(product, state.filters);
    const variantsByTier = {};
    TIERS.forEach(tier => { variantsByTier[tier] = variants.filter(v => v.correctedTier === tier); });
    const strainType = getStrainType(product);
    // In Group Tiers view a card belongs to one tier section and shows only that tier.
    const lockedTier = options.tier && variantsByTier[options.tier] && variantsByTier[options.tier].length ? options.tier : null;
    const tiers = lockedTier ? [lockedTier] : TIERS.filter(tier => variantsByTier[tier].length > 0);

    const displayTitle = cleanProductTitle(product);
    const description = getProductDescription(product);
    const typeLabel = getStrainTypeLabel(product);

    const preferredTier = lockedTier || (state.filters.tiers || []).find(tier => variantsByTier[tier] && variantsByTier[tier].length) || null;
    let activeTier = preferredTier || tiers.find(tier => variantsByTier[tier].some(v => v.available)) || tiers[0];
    let activeWeight = pickInitialWeight(variantsByTier[activeTier]);
    // Price sorts switch the card to the variant that places it in the list: the cheapest
    // for Low to High, the most expensive for High to Low. In Group Tiers view the tier
    // stays locked to its section and only the weight switches.
    const priceDirection = getPriceSortDirection();
    if (priceDirection) {
      const sortVariant = lockedTier
        ? pickPriceSortVariant(variantsByTier[lockedTier], priceDirection)
        : getPriceSortVariant(product, priceDirection);
      if (sortVariant) {
        activeTier = lockedTier || sortVariant.correctedTier;
        activeWeight = sortVariant.correctedWeight;
      }
    }
    let currentVariant = null;
    let currentImageSrc = '';
    let imageToken = 0;

    const card = document.createElement('article');
    card.className = 'product-card flower-card';
    card.dataset.handle = product.handle;
    card.style.setProperty('--i', String(Math.min(index, 12)));

    // Always show the tier selector, even when only one tier is available.
    const tierTabsHtml = `<div class="tier-tabs" role="tablist" aria-label="Select tier">${tiers.map(tier =>
        `<button type="button" class="tier-tab" role="tab" aria-selected="false" data-tier="${tier}">${tier}</button>`
      ).join('')}</div>`;

    card.innerHTML = `
      <div class="card-media">
        <span class="card-badge card-badge--${escapeHtml(strainType)}">${escapeHtml(typeLabel)}</span>
        <span class="sale-flag" hidden>Sale</span>
        <img class="product-image" alt="${escapeHtml(displayTitle)}" loading="${index < 6 ? 'eager' : 'lazy'}" decoding="async">
      </div>
      <div class="card-body">
        <div class="card-main">
          <h2 class="product-title">${escapeHtml(displayTitle)}</h2>
          ${tierTabsHtml}
          <div class="price-line">
            <div class="price-block">
              <s class="compare-price" hidden></s>
              <span class="price"></span>
            </div>
            <span class="weight-label"></span>
          </div>
          <div class="weight-chips" role="group" aria-label="Select weight"></div>
          <div class="stock-state"><span class="stock-dot" aria-hidden="true"></span><span class="stock-text"></span></div>
        </div>
        <button type="button" class="add-to-cart-button">Add to Cart</button>
        <div class="card-actions">
          <button type="button" class="details-button" aria-haspopup="dialog" aria-controls="product-modal" aria-label="Details for ${escapeHtml(displayTitle)}">
            <span>Details</span>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
          </button>
          ${description.coaUrl ? `
            <a class="coa-button" href="${escapeHtml(description.coaUrl)}" target="_blank" rel="noopener noreferrer">
              COA
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"></path><path d="M8 7h9v9"></path></svg>
            </a>` : ''}
        </div>
      </div>`;

    const image = $('.product-image', card);
    image.addEventListener('error', () => {
      if (image.dataset.fallbackApplied === '1') return;
      image.dataset.fallbackApplied = '1';
      image.src = PLACEHOLDER_IMAGE;
    });
    // The thumbnail opens the same product popup as the Details button.
    const openImageDetails = () => openFlowerProductModal(product, currentVariant);
    makeImageKeyboardAccessible(image, displayTitle, () => currentImageSrc, openImageDetails);

    const getTierVariants = tier => variants.filter(v => v.correctedTier === tier);

    const syncCard = (initial = false) => {
      const tierVariants = getTierVariants(activeTier);
      if (!tierVariants.length) return;

      if (!tierVariants.some(v => v.correctedWeight === activeWeight)) {
        activeWeight = tierSwitchWeight(tierVariants, activeWeight);
      }

      let variant = pickTierVariant(tierVariants, activeWeight, priceDirection) || tierVariants[0];
      if (!variant) return;
      activeWeight = variant.correctedWeight;
      currentVariant = variant;

      $$('.tier-tab', card).forEach(tab => {
        const isActive = tab.dataset.tier === activeTier;
        tab.classList.toggle('active', isActive);
        tab.setAttribute('aria-selected', String(isActive));
      });

      const weightList = [...new Set(tierVariants.map(v => v.correctedWeight))]
        .sort((a, b) => WEIGHT_ORDER.indexOf(a) - WEIGHT_ORDER.indexOf(b));
      const weightChips = $('.weight-chips', card);
      if (weightList.length > 1) {
        weightChips.hidden = false;
        weightChips.innerHTML = weightList.map(weight =>
          `<button type="button" class="weight-chip${weight === activeWeight ? ' active' : ''}" aria-pressed="${weight === activeWeight}" data-weight="${escapeHtml(weight)}">${formatWeight(weight)}</button>`
        ).join('');
      } else {
        weightChips.hidden = true;
        weightChips.innerHTML = '';
      }

      $('.price', card).textContent = formatPrice(variant.priceNumber);

      const compareEl = $('.compare-price', card);
      if (variant.isOnSale && variant.compareAtPrice) {
        compareEl.hidden = false;
        compareEl.textContent = formatPrice(variant.compareAtPrice);
      } else {
        compareEl.hidden = true;
        compareEl.textContent = '';
      }

      $('.sale-flag', card).hidden = !variant.isOnSale;
      $('.weight-label', card).textContent = formatWeight(activeWeight);

      const available = variant.available;
      $('.stock-text', card).textContent = available ? 'In Stock' : 'Out of Stock';
      card.dataset.stock = available ? 'in' : 'out';

      const addButton = $('.add-to-cart-button', card);
      addButton.disabled = !available;
      addButton.textContent = available ? 'Add to Cart' : 'Out of Stock';

      const newImageSrc = pickImage(product, variant, tierVariants);
      if (newImageSrc !== currentImageSrc) {
        currentImageSrc = newImageSrc;
        const token = ++imageToken;
        const applyImage = () => {
          if (token !== imageToken) return;
          delete image.dataset.fallbackApplied;
          image.src = thumbUrl(newImageSrc, 640);
          image.classList.remove('is-switching');
        };
        if (initial) {
          applyImage();
        } else {
          image.classList.add('is-switching');
          setTimeout(applyImage, 120);
        }
      }
    };

    // Tier tabs
    $$('.tier-tab', card).forEach(tab => {
      tab.addEventListener('click', event => {
        event.stopPropagation();
        activeTier = tab.dataset.tier;
        const tierVariants = getTierVariants(activeTier);
        activeWeight = tierSwitchWeight(tierVariants, activeWeight);
        syncCard();
      });
    });

    // Weight chips (delegated because they are re-rendered)
    const weightChips = $('.weight-chips', card);
    weightChips.addEventListener('click', event => {
      const chip = event.target.closest('.weight-chip');
      if (!chip) return;
      event.stopPropagation();
      activeWeight = chip.dataset.weight;
      syncCard();
    });

    // Add to cart
    const addButton = $('.add-to-cart-button', card);
    addButton.addEventListener('click', event => {
      event.stopPropagation();
      if (!currentVariant || !currentVariant.available) return;
      virtualCart.addItem({
        productId: product.id,
        productTitle: displayTitle,
        handle: product.handle,
        variantId: currentVariant.id,
        variantTitle: formatWeight(currentVariant.correctedWeight),
        tier: currentVariant.correctedTier,
        baseTier: currentVariant.baseTier,
        price: currentVariant.priceNumber,
        image: currentImageSrc,
        button: addButton
      });
    });

    // Details popup
    const detailsButton = $('.details-button', card);
    detailsButton.addEventListener('click', event => {
      event.stopPropagation();
      openFlowerProductModal(product, currentVariant);
    });

    // COA link should not open the product page
    const coaButton = $('.coa-button', card);
    if (coaButton) coaButton.addEventListener('click', event => event.stopPropagation());

    syncCard(true);
    return card;
  }

  function clearFlowerFilters() {
    closeCustomSelect();
    state.filters = { ...defaultFlowerFilters(), stock: 'all' };
    syncFlowerFilterInputs();
    saveFlowerFilterState();
    renderFlower();
  }

  function renderFlower() {
    const grid = $('#product-grid');
    if (!grid) return;
    const reopenPopup = activeProductPopup && activeProductPopup.kind === 'flower'
      ? { ...activeProductPopup }
      : null;

    const products = filterAndSortFlower();
    const countEl = $('#product-count');
    if (countEl) countEl.textContent = `Showing ${products.length} ${products.length === 1 ? 'product' : 'products'}`;

    grid.innerHTML = '';
    grid.classList.toggle('is-grouped', !!state.filters.groupTiers);

    if (!products.length) {
      grid.innerHTML = `
        <div class="empty-state">
          ${EMPTY_STATE_ICON}
          <h3>No flower found</h3>
          <p>No THC Compliant products match your current search or filters.</p>
          <button type="button" class="btn-outline empty-clear-btn">Clear Filters</button>
        </div>`;
      const clearButton = $('.empty-clear-btn', grid);
      if (clearButton) clearButton.addEventListener('click', clearFlowerFilters);
      scheduleFilterTopUpdate();
      if (reopenPopup) closeModal($('#product-modal'));
      return;
    }

    if (state.filters.groupTiers) {
      const fragment = document.createDocumentFragment();
      let cardIndex = 0;
      // While a search is active, keep every matching product visible, even in a closed panel.
      const searching = !!state.filters.search.trim();
      buildTierGroups(products).forEach(({ tier, products: members }) => {
        const section = document.createElement('section');
        section.className = 'tier-group';
        section.dataset.tier = tier;
        const collapsed = !searching && state.collapsedTiers.has(tier);
        section.classList.toggle('is-collapsed', collapsed);
        const bodyId = `tier-group-body-${tierSlug(tier)}`;
        section.innerHTML = `
          <button type="button" class="tier-group-header" aria-expanded="${collapsed ? 'false' : 'true'}" aria-controls="${bodyId}">
            <span class="tier-group-heading">
              <span class="tier-group-name">${escapeHtml(tier)}</span>
              <span class="tier-group-tagline">${escapeHtml(TIER_TAGLINES[tier] || '')}</span>
            </span>
            <span class="tier-group-meta">
              <span class="tier-group-count">${members.length} ${members.length === 1 ? 'product' : 'products'}</span>
              <span class="tier-group-arrow" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"></polyline></svg>
              </span>
            </span>
          </button>
          <div class="tier-group-body" id="${bodyId}">
            <div class="product-grid tier-group-grid"></div>
          </div>`;
        const innerGrid = $('.tier-group-grid', section);
        const innerFragment = document.createDocumentFragment();
        members.forEach(product => innerFragment.appendChild(createFlowerCard(product, cardIndex++, { tier })));
        innerGrid.appendChild(innerFragment);
        const header = $('.tier-group-header', section);
        header.addEventListener('click', () => {
          const isCollapsed = section.classList.toggle('is-collapsed');
          header.setAttribute('aria-expanded', String(!isCollapsed));
          // While a search is active, panels only fold for that view. The saved open or
          // closed choice is kept for when the search is cleared.
          if (searching) return;
          if (isCollapsed) state.collapsedTiers.add(tier);
          else state.collapsedTiers.delete(tier);
          saveCollapsedTiers();
        });
        fragment.appendChild(section);
      });
      grid.appendChild(fragment);
    } else {
      const fragment = document.createDocumentFragment();
      products.forEach((product, index) => fragment.appendChild(createFlowerCard(product, index)));
      grid.appendChild(fragment);
    }

    scheduleFilterTopUpdate();

    // Keep an open product popup in sync when the grid re-renders (price/stock refresh).
    if (reopenPopup) {
      const productModal = $('#product-modal');
      if (productModal && productModal.classList.contains('open')) {
        const freshProduct = state.products.find(product => product.handle === reopenPopup.handle);
        const freshVariants = freshProduct ? getFilteredFlowerVariants(freshProduct, state.filters) : [];
        const freshVariant = freshVariants.find(v => sameVariantId(v.id, reopenPopup.variantId))
          || freshVariants.find(v => v.correctedTier === reopenPopup.tier && v.correctedWeight === reopenPopup.weight)
          || freshVariants.find(v => v.correctedTier === reopenPopup.tier)
          || null;
        if (freshProduct && freshVariant) openFlowerProductModal(freshProduct, freshVariant, { fromRefresh: true });
        else closeModal(productModal);
      }
    }
  }

  function bindFlowerFilterControls() {
    const searchInput = $('#product-search-filter');
    const clearSearch = $('#clear-search');
    const tierFilter = $('#strain-filter');
    const strainTypeFilter = $('#strain-type-filter');
    const weightFilter = $('#weight-filter');
    const sortFilter = $('#sort-filter');

    initViewOptions();

    const apply = (persist = true) => {
      if (persist) saveFlowerFilterState();
      renderFlower();
    };

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        state.filters.search = searchInput.value;
        if (clearSearch) clearSearch.hidden = !searchInput.value;
        apply();
      });
      searchInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') searchInput.blur();
      });
    }

    if (clearSearch) {
      clearSearch.addEventListener('click', () => {
        state.filters.search = '';
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        clearSearch.hidden = true;
        apply();
      });
    }

    const bindMultiSelect = (select, key) => {
      if (!select) return;
      select.addEventListener('change', () => {
        const instance = select._customSelect;
        state.filters[key] = instance && instance.isMultiple ? instance.getValues() : [];
        apply();
      });
    };

    bindMultiSelect(tierFilter, 'tiers');
    bindMultiSelect(strainTypeFilter, 'strainTypes');
    bindMultiSelect(weightFilter, 'weights');
    if (sortFilter) {
      sortFilter.addEventListener('change', () => {
        state.filters.sort = sortFilter.value;
        refreshSelectStyle(sortFilter, 'alpha-asc');
        apply();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Merchandise page: categories, cards and rendering
     ------------------------------------------------------------------------ */

  function getMerchCategory(product) {
    const type = String(product.product_type || '').toLowerCase();
    const title = String(product.title || '').toLowerCase();
    if (type === 't-shirt' || type === 'long-sleeve') return 'tees';
    if (type === 'hoodie' || type === 'sweatshirt') return 'hoodies';
    if (type === 'outerwear') return 'outerwear';
    if (type === 'hats') return 'headwear';
    if (type === 'all over prints') {
      if (/jacket|windbreaker|bomber/.test(title)) return 'outerwear';
      if (/long sleeve/.test(title)) return 'tees';
      return 'accessories';
    }
    return 'accessories';
  }

  function getMerchBadge(product) {
    const type = String(product.product_type || '').toLowerCase();
    const title = String(product.title || '').toLowerCase();
    const map = {
      't-shirt': 'TEE',
      'long-sleeve': 'LONG SLEEVE',
      'hoodie': 'HOODIE',
      'sweatshirt': 'CREWNECK',
      'outerwear': 'OUTERWEAR',
      'hats': 'HEADWEAR',
      'bags': 'BAG',
      'mug': 'DRINKWARE',
      'home decor': 'HOME',
      'accessories': 'ACCESSORY',
      'paper products': 'STICKER',
      'all over prints': 'LIT GEAR'
    };
    if (type === 'all over prints') {
      if (/jacket|windbreaker|bomber/.test(title)) return 'OUTERWEAR';
      if (/long sleeve/.test(title)) return 'LONG SLEEVE';
      return 'HOME';
    }
    return map[type] || (product.product_type ? product.product_type.toUpperCase() : 'LIT');
  }

  function getMerchOptions(product) {
    const variants = product.variants || [];
    const rawOptions = Array.isArray(product.options) ? product.options : [];
    const options = rawOptions.map((option, index) => {
      const key = `option${index + 1}`;
      let values = Array.isArray(option.values) ? option.values.filter(v => v != null && v !== '') : [];
      if (!values.length) {
        values = [...new Set(variants.map(v => v[key]).filter(v => v != null && v !== ''))];
      }
      return { name: option.name || `Option ${index + 1}`, values };
    });

    if (!options.length) {
      for (let index = 0; index < 3; index += 1) {
        const key = `option${index + 1}`;
        const values = [...new Set(variants.map(v => v[key]).filter(v => v != null && v !== ''))];
        if (values.length) options.push({ name: `Option ${index + 1}`, values });
      }
    }

    return options;
  }

  function getVariantOptionValues(variant) {
    return [variant.option1 ?? '', variant.option2 ?? '', variant.option3 ?? ''];
  }

  function pickDefaultMerchVariant(product, options) {
    const variants = product.variants || [];
    if (!variants.length) return null;
    const available = variants.filter(v => v.available);
    const pool = available.length ? available : variants;
    const titleLower = `${cleanProductTitle(product)} ${product.title || ''}`.toLowerCase();

    let best = pool[0];
    let bestScore = -1;
    let bestPrice = Infinity;

    pool.forEach(variant => {
      const values = getVariantOptionValues(variant);
      let score = 0;
      options.forEach((option, index) => {
        const value = values[index];
        if (!value || /^(one size|onesize|os)$/i.test(value)) return;
        const escaped = String(value).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(titleLower)) score += 1;
      });
      const price = parseFloat(variant.price);
      const priceValue = Number.isFinite(price) ? price : Infinity;
      if (score > bestScore || (score === bestScore && priceValue < bestPrice)) {
        best = variant;
        bestScore = score;
        bestPrice = priceValue;
      }
    });

    return best;
  }

  function findMerchVariant(product, options, selection) {
    const variants = product.variants || [];
    if (!variants.length) return null;
    const count = options.length || 3;
    return variants.find(variant => {
      const values = getVariantOptionValues(variant);
      for (let index = 0; index < count; index += 1) {
        if ((values[index] ?? '') !== (selection[index] ?? '')) return false;
      }
      return true;
    }) || null;
  }

  function merchVariantLabel(selection, options) {
    const parts = [];
    selection.forEach((value, index) => {
      if (!value) return;
      if (/^(one size|onesize|os)$/i.test(value)) return;
      if (options[index] && options[index].values.length <= 1 && options.length > 1) return;
      parts.push(String(value));
    });
    if (!parts.length) {
      const fallback = selection.find(Boolean);
      return String(fallback || 'Standard').toUpperCase();
    }
    return parts.join(' / ').toUpperCase();
  }

  function getMerchSortPrice(product) {
    const options = getMerchOptions(product);
    const variant = pickDefaultMerchVariant(product, options);
    if (variant) {
      const price = parseFloat(variant.price);
      if (Number.isFinite(price)) return price;
    }
    const prices = (product.variants || [])
      .map(item => parseFloat(item.price))
      .filter(price => Number.isFinite(price));
    return prices.length ? Math.min(...prices) : Infinity;
  }

  function filterAndSortMerch() {
    const filters = merchState.filters;
    const query = filters.search.trim().toLowerCase();

    const filtered = merchState.products.filter(product => {
      if (filters.category !== 'all' && getMerchCategory(product) !== filters.category) return false;

      if (query) {
        const options = getMerchOptions(product);
        const haystack = [
          product.title,
          cleanProductTitle(product),
          product.product_type,
          product.vendor,
          ...(product.tags || []),
          ...options.flatMap(option => [option.name, ...option.values])
        ].join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });

    if (filters.sort === 'featured') return filtered;

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (filters.sort) {
        case 'alpha-asc':
          return cleanProductTitle(a).localeCompare(cleanProductTitle(b));
        case 'alpha-desc':
          return cleanProductTitle(b).localeCompare(cleanProductTitle(a));
        case 'price-asc':
          return getMerchSortPrice(a) - getMerchSortPrice(b) || cleanProductTitle(a).localeCompare(cleanProductTitle(b));
        case 'price-desc':
          return getMerchSortPrice(b) - getMerchSortPrice(a) || cleanProductTitle(a).localeCompare(cleanProductTitle(b));
        case 'date-desc':
          return new Date(b.published_at || 0) - new Date(a.published_at || 0) || cleanProductTitle(a).localeCompare(cleanProductTitle(b));
        default:
          return 0;
      }
    });
    return sorted;
  }

  function createMerchCard(product, index) {
    const displayTitle = cleanProductTitle(product);
    const options = getMerchOptions(product);
    const defaultVariant = pickDefaultMerchVariant(product, options);
    const selection = options.map((option, optionIndex) => {
      if (defaultVariant) {
        const value = getVariantOptionValues(defaultVariant)[optionIndex];
        if (value !== undefined && value !== null && value !== '') return value;
      }
      return option.values[0] || '';
    });

    let currentVariant = null;
    let currentImageSrc = '';
    let imageToken = 0;

    const selectableOptions = options
      .map((option, optionIndex) => ({ option, optionIndex }))
      .filter(item => item.option.values.length > 1);

    const optionHtml = selectableOptions.length
      ? `<div class="option-grid">${selectableOptions.map(({ option, optionIndex }) => `
          <div class="option-field">
            <span class="option-label">${escapeHtml(option.name)}</span>
            <select class="option-select" data-option-index="${optionIndex}" aria-label="${escapeHtml(option.name)}">
              ${option.values.map(value => `<option value="${escapeHtml(value)}"${selection[optionIndex] === value ? ' selected' : ''}>${escapeHtml(value)}</option>`).join('')}
            </select>
          </div>`).join('')}
        </div>`
      : '';

    const card = document.createElement('article');
    card.className = 'product-card merch-card';
    card.dataset.handle = product.handle;
    card.style.setProperty('--i', String(Math.min(index, 12)));

    card.innerHTML = `
      <div class="card-media">
        <span class="card-badge">${escapeHtml(getMerchBadge(product))}</span>
        <span class="sale-flag" hidden>Sale</span>
        <img class="product-image" alt="${escapeHtml(displayTitle)}" loading="${index < 4 ? 'eager' : 'lazy'}" decoding="async">
      </div>
      <div class="card-body">
        <div class="card-main">
          <h2 class="product-title">${escapeHtml(displayTitle)}</h2>
          ${optionHtml}
          <div class="price-line">
            <div class="price-block">
              <s class="compare-price" hidden></s>
              <span class="price"></span>
            </div>
            <span class="weight-label"></span>
          </div>
          <div class="stock-state"><span class="stock-dot" aria-hidden="true"></span><span class="stock-text"></span></div>
        </div>
        <button type="button" class="add-to-cart-button">Add to Cart</button>
        <div class="card-actions">
          <button type="button" class="details-button" aria-haspopup="dialog" aria-controls="product-modal" aria-label="Details for ${escapeHtml(displayTitle)}">
            <span>Details</span>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
          </button>
        </div>
      </div>`;

    const image = $('.product-image', card);
    image.addEventListener('error', () => {
      if (image.dataset.fallbackApplied === '1') return;
      image.dataset.fallbackApplied = '1';
      image.src = PLACEHOLDER_IMAGE;
    });
    // The thumbnail opens the same product popup as the Details button.
    const openImageDetails = () => openMerchProductModal(product, selection);
    makeImageKeyboardAccessible(image, displayTitle, () => currentImageSrc, openImageDetails);

    $$('.option-select', card).forEach(select => {
      const optionIndex = Number(select.dataset.optionIndex);
      enhanceSelect(select, { defaultValue: selection[optionIndex] });
    });

    const syncCard = (initial = false) => {
      const variant = findMerchVariant(product, options, selection);
      currentVariant = variant;

      const priceEl = $('.price', card);
      const compareEl = $('.compare-price', card);
      const saleFlag = $('.sale-flag', card);
      const weightLabel = $('.weight-label', card);
      const stockText = $('.stock-text', card);
      const addButton = $('.add-to-cart-button', card);

      if (!variant) {
        priceEl.textContent = '$—';
        compareEl.hidden = true;
        saleFlag.hidden = true;
        weightLabel.textContent = 'Unavailable';
        stockText.textContent = 'Combination unavailable';
        card.dataset.stock = 'unavailable';
        addButton.disabled = true;
        addButton.textContent = 'Unavailable';
        return;
      }

      const priceNumber = parseFloat(variant.price);
      const compareNumber = variant.compare_at_price ? parseFloat(variant.compare_at_price) : 0;
      const isOnSale = Number.isFinite(compareNumber) && compareNumber > priceNumber;

      priceEl.textContent = formatPrice(priceNumber);
      if (isOnSale) {
        compareEl.hidden = false;
        compareEl.textContent = formatPrice(compareNumber);
      } else {
        compareEl.hidden = true;
        compareEl.textContent = '';
      }
      saleFlag.hidden = !isOnSale;
      weightLabel.textContent = merchVariantLabel(selection, options);

      const available = variant.available;
      stockText.textContent = available ? 'In Stock' : 'Out of Stock';
      card.dataset.stock = available ? 'in' : 'out';
      addButton.disabled = !available;
      addButton.textContent = available ? 'Add to Cart' : 'Out of Stock';

      const newImageSrc = pickImage(product, variant, null);
      if (newImageSrc !== currentImageSrc) {
        currentImageSrc = newImageSrc;
        const token = ++imageToken;
        const applyImage = () => {
          if (token !== imageToken) return;
          delete image.dataset.fallbackApplied;
          image.src = thumbUrl(newImageSrc, 640);
          image.classList.remove('is-switching');
        };
        if (initial) {
          applyImage();
        } else {
          image.classList.add('is-switching');
          setTimeout(applyImage, 120);
        }
      }
    };

    // Option selects
    const optionGrid = $('.option-grid', card);
    if (optionGrid) {
      optionGrid.addEventListener('change', event => {
        const select = event.target.closest('.option-select');
        if (!select) return;
        event.stopPropagation();
        const optionIndex = Number(select.dataset.optionIndex);
        selection[optionIndex] = select.value;
        syncCard();
      });
      optionGrid.addEventListener('click', event => event.stopPropagation());
    }

    // Add to cart
    const addButton = $('.add-to-cart-button', card);
    addButton.addEventListener('click', event => {
      event.stopPropagation();
      if (!currentVariant || !currentVariant.available) return;
      const label = merchVariantLabel(selection, options) || currentVariant.title || 'Standard';
      virtualCart.addItem({
        productId: product.id,
        productTitle: displayTitle,
        handle: product.handle,
        variantId: currentVariant.id,
        variantTitle: label,
        tier: '',
        price: parseFloat(currentVariant.price),
        image: currentImageSrc,
        button: addButton
      });
    });

    // Details popup
    const detailsButton = $('.details-button', card);
    detailsButton.addEventListener('click', event => {
      event.stopPropagation();
      openMerchProductModal(product, selection);
    });

    syncCard(true);
    return card;
  }

  function syncMerchControls() {
    const searchInput = $('#merch-search');
    const clearSearch = $('#merch-clear-search');
    const sortSelect = $('#merch-sort');
    if (searchInput) searchInput.value = merchState.filters.search;
    if (clearSearch) clearSearch.hidden = !merchState.filters.search;
    if (sortSelect) {
      sortSelect.value = merchState.filters.sort;
      refreshSelectStyle(sortSelect, 'featured');
    }
    $$('.category-tab').forEach(tab => {
      const isActive = tab.dataset.category === merchState.filters.category;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    });
  }

  function defaultMerchFilters() {
    return { search: '', category: 'all', sort: 'featured' };
  }

  function loadMerchFilterState() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(MERCH_FILTER_KEY) || 'null');
    } catch {
      saved = null;
    }
    const filters = defaultMerchFilters();
    if (saved && typeof saved === 'object') {
      if (['all', 'tees', 'hoodies', 'outerwear', 'headwear', 'accessories'].includes(saved.category)) filters.category = saved.category;
      if (['featured', 'alpha-asc', 'alpha-desc', 'price-asc', 'price-desc', 'date-desc'].includes(saved.sort)) filters.sort = saved.sort;
    }
    merchState.filters = filters;
    syncMerchControls();
  }

  function saveMerchFilterState() {
    try {
      localStorage.setItem(MERCH_FILTER_KEY, JSON.stringify({ ...merchState.filters, search: '' }));
    } catch {
      /* ignore storage errors */
    }
  }

  function clearMerchFilters() {
    closeCustomSelect();
    merchState.filters = defaultMerchFilters();
    syncMerchControls();
    saveMerchFilterState();
    renderMerch();
  }

  function renderMerch() {
    const grid = $('#product-grid');
    if (!grid) return;
    const reopenPopup = activeProductPopup && activeProductPopup.kind === 'merch'
      ? { ...activeProductPopup, selection: [...activeProductPopup.selection] }
      : null;

    const products = filterAndSortMerch();
    const countEl = $('#product-count');
    if (countEl) countEl.textContent = `Showing ${products.length} ${products.length === 1 ? 'product' : 'products'}`;

    grid.innerHTML = '';

    if (!products.length) {
      grid.innerHTML = `
        <div class="empty-state">
          ${EMPTY_STATE_ICON}
          <h3>No merchandise found</h3>
          <p>No items match your current search or category.</p>
          <button type="button" class="btn-outline empty-clear-btn">Clear Filters</button>
        </div>`;
      const clearButton = $('.empty-clear-btn', grid);
      if (clearButton) clearButton.addEventListener('click', clearMerchFilters);
      scheduleFilterTopUpdate();
      if (reopenPopup) closeModal($('#product-modal'));
      return;
    }

    const fragment = document.createDocumentFragment();
    products.forEach((product, index) => fragment.appendChild(createMerchCard(product, index)));
    grid.appendChild(fragment);

    scheduleFilterTopUpdate();

    // Keep an open product popup in sync when the grid re-renders.
    if (reopenPopup) {
      const productModal = $('#product-modal');
      if (productModal && productModal.classList.contains('open')) {
        const freshProduct = merchState.products.find(product => product.handle === reopenPopup.handle);
        if (freshProduct) openMerchProductModal(freshProduct, reopenPopup.selection, { fromRefresh: true });
        else closeModal(productModal);
      }
    }
  }

  function bindMerchControls() {
    const searchInput = $('#merch-search');
    const clearSearch = $('#merch-clear-search');
    const sortSelect = $('#merch-sort');

    $$('.category-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        merchState.filters.category = tab.dataset.category || 'all';
        syncMerchControls();
        saveMerchFilterState();
        renderMerch();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        merchState.filters.search = searchInput.value;
        if (clearSearch) clearSearch.hidden = !searchInput.value;
        renderMerch();
      });
      searchInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') searchInput.blur();
      });
    }

    if (clearSearch) {
      clearSearch.addEventListener('click', () => {
        merchState.filters.search = '';
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        clearSearch.hidden = true;
        renderMerch();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener('change', () => {
        merchState.filters.sort = sortSelect.value;
        refreshSelectStyle(sortSelect, 'featured');
        saveMerchFilterState();
        renderMerch();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Settings modal
     ------------------------------------------------------------------------ */

  const testCooldowns = new Set();

  function setChipValues(container, values) {
    if (!container) return;
    const boxes = $$('input[type="checkbox"]', container);
    const selected = Array.isArray(values) && values.length ? values : ['all'];
    const isAll = selected.includes('all');
    boxes.forEach(box => {
      box.checked = isAll ? box.value === 'all' : selected.includes(box.value);
    });
  }

  function getChipValues(container) {
    if (!container) return ['all'];
    const checked = $$('input[type="checkbox"]:checked', container).map(box => box.value);
    return checked.includes('all') || !checked.length ? ['all'] : checked;
  }

  // Shows the current Notification Filter choices in words under each chip group.
  function updateNotificationFilterSummaries() {
    const writeSummary = (containerSelector, summarySelector, allLabel) => {
      const summary = $(summarySelector);
      const container = $(containerSelector);
      if (!summary || !container) return;
      const values = getChipValues(container);
      if (values.includes('all')) {
        summary.textContent = allLabel;
        return;
      }
      const labels = $$('input[type="checkbox"]:checked', container).map(box =>
        box.nextElementSibling ? box.nextElementSibling.textContent.trim() : box.value
      );
      summary.textContent = `Alerts cover: ${labels.join(', ')}.`;
    };
    writeSummary('#tier-chips', '#tier-summary', 'Alerts cover all tiers.');
    writeSummary('#weight-chips', '#weight-summary', 'Alerts cover all weights.');
  }

  function updateSelectedProductsCount() {
    // Before the product list is built, show the saved choice count so it is not
    // reported as 0 while the flower list is still loading.
    const count = $$('#product-select .product-select-item').length
      ? $$('#product-select input[type="checkbox"]:checked').length
      : (currentSettings.specificProducts || []).length;
    const el = $('#products-selected-count');
    if (el) el.textContent = `${count} product${count === 1 ? '' : 's'} selected`;
  }

  function renderSettingsProductList() {
    const container = $('#product-select');
    if (!container) return;

    const selected = new Set(currentSettings.specificProducts || []);
    // The merchandise page does not load flower products, so reuse the flower cache for this list.
    let productSource = state.products;
    if (!productSource.length && PAGE !== 'flower') {
      const cachedFlower = readCache('flower');
      if (cachedFlower) productSource = cachedFlower.products;
    }
    const sorted = [...productSource].sort((a, b) => cleanProductTitle(a).localeCompare(cleanProductTitle(b)));
    const searchInput = $('#product-search');
    if (searchInput) searchInput.value = '';

    if (!sorted.length) {
      container.innerHTML = '<div class="empty-cart-message">No flower products loaded yet.</div>';
      updateSelectedProductsCount();
      return;
    }

    container.innerHTML = sorted.map((product, index) => {
      const title = cleanProductTitle(product);
      const id = `product-pick-${index}`;
      const checked = selected.has(product.handle) ? ' checked' : '';
      return `<div class="product-select-item" data-title="${escapeHtml(title.toLowerCase())}">
        <input type="checkbox" id="${id}" value="${escapeHtml(product.handle)}"${checked}>
        <label for="${id}">${escapeHtml(title)}</label>
      </div>`;
    }).join('');

    updateSelectedProductsCount();
  }

  function filterSettingsProductList(term) {
    const query = String(term || '').toLowerCase().trim();
    $$('#product-select .product-select-item').forEach(item => {
      const title = item.dataset.title || '';
      item.classList.toggle('hidden', !!query && !title.includes(query));
    });
  }

  function generateTopic() {
    const adjectives = ['swift', 'bright', 'cosmic', 'mystic', 'golden', 'silver', 'crystal', 'azure', 'crimson', 'emerald'];
    const nouns = ['phoenix', 'dragon', 'falcon', 'tiger', 'wolf', 'eagle', 'lion', 'hawk', 'panther', 'bear'];
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const digits = Math.floor(1000 + Math.random() * 9000);
    const letters = String.fromCharCode(65 + Math.floor(Math.random() * 26)) + String.fromCharCode(65 + Math.floor(Math.random() * 26));
    return `litfarms-${pick(adjectives)}-${pick(nouns)}-${digits}${letters}`;
  }

  async function sendNotification(config, title, message, priority = 3) {
    const appEnabled = !!config.ntfyAppEnabled;
    const emailEnabled = !!config.ntfyEmailEnabled;
    if (!appEnabled && !emailEnabled) return false;
    if (appEnabled && !config.ntfyTopic) throw new Error('No Ntfy topic set');
    if (emailEnabled && !config.ntfyEmail) throw new Error('No email address set');

    const headers = {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Title': title,
      'X-Priority': String(priority),
      'X-Tags': 'cannabis,stock'
    };

    if (emailEnabled && config.ntfyEmail) headers['X-Email'] = config.ntfyEmail;

    const server = String(config.ntfyServer || DEFAULT_SETTINGS.ntfyServer).replace(/\/+$/, '');
    const topic = appEnabled ? config.ntfyTopic : `email-only-${Math.random().toString(36).slice(2, 10)}`;

    const response = await fetch(`${server}/${encodeURIComponent(topic)}`, {
      method: 'POST',
      headers,
      body: message
    });

    if (!response.ok) throw new Error(`Notification request failed (${response.status})`);
    return true;
  }

  function buildTestMessage() {
    return `🌟 NEW PRODUCTS (2) 🌟

🌿 Blue Runtz
   • Essential 28G
     $140.00 (In Stock)

🌿 Gelato King
   • Preferred 28G
     $190.00 (In Stock)


📦 STOCK CHANGES (1) 📦

🌿 Wedding Pie

   ✅ NOW IN STOCK:
      • Essential 28G
        $160.00


🚫 REMOVED PRODUCTS (1) 🚫

❌ Old Strain


🕒 Updated: ${new Date().toLocaleString()}`;
  }

  async function testNotifications(channel, button) {
    if (!button || testCooldowns.has(channel)) return;
    const topic = $('#ntfy-topic') ? $('#ntfy-topic').value.trim() : '';
    const email = $('#ntfy-email') ? $('#ntfy-email').value.trim() : '';
    const server = $('#ntfy-server') && $('#ntfy-server').value.trim() ? $('#ntfy-server').value.trim() : DEFAULT_SETTINGS.ntfyServer;
    const isEmail = channel === 'email';

    if (!isEmail && !topic) {
      showToast('Enter an Ntfy topic first.');
      return;
    }
    if (isEmail && !isValidNtfyEmail(email)) {
      showToast('Enter a valid email address first.');
      return;
    }

    const config = {
      ntfyAppEnabled: !isEmail,
      ntfyEmailEnabled: isEmail,
      ntfyTopic: isEmail ? '' : topic,
      ntfyServer: server,
      ntfyEmail: isEmail ? email : ''
    };

    const originalText = button.textContent;
    testCooldowns.add(channel);
    button.disabled = true;
    button.textContent = 'Sending...';

    try {
      await sendNotification(config, 'LitFarms Test Notification', buildTestMessage());
      button.textContent = 'Notification Sent!';
    } catch (error) {
      console.error('Test notification failed:', error);
      button.textContent = 'Error Sending';
      const checks = [isEmail ? 'email address' : 'Ntfy topic', 'Ntfy server'];
      showToast(`Test notification failed. Check your ${checks.join(' and ')}.`);
    }

    setTimeout(() => {
      button.disabled = false;
      button.textContent = originalText;
      testCooldowns.delete(channel);
    }, 5000);
  }

  // Builds the Appearance pickers from the lists and descriptions in appearance.js.
  function renderAppearancePickers() {
    const themePicker = $('#theme-picker');
    if (themePicker && !themePicker.children.length) {
      let group = '';
      themePicker.innerHTML = THEME_LIST.map(theme => {
        const nextGroup = theme.light ? (theme.id.startsWith('white-') ? 'White' : 'Light') : 'Dark';
        const groupHtml = nextGroup !== group ? `<div class="color-picker-group">${nextGroup}</div>` : '';
        group = nextGroup;
        return `${groupHtml}<button type="button" class="color-swatch" role="radio" aria-checked="false" tabindex="-1" data-value="${escapeHtml(theme.id)}" title="${escapeHtml(theme.label)}">
          <span class="color-swatch-chip" style="--sw-bg:${escapeHtml(theme.swatchBg || '#111111')};--sw-accent:${escapeHtml(theme.swatchAccent || '#e50914')}" aria-hidden="true"></span>
          <span class="color-swatch-name">${escapeHtml(theme.label)}</span>
        </button>`;
      }).join('');
    }

    const designPicker = $('#design-picker');
    if (designPicker && !designPicker.children.length) {
      designPicker.innerHTML = DESIGN_LIST.map(design => `
        <button type="button" class="option-card" role="radio" aria-checked="false" tabindex="-1" data-value="${escapeHtml(design.id)}">
          <span class="option-card-icon sample-${escapeHtml(design.id)}" aria-hidden="true">Aa</span>
          <span class="option-card-copy">
            <span class="option-card-title">${escapeHtml(design.label)}</span>
            <span class="option-card-desc">${escapeHtml(design.desc || '')}</span>
          </span>
          <span class="option-card-check" aria-hidden="true"></span>
        </button>`).join('');
    }

    const layoutPicker = $('#layout-picker');
    if (layoutPicker && !layoutPicker.children.length) {
      layoutPicker.innerHTML = LAYOUT_LIST.map(layout => `
        <button type="button" class="option-card" role="radio" aria-checked="false" tabindex="-1" data-value="${escapeHtml(layout.id)}">
          <span class="option-card-icon layout-sample layout-${escapeHtml(layout.id)}" aria-hidden="true"></span>
          <span class="option-card-copy">
            <span class="option-card-title">${escapeHtml(layout.label)}</span>
            <span class="option-card-desc">${escapeHtml(layout.desc || '')}</span>
          </span>
          <span class="option-card-check" aria-hidden="true"></span>
        </button>`).join('');
    }
  }

  function setPickerValue(picker, value) {
    if (!picker) return;
    const buttons = $$('[role="radio"]', picker);
    if (!buttons.length) return;
    let found = false;
    buttons.forEach(button => {
      const active = !found && button.dataset.value === value;
      if (active) found = true;
      button.setAttribute('aria-checked', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    if (!found) buttons[0].tabIndex = 0;
  }

  // Appearance choices stay in a draft until Save Settings is clicked. The preview follows
  // the draft, while the rest of the page keeps the saved Colors, Theme and layout.
  let appearanceDraft = null;

  function ensureAppearanceDraft() {
    if (!appearanceDraft) {
      appearanceDraft = {
        theme: currentSettings.theme || 'red',
        design: currentSettings.design || 'classic',
        layout: currentSettings.layout || 'classic'
      };
    }
    return appearanceDraft;
  }

  // The preview is a small page mock: top bar, filter bar or side rail, heading, filter
  // controls, a tier group with product cards, and the floating cart. CSS classes swap the
  // layout and theme shapes; preview-color-* classes supply the Colors variables.
  function renderAppearancePreview() {
    const preview = $('#appearance-preview');
    if (!preview || preview.children.length) return;
    preview.innerHTML = `
      <div class="ap-bar">
        <span class="ap-brand">Lit<span>Farms</span></span>
        <span class="ap-nav"><span class="ap-nav-item active">Flower</span><span class="ap-nav-item">Merchandise</span></span>
        <span class="ap-bar-pill">Next check 4:32</span>
        <span class="ap-bar-icon" aria-hidden="true"></span>
        <span class="ap-bar-icon ap-bar-icon-cart" aria-hidden="true"></span>
      </div>
      <div class="ap-body">
        <aside class="ap-rail">
          <div class="ap-rail-head">
            <span class="ap-rail-brand">Lit<span>Farms</span></span>
            <span class="ap-rail-nav">
              <span class="ap-rail-link active">Flower</span>
              <span class="ap-rail-link">Merchandise</span>
            </span>
            <span class="ap-rail-pill">Next check 4:32</span>
          </div>
          <div class="ap-rail-filters">
            <span class="ap-rail-title">Filters</span>
            <span class="ap-rail-search">Search flower...</span>
            <span class="ap-rail-select">All Tiers</span>
            <span class="ap-rail-select">All Types</span>
            <span class="ap-rail-select">Name A&ndash;Z</span>
            <span class="ap-rail-select">View Options</span>
          </div>
        </aside>
        <div class="ap-content">
          <div class="ap-page-head">
            <div class="ap-page-titles">
              <span class="ap-eyebrow">Lab tested &middot; Total THC compliant</span>
              <span class="ap-title">THC Compliant Flower</span>
            </div>
            <span class="ap-count">Showing 50 products</span>
          </div>
          <div class="ap-filters">
            <span class="ap-search">Search flower...</span>
            <span class="ap-chip ap-chip-active">All Tiers</span>
            <span class="ap-chip">All Types</span>
            <span class="ap-chip">Name A&ndash;Z</span>
            <span class="ap-chip">View Options</span>
          </div>
          <div class="ap-group">
            <div class="ap-group-head">
              <span class="ap-group-name">Supreme</span>
              <span class="ap-group-meta">16 products</span>
            </div>
            <div class="ap-cards">
              <div class="ap-card">
                <div class="ap-card-media"><span class="ap-tier-badge">Hybrid</span></div>
                <span class="ap-card-title">Bear Force One</span>
                <span class="ap-card-meta">Supreme &middot; 28G</span>
                <span class="ap-card-foot"><span class="ap-card-price">$99.99</span><span class="ap-card-btn">Add to Cart</span></span>
              </div>
              <div class="ap-card">
                <div class="ap-card-media"><span class="ap-tier-badge is-indica">Indica</span></div>
                <span class="ap-card-title">Black Runtz</span>
                <span class="ap-card-meta">Supreme &middot; 28G</span>
                <span class="ap-card-foot"><span class="ap-card-price">$119.99</span><span class="ap-card-btn">Add to Cart</span></span>
              </div>
            </div>
          </div>
          <span class="ap-cart">Cart &middot; 2</span>
        </div>
      </div>`;
  }

  function updateAppearancePreview() {
    const preview = $('#appearance-preview');
    if (!preview) return;
    const draft = ensureAppearanceDraft();
    const theme = THEMES.includes(draft.theme) ? draft.theme : 'red';
    const design = DESIGNS.includes(draft.design) ? draft.design : 'classic';
    const layout = LAYOUTS.includes(draft.layout) ? draft.layout : 'classic';
    const meta = THEME_META[theme] || {};
    preview.className = `appearance-preview preview-color-${theme}${meta.light ? ' preview-light' : ''} preview-theme-${design} preview-layout-${layout}`;
  }

  function syncAppearanceControls() {
    renderAppearancePreview();
    const draft = ensureAppearanceDraft();
    setPickerValue($('#theme-picker'), draft.theme);
    setPickerValue($('#design-picker'), draft.design);
    setPickerValue($('#layout-picker'), draft.layout);
    updateAppearancePreview();
  }

  function selectAppearanceOption(picker, button) {
    if (!picker || !button) return;
    const value = button.dataset.value;
    if (!value) return;
    setPickerValue(picker, value);
    const draft = ensureAppearanceDraft();
    if (picker.id === 'theme-picker' && THEMES.includes(value)) draft.theme = value;
    else if (picker.id === 'design-picker' && DESIGNS.includes(value)) draft.design = value;
    else if (picker.id === 'layout-picker' && LAYOUTS.includes(value)) draft.layout = value;
    updateAppearancePreview();
  }

  function initAppearancePickers(modal) {
    renderAppearancePickers();
    $$('.color-picker, .option-cards', modal).forEach(picker => {
      picker.addEventListener('click', event => {
        const button = event.target.closest('[role="radio"]');
        if (!button || !picker.contains(button)) return;
        selectAppearanceOption(picker, button);
      });
      picker.addEventListener('keydown', event => {
        const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
        if (!keys.includes(event.key)) return;
        const buttons = $$('[role="radio"]', picker);
        const current = buttons.indexOf(document.activeElement);
        if (current < 0) return;
        event.preventDefault();
        let next = current;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = buttons.length - 1;
        else {
          const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
          next = (current + step + buttons.length) % buttons.length;
        }
        buttons[next].focus();
        selectAppearanceOption(picker, buttons[next]);
      });
    });
  }

  function activateSettingsTab(modal, name) {
    const tabs = $$('.settings-tab', modal);
    if (!tabs.some(tab => tab.dataset.tab === name)) return false;
    tabs.forEach(tab => {
      const isActive = tab.dataset.tab === name;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
    });
    $$('.settings-tab-content', modal).forEach(content => {
      content.classList.toggle('active', content.dataset.content === name);
    });
    const scroller = $('.modal-content', modal);
    if (scroller) scroller.scrollTop = 0;
    return true;
  }

  // Notification panels: In-Browser and Ntfy at the top, then Ntfy App, Ntfy Email,
  // Flower Filters, and Specific Products inside the Ntfy panel.
  function activateNotifTypeTab(modal, name) {
    const tabs = $$('[data-notif-type-tab]', modal);
    if (!tabs.some(tab => tab.dataset.notifTypeTab === name)) return false;
    tabs.forEach(tab => {
      const isActive = tab.dataset.notifTypeTab === name;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
    });
    $$('[data-notif-type-panel]', modal).forEach(panel => {
      const isActive = panel.dataset.notifTypePanel === name;
      panel.classList.toggle('active', isActive);
      panel.hidden = !isActive;
    });
    return true;
  }

  function activateNtfySettingsTab(modal, name) {
    const tabs = $$('[data-ntfy-tab]', modal);
    if (!tabs.some(tab => tab.dataset.ntfyTab === name)) return false;
    tabs.forEach(tab => {
      const isActive = tab.dataset.ntfyTab === name;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
    });
    $$('[data-ntfy-panel]', modal).forEach(panel => {
      const isActive = panel.dataset.ntfyPanel === name;
      panel.classList.toggle('active', isActive);
      panel.hidden = !isActive;
    });
    return true;
  }

  // Status labels follow the setup: a Ntfy channel turns on when its field is filled in,
  // and clean read mode turns off the in-browser event switches.
  function syncNotificationStates() {
    const browserToggle = $('#browser-notifications-enabled');
    const cleanToggle = $('#browser-clean-read');
    const browserOn = browserToggle ? browserToggle.checked : currentSettings.browserNotificationsEnabled !== false;
    const cleanRead = cleanToggle ? cleanToggle.checked : currentSettings.browserCleanRead !== false;
    const topic = $('#ntfy-topic') ? $('#ntfy-topic').value.trim() : (currentSettings.ntfyTopic || '').trim();
    const email = $('#ntfy-email') ? $('#ntfy-email').value.trim() : (currentSettings.ntfyEmail || '').trim();
    const appOn = !!topic;
    const emailOn = isValidNtfyEmail(email);

    const setStatePill = (selector, text, on) => {
      const el = $(selector);
      if (!el) return;
      el.textContent = text;
      el.classList.toggle('is-on', on);
    };
    setStatePill('[data-notif-type-state="browser"]', browserOn ? 'On' : 'Off', browserOn);
    const ntfyCount = (appOn ? 1 : 0) + (emailOn ? 1 : 0);
    setStatePill('[data-notif-type-state="ntfy"]', ntfyCount === 2 ? 'App + Email' : ntfyCount === 1 ? 'On' : 'Off', ntfyCount > 0);

    const setChannelStatus = (channel, on, onText, offText) => {
      const line = $(`[data-channel-status="${channel}"]`);
      const textEl = $(`[data-channel-status-text="${channel}"]`);
      if (line) line.classList.toggle('is-on', on);
      if (textEl) textEl.textContent = on ? onText : offText;
    };
    setChannelStatus('app', appOn,
      `App alerts are on. They send to topic "${topic}".`,
      'App alerts are off. Add an Ntfy topic to turn them on.');
    setChannelStatus('email', emailOn,
      `Email alerts are on. They send to ${email}.`,
      'Email alerts are off. Add an email address to turn them on.');

    const eventGroup = $('#browser-event-toggles');
    if (eventGroup) {
      eventGroup.classList.toggle('is-overridden', cleanRead);
      $$('input[type="checkbox"]', eventGroup).forEach(input => { input.disabled = cleanRead; });
    }
  }

  function populateSettingsForm() {
    const performanceToggle = $('#performance-mode');
    if (performanceToggle) performanceToggle.checked = !!currentSettings.performanceMode;

    const topicInput = $('#ntfy-topic');
    const emailInput = $('#ntfy-email');
    const serverInput = $('#ntfy-server');
    if (topicInput) topicInput.value = currentSettings.ntfyTopic || '';
    if (emailInput) emailInput.value = currentSettings.ntfyEmail || '';
    if (serverInput) serverInput.value = currentSettings.ntfyServer || DEFAULT_SETTINGS.ntfyServer;

    const setToggle = (selector, value) => {
      const input = $(selector);
      if (input) input.checked = value !== false;
    };
    setToggle('#browser-notifications-enabled', currentSettings.browserNotificationsEnabled);
    setToggle('#browser-clean-read', currentSettings.browserCleanRead);
    setToggle('#browser-notify-new', currentSettings.browserNotifyNew);
    setToggle('#browser-notify-stock', currentSettings.browserNotifyStock);
    setToggle('#browser-notify-removed', currentSettings.browserNotifyRemoved);
    setToggle('#app-notify-new', currentSettings.appNotifyNew);
    setToggle('#app-notify-stock', currentSettings.appNotifyStock);
    setToggle('#app-notify-removed', currentSettings.appNotifyRemoved);
    setToggle('#email-notify-new', currentSettings.emailNotifyNew);
    setToggle('#email-notify-stock', currentSettings.emailNotifyStock);
    setToggle('#email-notify-removed', currentSettings.emailNotifyRemoved);

    setChipValues($('#tier-chips'), currentSettings.notificationTiers);
    setChipValues($('#weight-chips'), currentSettings.notificationWeights);
    updateNotificationFilterSummaries();

    // Opening the modal starts the appearance preview from the saved appearance choices.
    appearanceDraft = {
      theme: currentSettings.theme || 'red',
      design: currentSettings.design || 'classic',
      layout: currentSettings.layout || 'classic'
    };
    syncAppearanceControls();
    syncNotificationStates();

    renderSettingsProductList();
  }

  // Appearance choices come from the draft only when Save Settings is clicked. Other
  // controls autosave as you go and keep the saved appearance choices.
  function collectSettingsFromForm(includeAppearance = false) {
    const themeValue = includeAppearance && appearanceDraft ? appearanceDraft.theme : currentSettings.theme;
    const designValue = includeAppearance && appearanceDraft ? appearanceDraft.design : currentSettings.design;
    const layoutValue = includeAppearance && appearanceDraft ? appearanceDraft.layout : currentSettings.layout;
    const isChecked = (selector, fallback) => {
      const input = $(selector);
      return input ? input.checked : fallback;
    };
    return {
      notificationTiers: getChipValues($('#tier-chips')),
      notificationWeights: getChipValues($('#weight-chips')),
      appNotifyNew: isChecked('#app-notify-new', true),
      appNotifyStock: isChecked('#app-notify-stock', true),
      appNotifyRemoved: isChecked('#app-notify-removed', true),
      emailNotifyNew: isChecked('#email-notify-new', true),
      emailNotifyStock: isChecked('#email-notify-stock', true),
      emailNotifyRemoved: isChecked('#email-notify-removed', true),
      browserNotifyNew: isChecked('#browser-notify-new', true),
      browserNotifyStock: isChecked('#browser-notify-stock', true),
      browserNotifyRemoved: isChecked('#browser-notify-removed', true),
      browserCleanRead: isChecked('#browser-clean-read', true),
      // Keep saved choices when the product list is not loaded yet (for example, before the first fetch).
      specificProducts: $$('#product-select .product-select-item').length
        ? $$('#product-select input[type="checkbox"]:checked').map(box => box.value)
        : (currentSettings.specificProducts || []).slice(),
      ntfyTopic: $('#ntfy-topic') ? $('#ntfy-topic').value.trim() : '',
      ntfyServer: $('#ntfy-server') && $('#ntfy-server').value.trim() ? $('#ntfy-server').value.trim() : DEFAULT_SETTINGS.ntfyServer,
      ntfyEmail: $('#ntfy-email') ? $('#ntfy-email').value.trim() : '',
      performanceMode: $('#performance-mode') ? $('#performance-mode').checked : false,
      theme: THEMES.includes(themeValue) ? themeValue : 'red',
      design: DESIGNS.includes(designValue) ? designValue : 'classic',
      layout: LAYOUTS.includes(layoutValue) ? layoutValue : 'classic',
      browserNotificationsEnabled: isChecked('#browser-notifications-enabled', true)
    };
  }

  function applySettings(newSettings) {
    const notificationsWereEnabled = currentSettings.browserNotificationsEnabled !== false;
    currentSettings = { ...DEFAULT_SETTINGS, ...newSettings };
    saveSettingsToStorage();
    applyTheme(currentSettings.theme);
    applyDesign(currentSettings.design);
    applyLayout(currentSettings.layout);
    applyPerformanceMode();
    if (notificationsWereEnabled && currentSettings.browserNotificationsEnabled === false) clearBrowserNotifications();
  }

  // Each settings control saves as soon as it changes, so a page refresh keeps it.
  function autoSaveSettingsFromForm() {
    applySettings(collectSettingsFromForm());
    syncNotificationStates();
  }

  function saveSettingsFromForm() {
    const modal = $('#settings-modal');
    if (!modal) return;

    // Save applies the appearance draft along with the other tabs.
    applySettings(collectSettingsFromForm(true));
    appearanceDraft = null;
    closeModal(modal);
    showToast('Settings saved');
  }

  function initSettingsUI() {
    const modal = $('#settings-modal');
    if (!modal) return;

    // Tabs
    const tabsBar = $('.settings-tabs', modal);
    const tabs = $$('.settings-tab', modal);
    tabs.forEach(tab => {
      tab.addEventListener('click', () => activateSettingsTab(modal, tab.dataset.tab));
    });
    if (tabsBar) {
      tabsBar.addEventListener('keydown', event => {
        const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
        if (!keys.includes(event.key)) return;
        const current = tabs.indexOf(document.activeElement);
        if (current < 0) return;
        event.preventDefault();
        let next = current;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else next = (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].focus();
        activateSettingsTab(modal, tabs[next].dataset.tab);
      });
    }
    $$('[data-goto-tab]', modal).forEach(button => {
      button.addEventListener('click', () => {
        const target = button.dataset.gotoTab;
        if (activateSettingsTab(modal, target)) {
          const targetTab = tabs.find(item => item.dataset.tab === target);
          if (targetTab) targetTab.focus();
        }
      });
    });

    // Appearance pickers
    initAppearancePickers(modal);

    // Notification panel tabs: In-Browser / Ntfy, then the Ntfy tabs.
    const notifTypeTabs = $$('[data-notif-type-tab]', modal);
    notifTypeTabs.forEach(tab => tab.addEventListener('click', () => activateNotifTypeTab(modal, tab.dataset.notifTypeTab)));
    const bindTabKeys = (bar, tabList, activate) => {
      if (!bar) return;
      bar.addEventListener('keydown', event => {
        const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
        if (!keys.includes(event.key)) return;
        const current = tabList.indexOf(document.activeElement);
        if (current < 0) return;
        event.preventDefault();
        let next = current;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabList.length - 1;
        else next = (current + (event.key === 'ArrowRight' ? 1 : -1) + tabList.length) % tabList.length;
        tabList[next].focus();
        activate(tabList[next]);
      });
    };
    bindTabKeys($('.notif-switcher', modal), notifTypeTabs, tab => activateNotifTypeTab(modal, tab.dataset.notifTypeTab));
    const ntfyTabs = $$('[data-ntfy-tab]', modal);
    ntfyTabs.forEach(tab => tab.addEventListener('click', () => activateNtfySettingsTab(modal, tab.dataset.ntfyTab)));
    bindTabKeys($('.settings-subtabs', modal), ntfyTabs, tab => activateNtfySettingsTab(modal, tab.dataset.ntfyTab));

    // Filter chips
    $$('.filter-chips', modal).forEach(group => {
      group.addEventListener('change', event => {
        const checkbox = event.target.closest('input[type="checkbox"]');
        if (!checkbox) return;
        const boxes = $$('input[type="checkbox"]', group);
        const allBox = boxes.find(box => box.value === 'all');

        if (checkbox.value === 'all') {
          if (checkbox.checked) boxes.forEach(box => { if (box !== checkbox) box.checked = false; });
        } else if (checkbox.checked && allBox) {
          allBox.checked = false;
        }

        if (!boxes.some(box => box.checked) && allBox) allBox.checked = true;
        updateNotificationFilterSummaries();
      });
    });

    const productSearch = $('#product-search');
    if (productSearch) {
      productSearch.addEventListener('input', event => filterSettingsProductList(event.target.value));
    }

    const deselectButton = $('#deselect-all-products');
    if (deselectButton) {
      deselectButton.addEventListener('click', () => {
        $$('#product-select input[type="checkbox"]').forEach(box => { box.checked = false; });
        updateSelectedProductsCount();
        autoSaveSettingsFromForm();
      });
    }

    const productSelect = $('#product-select');
    if (productSelect) {
      productSelect.addEventListener('change', event => {
        if (event.target.matches('input[type="checkbox"]')) updateSelectedProductsCount();
      });
    }

    const generateButton = $('#generate-topic');
    if (generateButton) {
      generateButton.addEventListener('click', () => {
        const input = $('#ntfy-topic');
        if (input) {
          input.value = generateTopic();
          autoSaveSettingsFromForm();
        }
      });
    }

    // Every change in the settings modal saves right away, except Appearance choices.
    // The Save Settings button applies Appearance and closes the modal.
    modal.addEventListener('change', event => {
      if (event.target && event.target.id === 'product-search') return;
      autoSaveSettingsFromForm();
    });
    // Text fields save as you type.
    ['#ntfy-topic', '#ntfy-email', '#ntfy-server'].forEach(selector => {
      const field = $(selector, modal);
      if (field) field.addEventListener('input', autoSaveSettingsFromForm);
    });

    $$('[data-test-channel]', modal).forEach(button => {
      button.addEventListener('click', () => testNotifications(button.dataset.testChannel, button));
    });

    const saveButton = $('.save-settings', modal);
    if (saveButton) saveButton.addEventListener('click', saveSettingsFromForm);

    const resetAppearanceButton = $('#reset-appearance-btn');
    if (resetAppearanceButton) {
      resetAppearanceButton.addEventListener('click', () => {
        const draft = ensureAppearanceDraft();
        draft.theme = 'red';
        draft.design = 'classic';
        draft.layout = 'classic';
        syncAppearanceControls();
        showToast('Appearance reset in the preview. Click Save Settings to apply.');
      });
    }

    const resetSettingsButton = $('#reset-settings-btn');
    if (resetSettingsButton) {
      let resetTimer = null;
      const resetLabel = resetSettingsButton.textContent;
      const disarmReset = () => {
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = null;
        resetSettingsButton.classList.remove('is-confirming');
        resetSettingsButton.textContent = resetLabel;
      };
      resetSettingsButton.addEventListener('click', () => {
        if (!resetSettingsButton.classList.contains('is-confirming')) {
          resetSettingsButton.classList.add('is-confirming');
          resetSettingsButton.textContent = 'Click Again to Confirm';
          resetTimer = setTimeout(disarmReset, 4000);
          return;
        }
        disarmReset();
        applySettings({ ...DEFAULT_SETTINGS });
        populateSettingsForm();
        showToast('Settings reset to defaults');
      });
    }

    const forceRefreshButton = $('#force-refresh-btn');
    if (forceRefreshButton) forceRefreshButton.addEventListener('click', forceRefreshProducts);
  }

  function openSettingsModal() {
    const modal = $('#settings-modal');
    if (!modal) return;
    // The merchandise page keeps only merchandise in state. Use the flower cache for the
    // Specific Products list, and fetch the flower list once when there is no cache yet.
    if (PAGE !== 'flower' && !state.products.length) {
      const cachedFlower = readCache('flower');
      if (cachedFlower) {
        state.products = cachedFlower.products;
      } else {
        fetchFreshProducts('flower')
          .then(products => {
            state.products = products;
            if (modal.classList.contains('open')) renderSettingsProductList();
          })
          .catch(() => {});
      }
    }
    populateSettingsForm();
    openModal(modal);
    const content = $('.modal-content', modal);
    if (content) content.scrollTop = 0;
  }

  /* ------------------------------------------------------------------------
     Product update checks and notifications
     ------------------------------------------------------------------------ */

  let countdownTimerId = null;
  let nextCheckAt = 0;
  let scheduledMinutesKey = '';
  let isCheckingProducts = false;
  let lastCountdownText = '';

  function currentDataKind() {
    return PAGE === 'merch' ? 'merch' : 'flower';
  }

  function updateCountdownDisplay() {
    const el = $('.countdown-time');
    if (!el) return;
    const remaining = Math.max(0, nextCheckAt - Date.now());
    const totalSeconds = Math.max(0, Math.ceil(remaining / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const text = `${minutes}:${String(seconds).padStart(2, '0')}`;
    if (text === lastCountdownText) return;
    lastCountdownText = text;
    el.textContent = text;
    const wrapper = el.closest('.live-status');
    if (wrapper) wrapper.setAttribute('aria-label', `Next Check in: ${text}`);
  }

  // Every open page counts down to the same UTC refresh times from the product history
  // file, so the timer stays in step for all visitors and across both pages.
  function scheduleNextCheck() {
    nextCheckAt = nextRefreshSlot(Date.now());
    scheduledMinutesKey = getRefreshMinutes().join(',');
    // An open page counts as visited, so a reload after a check is not a return visit.
    writeLastVisit(currentDataKind());
    updateCountdownDisplay();
  }

  function syncScheduleFromHistory() {
    if (!countdownTimerId || isCheckingProducts) return;
    if (getRefreshMinutes().join(',') !== scheduledMinutesKey) scheduleNextCheck();
  }

  function tickCountdown() {
    if (!nextCheckAt) scheduleNextCheck();
    if (Date.now() >= nextCheckAt && !isCheckingProducts) runUpdateCheck();
    updateCountdownDisplay();
  }

  function startCountdownTicker() {
    if (countdownTimerId) return;
    scheduleNextCheck();
    countdownTimerId = setInterval(tickCountdown, 250);
  }

  function initUpdateChecker() {
    startCountdownTicker();
  }

  function isSpecificNotificationProduct(product) {
    const specific = currentSettings.specificProducts || [];
    return Boolean(product && specific.length && specific.includes(product.handle));
  }

  function variantMatchesNotificationFilters(variant, product = null) {
    // Selecting a specific product overrides the tier and weight filters.
    if (product && isSpecificNotificationProduct(product)) return true;
    const tiers = currentSettings.notificationTiers && currentSettings.notificationTiers.length
      ? currentSettings.notificationTiers
      : ['all'];
    const weights = currentSettings.notificationWeights && currentSettings.notificationWeights.length
      ? currentSettings.notificationWeights
      : ['all'];
    // A 28G Smalls variant matches both its own tier and its base tier (Essential, Preferred or Supreme).
    const tierMatch = tiers.includes('all') || tiers.includes(variant.correctedTier) ||
      (variant.correctedTier === SMALLS_TIER && tiers.includes(variant.baseTier));
    return tierMatch && (weights.includes('all') || weights.includes(variant.correctedWeight));
  }

  function productMatchesNotificationFilters(product) {
    const specific = currentSettings.specificProducts || [];
    if (specific.length) return isSpecificNotificationProduct(product);
    return processFlowerVariants(product, { splitSmalls: true }).some(variant => variantMatchesNotificationFilters(variant));
  }

  // A product can list 28G Smalls under more than one base tier. Each base tier is its own
  // slot, so notifications keep Supreme 28G SMALLS apart from Essential 28G SMALLS.
  function firstVariantBySlot(product) {
    const slots = new Map();
    processFlowerVariants(product, { splitSmalls: true }).forEach(variant => {
      const tier = BASE_TIERS.includes(variant.baseTier) ? variant.baseTier : variant.correctedTier;
      const key = `${tier}|${variant.correctedWeight}`;
      if (!slots.has(key)) slots.set(key, variant);
    });
    return slots;
  }

  /* ---- Change notifications from the GitHub product history file ---- */

  const emptyHistoryChanges = () => ({ new: [], stockChanged: [], removed: [] });

  function readSeenChangeIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(PRODUCT_CHANGE_SEEN_KEY) || '{}');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
      const seen = {};
      ['flower', 'merch'].forEach(kind => {
        if (Number.isInteger(raw[kind]) && raw[kind] >= 0) seen[kind] = raw[kind];
      });
      return seen;
    } catch (error) {
      return {};
    }
  }

  function writeSeenChangeIds(seen) {
    try {
      localStorage.setItem(PRODUCT_CHANGE_SEEN_KEY, JSON.stringify(seen));
    } catch (error) {
      /* ignore storage errors */
    }
  }

  // A visit counts as "after a while" when at least one shared refresh interval
  // (one hour) has passed since the last visit to the same page.
  const RETURN_VISIT_GAP_MS = 60 * 60 * 1000;

  function readLastVisits() {
    try {
      const raw = JSON.parse(localStorage.getItem(LAST_VISIT_KEY) || '{}');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
      const visits = {};
      ['flower', 'merch'].forEach(name => {
        const time = Number(raw[name]);
        if (Number.isFinite(time) && time > 0) visits[name] = time;
      });
      return visits;
    } catch (error) {
      return {};
    }
  }

  function readLastVisit(kind) {
    const visits = readLastVisits();
    return Object.prototype.hasOwnProperty.call(visits, kind) ? visits[kind] : 0;
  }

  function writeLastVisit(kind, time = Date.now()) {
    try {
      const visits = readLastVisits();
      visits[kind] = time;
      localStorage.setItem(LAST_VISIT_KEY, JSON.stringify(visits));
    } catch (error) {
      /* ignore storage errors */
    }
  }

  function readCacheTime(kind) {
    try {
      const time = Number(localStorage.getItem(CACHE_KEYS[kind].time));
      return Number.isFinite(time) && time > 0 ? time : 0;
    } catch (error) {
      return 0;
    }
  }

  // Saves the new visit at once, so a reload a moment later is not a return visit.
  // Returns the last visit time and whether it was an hour ago or more. Browsers
  // from before the last-visit key use the saved product time as a close estimate;
  // a brand-new browser has neither time, so its first visit stays quiet.
  function beginVisit(kind) {
    const previous = readLastVisit(kind) || readCacheTime(kind);
    const now = Date.now();
    writeLastVisit(kind, now);
    return { previous, fromVisit: !!(previous && now - previous >= RETURN_VISIT_GAP_MS) };
  }

  // Reads the change updates that this browser has not seen yet. The first read on a
  // browser saves the current file as the starting point, so old changes stay quiet,
  // unless options.sinceMs gives a known last visit time.
  function collectHistoryChanges(kind, options = {}) {
    const result = { changes: emptyHistoryChanges(), hasUpdates: false };
    const data = productHistoryStore.data;
    if (!data) return result;
    const latestId = data.changeId || 0;
    const seen = readSeenChangeIds();
    if (!Number.isInteger(seen[kind])) {
      // First read on this browser. With a known last visit (a browser from before the
      // seen key), show the updates recorded after that visit. A brand-new browser
      // saves the current file as the starting point, so old changes stay quiet.
      const updates = options.sinceMs
        ? (data.updates || []).filter(update => update.kind === kind && update.atMs > options.sinceMs)
        : [];
      result.hasUpdates = updates.length > 0;
      if (updates.length) {
        result.changes = kind === 'merch' ? buildMerchChangesFromUpdates(updates) : buildFlowerChangesFromUpdates(updates);
      }
      seen[kind] = latestId;
      writeSeenChangeIds(seen);
      return result;
    }
    const previousId = seen[kind];
    // A file that starts again from a lower change id becomes the new starting point.
    if (latestId < previousId) {
      seen[kind] = latestId;
      writeSeenChangeIds(seen);
      return result;
    }
    if (latestId === previousId) return result;
    const updates = (data.updates || []).filter(update => update.kind === kind && update.id > previousId);
    result.hasUpdates = updates.length > 0;
    if (updates.length) {
      result.changes = kind === 'merch' ? buildMerchChangesFromUpdates(updates) : buildFlowerChangesFromUpdates(updates);
    }
    seen[kind] = latestId;
    writeSeenChangeIds(seen);
    return result;
  }

  // Shows the unseen history changes in the panel and sends Ntfy alerts for flower.
  // Returns true when the panel got a change notice.
  async function showHistoryUpdateChanges(kind, historyResult, options = {}) {
    const changes = historyResult.changes;
    const browserChanges = collectBrowserChanges(changes);
    const hasBrowser = hasBrowserChanges(browserChanges);
    if (hasBrowser) showChangesBrowserNotification(kind, browserChanges, options);
    if (kind === 'flower' && historyResult.hasUpdates) await handleChanges(changes);
    return hasBrowser;
  }

  // Shows the unseen history changes on page load. A return visit always gets an answer:
  // the changes since the last visit, a "No changes since your last visit" notice, or
  // "Check failed" when the product history file cannot be loaded.
  async function showVisitHistoryNotice(kind, fromVisit, sinceMs = 0) {
    if (productHistoryStore.failed || productHistoryStore.status === 'empty') {
      if (fromVisit) showCheckFailedBrowserNotification(kind);
      return false;
    }
    const hasChanges = await showHistoryUpdateChanges(kind, collectHistoryChanges(kind, { sinceMs }), { fromVisit });
    if (!hasChanges && fromVisit) showNoChangesBrowserNotification(kind, { fromVisit: true });
    return hasChanges;
  }

  // Builds a processed flower variant from a history line (tier|weight) and a price.
  function historyFlowerVariant(handle, key, priceCents, available, baseTier) {
    const [tier, weight] = String(key).split('|');
    const base = BASE_TIERS.includes(baseTier) ? baseTier : (tier === SMALLS_TIER ? 'Essential' : tier);
    const rawProduct = {
      id: handle,
      handle,
      title: '',
      tags: [],
      options: [],
      images: [],
      variants: [{
        id: `${handle}|${key}`,
        title: '',
        option1: weight,
        option2: base,
        option3: null,
        price: (priceCents / 100).toFixed(2),
        compare_at_price: null,
        available: !!available
      }]
    };
    return processFlowerVariants(rawProduct, { splitSmalls: true })[0] || null;
  }

  // Older change updates used the "28G Smalls" tier for 28g (Smalls) lines and stored the
  // base tier beside it. Use the base-tier key so entries from before and after the
  // change join the same slot.
  function historyLineKey(key, baseTier) {
    const weight = String(key || '').split('|')[1] || '';
    if (weight === SMALLS_WEIGHT && BASE_TIERS.includes(baseTier)) return `${baseTier}|${weight}`;
    return key;
  }

  function historyFlowerProduct(handle, title, lines) {
    const variants = [];
    (lines || []).forEach(line => {
      if (!(line.priceCents > 0)) return;
      const variant = historyFlowerVariant(handle, line.key, line.priceCents, line.available, line.baseTier);
      if (variant) variants.push(variant);
    });
    return { id: handle, handle, title: title || handle, tags: [], options: [], images: [], variants };
  }

  function historyFlowerChangedProduct(handle, title, variants) {
    const changedVariants = [];
    const matchVariants = [];
    (variants || []).forEach(entry => {
      if (entry.isNew) {
        const variant = historyFlowerVariant(handle, entry.key, entry.priceCents, entry.available, entry.baseTier);
        if (!variant) return;
        changedVariants.push({ ...variant, isNewVariant: true });
        matchVariants.push(variant);
        return;
      }
      if (entry.isRemoved) {
        const oldPrice = entry.oldPriceCents || entry.priceCents;
        const variant = historyFlowerVariant(handle, entry.key, oldPrice, true, entry.baseTier);
        if (!variant) return;
        changedVariants.push({
          ...variant,
          priceNumber: 0,
          price: '0.00',
          available: false,
          oldPrice: oldPrice / 100,
          oldAvailable: true,
          isRemovedVariant: true
        });
        matchVariants.push(variant);
        return;
      }
      const variant = historyFlowerVariant(handle, entry.key, entry.priceCents, entry.available, entry.baseTier);
      if (!variant) return;
      changedVariants.push({ ...variant, oldPrice: entry.oldPriceCents / 100, oldAvailable: !!entry.oldAvailable });
      matchVariants.push(variant);
    });
    return {
      id: handle,
      handle,
      title: title || handle,
      tags: [],
      options: [],
      images: [],
      variants: matchVariants,
      changedVariants
    };
  }

  function diffFlowerHistoryLines(baseline, finalLines) {
    const variants = [];
    const keys = new Set([...baseline.keys(), ...finalLines.keys()]);
    keys.forEach(key => {
      const before = baseline.get(key);
      const after = finalLines.get(key);
      if (before && !after) {
        if (!before.available) return;
        variants.push({
          key, isRemoved: true, priceCents: before.priceCents, available: false,
          oldPriceCents: before.priceCents, oldAvailable: true, baseTier: before.baseTier || ''
        });
        return;
      }
      if (!before && after) {
        variants.push({ key, isNew: true, priceCents: after.priceCents, available: !!after.available, baseTier: after.baseTier || '' });
        return;
      }
      const oldAvailable = !!before.available;
      const newAvailable = !!after.available;
      const availabilityChanged = oldAvailable !== newAvailable;
      const priceChanged = before.priceCents !== after.priceCents && (oldAvailable || newAvailable);
      if (availabilityChanged || priceChanged) {
        variants.push({
          key, priceCents: after.priceCents, available: newAvailable,
          oldPriceCents: before.priceCents, oldAvailable, baseTier: after.baseTier || before.baseTier || ''
        });
      }
    });
    return variants;
  }

  // Folds line events for the same slot into one visible change.
  function foldFlowerHistoryEvents(events) {
    const slots = new Map();
    events.forEach(entry => {
      const key = historyLineKey(entry.key, entry.baseTier);
      let slot = slots.get(key);
      if (!slot) {
        slot = { key, baseTier: '', isNew: false, removed: false, start: null, cur: null };
        slots.set(key, slot);
      }
      if (entry.baseTier) slot.baseTier = entry.baseTier;
      if (entry.isNew) {
        slot.isNew = true;
        slot.removed = false;
        slot.start = null;
        slot.cur = { priceCents: entry.priceCents, available: !!entry.available };
        return;
      }
      if (entry.isRemoved) {
        if (!slot.isNew && !slot.start) {
          slot.start = { priceCents: entry.oldPriceCents || entry.priceCents, available: !!entry.oldAvailable };
        }
        slot.removed = true;
        slot.cur = null;
        return;
      }
      if (!slot.isNew && !slot.start) {
        slot.start = { priceCents: entry.oldPriceCents, available: !!entry.oldAvailable };
      }
      slot.removed = false;
      slot.cur = { priceCents: entry.priceCents, available: !!entry.available };
    });
    const out = [];
    slots.forEach(slot => {
      if (slot.isNew) {
        if (!slot.removed && slot.cur) {
          out.push({ key: slot.key, isNew: true, priceCents: slot.cur.priceCents, available: slot.cur.available, baseTier: slot.baseTier });
        }
        return;
      }
      if (!slot.start) return;
      if (slot.removed || !slot.cur) {
        if (slot.start.available) {
          out.push({
            key: slot.key, isRemoved: true, priceCents: slot.start.priceCents, available: false,
            oldPriceCents: slot.start.priceCents, oldAvailable: true, baseTier: slot.baseTier
          });
        }
        return;
      }
      const availabilityChanged = slot.start.available !== slot.cur.available;
      const priceChanged = slot.start.priceCents !== slot.cur.priceCents && (slot.start.available || slot.cur.available);
      if (availabilityChanged || priceChanged) {
        out.push({
          key: slot.key, priceCents: slot.cur.priceCents, available: slot.cur.available,
          oldPriceCents: slot.start.priceCents, oldAvailable: slot.start.available, baseTier: slot.baseTier
        });
      }
    });
    return out;
  }

  function buildFlowerChangesFromUpdates(updates) {
    const handles = new Map();
    let order = 0;
    const getState = (handle, title) => {
      if (!handles.has(handle)) handles.set(handle, { handle, title: title || handle, order: order++, events: [] });
      const state = handles.get(handle);
      if (title) state.title = title;
      return state;
    };
    updates.forEach(update => {
      (update.added || []).forEach(item => getState(item.handle, item.title).events.push({ type: 'added', lines: item.lines || [] }));
      (update.changed || []).forEach(item => {
        const state = getState(item.handle, item.title);
        (item.variants || []).forEach(entry => state.events.push({ type: 'line', entry }));
      });
      (update.removed || []).forEach(item => getState(item.handle, item.title).events.push({ type: 'removed', lines: item.lines || [] }));
    });

    const changes = emptyHistoryChanges();
    [...handles.values()].sort((a, b) => a.order - b.order).forEach(state => {
      const productEvents = state.events.filter(event => event.type !== 'line');
      const firstProduct = productEvents[0] || null;
      const lastProduct = productEvents[productEvents.length - 1] || null;

      // Added and removed again in the same unseen window: no net change.
      if (firstProduct && firstProduct.type === 'added' && lastProduct.type === 'removed') return;

      if (lastProduct && lastProduct.type === 'removed') {
        changes.removed.push(historyFlowerProduct(state.handle, state.title, lastProduct.lines));
        return;
      }

      if (lastProduct && lastProduct.type === 'added') {
        const lastIndex = state.events.lastIndexOf(lastProduct);
        const finalLines = new Map();
        (lastProduct.lines || []).forEach(line => {
          const key = historyLineKey(line.key, line.baseTier);
          finalLines.set(key, { ...line, key });
        });
        state.events.slice(lastIndex + 1).forEach(event => {
          if (event.type !== 'line') return;
          const entry = event.entry;
          const key = historyLineKey(entry.key, entry.baseTier);
          if (entry.isRemoved) finalLines.delete(key);
          else finalLines.set(key, { key, priceCents: entry.priceCents, available: !!entry.available, baseTier: entry.baseTier || '' });
        });
        if (!firstProduct || firstProduct.type === 'added') {
          const product = historyFlowerProduct(state.handle, state.title, Array.from(finalLines.values()));
          if (product.variants.length) changes.new.push(product);
          return;
        }
        // Removed and then listed again: compare the old lines with the new lines.
        const baseline = new Map();
        (firstProduct.lines || []).forEach(line => {
          const key = historyLineKey(line.key, line.baseTier);
          baseline.set(key, { ...line, key });
        });
        const variants = diffFlowerHistoryLines(baseline, finalLines);
        if (variants.length) changes.stockChanged.push(historyFlowerChangedProduct(state.handle, state.title, variants));
        return;
      }

      const lineEvents = state.events.filter(event => event.type === 'line').map(event => event.entry);
      const variants = foldFlowerHistoryEvents(lineEvents);
      if (variants.length) changes.stockChanged.push(historyFlowerChangedProduct(state.handle, state.title, variants));
    });
    return changes;
  }

  function historyMerchChangedProduct(handle, title, variants) {
    const changedVariants = [];
    (variants || []).forEach(entry => {
      const label = entry.label || 'Option';
      if (entry.isNew) {
        changedVariants.push({
          label, priceNumber: entry.priceCents / 100, price: (entry.priceCents / 100).toFixed(2),
          available: !!entry.available, isNewVariant: true
        });
        return;
      }
      if (entry.isRemoved) {
        const oldPriceCents = entry.oldPriceCents || entry.priceCents;
        changedVariants.push({
          label, priceNumber: 0, price: '0.00', available: false,
          oldPrice: oldPriceCents / 100, oldAvailable: true, isRemovedVariant: true
        });
        return;
      }
      changedVariants.push({
        label, priceNumber: entry.priceCents / 100, price: (entry.priceCents / 100).toFixed(2),
        available: !!entry.available, oldPrice: entry.oldPriceCents / 100, oldAvailable: !!entry.oldAvailable
      });
    });
    return {
      id: handle,
      handle,
      title: title || handle,
      tags: [],
      options: [],
      images: [],
      variants: changedVariants.slice(),
      changedVariants
    };
  }

  function diffMerchHistoryVariants(baseline, finalVariants) {
    const variants = [];
    const ids = new Set([...baseline.keys(), ...finalVariants.keys()]);
    ids.forEach(id => {
      const before = baseline.get(id);
      const after = finalVariants.get(id);
      if (before && !after) {
        if (!before.available) return;
        variants.push({
          id, label: before.label, priceCents: before.priceCents, available: false,
          oldPriceCents: before.priceCents, oldAvailable: true, isNew: false, isRemoved: true
        });
        return;
      }
      if (!before && after) {
        variants.push({
          id, label: after.label, priceCents: after.priceCents, available: !!after.available,
          oldPriceCents: 0, oldAvailable: false, isNew: true, isRemoved: false
        });
        return;
      }
      const oldAvailable = !!before.available;
      const newAvailable = !!after.available;
      const availabilityChanged = oldAvailable !== newAvailable;
      const priceChanged = before.priceCents !== after.priceCents && (oldAvailable || newAvailable);
      if (availabilityChanged || priceChanged) {
        variants.push({
          id, label: after.label || before.label, priceCents: after.priceCents, available: newAvailable,
          oldPriceCents: before.priceCents, oldAvailable, isNew: false, isRemoved: false
        });
      }
    });
    return variants;
  }

  // Folds option events for the same merchandise option into one visible change.
  function foldMerchHistoryEvents(events) {
    const slots = new Map();
    events.forEach(entry => {
      const key = entry.id || entry.label;
      let slot = slots.get(key);
      if (!slot) {
        slot = { id: entry.id || '', label: entry.label || 'Option', isNew: false, removed: false, start: null, cur: null };
        slots.set(key, slot);
      }
      if (entry.label) slot.label = entry.label;
      if (entry.isNew) {
        slot.isNew = true;
        slot.removed = false;
        slot.start = null;
        slot.cur = { priceCents: entry.priceCents, available: !!entry.available };
        return;
      }
      if (entry.isRemoved) {
        if (!slot.isNew && !slot.start) {
          slot.start = { priceCents: entry.oldPriceCents || entry.priceCents, available: !!entry.oldAvailable };
        }
        slot.removed = true;
        slot.cur = null;
        return;
      }
      if (!slot.isNew && !slot.start) {
        slot.start = { priceCents: entry.oldPriceCents, available: !!entry.oldAvailable };
      }
      slot.removed = false;
      slot.cur = { priceCents: entry.priceCents, available: !!entry.available };
    });
    const out = [];
    slots.forEach(slot => {
      if (slot.isNew) {
        if (!slot.removed && slot.cur) {
          out.push({
            id: slot.id, label: slot.label, priceCents: slot.cur.priceCents, available: slot.cur.available,
            oldPriceCents: 0, oldAvailable: false, isNew: true, isRemoved: false
          });
        }
        return;
      }
      if (!slot.start) return;
      if (slot.removed || !slot.cur) {
        if (slot.start.available) {
          out.push({
            id: slot.id, label: slot.label, priceCents: slot.start.priceCents, available: false,
            oldPriceCents: slot.start.priceCents, oldAvailable: true, isNew: false, isRemoved: true
          });
        }
        return;
      }
      const availabilityChanged = slot.start.available !== slot.cur.available;
      const priceChanged = slot.start.priceCents !== slot.cur.priceCents && (slot.start.available || slot.cur.available);
      if (availabilityChanged || priceChanged) {
        out.push({
          id: slot.id, label: slot.label, priceCents: slot.cur.priceCents, available: slot.cur.available,
          oldPriceCents: slot.start.priceCents, oldAvailable: slot.start.available, isNew: false, isRemoved: false
        });
      }
    });
    return out;
  }

  function buildMerchChangesFromUpdates(updates) {
    const handles = new Map();
    let order = 0;
    const getState = (handle, title) => {
      if (!handles.has(handle)) handles.set(handle, { handle, title: title || handle, order: order++, events: [] });
      const state = handles.get(handle);
      if (title) state.title = title;
      return state;
    };
    updates.forEach(update => {
      (update.added || []).forEach(item => getState(item.handle, item.title).events.push({ type: 'added', variants: item.variants || [] }));
      (update.changed || []).forEach(item => {
        const state = getState(item.handle, item.title);
        (item.variants || []).forEach(entry => state.events.push({ type: 'variant', entry }));
      });
      (update.removed || []).forEach(item => getState(item.handle, item.title).events.push({ type: 'removed' }));
    });

    const changes = emptyHistoryChanges();
    [...handles.values()].sort((a, b) => a.order - b.order).forEach(state => {
      const productEvents = state.events.filter(event => event.type !== 'variant');
      const firstProduct = productEvents[0] || null;
      const lastProduct = productEvents[productEvents.length - 1] || null;

      if (firstProduct && firstProduct.type === 'added' && lastProduct.type === 'removed') return;

      if (lastProduct && lastProduct.type === 'removed') {
        changes.removed.push({ id: state.handle, handle: state.handle, title: state.title, tags: [], options: [], images: [], variants: [] });
        return;
      }

      if (lastProduct && lastProduct.type === 'added') {
        const lastIndex = state.events.lastIndexOf(lastProduct);
        const finalVariants = new Map();
        (lastProduct.variants || []).forEach(variant => {
          const id = variant.id || variant.label;
          finalVariants.set(id, { id: variant.id || '', label: variant.label, priceCents: variant.priceCents, available: !!variant.available });
        });
        state.events.slice(lastIndex + 1).forEach(event => {
          if (event.type !== 'variant') return;
          const entry = event.entry;
          const id = entry.id || entry.label;
          if (entry.isRemoved) finalVariants.delete(id);
          else finalVariants.set(id, { id: entry.id, label: entry.label, priceCents: entry.priceCents, available: !!entry.available });
        });
        if (!firstProduct || firstProduct.type === 'added') {
          const variants = Array.from(finalVariants.values()).map(entry => ({
            id: entry.id || entry.label, title: '', option1: '', option2: '', option3: '',
            price: (entry.priceCents / 100).toFixed(2), compare_at_price: null, available: !!entry.available, label: entry.label
          }));
          changes.new.push({ id: state.handle, handle: state.handle, title: state.title, tags: [], options: [], images: [], variants });
          return;
        }
        const baseline = new Map();
        (firstProduct.variants || []).forEach(variant => {
          const id = variant.id || variant.label;
          baseline.set(id, { id: variant.id || '', label: variant.label, priceCents: variant.priceCents, available: !!variant.available });
        });
        const variants = diffMerchHistoryVariants(baseline, finalVariants);
        if (variants.length) changes.stockChanged.push(historyMerchChangedProduct(state.handle, state.title, variants));
        return;
      }

      const variantEvents = state.events.filter(event => event.type === 'variant').map(event => event.entry);
      const variants = foldMerchHistoryEvents(variantEvents);
      if (variants.length) changes.stockChanged.push(historyMerchChangedProduct(state.handle, state.title, variants));
    });
    return changes;
  }

  // Applies Ntfy events, Flower Filters and Specific Products. Only Ntfy app and email
  // alerts use these choices; the in-browser panel does not.
  function filterNtfyChanges(changes, events = {}) {
    const allowNew = events.new !== false;
    const allowStock = events.stock !== false;
    const allowRemoved = events.removed !== false;

    const filteredNew = allowNew
      ? (changes.new || []).filter(product => productMatchesNotificationFilters(product))
      : [];

    const filteredStock = allowStock
      ? (changes.stockChanged || [])
          .filter(product => productMatchesNotificationFilters(product))
          .map(product => ({
            ...product,
            changedVariants: product.changedVariants.filter(variant => variantMatchesNotificationFilters(variant, product))
          }))
          .filter(product => product.changedVariants.length)
      : [];

    const filteredRemoved = allowRemoved
      ? (changes.removed || []).filter(product => productMatchesNotificationFilters(product))
      : [];

    return { new: filteredNew, stockChanged: filteredStock, removed: filteredRemoved };
  }

  // In-browser changes. Clean read mode overrides the in-browser event switches and shows
  // every added, changed, and removed product. Flower Filters never apply here.
  // Clean read mode drops new sizes and options that are already out of stock: they did
  // not just sell out, so they are noise. A size or option that just sold out keeps its
  // Sold out line under Changed.
  function collectBrowserChanges(changes) {
    const cleanRead = currentSettings.browserCleanRead !== false;
    const allowNew = cleanRead || currentSettings.browserNotifyNew !== false;
    const allowStock = cleanRead || currentSettings.browserNotifyStock !== false;
    const allowRemoved = cleanRead || currentSettings.browserNotifyRemoved !== false;
    const rawStock = allowStock ? (changes.stockChanged || []) : [];
    const stockChanged = cleanRead
      ? rawStock
          .map(product => ({
            ...product,
            changedVariants: (product.changedVariants || []).filter(variant => !(variant.isNewVariant && !variant.available))
          }))
          .filter(product => product.changedVariants.length)
      : rawStock;
    return {
      new: allowNew ? (changes.new || []) : [],
      stockChanged,
      removed: allowRemoved ? (changes.removed || []) : []
    };
  }

  // Tier and weight label for one flower size in Ntfy messages and in-browser notices.
  // A 28g (Smalls) variant uses its base tier (for example "Supreme 28G SMALLS"), so
  // smalls under different base tiers never share one label.
  function flowerVariantLabel(variant) {
    if (!variant) return '';
    if (variant.correctedWeight === SMALLS_WEIGHT) {
      const tier = BASE_TIERS.includes(variant.baseTier) ? variant.baseTier : SMALLS_TIER;
      return formatTargetSizeLabel(tier, variant.correctedWeight);
    }
    return `${variant.correctedTier || ''} ${formatWeight(variant.correctedWeight)}`.trim();
  }

  function buildNtfyMessage({ new: filteredNew, stockChanged: filteredStock, removed: filteredRemoved }) {
    let message = '';

    if (filteredNew.length) {
      message += `🌟 NEW PRODUCTS (${filteredNew.length}) 🌟\n\n`;
      filteredNew.forEach(product => {
        const matchingVariants = Array.from(firstVariantBySlot(product).values()).filter(variant => variantMatchesNotificationFilters(variant, product));
        message += `🌿 ${cleanProductTitle(product)}\n`;
        matchingVariants.forEach(variant => {
          message += `   • ${flowerVariantLabel(variant)}\n`;
          message += `     ${formatPrice(variant.priceNumber)} ${variant.available ? '(In Stock)' : '(Out of Stock)'}\n`;
        });
        message += '\n';
      });
    }

    if (filteredStock.length) {
      message += `📦 STOCK CHANGES (${filteredStock.length}) 📦\n\n`;
      filteredStock.forEach(product => {
        message += `🌿 ${cleanProductTitle(product)}\n\n`;

        const newVariants = product.changedVariants.filter(variant => variant.isNewVariant);
        const nowInStock = product.changedVariants.filter(variant => !variant.isNewVariant && variant.oldAvailable === false && variant.available === true);
        const nowOutOfStock = product.changedVariants.filter(variant => !variant.isNewVariant && variant.oldAvailable === true && variant.available === false);
        const priceChanges = product.changedVariants.filter(variant => !variant.isNewVariant && !variant.isRemovedVariant && typeof variant.oldPrice === 'number' && variant.priceNumber !== variant.oldPrice);

        if (newVariants.length) {
          message += '   🆕 NEW VARIANTS ADDED:\n';
          newVariants.forEach(variant => {
            message += `      • ${flowerVariantLabel(variant)}\n`;
            message += `        ${formatPrice(variant.priceNumber)} (${variant.available ? 'In Stock' : 'Out of Stock'})\n`;
          });
          message += '\n';
        }

        if (nowInStock.length) {
          message += '   ✅ NOW IN STOCK:\n';
          nowInStock.forEach(variant => {
            message += `      • ${flowerVariantLabel(variant)}\n`;
            message += `        ${formatPrice(variant.priceNumber)}\n`;
          });
          message += '\n';
        }

        if (nowOutOfStock.length) {
          message += '   ❌ NOW OUT OF STOCK:\n';
          nowOutOfStock.forEach(variant => {
            message += `      • ${flowerVariantLabel(variant)}\n`;
            message += `        ${formatPrice(variant.priceNumber > 0 ? variant.priceNumber : variant.oldPrice)}\n`;
          });
          message += '\n';
        }

        if (priceChanges.length) {
          message += '   💰 PRICE CHANGES:\n';
          priceChanges.forEach(variant => {
            const difference = variant.oldPrice - variant.priceNumber;
            message += `      • ${flowerVariantLabel(variant)}\n`;
            message += `        Was: ${formatPrice(variant.oldPrice)} → Now: ${formatPrice(variant.priceNumber)}\n`;
            message += `        ${difference > 0 ? '↓' : '↑'} ${Math.abs(difference).toFixed(2)} ${difference > 0 ? 'decrease' : 'increase'}\n`;
          });
          message += '\n';
        }
      });
    }

    if (filteredRemoved.length) {
      message += `🚫 REMOVED PRODUCTS (${filteredRemoved.length}) 🚫\n\n`;
      filteredRemoved.forEach(product => {
        const matchingVariants = Array.from(firstVariantBySlot(product).values()).filter(variant => variantMatchesNotificationFilters(variant, product));
        message += `❌ ${cleanProductTitle(product)}\n`;
        matchingVariants.forEach(variant => {
          message += `   • ${flowerVariantLabel(variant)}\n`;
        });
        message += '\n';
      });
    }

    if (!message) return '';
    return `${message}\n🕒 Updated: ${new Date().toLocaleString()}`;
  }

  // Sends one Ntfy update per configured channel, using that channel's own event switches
  // and the Ntfy-only Flower Filters and Specific Products.
  async function handleChanges(changes) {
    const topic = String(currentSettings.ntfyTopic || '').trim();
    const email = String(currentSettings.ntfyEmail || '').trim();
    const server = String(currentSettings.ntfyServer || DEFAULT_SETTINGS.ntfyServer).trim() || DEFAULT_SETTINGS.ntfyServer;
    const channels = [];

    if (topic) {
      channels.push({
        config: { ntfyAppEnabled: true, ntfyEmailEnabled: false, ntfyTopic: topic, ntfyServer: server, ntfyEmail: '' },
        events: {
          new: currentSettings.appNotifyNew !== false,
          stock: currentSettings.appNotifyStock !== false,
          removed: currentSettings.appNotifyRemoved !== false
        }
      });
    }
    if (isValidNtfyEmail(email)) {
      channels.push({
        config: { ntfyAppEnabled: false, ntfyEmailEnabled: true, ntfyTopic: '', ntfyServer: server, ntfyEmail: email },
        events: {
          new: currentSettings.emailNotifyNew !== false,
          stock: currentSettings.emailNotifyStock !== false,
          removed: currentSettings.emailNotifyRemoved !== false
        }
      });
    }

    for (const channel of channels) {
      const filtered = filterNtfyChanges(changes, channel.events);
      if (!filtered.new.length && !filtered.stockChanged.length && !filtered.removed.length) continue;
      const message = buildNtfyMessage(filtered);
      if (!message) continue;
      try {
        await sendNotification(channel.config, 'LitFarms Update', message);
      } catch (error) {
        console.error('Failed to send update notification:', error);
      }
    }
  }

  /* ------------------------------------------------------------------------
     In-browser notifications (bottom-left panel)
     ------------------------------------------------------------------------ */

  const BROWSER_NOTIFICATION_STORAGE_KEY = 'litFarmsBrowserNotificationsV1';
  const BROWSER_NOTIFICATION_MOBILE_QUERY = '(max-width: 940px)';
  let browserNotificationSequence = 0;
  let browserNotifications = [];
  let browserNotificationMenuOpen = false;
  let notificationButtonBumpTimer = null;
  const BROWSER_NOTIFICATION_ICONS = {
    bell: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>',
    check: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>',
    alert: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4"></path><path d="M12 17h.01"></path><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path></svg>'
  };
  const BROWSER_NOTIFICATION_CLOSE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>';
  const BROWSER_NOTIFICATION_CHEVRON_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>';

  function dataKindLabel(kind) {
    return kind === 'merch' ? 'Merchandise' : 'Flower';
  }

  function formatBrowserNotificationTime(date = new Date()) {
    try {
      return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  // Label for one option in the panel: tier and weight for flower, option values for merchandise.
  function browserVariantLabel(kind, variant) {
    if (kind === 'merch') return variant.label || 'Option';
    return flowerVariantLabel(variant);
  }

  function hasBrowserChanges(changes) {
    return Boolean(changes && (changes.new.length || changes.stockChanged.length || changes.removed.length));
  }

  function browserBadgeHtml(available) {
    return `<span class="bn-badge ${available ? 'in' : 'out'}">${available ? 'In stock' : 'Out of stock'}</span>`;
  }

  function browserRowHtml(label, valueHtml) {
    return `<li class="bn-row"><span class="bn-row-label">${escapeHtml(label)}</span><span class="bn-row-value">${valueHtml}</span></li>`;
  }

  function browserListHtml(rows) {
    return `<ul class="bn-list">${rows.join('')}</ul>`;
  }

  function browserSectionTitleHtml(title, count) {
    return `<h3 class="bn-section-title"><span>${escapeHtml(title)}</span><span class="bn-count">${count}</span></h3>`;
  }

  function merchNewProductSummary(product) {
    const variants = product.variants || [];
    const prices = variants.map(variant => parseFloat(variant.price)).filter(Number.isFinite);
    const count = variants.length;
    const parts = [];
    if (prices.length) {
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      parts.push(max > min ? `${formatPrice(min)} – ${formatPrice(max)}` : formatPrice(min));
    }
    if (count) parts.push(`${count} ${count === 1 ? 'option' : 'options'}`);
    return parts.join(' · ');
  }

  function browserChangeLineHtml(tag, tone, textHtml) {
    return `<li class="bn-change-row"><span class="bn-change-tag ${tone}">${escapeHtml(tag)}</span><span class="bn-change-text">${textHtml}</span></li>`;
  }

  /* Clean read mode: plain groups for what was added, changed, and removed.
     Added flower products list only the sizes that are in stock. An out-of-stock
     size is not news for a product that was not there at the last check; a size
     that just went out of stock shows under Changed. */
  function browserCleanAddedHtml(products, kind) {
    const items = products.map(product => {
      const name = escapeHtml(cleanProductTitle(product) || product.title || 'Untitled product');
      if (kind === 'merch') {
        const summary = merchNewProductSummary(product);
        return `<li class="bn-product"><p class="bn-product-name">${name}</p>${summary ? `<p class="bn-summary">${escapeHtml(summary)}</p>` : ''}</li>`;
      }
      const variants = Array.from(firstVariantBySlot(product).values()).filter(variant => variant.available);
      const rows = variants.map(variant => browserRowHtml(
        browserVariantLabel('flower', variant),
        `${formatPrice(variant.priceNumber)} ${browserBadgeHtml(true)}`
      ));
      return `<li class="bn-product"><p class="bn-product-name">${name}</p>${rows.length
        ? browserListHtml(rows)
        : '<p class="bn-clean-note">All sizes are out of stock.</p>'}</li>`;
    });
    return `<section class="bn-section">${browserSectionTitleHtml('Added', products.length)}<ul class="bn-products">${items.join('')}</ul></section>`;
  }

  function browserCleanChangesHtml(products, kind) {
    const itemNoun = kind === 'merch' ? 'option' : 'size';
    const items = products.map(product => {
      const name = escapeHtml(cleanProductTitle(product) || product.title || 'Untitled product');
      const lines = [];
      (product.changedVariants || []).forEach(variant => {
        const label = escapeHtml(browserVariantLabel(kind, variant));
        const nowPrice = formatPrice(variant.priceNumber);
        const oldPrice = typeof variant.oldPrice === 'number' ? formatPrice(variant.oldPrice) : '';
        if (variant.isNewVariant) {
          lines.push(browserChangeLineHtml(`New ${itemNoun}`, 'new',
            `${label} is a new ${itemNoun} for ${nowPrice}. ${browserBadgeHtml(variant.available)}`));
          return;
        }
        const becameAvailable = variant.oldAvailable === false && variant.available === true;
        const becameUnavailable = variant.oldAvailable === true && variant.available === false;
        const priceChanged = typeof variant.oldPrice === 'number' && variant.oldPrice !== variant.priceNumber && !variant.isRemovedVariant && (variant.oldAvailable || variant.available);
        if (becameAvailable) {
          const priceNote = priceChanged
            ? `Price is now ${nowPrice} (was ${oldPrice}).`
            : `Price is ${nowPrice}.`;
          lines.push(browserChangeLineHtml('Back in stock', 'in', `${label} is back in stock. ${priceNote}`));
          return;
        }
        if (becameUnavailable) {
          const goneNote = variant.isRemovedVariant ? ' It is no longer listed.' : '';
          const priceNote = variant.isRemovedVariant
            ? (oldPrice ? ` Last price: ${oldPrice}.` : '')
            : priceChanged
              ? ` Price is now ${nowPrice} (was ${oldPrice}).`
              : (nowPrice !== '$0.00' ? ` Price: ${nowPrice}.` : '');
          lines.push(browserChangeLineHtml('Sold out', 'out', `${label} is now out of stock.${goneNote}${priceNote}`));
          return;
        }
        if (priceChanged) {
          const difference = variant.oldPrice - variant.priceNumber;
          const down = difference > 0;
          const amount = formatPrice(Math.abs(difference));
          const delta = `<span class="bn-delta ${down ? 'down' : 'up'}">${down ? `Save ${amount}` : `${amount} more`}</span>`;
          lines.push(browserChangeLineHtml(down ? 'Price drop' : 'Price up', down ? 'down' : 'up',
            `${label} went from <span class="bn-was">${oldPrice}</span> <span class="bn-arrow" aria-hidden="true">→</span> <span class="bn-now">${nowPrice}</span> ${delta}`));
        }
      });
      if (!lines.length) return '';
      return `<li class="bn-product"><p class="bn-product-name">${name}</p><ul class="bn-clean-list">${lines.join('')}</ul></li>`;
    }).filter(Boolean);
    if (!items.length) return '';
    return `<section class="bn-section">${browserSectionTitleHtml('Changed', items.length)}<ul class="bn-products">${items.join('')}</ul></section>`;
  }

  function browserCleanRemovedHtml(products) {
    const items = products.map(product => {
      const name = escapeHtml(cleanProductTitle(product) || product.title || 'Untitled product');
      return `<li class="bn-product"><p class="bn-product-name">${name}</p><p class="bn-clean-note">Removed from the list. It is no longer available.</p></li>`;
    });
    return `<section class="bn-section">${browserSectionTitleHtml('Removed', products.length)}<ul class="bn-products">${items.join('')}</ul></section>`;
  }

  function browserCleanReadBodyHtml(changes, kind) {
    const sections = [];
    if (changes.new.length) sections.push(browserCleanAddedHtml(changes.new, kind));
    if (changes.stockChanged.length) sections.push(browserCleanChangesHtml(changes.stockChanged, kind));
    if (changes.removed.length) sections.push(browserCleanRemovedHtml(changes.removed));
    return sections.join('');
  }

  /* Detailed mode (clean read mode off): compact rows with change groups. */
  function browserNewProductsHtml(products, kind) {
    const items = products.map(product => {
      const name = escapeHtml(cleanProductTitle(product) || product.title || 'Untitled product');
      if (kind === 'merch') {
        const summary = merchNewProductSummary(product);
        return `<li class="bn-product"><p class="bn-product-name">${name}</p>${summary ? `<p class="bn-summary">${escapeHtml(summary)}</p>` : ''}</li>`;
      }
      const variants = Array.from(firstVariantBySlot(product).values());
      const rows = variants.map(variant => browserRowHtml(
        browserVariantLabel('flower', variant),
        `${formatPrice(variant.priceNumber)} ${browserBadgeHtml(variant.available)}`
      ));
      return `<li class="bn-product"><p class="bn-product-name">${name}</p>${rows.length ? browserListHtml(rows) : ''}</li>`;
    });
    return `<section class="bn-section">${browserSectionTitleHtml('New products', products.length)}<ul class="bn-products">${items.join('')}</ul></section>`;
  }

  function browserStockChangeGroupHtml(title, tone, rows) {
    if (!rows.length) return '';
    return `<div class="bn-change-group"><p class="bn-group-title ${tone}">${escapeHtml(title)}</p>${browserListHtml(rows)}</div>`;
  }

  function browserStockChangesHtml(products, kind) {
    const items = products.map(product => {
      const name = escapeHtml(cleanProductTitle(product) || product.title || 'Untitled product');
      const variants = product.changedVariants || [];
      const labelFor = variant => browserVariantLabel(kind, variant);
      const newVariants = variants.filter(variant => variant.isNewVariant);
      const nowInStock = variants.filter(variant => !variant.isNewVariant && variant.oldAvailable === false && variant.available === true);
      const nowOutOfStock = variants.filter(variant => !variant.isNewVariant && variant.oldAvailable === true && variant.available === false);
      const priceChanges = variants.filter(variant => !variant.isNewVariant && !variant.isRemovedVariant && typeof variant.oldPrice === 'number' && variant.priceNumber !== variant.oldPrice);

      const groups = [
        browserStockChangeGroupHtml(kind === 'merch' ? 'New options' : 'New sizes', 'new', newVariants.map(variant =>
          browserRowHtml(labelFor(variant), `${formatPrice(variant.priceNumber)} ${browserBadgeHtml(variant.available)}`)
        )),
        browserStockChangeGroupHtml('Back in stock', 'in', nowInStock.map(variant =>
          browserRowHtml(labelFor(variant), formatPrice(variant.priceNumber))
        )),
        browserStockChangeGroupHtml('Out of stock', 'out', nowOutOfStock.map(variant => {
          const price = variant.priceNumber > 0 ? variant.priceNumber : variant.oldPrice;
          const note = variant.isRemovedVariant ? ' <span class="bn-note">No longer listed</span>' : '';
          return browserRowHtml(labelFor(variant), `${formatPrice(price)}${note}`);
        })),
        browserStockChangeGroupHtml('Price changes', '', priceChanges.map(variant => {
          const difference = variant.oldPrice - variant.priceNumber;
          const tone = difference > 0 ? 'down' : 'up';
          const amount = formatPrice(Math.abs(difference));
          const delta = `<span class="bn-delta ${tone}">${difference > 0 ? `Save ${amount}` : `${amount} more`}</span>`;
          const valueHtml = `<span class="bn-was">Was ${formatPrice(variant.oldPrice)}</span><span class="bn-arrow" aria-hidden="true">→</span><span class="bn-now">${formatPrice(variant.priceNumber)}</span>${delta}`;
          return browserRowHtml(labelFor(variant), valueHtml);
        }))
      ];

      return `<li class="bn-product"><p class="bn-product-name">${name}</p>${groups.join('')}</li>`;
    });
    return `<section class="bn-section">${browserSectionTitleHtml('Stock & price changes', products.length)}<ul class="bn-products">${items.join('')}</ul></section>`;
  }

  function browserRemovedHtml(products) {
    const items = products.map(product => {
      const name = escapeHtml(cleanProductTitle(product) || product.title || 'Untitled product');
      return `<li class="bn-product"><p class="bn-product-name">${name}</p><p class="bn-summary">No longer listed.</p></li>`;
    });
    return `<section class="bn-section">${browserSectionTitleHtml('Removed products', products.length)}<ul class="bn-products">${items.join('')}</ul></section>`;
  }

  function browserDetailedBodyHtml(changes, kind) {
    const sections = [];
    if (changes.new.length) sections.push(browserNewProductsHtml(changes.new, kind));
    if (changes.stockChanged.length) sections.push(browserStockChangesHtml(changes.stockChanged, kind));
    if (changes.removed.length) sections.push(browserRemovedHtml(changes.removed));
    return sections.join('');
  }

  function browserChangesBodyHtml(changes, kind) {
    return currentSettings.browserCleanRead !== false
      ? browserCleanReadBodyHtml(changes, kind)
      : browserDetailedBodyHtml(changes, kind);
  }

  function isBrowserNotificationsEnabled() {
    return currentSettings.browserNotificationsEnabled !== false;
  }

  function browserChangesSummary(changes) {
    const parts = [];
    if (changes.new.length) parts.push(`${changes.new.length} added`);
    if (changes.stockChanged.length) parts.push(`${changes.stockChanged.length} changed`);
    if (changes.removed.length) parts.push(`${changes.removed.length} removed`);
    return parts.join(' · ');
  }

  // The visible stack is kept in sessionStorage so it survives a page refresh and a
  // move between the Flower and Merchandise pages in the same tab. It is only removed
  // by the user (X), by turning in-browser notifications off, or when a newer notice
  // replaces a "No changes" or "Check failed" notice.
  function saveBrowserNotifications() {
    try {
      if (!browserNotifications.length) sessionStorage.removeItem(BROWSER_NOTIFICATION_STORAGE_KEY);
      else sessionStorage.setItem(BROWSER_NOTIFICATION_STORAGE_KEY, JSON.stringify(browserNotifications));
    } catch (error) {
      // Storage can be full or blocked; the stack still works for this page.
    }
  }

  function isKnownBrowserNotificationIcon(icon) {
    return Object.prototype.hasOwnProperty.call(BROWSER_NOTIFICATION_ICONS, icon);
  }

  function normalizeBrowserNotificationTone(tone) {
    return ['changes', 'none', 'error'].includes(tone) ? tone : 'changes';
  }

  function newBrowserNotificationId() {
    browserNotificationSequence += 1;
    return `${Date.now().toString(36)}-${browserNotificationSequence}`;
  }

  function readStoredBrowserNotifications() {
    try {
      const raw = sessionStorage.getItem(BROWSER_NOTIFICATION_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(entry => entry && typeof entry === 'object' && typeof entry.title === 'string' && typeof entry.bodyHtml === 'string')
        .map(entry => ({
          id: typeof entry.id === 'string' && entry.id ? entry.id : newBrowserNotificationId(),
          title: entry.title,
          subtitle: typeof entry.subtitle === 'string' ? entry.subtitle : '',
          tone: normalizeBrowserNotificationTone(entry.tone),
          icon: isKnownBrowserNotificationIcon(entry.icon) ? entry.icon : 'bell',
          bodyHtml: sanitizeHtml(entry.bodyHtml),
          collapsible: !!entry.collapsible,
          collapsed: !!entry.collapsible && !!entry.collapsed
        }));
    } catch (error) {
      return [];
    }
  }

  function createBrowserNotificationElement(entry) {
    const collapsed = entry.collapsible && entry.collapsed;
    const toggleLabel = collapsed ? 'Show details' : 'Hide details';
    const item = document.createElement('article');
    item.className = `bn-item tone-${entry.tone}${entry.collapsible ? ' is-collapsible' : ''}${collapsed ? ' is-collapsed' : ''}`;
    item.dataset.notificationId = entry.id;
    item.innerHTML = `
      <div class="bn-header">
        <span class="bn-icon" aria-hidden="true">${BROWSER_NOTIFICATION_ICONS[entry.icon] || BROWSER_NOTIFICATION_ICONS.bell}</span>
        <div class="bn-heading">
          <p class="bn-title">${escapeHtml(entry.title)}</p>
          <p class="bn-subtitle">${escapeHtml(entry.subtitle)}</p>
        </div>
        ${entry.collapsible ? `<button type="button" class="bn-toggle" aria-expanded="${collapsed ? 'false' : 'true'}" aria-label="${toggleLabel}" title="${toggleLabel}">${BROWSER_NOTIFICATION_CHEVRON_ICON}</button>` : ''}
        <button type="button" class="bn-close" aria-label="Dismiss notification" title="Dismiss">${BROWSER_NOTIFICATION_CLOSE_ICON}</button>
      </div>
      <div class="bn-body">${sanitizeHtml(entry.bodyHtml)}</div>
    `;
    return item;
  }

  function isMobileNotificationLayout() {
    return typeof window.matchMedia === 'function' && window.matchMedia(BROWSER_NOTIFICATION_MOBILE_QUERY).matches;
  }

  // Scrolls the panel only enough to show the item. When the item is taller than the
  // panel, its top stays in view so the title is never cut off.
  function scrollBrowserNotificationIntoView(item) {
    const stack = $('#browser-notification');
    if (!stack || !item) return;
    const pad = 60;
    const viewHeight = Math.max(0, stack.clientHeight - pad * 2);
    const itemTop = item.offsetTop - pad;
    const itemHeight = item.offsetHeight;
    if (itemHeight >= viewHeight) {
      stack.scrollTop = Math.max(0, itemTop);
      return;
    }
    if (itemTop < stack.scrollTop) stack.scrollTop = Math.max(0, itemTop);
    else if (itemTop + itemHeight > stack.scrollTop + viewHeight) {
      stack.scrollTop = Math.max(0, itemTop + itemHeight - viewHeight);
    }
  }

  // Keeps the bottom-left panel, the mobile bell button, and the count badge in sync.
  // On wide screens the panel is visible while it has notifications. On phones and small
  // tablets the panel stays closed until the bell button opens it.
  function syncBrowserNotificationUi() {
    const stack = $('#browser-notification');
    const button = $('#notification-button');
    const count = $('#notification-count');
    if (!stack) return;
    const total = browserNotifications.length;
    const hasItems = total > 0 && isBrowserNotificationsEnabled();
    const mobile = isMobileNotificationLayout();
    const open = mobile && hasItems && browserNotificationMenuOpen;

    if (button) {
      button.hidden = !hasItems;
      button.classList.toggle('is-open', open);
      button.setAttribute('aria-expanded', String(open));
      const label = hasItems
        ? `${open ? 'Close' : 'Open'} notifications, ${total} ${total === 1 ? 'notice' : 'notices'}`
        : 'Open notifications';
      button.setAttribute('aria-label', label);
      button.title = open ? 'Close notifications' : 'Notifications';
    }
    if (count) {
      count.textContent = String(total);
      count.hidden = !hasItems;
    }

    if (!hasItems) {
      browserNotificationMenuOpen = false;
      stack.classList.remove('is-visible', 'is-open');
      stack.hidden = true;
      return;
    }

    if (mobile) {
      stack.classList.remove('is-visible');
      stack.hidden = false;
      if (open !== stack.classList.contains('is-open')) {
        // Force a layout pass so the popup animation runs when it opens.
        if (open && !motionDisabled()) void stack.offsetWidth;
        stack.classList.toggle('is-open', open);
      }
      return;
    }

    browserNotificationMenuOpen = false;
    stack.classList.remove('is-open');
    stack.hidden = false;
    if (!stack.classList.contains('is-visible')) {
      // Force a layout pass so the slide-in runs the first time the stack opens.
      if (!motionDisabled()) void stack.offsetWidth;
      stack.classList.add('is-visible');
    }
  }

  function openBrowserNotificationMenu() {
    if (!browserNotifications.length || !isMobileNotificationLayout()) return;
    browserNotificationMenuOpen = true;
    syncBrowserNotificationUi();
    const stack = $('#browser-notification');
    const items = stack ? $$('.bn-item', stack) : [];
    if (items.length) scrollBrowserNotificationIntoView(items[items.length - 1]);
  }

  function closeBrowserNotificationMenu(options = {}) {
    if (!browserNotificationMenuOpen) return;
    browserNotificationMenuOpen = false;
    syncBrowserNotificationUi();
    if (options.returnFocus) {
      const button = $('#notification-button');
      if (button && !button.hidden) button.focus();
    }
  }

  function toggleBrowserNotificationMenu() {
    if (browserNotificationMenuOpen) closeBrowserNotificationMenu();
    else openBrowserNotificationMenu();
  }

  // New notice while the menu is closed: the bell bumps, the count pops, and a ring pulses out.
  function bumpNotificationButton() {
    const button = $('#notification-button');
    if (!button || !isMobileNotificationLayout() || motionDisabled()) return;
    button.classList.remove('is-bumping');
    void button.offsetWidth;
    button.classList.add('is-bumping');
    if (notificationButtonBumpTimer) clearTimeout(notificationButtonBumpTimer);
    notificationButtonBumpTimer = setTimeout(() => {
      button.classList.remove('is-bumping');
      notificationButtonBumpTimer = null;
    }, 780);
  }

  function restoreBrowserNotifications() {
    if (!isBrowserNotificationsEnabled()) return;
    const stack = $('#browser-notification');
    if (!stack) return;
    browserNotifications = readStoredBrowserNotifications();
    if (!browserNotifications.length) return;
    const fragment = document.createDocumentFragment();
    browserNotifications.forEach(entry => fragment.appendChild(createBrowserNotificationElement(entry)));
    stack.appendChild(fragment);
    syncBrowserNotificationUi();
    if (!isMobileNotificationLayout()) {
      const newest = stack.lastElementChild;
      if (newest) scrollBrowserNotificationIntoView(newest);
    }
  }

  function setBrowserNotificationCollapsed(item, collapsed) {
    if (!item || !item.classList.contains('is-collapsible')) return;
    item.classList.toggle('is-collapsed', collapsed);
    const toggle = $('.bn-toggle', item);
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(!collapsed));
      const label = collapsed ? 'Show details' : 'Hide details';
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
    }
    const entry = browserNotifications.find(notification => notification.id === item.dataset.notificationId);
    if (entry) {
      entry.collapsed = collapsed;
      saveBrowserNotifications();
    }
    if (!collapsed) scrollBrowserNotificationIntoView(item);
  }

  function toggleBrowserNotification(item) {
    if (!item || !item.classList.contains('is-collapsible')) return;
    setBrowserNotificationCollapsed(item, !item.classList.contains('is-collapsed'));
  }

  function removeBrowserNotificationItem(item) {
    if (!item) return;
    browserNotifications = browserNotifications.filter(entry => entry.id !== item.dataset.notificationId);
    item.remove();
    if (!browserNotifications.length) browserNotificationMenuOpen = false;
    syncBrowserNotificationUi();
    saveBrowserNotifications();
  }

  function clearBrowserNotifications() {
    browserNotifications = [];
    browserNotificationMenuOpen = false;
    const stack = $('#browser-notification');
    if (stack) stack.innerHTML = '';
    syncBrowserNotificationUi();
    saveBrowserNotifications();
  }

  // Notifications stay until the user closes them with X. A new notification folds older
  // product updates into a short header (the user can open them again) and replaces a
  // visible "No changes" or "Check failed" notice.
  function showBrowserNotification({ title, subtitle, tone = 'changes', icon = 'bell', bodyHtml = '', collapsible = false }) {
    if (!isBrowserNotificationsEnabled()) return;
    const stack = $('#browser-notification');
    if (!stack) return;

    // Drop notices that are not product updates and fold every older product update.
    browserNotifications = browserNotifications.filter(entry => entry.collapsible);
    $$('.bn-item', stack).forEach(item => {
      if (item.classList.contains('is-collapsible')) setBrowserNotificationCollapsed(item, true);
      else item.remove();
    });

    const entry = {
      id: newBrowserNotificationId(),
      title,
      subtitle,
      tone: normalizeBrowserNotificationTone(tone),
      icon: isKnownBrowserNotificationIcon(icon) ? icon : 'bell',
      bodyHtml: bodyHtml || '',
      collapsible: !!collapsible,
      collapsed: false
    };
    browserNotifications.push(entry);
    const newItem = createBrowserNotificationElement(entry);
    stack.appendChild(newItem);
    const mobile = isMobileNotificationLayout();
    // Sync first so the bell is visible, then bump it: the icon bumps, the count pops and a ring
    // pulses out, like the cart when an item is added.
    syncBrowserNotificationUi();
    if (!mobile || browserNotificationMenuOpen) scrollBrowserNotificationIntoView(newItem);
    if (mobile && !browserNotificationMenuOpen) bumpNotificationButton();
    saveBrowserNotifications();
  }

  // The history file changes only when a check finds a difference. GitHub can delay
  // or skip scheduled checks, so notices show when the history file last changed
  // instead of the time the notice is drawn.
  function historyUpdatedLabel() {
    const updatedMs = productHistoryStore.data && productHistoryStore.data.updatedMs;
    return updatedMs ? formatHistoryUpdated(updatedMs) : '';
  }

  function showChangesBrowserNotification(kind, changes, options = {}) {
    const fromVisit = !!options.fromVisit;
    const label = dataKindLabel(kind);
    const updated = historyUpdatedLabel();
    const summary = browserChangesSummary(changes);
    showBrowserNotification({
      title: fromVisit ? 'Changes since your last visit' : `${label} update`,
      subtitle: [fromVisit ? label : '', summary, updated ? `history updated ${updated}` : ''].filter(Boolean).join(' · '),
      tone: 'changes',
      icon: 'bell',
      bodyHtml: browserChangesBodyHtml(changes, kind),
      collapsible: true
    });
  }

  function showNoChangesBrowserNotification(kind, options = {}) {
    const fromVisit = !!options.fromVisit;
    const label = dataKindLabel(kind);
    const updated = historyUpdatedLabel();
    showBrowserNotification({
      title: fromVisit ? 'No changes since your last visit' : 'No changes',
      subtitle: `${label} · ${updated ? `history last updated ${updated}` : 'no history update yet'}`,
      tone: 'none',
      icon: 'check',
      bodyHtml: fromVisit
        ? '<p class="bn-empty-text">The GitHub product history file has no new changes since your last visit. GitHub can delay or skip scheduled checks.</p>'
        : '<p class="bn-empty-text">The GitHub product history file has no new changes. GitHub can delay or skip scheduled checks.</p>'
    });
  }

  function showCheckFailedBrowserNotification(kind) {
    const label = dataKindLabel(kind);
    showBrowserNotification({
      title: 'Check failed',
      subtitle: `${label} · checked at ${formatBrowserNotificationTime()}`,
      tone: 'error',
      icon: 'alert',
      bodyHtml: '<p class="bn-empty-text">The tracker could not reach LitFarms or GitHub. It will try again at the next check.</p>'
    });
  }

  // Refreshes the products of the open page and reads new change updates from the GitHub
  // product history file. Runs at each shared refresh time.
  async function runUpdateCheck() {
    if (isCheckingProducts) return;
    isCheckingProducts = true;
    const kind = currentDataKind();
    let productsOk = false;
    let historyOk = false;

    try {
      try {
        const freshProducts = await fetchFreshProducts(kind);
        if (kind === 'flower') {
          const changed = productSignature(state.products) !== productSignature(freshProducts);
          state.products = freshProducts;
          if (changed) renderFlower();
          runPriceTargetCheck();
        } else {
          const changed = productSignature(merchState.products) !== productSignature(freshProducts);
          merchState.products = freshProducts;
          if (changed) renderMerch();
        }
        productsOk = true;
      } catch (error) {
        console.warn('Product refresh failed:', error);
      }

      try {
        await loadProductHistory(true);
        if (productHistoryStore.failed) throw new Error('The product history file could not be loaded');
        historyOk = true;
      } catch (error) {
        console.warn('Product change check failed:', error);
      }

      if (historyOk) {
        // History updates come from GitHub, so they still show when the LitFarms fetch fails.
        const hasChanges = await showHistoryUpdateChanges(kind, collectHistoryChanges(kind));
        if (!hasChanges) {
          if (productsOk) showNoChangesBrowserNotification(kind);
          else showCheckFailedBrowserNotification(kind);
        }
      } else {
        showCheckFailedBrowserNotification(kind);
      }
    } catch (error) {
      console.warn('Product update check failed:', error);
      showCheckFailedBrowserNotification(kind);
    } finally {
      isCheckingProducts = false;
      scheduleNextCheck();
    }
  }

  async function forceRefreshProducts() {
    const button = $('#force-refresh-btn');
    const kind = currentDataKind();
    if (button) button.disabled = true;
    hideStatus();

    try {
      localStorage.removeItem(CACHE_KEYS[kind].data);
      localStorage.removeItem(CACHE_KEYS[kind].time);
      if (kind === 'flower' && window.LitFarmsCoa && window.LitFarmsCoa.clearCache) window.LitFarmsCoa.clearCache();
      const freshProducts = await fetchFreshProducts(kind);
      if (kind === 'flower') {
        state.products = freshProducts;
        renderFlower();
      } else {
        merchState.products = freshProducts;
        renderMerch();
      }
      if (kind === 'flower') runPriceTargetCheck();
      await loadProductHistory(true);
      closeModal($('#settings-modal'));
      showToast(kind === 'flower'
        ? `Refreshed ${freshProducts.length} THC Compliant products`
        : `Refreshed ${freshProducts.length} products`);
    } catch (error) {
      console.error('Force refresh failed:', error);
      showStatus('Unable to refresh products. Please try again.', 'error', true);
    } finally {
      if (button) button.disabled = false;
    }
  }

  /* ------------------------------------------------------------------------
     Page bootstrapping
     ------------------------------------------------------------------------ */

  function renderLoadError(error) {
    const grid = $('#product-grid');
    if (!grid) return;
    grid.hidden = false;

    const countEl = $('#product-count');
    if (countEl) countEl.textContent = 'Showing 0 products';

    const statusSuffix = error && error.status ? ` (HTTP ${error.status})` : '';
    grid.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
        <h3>Unable to load products</h3>
        <p>The LitFarms catalog could not be loaded${escapeHtml(statusSuffix)}. Check your connection and try again.</p>
        <button type="button" class="btn-outline inline-retry-btn">Try Again</button>
      </div>`;

    const retryButton = $('.inline-retry-btn', grid);
    if (retryButton) retryButton.addEventListener('click', manualReload);

    if (error && error.status === 401) {
      showStatus('LitFarms is in maintenance mode. Please try again later.', 'warning', true);
    } else {
      hideStatus();
    }
  }

  async function manualReload() {
    hideStatus();
    const isFlower = PAGE === 'flower';
    const hasProducts = isFlower ? state.products.length > 0 : merchState.products.length > 0;

    if (!hasProducts) setLoading(true);

    try {
      const kind = isFlower ? 'flower' : 'merch';
      const freshProducts = await fetchFreshProducts(kind);
      if (isFlower) {
        state.products = freshProducts;
        setLoading(false);
        renderFlower();
      } else {
        merchState.products = freshProducts;
        setLoading(false);
        renderMerch();
      }
      if (isFlower) runPriceTargetCheck();
      if (!countdownTimerId) initUpdateChecker();
      await loadProductHistory(true);
      hideStatus();
    } catch (error) {
      console.error('Reload failed:', error);
      setLoading(false);
      if (hasProducts) {
        if (isFlower) renderFlower();
        else renderMerch();
        showStatus('Unable to refresh products. Showing saved products.', 'warning', true);
      } else {
        renderLoadError(error);
      }
    }
  }

  // Saved products are out of date once the shared refresh time has passed.
  function isCacheStaleAtSharedTime(cacheTime) {
    return !cacheTime || cacheTime < refreshSlotBefore(Date.now());
  }

  // Refreshes the saved products of the open page and shows the change updates that this
  // browser has not seen yet from the product history file.
  async function refreshInBackground(visit = null) {
    const fromVisit = !!(visit && visit.fromVisit);
    const sinceMs = (visit && visit.previous) || 0;
    const kind = currentDataKind();
    if (isCheckingProducts) return;
    isCheckingProducts = true;
    try {
      try {
        const freshProducts = await fetchFreshProducts(kind);
        if (kind === 'flower') {
          const changed = productSignature(state.products) !== productSignature(freshProducts);
          state.products = freshProducts;
          if (changed) renderFlower();
          virtualCart.enrichFromProducts(state.products);
          hideStatus();
          runPriceTargetCheck();
        } else {
          const changed = productSignature(merchState.products) !== productSignature(freshProducts);
          merchState.products = freshProducts;
          if (changed) renderMerch();
          hideStatus();
        }
      } catch (error) {
        console.warn('Background refresh failed:', error);
        showStatus(kind === 'flower'
          ? 'Unable to refresh products. Showing saved products.'
          : 'Unable to refresh merchandise. Showing saved products.', 'warning', true);
      }
      await loadProductHistory(true);
      await showVisitHistoryNotice(kind, fromVisit, sinceMs);
    } catch (error) {
      console.warn('Background update check failed:', error);
    } finally {
      isCheckingProducts = false;
      // A refresh that crosses a slot boundary already has the new data.
      scheduleNextCheck();
    }
  }

  // Loads the product history for a page load with fresh saved products and shows the
  // unseen changes from the GitHub file. The check guard stops a slot tick from running
  // a second check while this load is in flight.
  function loadHistoryForVisit(kind, visit) {
    if (isCheckingProducts) return;
    isCheckingProducts = true;
    loadProductHistory().then(() => {
      syncScheduleFromHistory();
      return showVisitHistoryNotice(kind, visit.fromVisit, visit.previous);
    }).catch(error => {
      console.warn('Product change notice failed:', error);
    }).finally(() => {
      isCheckingProducts = false;
      scheduleNextCheck();
    });
  }

  async function initFlowerPage() {
    bindFlowerFilterControls();
    loadFlowerFilterState();
    loadCollapsedTiers();
    const visit = beginVisit('flower');

    const cached = readCache('flower');
    if (cached) {
      state.products = cached.products;
      setLoading(false);
      renderFlower();
      virtualCart.enrichFromProducts(state.products);
      initUpdateChecker();
      if (isCacheStaleAtSharedTime(cached.time)) {
        refreshInBackground(visit);
      } else {
        runPriceTargetCheck();
        loadHistoryForVisit('flower', visit);
      }
      return;
    }

    setLoading(true);
    isCheckingProducts = true;
    let loadFailed = false;
    try {
      const freshProducts = await fetchFreshProducts('flower');
      state.products = freshProducts;
      setLoading(false);
      renderFlower();
      virtualCart.enrichFromProducts(state.products);
      initUpdateChecker();
      await loadProductHistory();
      syncScheduleFromHistory();
      await showVisitHistoryNotice('flower', visit.fromVisit, visit.previous);
      runPriceTargetCheck();
    } catch (error) {
      loadFailed = true;
      console.error('Initial flower load failed:', error);
      setLoading(false);
      renderLoadError(error);
      // Keep the countdown running so the page recovers on its own.
      initUpdateChecker();
    } finally {
      isCheckingProducts = false;
      scheduleNextCheck();
    }
    // The product history file can still load when LitFarms fails, so show the visit notice.
    if (loadFailed) loadHistoryForVisit('flower', visit);
  }

  async function initMerchPage() {
    bindMerchControls();
    loadMerchFilterState();
    const visit = beginVisit('merch');

    const cached = readCache('merch');
    if (cached) {
      merchState.products = cached.products;
      setLoading(false);
      renderMerch();
      initUpdateChecker();
      if (isCacheStaleAtSharedTime(cached.time)) {
        refreshInBackground(visit);
      } else {
        loadHistoryForVisit('merch', visit);
      }
      return;
    }

    setLoading(true);
    isCheckingProducts = true;
    let loadFailed = false;
    try {
      const freshProducts = await fetchFreshProducts('merch');
      merchState.products = freshProducts;
      setLoading(false);
      renderMerch();
      initUpdateChecker();
      await loadProductHistory();
      syncScheduleFromHistory();
      await showVisitHistoryNotice('merch', visit.fromVisit, visit.previous);
    } catch (error) {
      loadFailed = true;
      console.error('Initial merchandise load failed:', error);
      setLoading(false);
      renderLoadError(error);
      // Keep the countdown running so the page recovers on its own.
      initUpdateChecker();
    } finally {
      isCheckingProducts = false;
      scheduleNextCheck();
    }
    // The product history file can still load when LitFarms fails, so show the visit notice.
    if (loadFailed) loadHistoryForVisit('merch', visit);
  }

  function clearPageTransitionClasses() {
    document.documentElement.classList.remove('page-enter-next', 'page-enter-prev', 'page-leave-next', 'page-leave-prev');
  }

  function initPageTransitions() {
    if (document.documentElement.classList.contains('page-enter-next') || document.documentElement.classList.contains('page-enter-prev')) {
      window.setTimeout(clearPageTransitionClasses, 700);
    }
    window.addEventListener('pageshow', event => {
      if (event.persisted) clearPageTransitionClasses();
    });

    document.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      const href = link.getAttribute('href') || '';
      if (!/^(?:index|merch)\.html(?:#.*)?$/.test(href)) return;

      const currentFile = PAGE === 'merch' ? 'merch.html' : 'index.html';
      const targetFile = href.split('#')[0];
      if (targetFile === currentFile) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: motionDisabled() ? 'auto' : 'smooth' });
        return;
      }
      if (motionDisabled()) return;

      event.preventDefault();
      const direction = targetFile === 'merch.html' ? 'next' : 'prev';
      const root = document.documentElement;
      clearPageTransitionClasses();
      root.classList.add(`page-leave-${direction}`);
      let navigated = false;
      const go = () => {
        if (navigated) return;
        navigated = true;
        try {
          sessionStorage.setItem(PAGE_TRANSITION_KEY, JSON.stringify({ dir: direction, ts: Date.now() }));
        } catch (error) {
          /* ignore storage errors */
        }
        window.location.href = href;
      };
      window.setTimeout(go, 240);
    });
  }

  let filterTopFrame = null;

  // The filter bar back-to-top button appears once two full rows of products
  // have scrolled past the top of the page.
  function updateFilterTopButton() {
    filterTopFrame = null;
    const button = $('#filters-back-to-top');
    if (!button) return;
    const grid = $('#product-grid');
    let show = false;
    if (grid) {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const tops = [];
      $$('.product-card', grid).forEach(card => {
        if (card.closest('.tier-group.is-collapsed')) return;
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        tops.push(rect.top + scrollY);
      });
      tops.sort((a, b) => a - b);
      const rows = [];
      tops.forEach(top => {
        // Cards in one row can differ by a fraction of a pixel; rows are far apart.
        if (!rows.length || top - rows[rows.length - 1] > 12) rows.push(top);
      });
      show = rows.length > 2 && scrollY > rows[2];
    }
    button.classList.toggle('show', show);
    button.tabIndex = show ? 0 : -1;
    button.setAttribute('aria-hidden', String(!show));
  }

  function scheduleFilterTopUpdate() {
    if (filterTopFrame !== null) return;
    filterTopFrame = window.requestAnimationFrame(updateFilterTopButton);
  }

  function scrollPageToTop() {
    window.scrollTo({ top: 0, behavior: motionDisabled() ? 'auto' : 'smooth' });
  }

  // Keep settings in sync with other open tabs and pages.
  function initStorageSync() {
    window.addEventListener('storage', event => {
      if (event.key === SETTINGS_KEY || event.key === null) {
        loadSettings();
        const modal = $('#settings-modal');
        if (modal && modal.classList.contains('open')) populateSettingsForm();
      }
    });
    // A hidden page does not write the last visit time: browsers hide the old page
    // during a reload, so a write there would make a reload after time away look
    // like a new visit. The visit time comes from page loads and finished checks.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) tickCountdown();
    });
  }

  function initGlobalUI() {
    virtualCart.loadFromLocalStorage();

    const settingsButton = $('#settings-button');
    if (settingsButton) settingsButton.addEventListener('click', openSettingsModal);

    const cartButton = $('#virtual-cart-button');
    if (cartButton) cartButton.addEventListener('click', openCartModal);

    const checkoutButton = $('#checkout-button');
    if (checkoutButton) checkoutButton.addEventListener('click', () => virtualCart.checkout());

    const retryButton = $('#retry-button');
    if (retryButton) retryButton.addEventListener('click', manualReload);

    const floatingCartButton = $('#floating-cart-button');
    if (floatingCartButton) floatingCartButton.addEventListener('click', openCartModal);
    const floatingCartOpen = $('#floating-cart-open');
    if (floatingCartOpen) floatingCartOpen.addEventListener('click', openCartModal);

    const browserNotification = $('#browser-notification');
    if (browserNotification) {
      browserNotification.addEventListener('click', event => {
        const item = event.target.closest('.bn-item');
        if (!item) return;
        if (event.target.closest('.bn-close')) {
          removeBrowserNotificationItem(item);
          return;
        }
        if (event.target.closest('.bn-toggle')) {
          toggleBrowserNotification(item);
          return;
        }
        if (item.classList.contains('is-collapsed') && event.target.closest('.bn-header')) {
          toggleBrowserNotification(item);
        }
      });
    }
    const notificationButton = $('#notification-button');
    if (notificationButton) notificationButton.addEventListener('click', toggleBrowserNotificationMenu);
    document.addEventListener('pointerdown', event => {
      if (!browserNotificationMenuOpen) return;
      const stack = $('#browser-notification');
      const button = $('#notification-button');
      if ((stack && stack.contains(event.target)) || (button && button.contains(event.target))) return;
      closeBrowserNotificationMenu();
    });
    if (typeof window.matchMedia === 'function') {
      const mobileQuery = window.matchMedia(BROWSER_NOTIFICATION_MOBILE_QUERY);
      const handleNotificationLayoutChange = () => {
        browserNotificationMenuOpen = false;
        syncBrowserNotificationUi();
      };
      if (mobileQuery.addEventListener) mobileQuery.addEventListener('change', handleNotificationLayoutChange);
      else if (mobileQuery.addListener) mobileQuery.addListener(handleNotificationLayoutChange);
    }
    restoreBrowserNotifications();

    const backToTopButton = $('#back-to-top');
    if (backToTopButton) backToTopButton.addEventListener('click', scrollPageToTop);

    const filtersTopButton = $('#filters-back-to-top');
    if (filtersTopButton) filtersTopButton.addEventListener('click', scrollPageToTop);
    window.addEventListener('scroll', scheduleFilterTopUpdate, { passive: true });
    window.addEventListener('resize', scheduleFilterTopUpdate);
    const filterBar = $('#filters');
    const refreshFilterLayout = () => scheduleFilterTopUpdate();
    if (filterBar && typeof ResizeObserver === 'function') {
      new ResizeObserver(refreshFilterLayout).observe(filterBar);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshFilterLayout).catch(() => {});
    refreshFilterLayout();

    // Mouse-follow spotlight on product cards and tier headers.
    document.addEventListener('pointermove', event => {
      if (motionDisabled()) return;
      const host = event.target && event.target.closest ? event.target.closest('.product-card, .tier-group-header') : null;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      host.style.setProperty('--mx', `${Math.round(event.clientX - rect.left)}px`);
      host.style.setProperty('--my', `${Math.round(event.clientY - rect.top)}px`);
    }, { passive: true });

    window.addEventListener('resize', syncProductModalMedia);
    if (typeof ResizeObserver === 'function') {
      const modalResizeObserver = new ResizeObserver(() => syncProductModalMedia());
      const modalBody = $('#product-modal-body');
      const modalInner = $('.product-modal-media-inner');
      if (modalBody) modalResizeObserver.observe(modalBody);
      if (modalInner) modalResizeObserver.observe(modalInner);
    }

    // Cart quantity/remove controls
    const cartItems = $('#cart-items');
    if (cartItems) {
      cartItems.addEventListener('click', event => {
        const button = event.target.closest('[data-cart-action]');
        if (!button) return;
        const index = Number(button.dataset.index);
        const item = virtualCart.items[index];
        if (!item) return;
        const action = button.dataset.cartAction;
        if (action === 'dec') virtualCart.updateQuantity(index, item.quantity - 1);
        else if (action === 'inc') virtualCart.updateQuantity(index, item.quantity + 1);
        else if (action === 'remove') virtualCart.removeItem(index);
      });
    }

    // Modal close buttons and overlay clicks
    $$('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', event => {
        if (event.target === overlay) closeModal(overlay);
      });
      $$('.close-modal', overlay).forEach(button => {
        button.addEventListener('click', () => closeModal(overlay));
      });
    });

    // Lightbox
    const lightbox = $('#image-lightbox');
    if (lightbox) {
      lightbox.addEventListener('click', closeLightbox);
    }

    // Keyboard handling: trap focus inside open dialogs, and close on Escape.
    document.addEventListener('keydown', event => {
      const openLightboxEl = $('.lightbox.open');
      const openModals = $$('.modal-overlay.open');
      const activeDialog = openLightboxEl || openModals[openModals.length - 1];

      if (event.key === 'Tab' && activeDialog) {
        const focusable = $$(FOCUSABLE_SELECTOR, activeDialog).filter(el => el.getClientRects().length > 0);
        if (!focusable.length) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === first || !activeDialog.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !activeDialog.contains(active)) {
          event.preventDefault();
          first.focus();
        }
        return;
      }

      if (event.key !== 'Escape') return;
      if (openLightboxEl) {
        closeLightbox();
        return;
      }
      if (openModals.length) {
        closeModal(openModals[openModals.length - 1]);
        return;
      }
      if (browserNotificationMenuOpen) closeBrowserNotificationMenu({ returnFocus: true });
    });
  }

  async function init() {
    cleanupLegacyStorage();
    loadSettings();
    syncViewportMetrics();
    // The page scrollbar appears once the product grid renders, so watch the
    // root box as well as window resizes.
    if ('ResizeObserver' in window) new ResizeObserver(syncViewportMetrics).observe(document.documentElement);
    initCustomSelects();
    initCustomSelectBehavior();
    initGlobalUI();
    initSettingsUI();
    initPageTransitions();
    initStorageSync();

    if (PAGE === 'flower') await initFlowerPage();
    else await initMerchPage();
  }

  // Expose a tiny read-only debug surface for troubleshooting in the console.
  window.LitFarmsTracker = {
    getState: () => ({
      page: PAGE,
      flowerCount: state.products.length,
      merchCount: merchState.products.length,
      flowerFilters: { ...state.filters },
      merchFilters: { ...merchState.filters },
      cartItems: virtualCart.items.length
    })
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

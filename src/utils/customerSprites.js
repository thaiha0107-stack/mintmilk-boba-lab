/**
 * Auto-discovery loader for customer sprites in `public/customers/` and `public/customer/`.
 * Scans all `.png`, `.webp`, `.jpg`, `.jpeg` files via Vite `import.meta.glob`,
 * strips pose suffixes/keywords (`stand`, `order`, `dung`, `sit`, `sitting`, `ngoi`) to derive
 * each character's canonical base ID, and pairs `{ id, code, standUrl, sitUrl }`.
 * If a character only has a single file, that URL is reused for both standing and sitting.
 */

const discoveredCustomerFiles = import.meta.glob(
  [
    '/public/customers/*.{png,webp,jpg,jpeg,PNG,WEBP,JPG,JPEG}',
    '/public/customer/*.{png,webp,jpg,jpeg,PNG,WEBP,JPG,JPEG}',
  ],
  { eager: true, query: '?url', import: 'default' }
);

const SIT_TOKEN_RE = /(?:^|[-_\s])(sitting|sit|ngoi)(?:$|[-_\s])/i;
const STAND_TOKEN_RE = /(?:^|[-_\s])(standing|stand|order|dung)(?:$|[-_\s])/i;
const STRIP_STATE_RE = /(?:[-_\s]+)?(?:sitting|sit|ngoi|standing|stand|order|dung)(?=$|[-_\s])/gi;

function parseCustomerFileName(fileName) {
  const stem = fileName.replace(/\.(png|webp|jpe?g)$/i, '').trim();
  const isSit = SIT_TOKEN_RE.test(stem);
  const isStand = !isSit && STAND_TOKEN_RE.test(stem);

  const cleanedBase = stem
    .replace(STRIP_STATE_RE, '')
    .replace(/[-_\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

  const id = cleanedBase || stem.toLowerCase();
  const numMatch = stem.match(/(\d+)/);
  const numericId = numMatch ? Number.parseInt(numMatch[1], 10) : null;
  const code = numericId !== null ? String(numericId).padStart(2, '0') : id;

  return {
    id,
    numericId,
    code,
    pose: isSit ? 'sit' : isStand ? 'stand' : 'neutral',
  };
}

function buildCustomerSpriteCatalog() {
  const byKey = new Map();

  const sortedKeys = Object.keys(discoveredCustomerFiles).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );

  for (const rawKey of sortedKeys) {
    const fileName = rawKey.split('/').pop() || '';
    if (!/\.(png|webp|jpe?g)$/i.test(fileName)) continue;

    const publicUrl = rawKey.replace(/^\/public\//i, '/');
    const { id, numericId, code, pose } = parseCustomerFileName(fileName);
    const groupKey = numericId !== null ? `num-${numericId}` : id;

    const entry = byKey.get(groupKey) || {
      id,
      numericId,
      code,
      standUrl: null,
      sitUrl: null,
      neutralUrl: null,
    };

    if (pose === 'sit') {
      entry.sitUrl = entry.sitUrl || publicUrl;
    } else if (pose === 'stand') {
      entry.standUrl = entry.standUrl || publicUrl;
    } else {
      entry.neutralUrl = entry.neutralUrl || publicUrl;
    }

    byKey.set(groupKey, entry);
  }

  return [...byKey.values()]
    .map((entry) => {
      const standUrl = entry.standUrl || entry.neutralUrl || entry.sitUrl || '';
      const sitUrl = entry.sitUrl || entry.neutralUrl || entry.standUrl || '';
      return {
        id: entry.id,
        numericId: entry.numericId,
        code: entry.code,
        standUrl,
        sitUrl,
        // Backward-compatible aliases used across CafeScene25D and App
        orderImg: standUrl,
        standImg: standUrl,
        sitImg: sitUrl,
      };
    })
    .filter((entry) => Boolean(entry.standUrl || entry.sitUrl))
    .sort((a, b) => {
      if (a.numericId !== null && b.numericId !== null) return a.numericId - b.numericId;
      if (a.numericId !== null) return -1;
      if (b.numericId !== null) return 1;
      return a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' });
    });
}

export const CUSTOMER_SPRITES = buildCustomerSpriteCatalog();

export const CUSTOMER_SPRITE_BY_ID = Object.fromEntries(
  CUSTOMER_SPRITES.map((sprite) => [sprite.id, sprite])
);

export const CUSTOMER_SPRITE_BY_NUMERIC_ID = Object.fromEntries(
  CUSTOMER_SPRITES.filter((s) => s.numericId !== null).map((sprite) => [sprite.numericId, sprite])
);

export const CUSTOMER_SPRITE_BY_CODE = Object.fromEntries(
  CUSTOMER_SPRITES.map((sprite) => [sprite.code, sprite])
);

export const CUSTOMER_ORDER_FALLBACK = CUSTOMER_SPRITES[0]?.standUrl || '';
export const CUSTOMER_SIT_FALLBACK = CUSTOMER_SPRITES[0]?.sitUrl || '';

const VALID_STAND_URLS = new Set(CUSTOMER_SPRITES.map((s) => s.standUrl).filter(Boolean));
const VALID_SIT_URLS = new Set(CUSTOMER_SPRITES.map((s) => s.sitUrl).filter(Boolean));

export function extractNumericCustomerId(customerIdOrPath) {
  if (typeof customerIdOrPath === 'number' && Number.isFinite(customerIdOrPath)) {
    return Math.trunc(customerIdOrPath);
  }
  if (!customerIdOrPath) return null;
  const match = String(customerIdOrPath).match(/(\d+)/);
  return match ? Number.parseInt(match[1], 10) : null;
}

export function getCustomerSpriteById(customerId) {
  const numericId = extractNumericCustomerId(customerId);
  if (numericId !== null && CUSTOMER_SPRITE_BY_NUMERIC_ID[numericId]) {
    return CUSTOMER_SPRITE_BY_NUMERIC_ID[numericId];
  }
  const raw = String(customerId || '').trim().toLowerCase();
  const code = numericId !== null ? String(numericId).padStart(2, '0') : raw;
  const matched =
    (raw && CUSTOMER_SPRITE_BY_ID[raw]) ||
    (code && CUSTOMER_SPRITE_BY_CODE[code]) ||
    null;
  if (matched) return matched;

  return (
    CUSTOMER_SPRITES[0] || {
      id: raw || 'default',
      numericId: numericId ?? 1,
      code: code || '01',
      standUrl: '',
      sitUrl: '',
      orderImg: '',
      standImg: '',
      sitImg: '',
    }
  );
}

export function resolveCustomerOrderImg(imgPath, customerId) {
  if (imgPath && VALID_STAND_URLS.has(imgPath)) return imgPath;
  const sprite = getCustomerSpriteById(customerId);
  return sprite.standUrl || CUSTOMER_ORDER_FALLBACK;
}

export function resolveCustomerSitImg(imgPath, customerId) {
  if (imgPath && VALID_SIT_URLS.has(imgPath)) return imgPath;
  const sprite = getCustomerSpriteById(customerId);
  return sprite.sitUrl || CUSTOMER_SIT_FALLBACK;
}

export function handleCustomerOrderImgError(e) {
  const img = e.currentTarget;
  if (!img.dataset.customerFallbackApplied && CUSTOMER_ORDER_FALLBACK) {
    img.dataset.customerFallbackApplied = '1';
    if (!img.src.endsWith(CUSTOMER_ORDER_FALLBACK)) {
      img.src = CUSTOMER_ORDER_FALLBACK;
      return;
    }
  }
  img.style.visibility = 'hidden';
}

export function handleCustomerSitImgError(e) {
  const img = e.currentTarget;
  if (!img.dataset.customerFallbackApplied && CUSTOMER_SIT_FALLBACK) {
    img.dataset.customerFallbackApplied = '1';
    if (!img.src.endsWith(CUSTOMER_SIT_FALLBACK)) {
      img.src = CUSTOMER_SIT_FALLBACK;
      return;
    }
  }
  img.style.visibility = 'hidden';
}

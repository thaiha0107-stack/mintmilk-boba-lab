/**
 * ============================================================================
 * AUTO-DISCOVERY SEASONAL CAFÉ THEMES (`public/themes/*.png`)
 * Automatically scans every PNG in `public/themes/` via Vite `import.meta.glob`.
 * Dropping any new `cafe-bg-<name>.png` file into `public/themes/` automatically
 * adds it to the Shop with formatted title, default price, and unlock rule.
 * ============================================================================
 */

export const DEFAULT_THEME_ID = 'classic';

const discoveredThemeUrls = import.meta.glob('/public/themes/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

const THEME_PRESETS = {
  'cafe-bg-classic.png': {
    id: 'classic',
    name: 'Classic MintMilk',
    price: 0,
    minDay: 1,
    minOrders: 0,
    minSelfLearning: 0,
    isDefault: true,
    sortOrder: 0,
    badge: 'Classic',
    desc: 'Signature pastel mint-pink boba café with warm oak flooring.',
  },
  'cafe-bg-spring.png': {
    id: 'spring',
    name: 'Spring Blossom',
    price: 180000,
    minDay: 2,
    minOrders: 5,
    minSelfLearning: 0,
    sortOrder: 1,
    badge: 'Spring',
    desc: 'Sunlit spring sakura petals and blooming pastel café vibes.',
  },
  'cafe-bg-summer.png': {
    id: 'summer',
    name: 'Tropical Summer',
    price: 260000,
    minDay: 3,
    minOrders: 10,
    minSelfLearning: 0,
    sortOrder: 2,
    badge: 'Summer',
    desc: 'Breezy coastal sunshine and refreshing tropical boba lounge.',
  },
  'cafe-bg-autumn.png': {
    id: 'autumn',
    name: 'Autumn Harvest',
    price: 350000,
    minDay: 4,
    minOrders: 0,
    minSelfLearning: 1,
    sortOrder: 3,
    badge: 'Autumn',
    desc: 'Cozy golden maple foliage and warm harvest café lighting.',
  },
  'cafe-bg-midautumn.png': {
    id: 'midautumn',
    name: 'Mid-Autumn Lanterns',
    price: 480000,
    minDay: 5,
    minOrders: 15,
    minSelfLearning: 0,
    sortOrder: 4,
    badge: 'Mid-Autumn',
    desc: 'Glowing harvest moon lanterns and festive Jade Rabbit charm.',
  },
  'cafe-bg-winter.png': {
    id: 'winter',
    name: 'Winter Wonderland',
    price: 620000,
    minDay: 6,
    minOrders: 0,
    minSelfLearning: 2,
    sortOrder: 5,
    badge: 'Winter',
    desc: 'Frosty snowflake views and cozy mint-pink winter warmth.',
  },
  'cafe-bg-valentine.png': {
    id: 'valentine',
    name: 'Sweetheart Valentine',
    price: 780000,
    minDay: 7,
    minOrders: 20,
    minSelfLearning: 0,
    sortOrder: 6,
    badge: 'Valentine',
    desc: 'Romantic pastel hearts and sweet rose-petal café styling.',
  },
  'cafe-bg-tet.png': {
    id: 'tet',
    name: 'Lunar New Year',
    price: 980000,
    minDay: 8,
    minOrders: 0,
    minSelfLearning: 3,
    sortOrder: 7,
    badge: 'Lunar',
    desc: 'Prosperous peach & apricot blossoms with glowing red lanterns.',
  },
};

function formatThemeNameFromFile(fileName) {
  const stem = fileName
    .replace(/^cafe-bg-/i, '')
    .replace(/\.png$/i, '')
    .trim();
  if (!stem) return 'Custom Theme';
  return stem
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function buildThemeIdFromFile(fileName) {
  return (
    fileName
      .replace(/^cafe-bg-/i, '')
      .replace(/\.png$/i, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'custom'
  );
}

function buildCafeThemesCatalog() {
  const entries = Object.keys(discoveredThemeUrls)
    .map((rawKey) => {
      const fileName = rawKey.split('/').pop() || '';
      const publicPath = rawKey.replace(/^\/public\//i, '/');
      return { rawKey, fileName, publicPath };
    })
    .filter((entry) => entry.fileName.toLowerCase().endsWith('.png'))
    .sort((a, b) => a.fileName.localeCompare(b.fileName, undefined, { numeric: true, sensitivity: 'base' }));

  let autoIndex = 0;
  const themes = entries.map(({ fileName, publicPath }) => {
    const preset = THEME_PRESETS[fileName.toLowerCase()];
    if (preset) {
      return {
        ...preset,
        fileName,
        image: publicPath,
      };
    }

    const formattedName = formatThemeNameFromFile(fileName);
    const id = buildThemeIdFromFile(fileName);
    const defaultPrice = 250000 + 120000 * autoIndex;
    autoIndex += 1;

    return {
      id,
      fileName,
      name: formattedName,
      image: publicPath,
      price: defaultPrice,
      minDay: 2,
      minOrders: 0,
      minSelfLearning: 0,
      isDefault: false,
      sortOrder: 100 + autoIndex,
      badge: 'Seasonal',
      desc: `Full panoramic ${formattedName} café theme for your MintMilk Boba shop.`,
    };
  });

  // Fallback safeguard if public/themes/ has no classic file yet
  if (themes.length === 0) {
    themes.push({
      ...THEME_PRESETS['cafe-bg-classic.png'],
      fileName: 'cafe-bg-classic.png',
      image: '/themes/cafe-bg-classic.png',
    });
  }

  themes.sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name);
  });

  return themes;
}

export const CAFE_THEMES = buildCafeThemesCatalog();

export function getThemeById(themeId) {
  return (
    CAFE_THEMES.find((t) => t.id === themeId) ||
    CAFE_THEMES.find((t) => t.id === DEFAULT_THEME_ID) ||
    CAFE_THEMES[0]
  );
}

export function evaluateThemeUnlock(theme, progress = {}) {
  if (!theme || theme.isDefault || theme.price === 0) {
    return {
      isUnlocked: true,
      requirementText: 'Owned by Default',
      progressSummary: '',
    };
  }

  const minDay = Number(theme.minDay) || 1;
  const minOrders = Number(theme.minOrders) || 0;
  const minSelfLearning = Number(theme.minSelfLearning) || 0;

  const currentDay = Number(progress?.currentDay) || 1;
  const totalServed = Number(progress?.totalServed) || 0;
  const selfLearningDone = Number(progress?.selfLearningSessionsCompleted) || 0;

  const isUnlocked =
    currentDay >= minDay &&
    totalServed >= minOrders &&
    selfLearningDone >= minSelfLearning;

  const reqParts = [];
  if (minDay > 1) reqParts.push(`Day ${minDay}`);
  if (minOrders > 0) reqParts.push(`${minOrders} Orders`);
  if (minSelfLearning > 0) {
    reqParts.push(
      minSelfLearning === 1 ? '1 Self-Learning' : `${minSelfLearning} Self-Learning`
    );
  }

  const requirementText =
    reqParts.length > 0 ? `Requires ${reqParts.join(' · ')}` : 'Unlocked from Day 1';

  const progressParts = [];
  if (minDay > 1) progressParts.push(`Day ${Math.min(currentDay, minDay)}/${minDay}`);
  if (minOrders > 0) progressParts.push(`${Math.min(totalServed, minOrders)}/${minOrders} Orders`);
  if (minSelfLearning > 0) {
    progressParts.push(
      `${Math.min(selfLearningDone, minSelfLearning)}/${minSelfLearning} Self-Learning`
    );
  }

  return {
    isUnlocked,
    requirementText,
    progressSummary: progressParts.join(' · '),
  };
}

import fs from 'node:fs';
import path from 'node:path';

const MODELS_DIR = path.resolve('public/assets/models');
const THUMBS_DIR = path.resolve('public/assets/thumbnails');
const OUTPUT_PATH = path.resolve('public/assets/catalog.json');

// 12 Clean Consolidated Sandtray Categories
export const THESIS_CATEGORIES = [
  'People',
  'Animals',
  'Plants & Trees',
  'Buildings',
  'Vehicles',
  'Food & Drinks',
  'Household & Tools',
  'Weapons & Armor',
  'Nature & Terrain',
  'Fences & Outdoors',
  'Fantasy & Space',
  'Spiritual - Mystical',
];

// Starter procedural miniatures kept when no matching .glb exists
const STARTER_PROCEDURAL = [
  { id: 'tree', name: 'Tree', category: 'Plants & Trees', modelUrl: null, defaultScale: 1.0, color: '#4d7c4f' },
  { id: 'pine', name: 'Pine', category: 'Plants & Trees', modelUrl: null, defaultScale: 1.0, color: '#2f6246' },
  { id: 'rock', name: 'Rock', category: 'Nature & Terrain', modelUrl: null, defaultScale: 1.0, color: '#7c7872' },
  { id: 'house', name: 'House', category: 'Buildings', modelUrl: null, defaultScale: 1.0, color: '#c96b4b' },
  { id: 'castle', name: 'Castle', category: 'Buildings', modelUrl: null, defaultScale: 1.0, color: '#9e9589' },
  { id: 'bridge', name: 'Bridge', category: 'Fences & Outdoors', modelUrl: null, defaultScale: 1.0, color: '#9c6639' },
  { id: 'fence', name: 'Fence', category: 'Fences & Outdoors', modelUrl: null, defaultScale: 1.0, color: '#a8764a' },
  { id: 'boat', name: 'Boat', category: 'Vehicles', modelUrl: null, defaultScale: 1.0, color: '#4f7ea8' },
  { id: 'star', name: 'Star', category: 'Fantasy & Space', modelUrl: null, defaultScale: 1.0, color: '#e2a93b' },
];

const CATEGORY_COLORS = {
  People: '#c97a53',
  Animals: '#c88c4a',
  'Plants & Trees': '#4d7c4f',
  Buildings: '#9c6639',
  Vehicles: '#4f7ea8',
  'Food & Drinks': '#d97742',
  'Household & Tools': '#cf6a4c',
  'Weapons & Armor': '#64748b',
  'Nature & Terrain': '#7c7872',
  'Fences & Outdoors': '#6a8455',
  'Fantasy & Space': '#7d5ba6',
  'Spiritual - Mystical': '#b5893e',
};

// 17 Statistically Significant Symbols from Thesis Appendix J
const THESIS_KEY_IDS = new Set([
  'small_standing_timbers',
  'pine_tree',
  'stump_with_mushrooms',
  'small_pinecone',
  'dried_bark',
  'piece_of_moss',
  'big_pinecone',
  'walnut',
  'pink_flowers',
  'bird_nest',
  'natural_crystal',
  'skull',
  'bed',
  'old_camera',
  'ladder',
  'books',
  'drink_glass',
]);

const PEOPLE_KEYWORDS = [
  'adventurer', 'woman', 'astronaut', 'character', 'business man',
  'farmer', 'king', 'medieval', 'punk', 'soldier', 'suit', 'swat',
  'worker', 'person', 'man', 'girl', 'boy', 'knight',
  'frieren', 'flamme',
];

const FANTASY_KEYWORDS = [
  'dragon', 'crystal ball', 'wizard hat', 'witch', 'wizard', 'fairy', 'unicorn',
];

const SPIRITUAL_KEYWORDS = [
  'skull', 'buddha', 'angel', 'cross', 'altar candle', 'shrine', 'lotus',
];

const VEGETATION_KEYWORDS = [
  'small standing timbers', 'pine tree', 'stump with mushrooms',
  'small pinecone', 'big pinecone', 'pinecone', 'dried bark',
  'piece of moss', 'moss', 'walnut', 'pink flowers', 'flower', 'timber',
];

const BUILDINGS_KEYWORDS = [
  'lighthouse', 'wooden hut', 'house', 'castle', 'school', 'tower', 'cabin',
];

const VEHICLES_KEYWORDS = [
  'car', 'truck', 'airplane', 'sailboat', 'boat', 'ship', 'train', 'bus', 'jet',
];

const FENCES_SIGNS_KEYWORDS = [
  'traffic sign', 'barricade', 'fence', 'signpost',
];

const NATURAL_KEYWORDS = [
  'bird nest', 'natural crystal', 'seashell', 'river stones', 'crystal', 'shell', 'stone',
];

const LANDSCAPING_KEYWORDS = [
  'wishing well', 'wood bench', 'treasure chest', 'campfire', 'bridge', 'bench',
];

const ANIMAL_KEYWORDS = [
  'alpaca', 'ant', 'anteater', 'antelope', 'wildcat', 'baboon', 'badger',
  'bear', 'bee', 'bird', 'buffalo', 'bull', 'butterfly', 'capybara', 'cat',
  'chicken', 'cow', 'coyote', 'crab', 'deer', 'dog', 'dolphin', 'donkey',
  'dragonfly', 'duck', 'elephant', 'emu', 'fish', 'fox', 'frog', 'giraffe',
  'goat', 'hamster', 'horse', 'husky', 'jellyfish', 'kangaroo', 'koala',
  'lion', 'lizard', 'macaw', 'manatee', 'monkey', 'moose', 'narwhal',
  'octopus', 'ostrich', 'parrot', 'penguin', 'porcupine', 'rabbit',
  'raccoon', 'rhino', 'salamander', 'scorpion', 'seal', 'sheep', 'shiba',
  'skunk', 'sloth', 'snake', 'spider', 'stag', 'starfish', 'tiger',
  'turkey', 'turtle', 'walrus', 'whale', 'wolf', 'zebra',
];

const WEAPON_KEYWORDS = [
  'm21', 'mdr', 'mk14', 'mpa', 'mpsd', 'mpx', 'p226', 'p320',
  'rifle', 'revolver', 'rpg', 'sr1mp', 'srsa1', 'gun', 'pistol', 'sword',
];

const HOUSEHOLD_OBJECT_KEYWORDS = [
  'bed', 'old camera', 'camera', 'ladder', 'books', 'book', 'drink glass',
  'standing mirror', 'mirror', 'wooden table', 'table', 'armchair', 'chair',
  'bag', 'barrel', 'slicer', 'can', 'carton', 'chopstick', 'cooking',
  'cutting board', 'frying pan', 'cutter', 'knife block', 'tenderizer',
  'pan', 'pepper mill', 'pot', 'rolling pin', 'shaker', 'steamer',
  'styrofoam', 'utensil', 'whisk', 'box', 'wrapper',
];

// Food & drinks (grouped under Household Items in Homeyer & Sweeney / Thesis Appendix B)
const FOOD_KEYWORDS = [
  'apple', 'avocado', 'bacon', 'banana', 'beet', 'ketchup', 'musterd',
  'mustard', 'bowl', 'bread', 'broccoli', 'burger', 'cabbage', 'cake',
  'candy', 'capsicum', 'carrot', 'cauliflower', 'cheese', 'cherries',
  'chinese', 'chocolate', 'cocktail', 'coconut', 'cookie', 'corn',
  'croissant', 'cup', 'cupcake', 'donut', 'egg', 'eggplant', 'fish bones',
  'frappe', 'fries', 'ginger bread', 'wine', 'grapes', 'honey', 'hot dog',
  'corn dog', 'ice cream', 'leek', 'lemon', 'loaf', 'lollypop', 'meat', 'pie',
  'muffin', 'mug', 'mushroom', 'mussel', 'onion', 'orange', 'pancakes',
  'peanut', 'pear', 'pepper', 'pineapple', 'pizza', 'popsicle', 'pudding',
  'pumpkin', 'radish', 'rice', 'salad', 'sandwich', 'sausage', 'skewer',
  'soda', 'soy', 'strawberry', 'sub', 'sundae', 'sushi', 'taco', 'tomato',
  'waffle', 'watermelon', 'whipped cream', 'ham',
];

// Explicit exact-name overrides (normalized lowercase) to eliminate substring ambiguity
const EXACT_CATEGORY_OVERRIDES = new Map([
  ['corn dog', 'Household Items'],
  ['hot dog', 'Household Items'],
  ['fish bones', 'Household Items'],
  ['cauliflower', 'Household Items'],
  ['hamster', 'Animals'],
  ['crab', 'Animals'],
  ['cat', 'Animals'],
  ['turkey vulture', 'Animals'],
  ['magpie', 'Animals'],
  ['unicorn', 'Fantasy'],
  ['beet', 'Household Items'],
  ['bird nest', 'Natural Items'],
  ['stump with mushrooms', 'Vegetation'],
]);

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeName(baseName) {
  return baseName
    .replace(/-[A-Za-z0-9]{8,}$/, '')
    .replace(/[._-]+/g, ' ')
    .trim()
    .toLowerCase();
}

function matchesAnyWord(normalized, keywords, allowTrailingDigits = false) {
  return keywords.some((k) => {
    if (normalized === k) return true;
    const suffix = allowTrailingDigits ? '\\d*' : '';
    return new RegExp(`\\b${escapeRegExp(k)}${suffix}\\b`).test(normalized);
  });
}

function classifyModel(baseName) {
  const lower = normalizeName(baseName);

  // Exact-match overrides first
  const exact = EXACT_CATEGORY_OVERRIDES.get(lower);
  if (exact) return exact;

  if (matchesAnyWord(lower, VEGETATION_KEYWORDS)) return 'Vegetation';
  if (matchesAnyWord(lower, SPIRITUAL_KEYWORDS)) return 'Spiritual / Mystical';
  if (matchesAnyWord(lower, FANTASY_KEYWORDS)) return 'Fantasy';
  if (matchesAnyWord(lower, BUILDINGS_KEYWORDS)) return 'Buildings';
  if (matchesAnyWord(lower, FENCES_SIGNS_KEYWORDS)) return 'Fences & Signs';
  if (matchesAnyWord(lower, LANDSCAPING_KEYWORDS)) return 'Landscaping';
  if (matchesAnyWord(lower, NATURAL_KEYWORDS)) return 'Natural Items';
  if (matchesAnyWord(lower, VEHICLES_KEYWORDS)) return 'Vehicles';
  // Thesis has no weapons category; Homeyer & Sweeney list soldiers/military under People
  if (isWeapon(lower)) return 'People';
  if (matchesAnyWord(lower, PEOPLE_KEYWORDS, true)) {
    return 'People';
  }
  if (matchesAnyWord(lower, HOUSEHOLD_ALL_KEYWORDS)) {
    return 'Household Items';
  }
  if (matchesAnyWord(lower, ANIMAL_KEYWORDS, true)) {
    return 'Animals';
  }

  return 'Household Items';
}

const HOUSEHOLD_ALL_KEYWORDS = [...HOUSEHOLD_OBJECT_KEYWORDS, ...FOOD_KEYWORDS];

function isWeapon(normalized) {
  return matchesAnyWord(normalized, WEAPON_KEYWORDS, true);
}

function longestWordMatch(normalized, keywords) {
  return keywords.reduce((best, k) => {
    if (k.length <= best) return best;
    const matched = normalized === k || new RegExp(`\\b${escapeRegExp(k)}\\b`).test(normalized);
    return matched ? k.length : best;
  }, 0);
}

/** Sub-groups for the two largest categories so the sidebar can filter them. */
function resolveSubcategory(baseName, category) {
  const lower = normalizeName(baseName);
  if (category === 'People') {
    return isWeapon(lower) ? 'Military & Weapons' : 'Figures';
  }
  if (category === 'Household Items') {
    if (EXACT_CATEGORY_OVERRIDES.get(lower) === 'Household Items') {
      return 'Food & Drinks';
    }
    const food = longestWordMatch(lower, FOOD_KEYWORDS);
    const obj = longestWordMatch(lower, HOUSEHOLD_OBJECT_KEYWORDS);
    return food > obj ? 'Food & Drinks' : 'Objects & Furniture';
  }
  return undefined;
}

/**
 * Intrinsic relative size of each miniature. GLTFModel normalizes every model to the
 * same max extent (~1.15 units ≈ a standing figure), so this factor restores real-world
 * proportions (e.g. a walnut is much smaller than a bed). User scale stays at 1.0.
 */
const SIZE_FACTORS = {
  small_standing_timbers: 0.7,
  pine_tree: 1.4,
  stump_with_mushrooms: 0.7,
  small_pinecone: 0.3,
  dried_bark: 0.5,
  piece_of_moss: 0.45,
  big_pinecone: 0.45,
  walnut: 0.25,
  pink_flowers: 0.55,
  bird_nest: 0.45,
  natural_crystal: 0.5,
  skull: 0.4,
  bed: 1.0,
  old_camera: 0.4,
  ladder: 1.1,
  books: 0.45,
  drink_glass: 0.3,
  seashell: 0.3,
  river_stones: 0.5,
  buddha_statue: 0.9,
  angel: 0.9,
  cross: 0.8,
  altar_candle: 0.4,
  standing_mirror: 1.1,
  wooden_table: 0.9,
  armchair: 0.8,
  car: 1.0,
  truck: 1.3,
  airplane: 1.5,
  sailboat: 1.3,
  lighthouse: 2.0,
  wooden_hut: 1.6,
  traffic_sign: 1.0,
  barricade: 0.9,
  dragon: 1.6,
  crystal_ball: 0.4,
  wizard_hat: 0.5,
  wishing_well: 1.1,
  wood_bench: 0.8,
  treasure_chest: 0.6,
  campfire: 0.6,
};

function resolveSizeFactor(id, subcategory) {
  if (SIZE_FACTORS[id] != null) return SIZE_FACTORS[id];
  if (subcategory === 'Food & Drinks') return 0.5;
  if (subcategory === 'Military & Weapons') return 0.75;
  if (subcategory === 'Objects & Furniture') return 0.6;
  return undefined;
}

function formatDisplayName(baseName) {
  let cleaned = baseName
    .replace(/-[A-Za-z0-9]{8,}$/, ' (Alt)')
    .replace(/[._-]+/g, ' ')
    .trim();

  return cleaned
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 5 && /^[A-Z0-9()]+$/.test(word)) return word;
      if (word === '(Alt)') return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function toSlugId(baseName, usedIds) {
  let slug = baseName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!slug) slug = 'model';
  let finalId = slug;
  let counter = 2;
  while (usedIds.has(finalId)) {
    finalId = `${slug}_${counter++}`;
  }
  usedIds.add(finalId);
  return finalId;
}

/** Recursively discover all .glb files under public/assets/models/ (ignoring the local Uncategorized inbox). */
const IGNORED_FOLDERS = new Set(['uncategorized']);
function collectGlbEntries(dir, relSegments = []) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (relSegments.length === 0 && IGNORED_FOLDERS.has(entry.name.toLowerCase())) {
        continue;
      }
      results.push(...collectGlbEntries(fullPath, [...relSegments, entry.name]));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.glb')) {
      results.push({ relSegments, fileName: entry.name });
    }
  }
  return results;
}

const discoveredEntries = collectGlbEntries(MODELS_DIR).sort((a, b) => {
  const pathA = [...a.relSegments, a.fileName].join('/');
  const pathB = [...b.relSegments, b.fileName].join('/');
  return pathA.localeCompare(pathB, undefined, { sensitivity: 'base' });
});

const usedIds = new Set();
const catalog = [];

// Add procedural starters first
for (const starter of STARTER_PROCEDURAL) {
  usedIds.add(starter.id);
  const thumbFile = path.join(THUMBS_DIR, `${starter.id}.webp`);
  const thumbnailUrl = fs.existsSync(thumbFile)
    ? `/assets/thumbnails/${encodeURIComponent(starter.id)}.webp`
    : null;
  catalog.push({ ...starter, thumbnailUrl });
}

// Add all discovered .glb models:
// - Files in a subfolder use the exact subfolder name as their category (and 2nd-level folder as subcategory).
// - Files in the root folder fall back to keyword classification.
for (const { relSegments, fileName } of discoveredEntries) {
  const baseName = fileName.replace(/\.glb$/i, '');
  const id = toSlugId(baseName, usedIds);
  const name = formatDisplayName(baseName);
  const category =
    relSegments.length >= 1
      ? relSegments[0].trim()
      : classifyModel(baseName);
  const color = CATEGORY_COLORS[category] ?? '#7c7872';
  const isThesisKey = THESIS_KEY_IDS.has(id);
  const subcategory =
    relSegments.length >= 2
      ? relSegments[1].trim()
      : resolveSubcategory(baseName, category);
  const sizeFactor = resolveSizeFactor(id, subcategory);
  const defaultScale = 1.0;

  const thumbFile = path.join(THUMBS_DIR, `${id}.webp`);
  const thumbnailUrl = fs.existsSync(thumbFile)
    ? `/assets/thumbnails/${encodeURIComponent(id)}.webp`
    : null;

  // Use encodeURI per segment (preserving '&', '(', ')' so Vite & Cloudflare Pages static servers resolve folder names like "Fences & Signs")
  const encodePathSegment = (seg) =>
    encodeURI(seg).replace(/#/g, '%23').replace(/\?/g, '%3F');
  const encodedRelPath = [...relSegments, fileName].map(encodePathSegment).join('/');

  catalog.push({
    id,
    name,
    category,
    ...(subcategory ? { subcategory } : {}),
    modelUrl: `/assets/models/${encodedRelPath}`,
    thumbnailUrl,
    defaultScale,
    ...(sizeFactor != null ? { sizeFactor } : {}),
    color,
    ...(isThesisKey ? { isThesisKey: true } : {}),
  });
}

// Sort by thesis category order (custom folder categories follow alphabetically), then name
const catOrder = new Map(THESIS_CATEGORIES.map((c, idx) => [c, idx]));
catalog.sort((a, b) => {
  const ca = catOrder.get(a.category) ?? 99;
  const cb = catOrder.get(b.category) ?? 99;
  if (ca !== cb) return ca - cb;
  if (ca === 99 && a.category !== b.category) {
    return a.category.localeCompare(b.category);
  }
  const ka = a.isThesisKey ? 0 : 1;
  const kb = b.isThesisKey ? 0 : 1;
  if (ka !== kb) return ka - kb;
  return a.name.localeCompare(b.name);
});

fs.writeFileSync(OUTPUT_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf-8');

const counts = catalog.reduce((acc, item) => {
  acc[item.category] = (acc[item.category] || 0) + 1;
  return acc;
}, {});

console.log(`Generated ${OUTPUT_PATH} with ${catalog.length} items (${discoveredEntries.length} GLB + ${STARTER_PROCEDURAL.length} procedural).`);
console.log('Thesis Key Symbols:', catalog.filter((x) => x.isThesisKey).length);
console.log('Categories:', counts);

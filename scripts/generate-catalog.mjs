import fs from 'node:fs';
import path from 'node:path';

const MODELS_DIR = path.resolve('public/assets/models');
const THUMBS_DIR = path.resolve('public/assets/thumbnails');
const OUTPUT_PATH = path.resolve('public/assets/catalog.json');

// 11 Standard Sandtray Therapy Categories (Homeyer & Sweeney, 2022 / Thesis Appendix A & B)
export const THESIS_CATEGORIES = [
  'People',
  'Animals',
  'Vegetation',
  'Buildings',
  'Vehicles',
  'Fences & Signs',
  'Natural Items',
  'Fantasy',
  'Spiritual / Mystical',
  'Landscaping',
  'Household Items',
];

// Starter procedural miniatures kept when no matching .glb exists
const STARTER_PROCEDURAL = [
  { id: 'tree', name: 'Tree', category: 'Vegetation', modelUrl: null, defaultScale: 1.0, color: '#4d7c4f' },
  { id: 'pine', name: 'Pine', category: 'Vegetation', modelUrl: null, defaultScale: 1.0, color: '#2f6246' },
  { id: 'rock', name: 'Rock', category: 'Natural Items', modelUrl: null, defaultScale: 1.0, color: '#7c7872' },
  { id: 'house', name: 'House', category: 'Buildings', modelUrl: null, defaultScale: 1.0, color: '#c96b4b' },
  { id: 'castle', name: 'Castle', category: 'Buildings', modelUrl: null, defaultScale: 1.0, color: '#9e9589' },
  { id: 'bridge', name: 'Bridge', category: 'Landscaping', modelUrl: null, defaultScale: 1.0, color: '#9c6639' },
  { id: 'fence', name: 'Fence', category: 'Fences & Signs', modelUrl: null, defaultScale: 1.0, color: '#a8764a' },
  { id: 'boat', name: 'Boat', category: 'Vehicles', modelUrl: null, defaultScale: 1.0, color: '#4f7ea8' },
  { id: 'star', name: 'Star', category: 'Fantasy', modelUrl: null, defaultScale: 1.0, color: '#e2a93b' },
  { id: 'heart', name: 'Heart', category: 'Spiritual / Mystical', modelUrl: null, defaultScale: 1.0, color: '#d65a6e' },
];

const CATEGORY_COLORS = {
  People: '#c97a53',
  Animals: '#c88c4a',
  Vegetation: '#4d7c4f',
  Buildings: '#9c6639',
  Vehicles: '#4f7ea8',
  'Fences & Signs': '#a8764a',
  'Natural Items': '#7c7872',
  Fantasy: '#7d5ba6',
  'Spiritual / Mystical': '#b5893e',
  Landscaping: '#6a8455',
  'Household Items': '#cf6a4c',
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

const HOUSEHOLD_KEYWORDS = [
  'bed', 'old camera', 'camera', 'ladder', 'books', 'book', 'drink glass',
  'standing mirror', 'mirror', 'wooden table', 'table', 'armchair', 'chair',
  'bag', 'barrel', 'slicer', 'can', 'carton', 'chopstick', 'cooking',
  'cutting board', 'frying pan', 'cutter', 'knife block', 'tenderizer',
  'pan', 'pepper mill', 'pot', 'rolling pin', 'shaker', 'steamer',
  'styrofoam', 'utensil', 'whisk', 'box', 'wrapper',
  // Food & drinks (grouped under Household Items in Homeyer & Sweeney / Thesis Appendix B)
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

function classifyModel(baseName) {
  const lower = baseName.toLowerCase();

  // Exact / high-priority overrides first
  if (lower.includes('corn dog') || lower.includes('hot dog') || lower.includes('fish bones') || lower === 'cauliflower') {
    return 'Household Items';
  }
  if (lower === 'hamster') return 'Animals';
  if (lower.includes('bird nest')) return 'Natural Items';
  if (lower.includes('stump with mushrooms')) return 'Vegetation';
  if (lower.includes('turkey vulture')) return 'Animals';

  if (VEGETATION_KEYWORDS.some((k) => lower === k || lower.includes(k))) return 'Vegetation';
  if (SPIRITUAL_KEYWORDS.some((k) => lower === k || lower.includes(k))) return 'Spiritual / Mystical';
  if (FANTASY_KEYWORDS.some((k) => lower === k || new RegExp(`\\b${k}\\b`).test(lower))) return 'Fantasy';
  if (BUILDINGS_KEYWORDS.some((k) => lower === k || lower.includes(k))) return 'Buildings';
  if (FENCES_SIGNS_KEYWORDS.some((k) => lower === k || lower.includes(k))) return 'Fences & Signs';
  if (LANDSCAPING_KEYWORDS.some((k) => lower === k || lower.includes(k))) return 'Landscaping';
  if (NATURAL_KEYWORDS.some((k) => lower === k || lower.includes(k))) return 'Natural Items';
  if (VEHICLES_KEYWORDS.some((k) => lower === k || new RegExp(`\\b${k}\\b`).test(lower))) return 'Vehicles';
  if (WEAPON_KEYWORDS.some((k) => lower === k || lower.includes(k))) return 'Landscaping';
  if (PEOPLE_KEYWORDS.some((k) => lower === k || new RegExp(`\\b${k}\\d*\\b`).test(lower))) {
    return 'People';
  }
  if (HOUSEHOLD_KEYWORDS.some((k) => lower === k || lower.includes(k))) {
    // Avoid catching animal names containing short food substrings like "crab" or "cat"
    if (lower === 'crab' || lower === 'cat') return 'Animals';
    return 'Household Items';
  }
  if (ANIMAL_KEYWORDS.some((k) => lower === k || new RegExp(`\\b${k}\\b`).test(lower) || lower.startsWith(k))) {
    return 'Animals';
  }

  return 'Household Items';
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

const files = fs
  .readdirSync(MODELS_DIR)
  .filter((f) => f.toLowerCase().endsWith('.glb'))
  .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

const usedIds = new Set();
const catalog = [];

// Add procedural starters first
for (const starter of STARTER_PROCEDURAL) {
  usedIds.add(starter.id);
  catalog.push(starter);
}

// Add all discovered .glb models
for (const fileName of files) {
  const baseName = fileName.replace(/\.glb$/i, '');
  const id = toSlugId(baseName, usedIds);
  const name = formatDisplayName(baseName);
  const category = classifyModel(baseName);
  const color = CATEGORY_COLORS[category] ?? '#7c7872';
  const isThesisKey = THESIS_KEY_IDS.has(id);

  const defaultScale =
    category === 'Household Items' && !isThesisKey && !['standing_mirror', 'wooden_table', 'armchair'].includes(id)
      ? 0.85
      : 1.0;

  const thumbFile = path.join(THUMBS_DIR, `${id}.webp`);
  const thumbnailUrl = fs.existsSync(thumbFile)
    ? `/assets/thumbnails/${encodeURIComponent(id)}.webp`
    : null;

  catalog.push({
    id,
    name,
    category,
    modelUrl: `/assets/models/${encodeURIComponent(fileName)}`,
    thumbnailUrl,
    defaultScale,
    color,
    ...(isThesisKey ? { isThesisKey: true } : {}),
  });
}

// Sort so thesis key symbols appear first inside their categories, then alphabetical
const catOrder = new Map(THESIS_CATEGORIES.map((c, idx) => [c, idx]));
catalog.sort((a, b) => {
  const ca = catOrder.get(a.category) ?? 99;
  const cb = catOrder.get(b.category) ?? 99;
  if (ca !== cb) return ca - cb;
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

console.log(`Generated ${OUTPUT_PATH} with ${catalog.length} items (${files.length} GLB + ${STARTER_PROCEDURAL.length} procedural).`);
console.log('Thesis Key Symbols:', catalog.filter((x) => x.isThesisKey).length);
console.log('Categories:', counts);

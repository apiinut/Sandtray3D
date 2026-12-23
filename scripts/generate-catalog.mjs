import fs from 'node:fs';
import path from 'node:path';

const MODELS_DIR = path.resolve('public/assets/models');
const THUMBS_DIR = path.resolve('public/assets/thumbnails');
const OUTPUT_PATH = path.resolve('public/assets/catalog.json');

// Starter procedural miniatures kept when no matching .glb exists
const STARTER_PROCEDURAL = [
  { id: 'tree', name: 'Tree', category: 'Nature', modelUrl: null, defaultScale: 1.0, color: '#4d7c4f' },
  { id: 'pine', name: 'Pine', category: 'Nature', modelUrl: null, defaultScale: 1.0, color: '#2f6246' },
  { id: 'rock', name: 'Rock', category: 'Nature', modelUrl: null, defaultScale: 1.0, color: '#7c7872' },
  { id: 'house', name: 'House', category: 'Structures', modelUrl: null, defaultScale: 1.0, color: '#c96b4b' },
  { id: 'castle', name: 'Castle', category: 'Structures', modelUrl: null, defaultScale: 1.0, color: '#9e9589' },
  { id: 'bridge', name: 'Bridge', category: 'Structures', modelUrl: null, defaultScale: 1.0, color: '#9c6639' },
  { id: 'fence', name: 'Fence', category: 'Structures', modelUrl: null, defaultScale: 1.0, color: '#a8764a' },
  { id: 'boat', name: 'Boat', category: 'Items', modelUrl: null, defaultScale: 1.0, color: '#4f7ea8' },
  { id: 'star', name: 'Star', category: 'Items', modelUrl: null, defaultScale: 1.0, color: '#e2a93b' },
  { id: 'heart', name: 'Heart', category: 'Items', modelUrl: null, defaultScale: 1.0, color: '#d65a6e' },
];

const CATEGORY_COLORS = {
  Nature: '#4d7c4f',
  Structures: '#9c6639',
  Characters: '#c97a53',
  Animals: '#c88c4a',
  Food: '#cf6a4c',
  Items: '#5b7fa3',
  Weapons: '#64707d',
};

const CHARACTER_KEYWORDS = [
  'adventurer', 'woman', 'astronaut', 'character', 'business man',
  'farmer', 'king', 'medieval', 'punk', 'soldier', 'suit', 'swat',
  'witch', 'worker', 'person', 'man', 'girl', 'boy', 'knight', 'wizard',
  'fieren', 'frieren',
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

const ITEM_KEYWORDS = [
  'bag', 'barrel', 'slicer', 'can', 'carton', 'chopstick', 'cooking',
  'cutting board', 'frying pan', 'cutter', 'knife block', 'tenderizer',
  'pan', 'pepper mill', 'pot', 'rolling pin', 'shaker', 'steamer',
  'styrofoam', 'utensil', 'whisk', 'box', 'wrapper',
];

const FOOD_KEYWORDS = [
  'apple', 'avocado', 'bacon', 'banana', 'beet', 'ketchup', 'musterd',
  'mustard', 'bowl', 'bread', 'broccoli', 'burger', 'cabbage', 'cake',
  'candy', 'capsicum', 'carrot', 'cauliflower', 'cheese', 'cherries',
  'chinese', 'chocolate', 'cocktail', 'coconut', 'cookie', 'corn',
  'croissant', 'cup', 'cupcake', 'donut', 'egg', 'eggplant', 'fish bones',
  'frappe', 'fries', 'ginger bread', 'wine', 'grapes', 'honey', 'hot dog',
  'ice cream', 'leek', 'lemon', 'loaf', 'lollypop', 'meat', 'pie', 'muffin',
  'mug', 'mushroom', 'mussel', 'onion', 'orange', 'pancakes', 'peanut',
  'pear', 'pepper', 'pineapple', 'pizza', 'popsicle', 'pudding', 'pumpkin',
  'radish', 'rice', 'salad', 'sandwich', 'sausage', 'skewer', 'soda', 'soy',
  'strawberry', 'sub', 'sundae', 'sushi', 'taco', 'tomato', 'waffle',
  'watermelon', 'whipped cream', 'ham',
];

function classifyModel(baseName) {
  const lower = baseName.toLowerCase();

  // Check specific overrides first
  if (lower.includes('fish bones')) return 'Food';
  if (lower.includes('turkey vulture')) return 'Animals';
  if (lower.includes('pizza box') || lower.includes('pizza cutter')) return 'Items';
  if (lower.includes('cake slicer') || lower.includes('cheese slicer') || lower.includes('ginger bread cutter')) return 'Items';
  if (lower.includes('candy bar wrapper') || lower.includes('chocolate wrapper')) return 'Food';
  if (lower.includes('soda can')) return 'Food';
  if (lower.includes('egg cup')) return 'Food';

  if (WEAPON_KEYWORDS.some((k) => lower === k || lower.includes(k))) return 'Weapons';
  if (CHARACTER_KEYWORDS.some((k) => lower === k || new RegExp(`\\b${k}\\b`).test(lower))) {
    return 'Characters';
  }
  if (ITEM_KEYWORDS.some((k) => lower.includes(k))) return 'Items';
  if (ANIMAL_KEYWORDS.some((k) => lower === k || new RegExp(`\\b${k}\\b`).test(lower) || lower.startsWith(k))) {
    return 'Animals';
  }
  if (FOOD_KEYWORDS.some((k) => lower.includes(k))) return 'Food';

  return 'Items';
}

function formatDisplayName(baseName) {
  // Clean random suffixes like "-nIItLV9nxS" or "-AnsEmKwuu7"
  let cleaned = baseName
    .replace(/-[A-Za-z0-9]{8,}$/, ' (Alt)')
    .replace(/\./g, ' ')
    .replace(/_/g, ' ')
    .trim();

  // Keep uppercase acronyms like RPG, MPX, M21 EBR, SR1MP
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

  // Slightly smaller default scale for food/small items, standard for animals/characters
  const defaultScale = category === 'Food' || category === 'Weapons' ? 0.85 : 1.0;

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
  });
}

fs.writeFileSync(OUTPUT_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf-8');

const counts = catalog.reduce((acc, item) => {
  acc[item.category] = (acc[item.category] || 0) + 1;
  return acc;
}, {});

console.log(`Generated ${OUTPUT_PATH} with ${catalog.length} items (${files.length} GLB + ${STARTER_PROCEDURAL.length} procedural).`);
console.log('Categories:', counts);

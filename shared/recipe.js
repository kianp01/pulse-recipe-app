// Recipe model shared by the API (api/) and the app (src/).
// Everything that touches recipe data goes through normalizeRecipe(), so AI output,
// older database rows and the built-in recipes all end up in exactly the same shape.

/* ------------------------------------------------------------------ quantities */

const UNICODE_FRACTIONS = {
  '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅖': 2 / 5,
  '⅗': 3 / 5, '⅘': 4 / 5, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8,
};
const FRAC_CHARS = Object.keys(UNICODE_FRACTIONS).join('');
const NUM = `(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?\\s*[${FRAC_CHARS}]|\\d*\\.\\d+|\\d+|[${FRAC_CHARS}])`;
const LEADING_QTY = new RegExp(`^(${NUM})(?:\\s*(?:-|–|to)\\s*(${NUM}))?\\s*`);

function toNumber(token) {
  const t = token.trim();
  let m;
  if ((m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  if ((m = t.match(/^(\d+)\/(\d+)$/))) return Number(m[1]) / Number(m[2]);
  if ((m = t.match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*([${FRAC_CHARS}])$`)))) {
    return Number(m[1]) + UNICODE_FRACTIONS[m[2]];
  }
  if (UNICODE_FRACTIONS[t] != null) return UNICODE_FRACTIONS[t];
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

const UNIT_ALIASES = {
  cup: ['cup', 'cups'],
  tbsp: ['tbsp', 'tbsps', 'tbs', 'tbl', 'tablespoon', 'tablespoons'],
  tsp: ['tsp', 'tsps', 'teaspoon', 'teaspoons'],
  'fl oz': ['fl oz', 'fl. oz', 'fluid ounce', 'fluid ounces'],
  oz: ['oz', 'ounce', 'ounces'],
  lb: ['lb', 'lbs', 'pound', 'pounds'],
  g: ['g', 'gram', 'grams', 'gr'],
  kg: ['kg', 'kilogram', 'kilograms'],
  ml: ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'],
  l: ['l', 'liter', 'liters', 'litre', 'litres'],
  pint: ['pint', 'pints'],
  quart: ['quart', 'quarts', 'qt'],
  pinch: ['pinch', 'pinches'],
  dash: ['dash', 'dashes'],
  clove: ['clove', 'cloves'],
  can: ['can', 'cans', 'tin', 'tins'],
  jar: ['jar', 'jars'],
  sheet: ['sheet', 'sheets'],
  slice: ['slice', 'slices'],
  bunch: ['bunch', 'bunches'],
  handful: ['handful', 'handfuls'],
  sprig: ['sprig', 'sprigs'],
  stalk: ['stalk', 'stalks'],
  stick: ['stick', 'sticks'],
  head: ['head', 'heads'],
  package: ['package', 'packages', 'pkg', 'packet', 'packets'],
  piece: ['piece', 'pieces'],
  fillet: ['fillet', 'fillets'],
};
const UNIT_LOOKUP = new Map();
for (const [canonical, aliases] of Object.entries(UNIT_ALIASES)) {
  for (const alias of aliases) UNIT_LOOKUP.set(alias, canonical);
}
const UNIT_RE = new RegExp(
  `^(${[...UNIT_LOOKUP.keys()].sort((a, b) => b.length - a.length).map((a) => a.replace('.', '\\.')).join('|')})\\.?(?=\\s|$|,)`,
  'i',
);
const PLURAL_UNITS = {
  cup: 'cups', pint: 'pints', quart: 'quarts', pinch: 'pinches', dash: 'dashes', clove: 'cloves',
  can: 'cans', jar: 'jars', sheet: 'sheets', slice: 'slices', bunch: 'bunches', handful: 'handfuls',
  sprig: 'sprigs', stalk: 'stalks', stick: 'sticks', head: 'heads', package: 'packages',
  piece: 'pieces', fillet: 'fillets',
};
const METRIC_UNITS = new Set(['g', 'kg', 'ml', 'l']);

export function canonicalUnit(unit) {
  if (!unit) return '';
  const u = String(unit).trim().toLowerCase().replace(/\.$/, '');
  return UNIT_LOOKUP.get(u) || u;
}

/** Turn "1 1/2 cups flour, sifted" into { quantity: 1.5, unit: 'cup', name: 'flour', note: 'sifted' }. */
export function parseIngredient(input) {
  let s = String(input ?? '').replace(/\s+/g, ' ').trim().replace(/^[-•*]\s*/, '');
  let quantity = null;
  let quantityMax = null;
  let unit = '';
  let leadingNote = '';

  const q = s.match(LEADING_QTY);
  if (q) {
    quantity = toNumber(q[1]);
    quantityMax = q[2] ? toNumber(q[2]) : null;
    s = s.slice(q[0].length);
    const paren = s.match(/^\(([^)]*)\)\s*/); // "1 (14 oz) can coconut milk"
    if (paren) {
      leadingNote = paren[1].trim();
      s = s.slice(paren[0].length);
    }
    const u = s.match(UNIT_RE);
    if (u) {
      unit = canonicalUnit(u[1]);
      s = s.slice(u[0].length).trim();
    }
    s = s.replace(/^of\s+/i, '');
  }

  const notes = leadingNote ? [leadingNote] : [];
  s = s.replace(/,?\s+(to taste|as needed|for garnish|for serving|optional)\s*$/i, (_, tail) => {
    notes.push(tail.toLowerCase());
    return '';
  });
  s = s.replace(/\(([^)]*)\)/g, (_, inner) => {
    if (inner.trim()) notes.push(inner.trim());
    return '';
  });
  const comma = s.indexOf(',');
  if (comma > 0) {
    notes.push(s.slice(comma + 1).trim());
    s = s.slice(0, comma);
  }
  let name = s.replace(/\s+/g, ' ').trim();
  if (quantity != null && /^[A-Z][a-z]/.test(name)) name = name[0].toLowerCase() + name.slice(1);

  return { quantity, quantityMax, unit, name, note: notes.filter(Boolean).join(', ') };
}

const NICE_FRACTIONS = [
  [0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'],
  [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, ''],
];

function trimDecimal(n, places = 1) {
  return String(Number(n.toFixed(places)));
}

/** 1.5 → "1½", 0.333 → "⅓", 250 (g) → "250". */
export function formatQuantity(n, unit = '') {
  if (n == null || !Number.isFinite(n) || n <= 0) return '';
  if (METRIC_UNITS.has(unit)) {
    if (n >= 100) return String(Math.round(n / 5) * 5);
    if (n >= 10) return String(Math.round(n));
    return trimDecimal(n);
  }
  if (n >= 10) {
    const half = Math.round(n * 2) / 2;
    return Number.isInteger(half) ? String(half) : `${Math.floor(half)}½`;
  }
  const whole = Math.floor(n);
  const frac = n - whole;
  let best = null;
  for (const [value, glyph] of NICE_FRACTIONS) {
    if (Math.abs(frac - value) < 0.04) best = [value, glyph];
  }
  if (!best) return trimDecimal(n, frac < 0.1 ? 2 : 1);
  if (best[0] === 1) return String(whole + 1);
  if (!best[1]) return String(whole);
  return whole ? `${whole}${best[1]}` : best[1];
}

/** Display pieces for an ingredient, scaled by `factor`. */
export function formatIngredient(ing, factor = 1) {
  const qty = ing.quantity != null ? ing.quantity * factor : null;
  const max = ing.quantityMax != null ? ing.quantityMax * factor : null;
  let amount = formatQuantity(qty, ing.unit);
  if (amount && max && max > qty) amount += `–${formatQuantity(max, ing.unit)}`;
  let unit = ing.unit || '';
  if (unit && (max ?? qty ?? 0) > 1 && PLURAL_UNITS[unit]) unit = PLURAL_UNITS[unit];
  return {
    amount: [amount, unit].filter(Boolean).join(' '),
    name: ing.name,
    note: ing.note || '',
  };
}

export function ingredientToText(ing, factor = 1) {
  const f = formatIngredient(ing, factor);
  return [f.amount, f.name].filter(Boolean).join(' ') + (f.note ? `, ${f.note}` : '');
}

/* ------------------------------------------------------------------ aisles */

export const AISLES = [
  { id: 'produce', label: 'Produce' },
  { id: 'bakery', label: 'Bakery' },
  { id: 'meat', label: 'Meat & seafood' },
  { id: 'dairy', label: 'Dairy & eggs' },
  { id: 'pantry', label: 'Pantry' },
  { id: 'spices', label: 'Spices & seasonings' },
  { id: 'frozen', label: 'Frozen' },
  { id: 'other', label: 'Other' },
];
const AISLE_IDS = new Set(AISLES.map((a) => a.id));
const AISLE_SYNONYMS = {
  'meat & seafood': 'meat', 'meat and seafood': 'meat', seafood: 'meat', meat: 'meat', fish: 'meat',
  'dairy & eggs': 'dairy', 'dairy and eggs': 'dairy', dairy: 'dairy', eggs: 'dairy',
  spice: 'spices', 'spices & seasonings': 'spices', seasonings: 'spices', herbs: 'produce',
  'dry goods': 'pantry', canned: 'pantry', baking: 'pantry', bread: 'bakery', vegetables: 'produce', fruit: 'produce',
};

const AISLE_RULES = [
  ['frozen', /\bfrozen\b|ice cream/],
  ['pantry', /\b(broth|stock|bouillon|sauce|paste|vinegar|oil|syrup|extract|noodles?|pasta|spaghetti|rice|flour|sugar|honey|peanut butter|almond butter|coconut milk|oat milk|almond milk|cornstarch|baking (?:soda|powder)|yeast|breadcrumbs?|panko|oats|quinoa|couscous|lentils?|chickpeas?|beans|canned|tahini|chocolate|cocoa|wine|sake|mirin|mustard|ketchup|mayo(?:nnaise)?|jam|capers?|olives|nuts?|almonds|walnuts|pecans|cashews|peanuts|pistachios|seeds|raisins|crackers|tortilla chips|stock cubes?)\b/],
  ['spices', /\b(salt|black pepper|white pepper|peppercorns?|powder|flakes|cumin|paprika|cinnamon|oregano|turmeric|nutmeg|cardamom|garam masala|spices?|bay lea(?:f|ves)|cayenne|seasoning|saffron|star anise|sumac|za'?atar|allspice|five[- ]spice|dried (?:thyme|basil|oregano|rosemary|dill|parsley))\b|\bground (?!beef|pork|turkey|chicken|lamb|meat)/],
  ['meat', /\b(chicken|beef|pork|lamb|turkey|bacon|pancetta|sausages?|fish|salmon|cod|tuna|shrimp|prawns?|scallops?|steak|mince|ham|chorizo|prosciutto|duck|crab|lobster|mussels|clams|anchov(?:y|ies)|tilapia|halibut|trout|sea bass|thighs?|breasts?)\b/],
  ['dairy', /\b(milk|butter|cheese|cream|yogh?urt|eggs?|parmesan|parmigiano|pecorino|ricotta|mozzarella|burrata|feta|cheddar|ghee|cr[eè]me fra[iî]che|buttermilk|mascarpone|halloumi|paneer|gruy[eè]re|goat cheese)\b/],
  ['bakery', /\b(bread|buns?|tortillas?|pitas?|baguette|naan|brioche|croissants?|puff pastry|pastry|wraps?|sourdough|ciabatta|rolls?)\b/],
  ['produce', /\b(onions?|garlic|tomato(?:es)?|potato(?:es)?|lettuce|spinach|kale|cilantro|coriander leaves|parsley|basil|mint|dill|thyme|rosemary|sage|lemons?|limes?|oranges?|apples?|bananas?|berries|strawberries|blueberries|raspberries|avocados?|bell peppers?|red peppers?|peppers|carrots?|celery|cucumbers?|zucchini|courgettes?|squash|mushrooms?|ginger|scallions?|green onions?|shallots?|leeks?|cabbage|broccoli|cauliflower|herbs|chil(?:i|e|li)e?s?|jalape[nñ]os?|corn|peas|sprouts|eggplants?|aubergines?|asparagus|arugula|rocket|chives|mangoes|mango|pineapple|peach(?:es)?|pears?|grapes|radish(?:es)?|beets?|fennel|bok choy|tofu|tempeh|greens|lemongrass|edamame)\b/],
];

export function guessAisle(name) {
  const n = String(name || '').toLowerCase();
  for (const [aisle, re] of AISLE_RULES) if (re.test(n)) return aisle;
  return 'other';
}

function normalizeAisle(aisle, name) {
  const a = String(aisle || '').trim().toLowerCase();
  if (AISLE_IDS.has(a)) return a;
  if (AISLE_SYNONYMS[a]) return AISLE_SYNONYMS[a];
  return guessAisle(name);
}

/* ------------------------------------------------------------------ timers */

const TIME_RE = /(\d+(?:\.\d+)?½?|½)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;

/** Split a step into text and tappable timer segments. */
export function splitStepTimers(text) {
  const parts = [];
  let last = 0;
  for (const m of String(text).matchAll(TIME_RE)) {
    const low = m[1] === '½' ? 0.5 : parseFloat(m[1]) + (m[1].endsWith('½') ? 0.5 : 0);
    const unit = m[3].toLowerCase();
    const mult = unit.startsWith('h') ? 3600 : unit.startsWith('s') ? 1 : 60;
    const seconds = Math.round(low * mult);
    if (!seconds || seconds > 12 * 3600) continue;
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ text: m[0], timer: { seconds, label: m[0].replace(/\s+/g, ' ') } });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/* ------------------------------------------------------------------ step ↔ ingredient matching */

const STOP_WORDS = new Set(`fresh large small medium chopped sliced diced minced whole extra virgin light
dark for and or the of to taste finely roughly thinly about plus more optional into cut pieces piece warm
cold hot room temperature softened melted packed grated crushed peeled raw cooked boneless skinless low
sodium unsalted salted good quality garnish serving divided needed some can cans jar package
sheet sheets slice slices bunch handful sprig sprigs stalk stalks drizzle splash pinch dash cup cups
tbsp tsp each your with from leaves`.split(/\s+/));
const GENERIC_WORDS = new Set('paste sauce oil powder juice zest seeds stock broth flakes water'.split(' '));

function stem(word) {
  if (word.endsWith('oes') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1);
  return word;
}

function ingredientMatchers(name) {
  const words = String(name).toLowerCase().match(/[a-zà-ÿ']+/g) || [];
  const significant = words.filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  const distinctive = significant.filter((w) => !GENERIC_WORDS.has(w));
  const chosen = distinctive.length ? distinctive : significant;
  return [...new Set(chosen.map(stem))].map((w) => new RegExp(`\\b${w}(?:s|es)?\\b`, 'i'));
}

/** Indexes of ingredients that a step mentions (a heuristic, used for cook-mode hints). */
export function ingredientsForStep(step, ingredients) {
  const out = [];
  ingredients.forEach((ing, i) => {
    const matchers = ingredientMatchers(ing.name);
    if (matchers.length && matchers.some((re) => re.test(step))) out.push(i);
  });
  return out;
}

/* ------------------------------------------------------------------ partial JSON (for streaming) */

function closeJson(s) {
  const stack = [];
  let inString = false;
  let escaped = false;
  for (const ch of s) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') stack.push('}');
    else if (ch === '[') stack.push(']');
    else if (ch === '}' || ch === ']') stack.pop();
  }
  let out = s;
  if (inString) out = (escaped ? out.slice(0, -1) : out) + '"';
  return out + stack.reverse().join('');
}

/** Best-effort parse of a JSON object that is still being streamed. */
export function parsePartialJson(text) {
  const start = String(text).indexOf('{');
  if (start < 0) return null;
  let s = text.slice(start);
  for (let attempt = 0; attempt < 48 && s.length; attempt++) {
    try {
      return JSON.parse(closeJson(s));
    } catch {
      s = s.slice(0, -1);
    }
  }
  return null;
}

/** Parse a model reply that should be JSON, tolerating code fences and stray prose. */
export function parseModelJson(text) {
  const cleaned = String(text).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        /* fall through */
      }
    }
    return null;
  }
}

/* ------------------------------------------------------------------ normalization */

export const DIETS = [
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'pescatarian', label: 'Pescatarian' },
  { id: 'gluten-free', label: 'Gluten-free' },
  { id: 'dairy-free', label: 'Dairy-free' },
  { id: 'nut-free', label: 'Nut-free' },
  { id: 'low-carb', label: 'Low-carb' },
];
const DIET_IDS = new Set(DIETS.map((d) => d.id));
const COURSES = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Dessert', 'Side', 'Drink'];
// Models drift from the allowed list; map the usual synonyms back onto it.
const COURSE_ALIASES = {
  main: 'Dinner', 'main course': 'Dinner', mains: 'Dinner', entree: 'Dinner', 'entrée': 'Dinner', supper: 'Dinner',
  brunch: 'Breakfast', appetizer: 'Snack', starter: 'Snack', 'side dish': 'Side', beverage: 'Drink', cocktail: 'Drink',
  baking: 'Dessert', sweet: 'Dessert',
};

function normalizeCourse(value) {
  const key = str(value).toLowerCase();
  return COURSES.find((c) => c.toLowerCase() === key) || COURSE_ALIASES[key] || '';
}
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

function str(v, max = 400) {
  if (v == null) return '';
  return String(v).replace(/\s+/g, ' ').trim().slice(0, max);
}

function int(v, { min = 0, max = 10000, fallback = null } = {}) {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^\d.]/g, ''));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function titleCase(s) {
  return s.replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

/** "45m", "1 hr 30 mins", "1.5 hours" → minutes. */
export function parseDuration(value) {
  if (typeof value === 'number') return Math.round(value);
  const s = String(value ?? '').toLowerCase();
  if (!s) return null;
  let total = 0;
  let found = false;
  for (const m of s.matchAll(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours)\b/g)) { total += Number(m[1]) * 60; found = true; }
  for (const m of s.matchAll(/(\d+(?:\.\d+)?)\s*(m|min|mins|minute|minutes)\b/g)) { total += Number(m[1]); found = true; }
  if (!found) {
    const n = parseFloat(s);
    if (Number.isFinite(n)) return Math.round(n);
    return null;
  }
  return Math.round(total);
}

function normalizeIngredient(raw) {
  if (raw == null) return null;
  if (typeof raw === 'string') {
    const parsed = parseIngredient(raw);
    if (!parsed.name) return null;
    return { ...parsed, aisle: guessAisle(parsed.name) };
  }
  if (typeof raw !== 'object') return null;
  // Accept a few shapes models tend to produce: {quantity, unit, name}, {amount, item}, {text}.
  const text = raw.text || raw.original;
  if (text && !raw.name && !raw.item) return normalizeIngredient(text);
  let quantity = raw.quantity ?? raw.qty ?? raw.amount ?? null;
  let quantityMax = raw.quantityMax ?? raw.quantity_max ?? null;
  let unit = canonicalUnit(raw.unit);
  if (typeof quantity === 'string') {
    const parsed = parseIngredient(`${quantity} ${unit} x`);
    quantity = parsed.quantity;
    quantityMax = quantityMax ?? parsed.quantityMax;
    unit = unit || parsed.unit;
  }
  const name = str(raw.name ?? raw.item ?? raw.ingredient, 120);
  if (!name) return null;
  return {
    quantity: Number.isFinite(Number(quantity)) && quantity !== null && quantity !== '' ? Number(quantity) : null,
    quantityMax: Number.isFinite(Number(quantityMax)) && quantityMax !== null && quantityMax !== '' ? Number(quantityMax) : null,
    unit,
    name,
    note: str(raw.note ?? raw.notes ?? raw.preparation, 120),
    aisle: normalizeAisle(raw.aisle, name),
  };
}

function normalizeStep(raw) {
  if (raw == null) return '';
  if (typeof raw === 'string') return str(raw, 1200).replace(/^(step\s*)?\d+[.):]\s*/i, '');
  return str(raw.instruction ?? raw.text ?? raw.step ?? raw.description ?? '', 1200);
}

function normalizeNutrition(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const n = {
    calories: int(raw.calories ?? raw.kcal, { max: 5000 }),
    protein: int(raw.protein ?? raw.protein_g, { max: 500 }),
    carbs: int(raw.carbs ?? raw.carbs_g ?? raw.carbohydrates, { max: 1000 }),
    fat: int(raw.fat ?? raw.fat_g, { max: 500 }),
  };
  return n.calories || n.protein ? n : null;
}

/** Canonical recipe shape used everywhere in Pulse. */
export function normalizeRecipe(raw = {}) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const title = str(r.title, 90) || 'Untitled recipe';
  const course = normalizeCourse(r.course);
  const difficulty = DIFFICULTIES.find((d) => d.toLowerCase() === str(r.difficulty).toLowerCase()) || 'Easy';

  const rawTags = (Array.isArray(r.tags) ? r.tags : []).map((t) => str(t, 32)).filter(Boolean);
  const diets = new Set(
    (Array.isArray(r.diets) ? r.diets : []).map((d) => str(d).toLowerCase().replace(/\s+/g, '-')).filter((d) => DIET_IDS.has(d)),
  );
  // Older recipes only carried dietary info in their tags.
  for (const tag of rawTags) {
    const t = tag.toLowerCase().replace(/\s+/g, '-');
    if (DIET_IDS.has(t)) diets.add(t);
  }
  if (diets.has('vegan')) { diets.add('vegetarian'); diets.add('dairy-free'); }
  const seen = new Set();
  const tags = rawTags
    .filter((t) => !DIET_IDS.has(t.toLowerCase().replace(/\s+/g, '-')))
    .map((t) => titleCase(t))
    .filter((t) => (seen.has(t.toLowerCase()) ? false : seen.add(t.toLowerCase())))
    .slice(0, 6);

  const prepMinutes = int(r.prepMinutes ?? r.prep_minutes ?? r.prep_time, { max: 2880 });
  const cookMinutes = int(r.cookMinutes ?? r.cook_minutes ?? r.cook_time, { max: 2880 });
  let totalMinutes = int(r.totalMinutes ?? r.total_minutes, { max: 5760 });
  if (totalMinutes == null && (prepMinutes != null || cookMinutes != null)) totalMinutes = (prepMinutes || 0) + (cookMinutes || 0);
  if (totalMinutes == null && r.time != null) totalMinutes = parseDuration(r.time);

  const ingredients = (Array.isArray(r.ingredients) ? r.ingredients : []).map(normalizeIngredient).filter(Boolean).slice(0, 60);
  const steps = (Array.isArray(r.steps) ? r.steps : Array.isArray(r.instructions) ? r.instructions : [])
    .map(normalizeStep).filter(Boolean).slice(0, 30);
  const tips = (Array.isArray(r.tips) ? r.tips : []).map((t) => str(typeof t === 'object' ? t?.text : t, 400)).filter(Boolean).slice(0, 5);

  const credit = r.imageCredit && typeof r.imageCredit === 'object' && r.imageCredit.name
    ? { name: str(r.imageCredit.name, 80), url: str(r.imageCredit.url, 300) }
    : null;
  const remixOf = r.remixOf && typeof r.remixOf === 'object' && r.remixOf.title
    ? { id: str(r.remixOf.id, 40), title: str(r.remixOf.title, 90) }
    : null;

  return {
    id: r.id != null ? String(r.id) : '',
    title,
    description: str(r.description, 500),
    cuisine: titleCase(str(r.cuisine, 40)),
    course,
    difficulty,
    servings: int(r.servings, { min: 1, max: 100, fallback: 2 }),
    prepMinutes,
    cookMinutes,
    totalMinutes,
    diets: DIETS.map((d) => d.id).filter((d) => diets.has(d)),
    tags,
    ingredients,
    steps,
    tips,
    nutrition: normalizeNutrition(r.nutrition),
    image: str(r.image, 600) || '',
    imageColor: /^#[0-9a-f]{3,8}$/i.test(str(r.imageColor)) ? str(r.imageColor) : '',
    imageCredit: credit,
    photoQuery: str(r.photoQuery ?? r.photo_query, 80),
    prompt: str(r.prompt, 600),
    remixOf,
    createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : r.created_at ? new Date(r.created_at).toISOString() : null,
  };
}

/** A smaller version of a recipe for sending to the model as context. */
export function compactRecipe(recipe) {
  return {
    title: recipe.title,
    description: recipe.description,
    servings: recipe.servings,
    totalMinutes: recipe.totalMinutes,
    ingredients: recipe.ingredients.map((i) => ingredientToText(i)),
    steps: recipe.steps,
  };
}

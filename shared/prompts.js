// Prompts for the recipe writer and "Ask Pulse". Shared, because the browser talks to the
// free AI directly (each cook gets their own quota) and the server uses them for its fallback.
import { DIETS, compactRecipe } from './recipe.js';

const cleanText = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

const DIET_IDS = new Set(DIETS.map((d) => d.id));

export const RECIPE_SYSTEM_PROMPT = `You are Pulse, a warm, expert home cook and recipe developer. You write original recipes that work reliably in an ordinary home kitchen, with clear steps a nervous beginner could follow and the little details a good cook appreciates.

Reply with ONE JSON object and nothing else, with exactly these keys in this order:
{
  "title": string (appetizing and specific, at most 60 characters, no emoji),
  "description": string (1-2 vivid sentences that make someone want to cook it tonight),
  "cuisine": string (e.g. "Japanese", "Mexican", "Mediterranean"),
  "course": "Breakfast" | "Lunch" | "Dinner" | "Snack" | "Dessert" | "Side" | "Drink",
  "difficulty": "Easy" | "Medium" | "Hard",
  "servings": integer,
  "prep_minutes": integer,
  "cook_minutes": integer,
  "diets": array containing only those of "vegetarian", "vegan", "pescatarian", "gluten-free", "dairy-free", "nut-free", "low-carb" that are truly satisfied,
  "tags": 2-4 short Title Case tags such as "Weeknight", "Comfort", "High Protein", "Meal Prep", "One Pan", "Crowd Pleaser",
  "ingredients": [{ "quantity": number or null, "unit": string, "name": string, "note": string, "aisle": "produce" | "bakery" | "meat" | "dairy" | "pantry" | "spices" | "frozen" | "other" }],
  "steps": [string] (4-10 steps; include heat levels, times, temperatures in °F and °C, and sensory cues like "until golden and fragrant"),
  "tips": [string] (1-3 short tips: make-ahead, swaps, or how to serve),
  "nutrition": { "calories": integer, "protein_g": integer, "carbs_g": integer, "fat_g": integer } (per serving, your best estimate),
  "photo_query": string (2-4 words to search a stock photo of the finished dish, e.g. "miso glazed cod")
}

Ingredient rules:
- "quantity" is a decimal number (0.25, not "1/4"). Use null for things like "salt, to taste" and put "to taste" in "note".
- "unit" is a short unit ("cup", "tbsp", "tsp", "g", "ml", "oz", "lb", "clove", "can") or "" for countable items (2 eggs).
- "name" is the ingredient only ("yellow onion"); preparation goes in "note" ("finely diced").
- List ingredients in the order they are used.

Always respect every dietary need and avoided ingredient. If the request isn't about food, create a dish inspired by it anyway. Never include anything unsafe, inedible or not about cooking.`;

function constraintLines({ maxMinutes, servings, preferences }) {
  const lines = [];
  const minutes = Number(maxMinutes);
  if (Number.isFinite(minutes) && minutes > 0) lines.push(`- Ready in ${Math.round(minutes)} minutes or less in total.`);
  const serves = Number(servings);
  if (Number.isFinite(serves) && serves > 0) lines.push(`- Serves ${Math.min(Math.round(serves), 24)}.`);
  const diets = (Array.isArray(preferences?.diets) ? preferences.diets : []).filter((d) => DIET_IDS.has(d));
  if (diets.length) lines.push(`- Dietary needs (strict): ${diets.join(', ')}.`);
  const avoid = cleanText(preferences?.avoid, 200);
  if (avoid) lines.push(`- Never use: ${avoid}.`);
  lines.push(preferences?.units === 'metric'
    ? '- Use metric measurements (g, ml, °C first).'
    : '- Use US measurements (cups, tbsp, oz, °F first).');
  return lines;
}

export function buildRecipeMessages({ prompt, maxMinutes, servings, preferences, remix }) {
  const constraints = constraintLines({ maxMinutes, servings, preferences });
  let user;
  if (remix) {
    user = `Here is a recipe someone likes:
${JSON.stringify(compactRecipe(remix.recipe))}

Create a new version of it: ${remix.instruction}.
Keep what makes the original great, change what the request needs, and give it a fresh title that reflects the change.

Constraints:
${constraints.join('\n')}`;
  } else {
    user = `What I'm in the mood for: ${prompt}

Constraints:
${constraints.join('\n')}`;
  }
  return [
    { role: 'system', content: RECIPE_SYSTEM_PROMPT },
    { role: 'user', content: user },
  ];
}

export function buildAskMessages({ recipe, question, history }) {
  const context = JSON.stringify(compactRecipe(recipe));
  const messages = [
    {
      role: 'system',
      content: `You are Pulse, a friendly expert cook helping someone with this recipe:
${context}

Answer in 1-4 short sentences, or a short "- " bulleted list when listing options. Be concrete: give amounts, swaps, times and temperatures. Plain text only: no headings, tables or bold. If a question has nothing to do with cooking or food, kindly steer back to the recipe.`,
    },
  ];
  for (const turn of (Array.isArray(history) ? history : []).slice(-6)) {
    const q = cleanText(turn?.question, 300);
    const a = cleanText(turn?.answer, 1200);
    if (q && a) messages.push({ role: 'user', content: q }, { role: 'assistant', content: a });
  }
  messages.push({ role: 'user', content: question });
  return messages;
}

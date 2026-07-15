export const mockRecipes = [
  {
    id: "1",
    title: "Miso Glazed Black Cod",
    description: "A delicate, buttery fish dish with a deeply savory and slightly sweet miso marinade. Perfect for an elegant dinner.",
    image: "https://images.unsplash.com/photo-1580476262798-bddd9f4b7369?auto=format&fit=crop&q=80&w=800",
    time: "45m",
    servings: 2,
    difficulty: "Medium",
    tags: ["Seafood", "Japanese", "High Protein", "Elegant"],
    ingredients: [
      "2 Black cod fillets (about 6oz each)",
      "1/4 cup White miso paste",
      "2 tbsp Mirin",
      "2 tbsp Sake",
      "1 tbsp Sugar"
    ],
    steps: [
      "Whisk miso, mirin, sake, and sugar in a bowl until smooth.",
      "Pat the cod dry and coat generously with the marinade. Cover and refrigerate for at least 2 hours, preferably overnight.",
      "Preheat oven to 400°F (200°C).",
      "Lightly wipe off excess marinade to prevent burning.",
      "Bake for 10-15 minutes until the fish is opaque and flaky. Broil for the last 1-2 minutes for a caramelized top."
    ]
  },
  {
    id: "2",
    title: "Truffle Mushroom Risotto",
    description: "Creamy arborio rice slow-cooked with wild mushrooms, finished with parmesan and a drizzle of truffle oil.",
    image: "https://images.unsplash.com/photo-1476124369491-e7addf5db371?auto=format&fit=crop&q=80&w=800",
    time: "40m",
    servings: 4,
    difficulty: "Medium",
    tags: ["Vegetarian", "Italian", "Comfort", "Dinner"],
    ingredients: [
      "1.5 cups Arborio rice",
      "4 cups Vegetable broth, warm",
      "1/2 lb Cremini or wild mushrooms, sliced",
      "1/2 cup Dry white wine",
      "1/2 cup Parmesan cheese, grated",
      "1 tbsp Truffle oil",
      "2 tbsp Butter"
    ],
    steps: [
      "Sauté mushrooms in a bit of olive oil until browned. Set aside.",
      "In a wide pot, toast the rice for 2 minutes over medium heat.",
      "Add wine and stir until absorbed.",
      "Gradually add warm broth, one ladle at a time, stirring continuously until the liquid is absorbed before adding more.",
      "Once rice is tender but firm to the bite (al dente), remove from heat.",
      "Stir in butter, parmesan, mushrooms, and truffle oil. Serve immediately."
    ]
  },
  {
    id: "3",
    title: "Spicy Peanut Noodle Bowl",
    description: "Vibrant and quick noodles tossed in a rich, spicy peanut sauce and topped with fresh herbs and crushed peanuts.",
    image: "https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&q=80&w=800",
    time: "15m",
    servings: 2,
    difficulty: "Easy",
    tags: ["Vegan", "Quick", "Asian", "Lunch"],
    ingredients: [
      "8 oz Noodles (soba or rice noodles)",
      "1/4 cup Peanut butter",
      "2 tbsp Soy sauce",
      "1 tbsp Chili crisp or sriracha",
      "1 tbsp Rice vinegar",
      "1 tsp Sesame oil",
      "Fresh cilantro and crushed peanuts for garnish"
    ],
    steps: [
      "Boil noodles according to package instructions. Drain and rinse with cold water.",
      "In a bowl, whisk together peanut butter, soy sauce, chili crisp, rice vinegar, and sesame oil. Add a splash of warm water if too thick.",
      "Toss the noodles with the sauce until evenly coated.",
      "Garnish with fresh cilantro and crushed peanuts."
    ]
  },
  {
    id: "4",
    title: "Charred Heirloom Tomato Tart",
    description: "A rustic, buttery puff pastry tart layered with ricotta and beautifully roasted heirloom tomatoes.",
    image: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&q=80&w=800",
    time: "35m",
    servings: 6,
    difficulty: "Medium",
    tags: ["Vegetarian", "Baking", "Brunch", "Summer"],
    ingredients: [
      "1 sheet Puff pastry, thawed",
      "1 cup Whole milk ricotta",
      "3-4 Heirloom tomatoes, sliced",
      "1 Egg (for egg wash)",
      "Fresh basil",
      "Balsamic glaze"
    ],
    steps: [
      "Preheat oven to 400°F (200°C).",
      "Score a 1-inch border around the edge of the puff pastry. Prick the center area with a fork.",
      "Spread ricotta evenly inside the border. Arrange tomato slices on top.",
      "Brush the border with egg wash.",
      "Bake for 20-25 minutes until pastry is golden brown and puffed.",
      "Top with fresh basil, flaky sea salt, and a drizzle of balsamic glaze before serving."
    ]
  }
];

// Simulate AI delay for generating a new recipe
export const generateNewRecipe = async (prompt = "Surprise me with a delicious, unique, and highly-rated recipe.", onProgress) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      // call mistral api to generate recipe using their openai-compatible endpoint
      onProgress && onProgress("Generating recipe with AI...");
      fetch("https://api.mistral.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.MISTRAL_API_KEY}`
        },
        body: JSON.stringify({
          model: "mistral-small-2603",
          messages: [
            { role: "system", content: "You are a recipe generation assistant. Return a JSON object with the following keys: title, description, image, time, servings, difficulty, tags, ingredients, steps. For the image, describe a specific dish in detail so we can find a matching photo." },
            { role: "user", content: prompt }
          ]
        })
      })
        .then(response => response.json())
        .then(async (data) => {
          console.log("Data: ", data);
          try {
            let rawContent = data.choices[0].message.content;
            // Remove markdown code blocks if the model includes them
            rawContent = rawContent.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/i, '').trim();
            const recipeObj = JSON.parse(rawContent);
            recipeObj.id = Date.now().toString(); // Add an ID to the new recipe
            
            // Normalize ingredients (some models return {item, amount} objects)
            if (Array.isArray(recipeObj.ingredients)) {
              recipeObj.ingredients = recipeObj.ingredients.map(ing => 
                typeof ing === 'object' ? `${ing.amount ? ing.amount + ' ' : ''}${ing.item || ''}`.trim() : ing
              );
            }
            
            // Normalize steps (some models return {step, instruction} objects)
            if (Array.isArray(recipeObj.steps)) {
              recipeObj.steps = recipeObj.steps.map(s => 
                typeof s === 'object' ? s.instruction || '' : s
              );
            }

            // Find a matching image using Unsplash API
            onProgress && onProgress("Finding the perfect image...");
            const imageUrl = await findRecipeImage(recipeObj.title, recipeObj.description);
            recipeObj.image = imageUrl || "https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&q=80&w=800";

            // Save the recipe to the database
            onProgress && onProgress("Saving recipe to database...");
            const savedRecipe = await saveRecipeToDatabase(recipeObj);

            resolve(savedRecipe);
          } catch (e) {
            console.error("Failed to parse JSON response:", e);
            // Optionally, handle the error gracefully or throw
            resolve(null);
          }
        })
        .catch(error => {
          console.error("Failed to fetch from Mistral API:", error);
          resolve(null);
        });
    });
  });
};

// Function to save recipe to the database
const saveRecipeToDatabase = async (recipe) => {
  try {
    const response = await fetch('/api/saveRecipe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ recipe }),
    });
    const data = await response.json();
    return data.recipe;
  } catch (error) {
    console.error('Error saving recipe to database:', error);
    return recipe;
  }
};

// Function to find a recipe image using Pexels API
const findRecipeImage = async (title, description) => {
  try {
    const query = `${title} ${description} food`;
    const response = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1`,
      {
        headers: {
          Authorization: process.env.PEXELS_API_KEY,
        },
      }
    );
    const data = await response.json();
    if (data.photos && data.photos.length > 0) {
      return data.photos[0].src.large;
    }
    return null;
  } catch (error) {
    console.error('Error fetching image from Pexels:', error);
    return null;
  }
};

// Function to fetch all recipes from the database
export const fetchRecipesFromDatabase = async () => {
  try {
    const response = await fetch('/api/getRecipes');
    const data = await response.json();
    return data.recipes || [];
  } catch (error) {
    console.error('Error fetching recipes from database:', error);
    return [];
  }
};

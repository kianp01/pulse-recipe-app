import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import FilterBar from './components/FilterBar';
import RecipeFeed from './components/RecipeFeed';
import RecipeDetail from './components/RecipeDetail';
import GenerateRecipe from './components/GenerateRecipe';
import { fetchRecipesFromDatabase, generateNewRecipe } from './data/mockRecipes';

function App() {
  const [recipes, setRecipes] = useState([]);
  const [activeFilter, setActiveFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [generationProgress, setGenerationProgress] = useState("");

  // Fetch recipes from the database on component mount
  useEffect(() => {
    const fetchRecipes = async () => {
      const dbRecipes = await fetchRecipesFromDatabase();
      setRecipes(dbRecipes);
    };
    fetchRecipes();
  }, []);

  // Filter recipes based on search and active filter
  const filteredRecipes = recipes.filter(recipe => {
    const matchesFilter = activeFilter === "All" || recipe.tags.includes(activeFilter);
    const matchesSearch = recipe.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          recipe.ingredients.some(i => i.toLowerCase().includes(searchQuery.toLowerCase())) ||
                          recipe.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    
    return matchesFilter && matchesSearch;
  });

  const handleGenerateRecipe = async (prompt) => {
    if (isGenerating) return;
    setIsGenerating(true);
    setGenerationProgress("");
    
    try {
      const newRecipe = await generateNewRecipe(prompt, (progress) => {
        setGenerationProgress(progress);
      });
      if (newRecipe) {
        setRecipes(prev => [newRecipe, ...prev]);
        setSelectedRecipe(newRecipe);
      }
    } catch (error) {
      console.error("Failed to generate recipe", error);
    } finally {
      setIsGenerating(false);
      setIsGenerateModalOpen(false);
    }
  };

  return (
    <div className="app-container">
      {selectedRecipe ? (
        <RecipeDetail 
          recipe={selectedRecipe} 
          onBack={() => setSelectedRecipe(null)} 
        />
      ) : isGenerateModalOpen ? (
        <GenerateRecipe 
          onClose={() => setIsGenerateModalOpen(false)}
          onGenerated={handleGenerateRecipe}
          isGenerating={isGenerating}
          generationProgress={generationProgress}
        />
      ) : (
        <>
          <Header onSearch={setSearchQuery} onGenerateClick={() => setIsGenerateModalOpen(true)} />
          <FilterBar 
            activeFilter={activeFilter} 
            onSelectFilter={setActiveFilter} 
          />
          <RecipeFeed 
            recipes={filteredRecipes} 
            onRecipeClick={setSelectedRecipe}
            isGenerating={isGenerating}
            generationProgress={generationProgress}
          />
        </>
      )}
    </div>
  );
}

export default App;

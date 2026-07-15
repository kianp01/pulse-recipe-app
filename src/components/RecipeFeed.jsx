import React from 'react';
import RecipeCard from './RecipeCard';
import './RecipeFeed.css';
import { Loader2 } from 'lucide-react';

const RecipeFeed = ({ recipes, onRecipeClick, isGenerating, generationProgress }) => {
  return (
    <div className="recipe-feed content-wrapper">
      <div className="feed-grid">
        {recipes.map(recipe => (
          <RecipeCard 
            key={recipe.id} 
            recipe={recipe} 
            onClick={onRecipeClick} 
          />
        ))}
      </div>
      
      {isGenerating && generationProgress && (
        <div className="generation-status">
          <Loader2 className="spinner" size={24} />
          <span>{generationProgress}</span>
        </div>
      )}
    </div>
  );
};

export default RecipeFeed;

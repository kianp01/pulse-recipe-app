import React, { useEffect, useRef } from 'react';
import RecipeCard from './RecipeCard';
import './RecipeFeed.css';
import { Loader2 } from 'lucide-react';

const RecipeFeed = ({ recipes, onRecipeClick, isGenerating, onLoadMore }) => {
  const loaderRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isGenerating) {
          onLoadMore();
        }
      },
      { threshold: 1.0 }
    );

    if (loaderRef.current) {
      observer.observe(loaderRef.current);
    }

    return () => {
      if (loaderRef.current) {
        observer.unobserve(loaderRef.current);
      }
    };
  }, [onLoadMore, isGenerating]);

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
      
      <div className="feed-footer" ref={loaderRef}>
        {isGenerating && (
          <div className="loading-state">
            <Loader2 className="spinner" size={24} />
            <span>Discovering more recipes...</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default RecipeFeed;

import React from 'react';
import { Clock, ChefHat } from 'lucide-react';
import './RecipeCard.css';

const RecipeCard = ({ recipe, onClick }) => {
  return (
    <div className="recipe-card animate-fade-in" onClick={() => onClick(recipe)}>
      <div className="card-image-container">
        <img src={recipe.image} alt={recipe.title} className="card-image" loading="lazy" />
        <div className="card-overlay">
          <div className="card-tags">
            {recipe.tags.slice(0, 2).map(tag => (
              <span key={tag} className="tag">{tag}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="card-content">
        <h3 className="card-title">{recipe.title}</h3>
        <p className="card-description">{recipe.description}</p>
        <div className="card-meta">
          <span className="meta-item">
            <Clock size={14} />
            {recipe.time}
          </span>
          <span className="meta-item">
            <ChefHat size={14} />
            {recipe.difficulty}
          </span>
        </div>
      </div>
    </div>
  );
};

export default RecipeCard;

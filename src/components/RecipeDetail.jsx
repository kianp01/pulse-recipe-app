import React, { useEffect } from 'react';
import { ArrowLeft, Clock, Users, ChefHat } from 'lucide-react';
import './RecipeDetail.css';

const RecipeDetail = ({ recipe, onBack }) => {
  // Scroll to top when opening detail
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (!recipe) return null;

  return (
    <div className="recipe-detail animate-fade-in">
      <div className="detail-hero">
        <button className="back-btn glass-panel" onClick={onBack}>
          <ArrowLeft size={24} />
        </button>
        <img src={recipe.image} alt={recipe.title} className="hero-image" />
        <div className="hero-gradient"></div>
        <div className="hero-content content-wrapper">
          <div className="detail-tags">
            {recipe.tags.map(tag => (
              <span key={tag} className="tag">{tag}</span>
            ))}
          </div>
          <h1 className="detail-title">{recipe.title}</h1>
          <p className="detail-description">{recipe.description}</p>
          <div className="detail-meta">
            <span className="meta-item"><Clock size={18} /> {recipe.time}</span>
            <span className="meta-item"><Users size={18} /> {recipe.servings} Servings</span>
            <span className="meta-item"><ChefHat size={18} /> {recipe.difficulty}</span>
          </div>
        </div>
      </div>

      <div className="detail-body content-wrapper">
        <div className="detail-grid">
          <div className="ingredients-section">
            <h2 className="section-title">Ingredients</h2>
            <ul className="ingredients-list">
              {recipe.ingredients.map((ingredient, index) => (
                <li key={index} className="ingredient-item">
                  <div className="ingredient-bullet"></div>
                  <span>{ingredient}</span>
                </li>
              ))}
            </ul>
          </div>
          
          <div className="steps-section">
            <h2 className="section-title">Instructions</h2>
            <div className="steps-list">
              {recipe.steps.map((step, index) => (
                <div key={index} className="step-item">
                  <div className="step-number">{index + 1}</div>
                  <p className="step-text">{step}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RecipeDetail;

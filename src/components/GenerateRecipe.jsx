import React, { useState, useEffect } from 'react';
import { ArrowLeft, Sparkles, Loader2 } from 'lucide-react';
import { generateNewRecipe } from '../data/mockRecipes';
import './GenerateRecipe.css';

const GenerateRecipe = ({ onClose, onGenerated }) => {
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  // Scroll to top when opening page
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    
    setIsGenerating(true);
    try {
      const newRecipe = await generateNewRecipe(prompt);
      if (newRecipe) {
        newRecipe.description = `Inspired by: "${prompt}". ${newRecipe.description || ''}`;
        onGenerated(newRecipe);
      } else {
        throw new Error("Failed to generate recipe.");
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="generate-page animate-fade-in">
      <header className="generate-top-bar">
        <button className="icon-btn back-btn" onClick={onClose} disabled={isGenerating}>
          <ArrowLeft size={24} />
        </button>
      </header>
      
      <div className="generate-content content-wrapper">
        <div className="generate-header">
          <div className="sparkle-icon">
            <Sparkles size={32} />
          </div>
          <h2>Create a Recipe</h2>
          <p>Describe what you're craving, dietary goals, or ingredients you want to use.</p>
        </div>

        <div className="generate-input-container">
          <textarea
            className="generate-input glass-panel"
            placeholder="e.g. A high-protein vegan dinner under 30 minutes, using chickpeas and spinach..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={isGenerating}
            autoFocus
          />
        </div>

        <div className="generate-footer">
          <button 
            className={`generate-submit-btn ${!prompt.trim() ? 'disabled' : ''}`}
            onClick={handleGenerate}
            disabled={!prompt.trim() || isGenerating}
          >
            {isGenerating ? (
              <>
                <Loader2 size={20} className="spinner" />
                <span>Crafting Recipe...</span>
              </>
            ) : (
              <span>Generate Recipe</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default GenerateRecipe;

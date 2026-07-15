import React, { useState, useEffect } from 'react';
import { ArrowLeft, Sparkles, Loader2, ChefHat, ImageIcon, DatabaseIcon } from 'lucide-react';
import './GenerateRecipe.css';

const GenerateRecipe = ({ onClose, onGenerated, isGenerating, generationProgress }) => {
  const [prompt, setPrompt] = useState("");

  // Scroll to top when opening page
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;
    
    try {
      await onGenerated(prompt);
    } catch (error) {
      console.error(error);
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

        {isGenerating ? (
          <div className="generation-progress">
            <div className="progress-icon">
              {generationProgress.includes("Generating") && <ChefHat size={48} />}
              {generationProgress.includes("Finding") && <ImageIcon size={48} />}
              {generationProgress.includes("Saving") && <DatabaseIcon size={48} />}
            </div>
            <p className="progress-text">{generationProgress}</p>
            <div className="progress-bar">
              <div className="progress-fill"></div>
            </div>
          </div>
        ) : (
          <div className="generate-footer">
            <button 
              className={`generate-submit-btn ${!prompt.trim() ? 'disabled' : ''}`}
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating}
            >
              <span>Generate Recipe</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default GenerateRecipe;

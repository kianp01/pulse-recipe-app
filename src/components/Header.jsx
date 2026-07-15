import React from 'react';
import { Search, Plus } from 'lucide-react';
import './Header.css';

const Header = ({ onSearch, onGenerateClick }) => {
  return (
    <header className="header glass-panel">
      <div className="header-top">
        <h1 className="logo">RecipeDirectory.</h1>
        <button className="icon-btn generate-btn" title="Discover More" onClick={onGenerateClick}>
          <Plus size={20} />
        </button>
      </div>
      <div className="search-container">
        <Search className="search-icon" size={18} />
        <input 
          type="text" 
          placeholder="Search ingredients, mood, or diet..." 
          className="search-input"
          onChange={(e) => onSearch && onSearch(e.target.value)}
        />
      </div>
    </header>
  );
};

export default Header;

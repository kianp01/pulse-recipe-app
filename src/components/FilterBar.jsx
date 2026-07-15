import React from 'react';
import './FilterBar.css';

const FILTERS = ["All", "Under 30m", "High Protein", "Vegetarian", "Dessert", "Dinner", "Healthy", "Comfort"];

const FilterBar = ({ activeFilter, onSelectFilter }) => {
  return (
    <div className="filter-bar-container">
      <div className="filter-bar content-wrapper">
        {FILTERS.map(filter => (
          <button 
            key={filter}
            className={`filter-pill ${activeFilter === filter ? 'active' : ''}`}
            onClick={() => onSelectFilter(filter)}
          >
            {filter}
          </button>
        ))}
      </div>
    </div>
  );
};

export default FilterBar;

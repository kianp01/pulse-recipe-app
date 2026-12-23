import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/base.css';
import './styles/home.css';
import './styles/recipe.css';
import './styles/cook.css';
import './styles/pages.css';
import './styles/ticket.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

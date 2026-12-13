import { StrictMode } from 'react';
import { renderSite } from '../shared/render-site';
import App from './App';
import './styles.css';

renderSite(
  <StrictMode>
    <App />
  </StrictMode>,
);

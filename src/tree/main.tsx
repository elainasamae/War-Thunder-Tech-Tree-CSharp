import { StrictMode } from 'react';
import { renderSite } from '../shared/render-site';
import App from './App';
import { installNameFit } from './fitNames';
import './styles.css';
import './researchCosts.css';

installNameFit();
renderSite(
  <StrictMode>
    <App />
  </StrictMode>,
);

import { StrictMode } from 'react';
import { renderSite } from '../shared/render-site';
import UidPage from './UidPage';
import './uid.css';
import './admin.css';
renderSite(
  <StrictMode>
    <UidPage />
  </StrictMode>,
);

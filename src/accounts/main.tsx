import { StrictMode } from 'react';
import { renderSite } from '../shared/render-site';
import AccountPage from './AccountPage';
import '../uid/uid.css';
import '../uid/admin.css';
import './style.css';
renderSite(
  <StrictMode>
    <AccountPage />
  </StrictMode>,
);

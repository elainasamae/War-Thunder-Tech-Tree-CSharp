import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import AccountPage from './AccountPage';
import '../uid/uid.css';
import '../uid/admin.css';
import './style.css';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AccountPage />
  </StrictMode>,
);

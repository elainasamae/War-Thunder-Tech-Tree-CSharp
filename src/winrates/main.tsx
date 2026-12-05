import { StrictMode } from 'react';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import { createRoot } from 'react-dom/client';
import WinratesPage from './WinratesPage';
import '../uid/uid.css';
import './winrates.css';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <VehicleNamesProvider><WinratesPage /></VehicleNamesProvider>
  </StrictMode>,
);

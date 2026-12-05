import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import MarketPage from './MarketPage';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import '../uid/uid.css';
import './market.css';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <VehicleNamesProvider><MarketPage /></VehicleNamesProvider>
  </StrictMode>,
);

import { StrictMode } from 'react';
import { renderSite } from '../shared/render-site';
import MarketPage from './MarketPage';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import '../uid/uid.css';
import './market.css';
renderSite(
  <StrictMode>
    <VehicleNamesProvider><MarketPage /></VehicleNamesProvider>
  </StrictMode>,
);

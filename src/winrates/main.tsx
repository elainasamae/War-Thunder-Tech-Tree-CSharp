import { StrictMode } from 'react';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import { renderSite } from '../shared/render-site';
import WinratesPage from './WinratesPage';
import '../uid/uid.css';
import './winrates.css';
renderSite(
  <StrictMode>
    <VehicleNamesProvider><WinratesPage /></VehicleNamesProvider>
  </StrictMode>,
);

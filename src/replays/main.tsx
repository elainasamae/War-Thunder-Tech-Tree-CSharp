import { StrictMode } from 'react';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import { renderSite } from '../shared/render-site';
import ReplayPage from './ReplayPage';
import '../uid/uid.css';
import './replays.css';
renderSite(
  <StrictMode>
    <VehicleNamesProvider><ReplayPage /></VehicleNamesProvider>
  </StrictMode>,
);

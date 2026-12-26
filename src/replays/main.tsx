import { StrictMode } from 'react';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import { renderSite } from '../shared/render-site';
import ReplayPage from './ReplayPage';
import { loadReplayTables } from './game-tables';
import '../uid/uid.css';
import './replays.css';
// Vehicles added since this page was built.
void loadReplayTables();
renderSite(
  <StrictMode>
    <VehicleNamesProvider><ReplayPage /></VehicleNamesProvider>
  </StrictMode>,
);

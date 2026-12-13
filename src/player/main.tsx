import { StrictMode } from 'react';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import { renderSite } from '../shared/render-site';
import PlayerPage from './PlayerPage';
import '../uid/uid.css';
import '../replays/replays.css';
import './player.css';
renderSite(
  <StrictMode>
    <VehicleNamesProvider><PlayerPage /></VehicleNamesProvider>
  </StrictMode>,
);

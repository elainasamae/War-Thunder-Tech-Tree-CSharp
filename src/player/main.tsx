import { StrictMode } from 'react';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import { renderSite } from '../shared/render-site';
import PlayerPage from './PlayerPage';
import { loadReplayTables } from '../replays/game-tables';
import '../uid/uid.css';
import '../replays/replays.css';
import './player.css';
// Vehicles added since this page was built.
void loadReplayTables();
renderSite(
  <StrictMode>
    <VehicleNamesProvider><PlayerPage /></VehicleNamesProvider>
  </StrictMode>,
);

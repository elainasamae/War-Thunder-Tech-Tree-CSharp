import { StrictMode } from 'react';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import { createRoot } from 'react-dom/client';
import PlayerPage from './PlayerPage';
import '../uid/uid.css';
import '../replays/replays.css';
import './player.css';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <VehicleNamesProvider><PlayerPage /></VehicleNamesProvider>
  </StrictMode>,
);

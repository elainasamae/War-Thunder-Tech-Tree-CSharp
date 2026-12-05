import { StrictMode } from 'react';
import { VehicleNamesProvider } from '../shared/vehicle-display-names';
import { createRoot } from 'react-dom/client';
import ReplayPage from './ReplayPage';
import '../uid/uid.css';
import './replays.css';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <VehicleNamesProvider><ReplayPage /></VehicleNamesProvider>
  </StrictMode>,
);

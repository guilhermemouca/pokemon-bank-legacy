import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './themes.css';
import { App } from './app/App';
import { startPwa } from './app/pwa';

startPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

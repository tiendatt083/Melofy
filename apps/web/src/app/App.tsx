import { BrowserRouter } from 'react-router-dom';
import { AppProviders } from './providers.js';
import { AppRoutes } from './router.js';

export function App() {
  return (
    <BrowserRouter>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </BrowserRouter>
  );
}

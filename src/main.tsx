import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { FirebaseProvider } from './components/FirebaseProvider';
import { SandboxProvider } from './context/SandboxContext';
import { ThemeProvider } from './context/ThemeContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { ErrorBoundary } from './components/ErrorBoundary';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <FirebaseProvider>
        <SandboxProvider>
          <ThemeProvider>
            <CurrencyProvider>
              <App />
            </CurrencyProvider>
          </ThemeProvider>
        </SandboxProvider>
      </FirebaseProvider>
    </ErrorBoundary>
  </StrictMode>,
);



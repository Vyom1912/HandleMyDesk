import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { AppProvider } from './context/AppContext';
import { OwnerConsole } from './components/owner/OwnerConsole';
import { ResetPasswordView } from './components/views/ResetPasswordView';
import { isOwnerSession } from './services/api';
import { applyTheme, storedTheme } from './services/appearance';
import './index.css';
import { registerServiceWorker } from './services/push';
// Catches the browser's "Install app" offer early, so the app can show its own button later
import './services/install';

// Before the first paint, so dark mode doesn't flash white
applyTheme(storedTheme());
registerServiceWorker();

// A link from the "Forgot password?" email (supports both /reset/<token> and legacy #/reset/<token>)
const legacyReset = window.location.hash.match(/^#\/reset\/([\w-]{20,100})$/);
if (legacyReset) {
  window.history.replaceState(null, '', `/reset/${legacyReset[1]}${window.location.search}`);
}
const reset = window.location.pathname.match(/^\/reset\/([\w-]{20,100})$/);

// The HandleMyDesk owner works in the owner console; everyone else in their office's workspace
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {reset ? (
      <ResetPasswordView token={reset[1]} />
    ) : isOwnerSession() ? (
      <OwnerConsole />
    ) : (
      <AppProvider>
        <App />
      </AppProvider>
    )}
  </React.StrictMode>
);

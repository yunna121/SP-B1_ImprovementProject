import React from 'react';
import ReactDOM from 'react-dom/client';
import { MsalProvider } from '@azure/msal-react';
import { EventType } from '@azure/msal-browser';
import { msal } from './authConfig';
import App from './App';
import { DEV } from './graph';

// Light / night theme — saved per browser; first visit follows the OS setting
document.documentElement.dataset.theme = localStorage.getItem('b1-theme') || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
import './styles.css';
import './app.css';

if (DEV) {
  ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
} else msal.initialize().then(async () => {
  await msal.handleRedirectPromise().catch((e) => { console.error(e); sessionStorage.setItem('b1-login-error', `${e.errorCode || ''}: ${e.errorMessage || e.message}`); });
  const accounts = msal.getAllAccounts();
  if (!msal.getActiveAccount() && accounts[0]) msal.setActiveAccount(accounts[0]);
  msal.addEventCallback((e) => {
    if (e.eventType === EventType.LOGIN_SUCCESS && e.payload?.account) msal.setActiveAccount(e.payload.account);
  });
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <MsalProvider instance={msal}><App /></MsalProvider>
    </React.StrictMode>
  );
});

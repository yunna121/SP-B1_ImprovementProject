import { PublicClientApplication } from '@azure/msal-browser';

const env = import.meta.env;

export const msal = new PublicClientApplication({
  auth: {
    clientId: env.VITE_CLIENT_ID,
    authority: `https://login.microsoftonline.com/${env.VITE_TENANT_ID}`,
    // origin + folder, so it works at http://localhost:3000/ and at a sub-folder like https://nas.company/b1/
    redirectUri: window.location.origin + window.location.pathname,
    postLogoutRedirectUri: window.location.origin + window.location.pathname,
  },
  cache: { cacheLocation: 'sessionStorage' },
});

// Delegated Graph permissions — grant admin consent in Entra ID.
// VITE_DATA_MODE=local: sign-in test only (data stays in the browser), so only User.Read is requested.
const localData = env.VITE_AUTH_MODE === 'dev' || env.VITE_DATA_MODE === 'local';
export const scopes = localData ? ['User.Read'] : ['User.Read', 'Sites.ReadWrite.All'];

import { PublicClientApplication } from '@azure/msal-browser';

const env = import.meta.env;

export const msal = new PublicClientApplication({
  auth: {
    clientId: env.VITE_CLIENT_ID,
    authority: `https://login.microsoftonline.com/${env.VITE_TENANT_ID}`,
    redirectUri: window.location.origin,
    postLogoutRedirectUri: window.location.origin,
  },
  cache: { cacheLocation: 'sessionStorage' },
});

// Delegated Graph permissions — grant admin consent in Entra ID.
export const scopes = ['User.Read', 'Sites.ReadWrite.All'];

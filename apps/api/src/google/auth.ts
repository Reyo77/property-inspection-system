import { OAuth2Client } from 'google-auth-library';
import type { TokenSource } from './http.js';

export const LOGIN_SCOPES = ['openid', 'email', 'profile'];
export const OWNER_SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/gmail.send'];

export function oauthClient(clientId: string, clientSecret: string, redirectUri?: string) {
  return new OAuth2Client({ clientId, clientSecret, ...(redirectUri ? { redirectUri } : {}) });
}

/** Access tokens for the owner account, refreshed automatically from the long-lived refresh token. */
export function ownerTokenSource(clientId: string, clientSecret: string, refreshToken: string): TokenSource {
  const client = oauthClient(clientId, clientSecret);
  client.setCredentials({ refresh_token: refreshToken });
  return async () => {
    const { token } = await client.getAccessToken();
    if (!token) throw new Error('Google did not return an access token');
    return token;
  };
}

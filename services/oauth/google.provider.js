import { createRemoteJWKSet, jwtVerify } from 'jose';
import appConfig from '../../config/appConfig.js';
import AppError from '../../utils/appError.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/error.constants.js';
import logger from '../../config/logger.js';

const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export const googleProvider = {
  id: 'google',

  isConfigured() {
    return Boolean(appConfig.oauth.google.clientId && appConfig.oauth.google.clientSecret && appConfig.oauth.google.callbackUrl);
  },

  getAuthorizationUrl({ state, codeChallenge, nonce }) {
    const params = new URLSearchParams({
      client_id: appConfig.oauth.google.clientId,
      redirect_uri: appConfig.oauth.google.callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      access_type: 'online',
      prompt: 'select_account',
    });
    return `${GOOGLE_AUTH}?${params.toString()}`;
  },

  async exchangeCode({ code, codeVerifier }) {
    const body = new URLSearchParams({
      code,
      client_id: appConfig.oauth.google.clientId,
      client_secret: appConfig.oauth.google.clientSecret,
      redirect_uri: appConfig.oauth.google.callbackUrl,
      grant_type: 'authorization_code',
      code_verifier: codeVerifier,
    });

    const response = await fetch(GOOGLE_TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.id_token) {
      logger.warn('Google token exchange failed', { status: response.status });
      throw new AppError('Google authentication failed', HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }
    return payload;
  },

  async verifyIdentity({ tokens, nonce }) {
    try {
      const { payload } = await jwtVerify(tokens.id_token, GOOGLE_JWKS, {
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        audience: appConfig.oauth.google.clientId,
      });
      if (!payload.sub) {
        throw new Error('missing sub');
      }
      if (nonce && payload.nonce !== nonce) {
        throw new Error('nonce mismatch');
      }
      if (payload.email && payload.email_verified === false) {
        throw new Error('email not verified');
      }
      return {
        provider: 'google',
        providerUserId: String(payload.sub),
        email: payload.email ? String(payload.email).toLowerCase() : null,
        name: payload.name || payload.given_name || 'Uttar Siri customer',
        picture: payload.picture || null,
      };
    } catch (error) {
      logger.warn('Google ID token validation failed', { error: error.message });
      throw new AppError('Invalid Google identity token', HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }
  },
};

export default googleProvider;

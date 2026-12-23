import { createHmac } from 'crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import appConfig from '../../config/appConfig.js';
import AppError from '../../utils/appError.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/error.constants.js';
import logger from '../../config/logger.js';

const FB_VERSION = 'v21.0';
const FB_AUTH = `https://www.facebook.com/${FB_VERSION}/dialog/oauth`;
const FB_TOKEN = `https://graph.facebook.com/${FB_VERSION}/oauth/access_token`;
const FB_ME = `https://graph.facebook.com/${FB_VERSION}/me`;
const FB_JWKS = createRemoteJWKSet(new URL('https://www.facebook.com/.well-known/oauth/openid/jwks/'));

const appSecretProof = (accessToken) =>
  createHmac('sha256', appConfig.oauth.facebook.appSecret).update(accessToken).digest('hex');

export const facebookProvider = {
  id: 'facebook',

  isConfigured() {
    return Boolean(
      appConfig.oauth.facebook.appId && appConfig.oauth.facebook.appSecret && appConfig.oauth.facebook.callbackUrl,
    );
  },

  getAuthorizationUrl({ state, codeChallenge, nonce }) {
    const params = new URLSearchParams({
      client_id: appConfig.oauth.facebook.appId,
      redirect_uri: appConfig.oauth.facebook.callbackUrl,
      response_type: 'code',
      scope: 'email,public_profile,openid',
      state,
      nonce,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    return `${FB_AUTH}?${params.toString()}`;
  },

  async exchangeCode({ code, codeVerifier }) {
    const params = new URLSearchParams({
      client_id: appConfig.oauth.facebook.appId,
      client_secret: appConfig.oauth.facebook.appSecret,
      redirect_uri: appConfig.oauth.facebook.callbackUrl,
      code,
      code_verifier: codeVerifier,
    });
    const response = await fetch(`${FB_TOKEN}?${params.toString()}`);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.access_token) {
      logger.warn('Facebook token exchange failed', { status: response.status });
      throw new AppError('Facebook authentication failed', HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }
    return payload;
  },

  async verifyIdentity({ tokens, nonce }) {
    try {
      if (tokens.id_token) {
        try {
          const { payload } = await jwtVerify(tokens.id_token, FB_JWKS, {
            issuer: ['https://www.facebook.com', 'https://facebook.com'],
            audience: appConfig.oauth.facebook.appId,
          });
          if (nonce && payload.nonce && payload.nonce !== nonce) {
            throw new Error('nonce mismatch');
          }
        } catch (oidcError) {
          logger.warn('Facebook ID token validation failed, falling back to Graph API', {
            error: oidcError.message,
          });
        }
      }

      const params = new URLSearchParams({
        fields: 'id,name,email,picture.type(large)',
        access_token: tokens.access_token,
        appsecret_proof: appSecretProof(tokens.access_token),
      });
      const response = await fetch(`${FB_ME}?${params.toString()}`);
      const profile = await response.json().catch(() => ({}));
      if (!response.ok || !profile.id) {
        throw new Error('graph profile missing');
      }

      return {
        provider: 'facebook',
        providerUserId: String(profile.id),
        email: profile.email ? String(profile.email).toLowerCase() : null,
        name: profile.name || 'Uttar Siri customer',
        picture: profile.picture?.data?.url || null,
      };
    } catch (error) {
      logger.warn('Facebook identity validation failed', { error: error.message });
      throw new AppError('Invalid Facebook identity token', HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }
  },
};

export default facebookProvider;

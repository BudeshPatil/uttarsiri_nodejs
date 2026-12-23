import OauthState from '../models/oauthState.model.js';
import OauthTicket from '../models/oauthTicket.model.js';
import customerRepository from '../repositories/customer.repository.js';
import customerGroupRepository from '../repositories/customerGroup.repository.js';
import socialAccountRepository from '../repositories/socialAccount.repository.js';
import { getOauthProvider } from './oauth/registry.js';
import { issueTokensForCustomer } from './auth.service.js';
import { sendWelcomeEmail } from './email.service.js';
import { createAuditLog } from './audit.service.js';
import { sanitizeCustomer } from '../models/customer.model.js';
import { CUSTOMER_STATUS } from '../constants/customer.constants.js';
import { AUTH_MESSAGES } from '../constants/user.constants.js';
import { AUDIT_ACTIONS } from '../constants/settings.constants.js';
import AppError from '../utils/appError.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../constants/error.constants.js';
import { createPkcePair, randomUrlToken, safeNextPath } from '../utils/pkce.util.js';
import { getAccountByEmail } from '../utils/account.util.js';
import appConfig from '../config/appConfig.js';
import logger from '../config/logger.js';

const STATE_TTL_MS = 10 * 60 * 1000;
const TICKET_TTL_MS = 2 * 60 * 1000;
const ALLOWED_LOCALES = new Set(['en', 'kn', 'hi']);

const assertCustomerCanLogin = (customer) => {
  if (!customer || customer.is_deleted) {
    throw new AppError('Customer not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }
  if (customer.status === CUSTOMER_STATUS.BLOCKED || customer.status === CUSTOMER_STATUS.INACTIVE) {
    throw new AppError(AUTH_MESSAGES.ACCOUNT_BLOCKED, HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }
};

const frontendRedirect = (locale, path, query = {}) => {
  const origin = (appConfig.frontendUrl || 'http://localhost:5104').replace(/\/$/, '');
  const safeLocale = ALLOWED_LOCALES.has(locale) ? locale : 'en';
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  });
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return `${origin}/${safeLocale}${path}${suffix}`;
};

export const startSocialAuth = async ({ providerName, intent = 'login', customerId = null, locale = 'en', nextPath = null }) => {
  const provider = getOauthProvider(providerName);
  const { codeVerifier, codeChallenge } = createPkcePair();
  const state = randomUrlToken(24);
  const nonce = randomUrlToken(24);

  await OauthState.create({
    state,
    provider: provider.id,
    code_verifier: codeVerifier,
    nonce,
    intent: intent === 'link' ? 'link' : 'login',
    customer_id: intent === 'link' ? customerId : null,
    locale: ALLOWED_LOCALES.has(locale) ? locale : 'en',
    next_path: safeNextPath(nextPath),
    expires_at: new Date(Date.now() + STATE_TTL_MS),
    created_at: new Date().toISOString(),
  });

  return {
    url: provider.getAuthorizationUrl({ state, codeChallenge, nonce }),
  };
};

const consumeState = async (state, providerName) => {
  if (!state) {
    throw new AppError('Missing OAuth state', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }
  const record = await OauthState.findOneAndDelete({ state, provider: providerName }).lean();
  if (!record || new Date(record.expires_at) < new Date()) {
    throw new AppError('Invalid or expired OAuth state', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }
  return record;
};

const ensureRetailGroup = async () => {
  let retailGroup = await customerGroupRepository.getGroupByCode('RETAIL');
  if (!retailGroup) {
    retailGroup = await customerGroupRepository.createGroup({
      group_name: 'Retail',
      group_code: 'RETAIL',
      description: 'Default storefront shoppers',
      discount_percent: 0,
      display_order: 1,
    });
  }
  return retailGroup;
};

/**
 * Resolve a verified provider identity into a customer session.
 * Never auto-merges by email: existing password accounts must log in and link explicitly.
 */
export const resolveSocialIdentity = async ({ identity, intent, customerId }) => {
  const existingLink = await socialAccountRepository.findByProviderUser(identity.provider, identity.providerUserId);

  if (intent === 'link') {
    if (!customerId) {
      throw new AppError('Authentication required to link accounts', HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }
    const customer = await customerRepository.getCustomerById(customerId);
    assertCustomerCanLogin(customer);

    if (existingLink && existingLink.customer_id !== customerId) {
      throw new AppError(
        'This social account is already linked to another customer.',
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.RESOURCE_ALREADY_EXISTS,
      );
    }

    const alreadyForCustomer = await socialAccountRepository.findByCustomerProvider(customerId, identity.provider);
    if (alreadyForCustomer && alreadyForCustomer.provider_user_id !== identity.providerUserId) {
      throw new AppError(
        'This customer already linked a different account for this provider.',
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.RESOURCE_ALREADY_EXISTS,
      );
    }

    if (!existingLink) {
      try {
        await socialAccountRepository.createLink({
          customer_id: customerId,
          provider: identity.provider,
          provider_user_id: identity.providerUserId,
          provider_email: identity.email,
        });
      } catch (error) {
        if (error.name === 'ConditionalCheckFailedException') {
          throw new AppError(
            'This social account is already linked.',
            HTTP_STATUS.CONFLICT,
            ERROR_CODES.RESOURCE_ALREADY_EXISTS,
          );
        }
        throw error;
      }
    }

    return { customer, created: false, linked: true };
  }

  if (existingLink) {
    const customer = await customerRepository.getCustomerById(existingLink.customer_id);
    assertCustomerCanLogin(customer);
    return { customer, created: false, linked: false };
  }

  if (!identity.email) {
    throw new AppError(
      'The provider did not share an email address. Allow email access and try again.',
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
    );
  }

  const existingAccount = await getAccountByEmail(identity.email);
  if (existingAccount) {
    throw new AppError(
      'An account already exists for this email. Log in with your password, then link this provider from your profile.',
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.RESOURCE_ALREADY_EXISTS,
    );
  }

  const retailGroup = await ensureRetailGroup();
  const customer = await customerRepository.createCustomer({
    name: identity.name,
    email: identity.email,
    phone: null,
    password: null,
    profile_image: identity.picture,
    customer_group_id: retailGroup.group_id,
    status: CUSTOMER_STATUS.ACTIVE,
  });

  try {
    await socialAccountRepository.createLink({
      customer_id: customer.customer_id,
      provider: identity.provider,
      provider_user_id: identity.providerUserId,
      provider_email: identity.email,
    });
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') {
      throw new AppError(
        'This social account is already linked.',
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.RESOURCE_ALREADY_EXISTS,
      );
    }
    throw error;
  }

  await createAuditLog({
    userId: customer.customer_id,
    action: AUDIT_ACTIONS.REGISTER,
    module: 'AUTH',
    newData: sanitizeCustomer(customer),
  });

  try {
    await sendWelcomeEmail({ email: customer.email, name: customer.name });
  } catch (emailError) {
    logger.warn('Welcome email failed after social registration', { error: emailError.message });
  }

  return { customer, created: true, linked: false };
};

const issueTicket = async (customerId, intent) => {
  const ticket = randomUrlToken(24);
  await OauthTicket.create({
    ticket,
    customer_id: customerId,
    intent,
    expires_at: new Date(Date.now() + TICKET_TTL_MS),
    used: false,
    created_at: new Date().toISOString(),
  });
  return ticket;
};

export const handleSocialCallback = async ({ providerName, query }) => {
  const localeHint = 'en';
  if (query.error) {
    const cancelled = String(query.error) === 'access_denied';
    return {
      redirectUrl: frontendRedirect(localeHint, '/login', {
        social_error: cancelled ? 'cancelled' : 'failed',
      }),
    };
  }

  let stateRecord;
  try {
    stateRecord = await consumeState(query.state, providerName);
    const provider = getOauthProvider(providerName);
    if (!query.code) {
      throw new AppError('Missing authorization code', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }

    const tokens = await provider.exchangeCode({
      code: query.code,
      codeVerifier: stateRecord.code_verifier,
    });
    const identity = await provider.verifyIdentity({ tokens, nonce: stateRecord.nonce });
    const result = await resolveSocialIdentity({
      identity,
      intent: stateRecord.intent,
      customerId: stateRecord.customer_id,
    });

    if (stateRecord.intent === 'link') {
      return {
        redirectUrl: frontendRedirect(stateRecord.locale, '/account/profile', {
          linked: identity.provider,
        }),
      };
    }

    const ticket = await issueTicket(result.customer.customer_id, 'login');
    const nextPath = stateRecord.next_path || `/${stateRecord.locale}`;
    return {
      redirectUrl: frontendRedirect(stateRecord.locale, '/auth/callback', {
        ticket,
        next: nextPath,
      }),
    };
  } catch (error) {
    logger.warn('Social callback failed', { provider: providerName, error: error.message });
    const locale = stateRecord?.locale || localeHint;
    const code =
      error.statusCode === HTTP_STATUS.CONFLICT
        ? 'conflict'
        : error.statusCode === HTTP_STATUS.FORBIDDEN
          ? 'blocked'
          : 'failed';
    const path = stateRecord?.intent === 'link' ? '/account/profile' : '/login';
    return {
      redirectUrl: frontendRedirect(locale, path, {
        social_error: code,
        message: error.message,
      }),
    };
  }
};

export const completeFacebookLogin = async ({ code, state }) => {
  const result = await handleSocialCallback({
    providerName: 'facebook',
    query: { code, state },
  });
  return result;
};

export const exchangeSocialTicket = async (ticket) => {
  if (!ticket) {
    throw new AppError('Missing login ticket', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }
  const record = await OauthTicket.findOneAndUpdate(
    { ticket, used: false, expires_at: { $gt: new Date() } },
    { $set: { used: true } },
    { new: true },
  ).lean();
  if (!record) {
    throw new AppError('Invalid or expired login ticket', HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
  }
  const customer = await customerRepository.getCustomerById(record.customer_id);
  assertCustomerCanLogin(customer);
  await createAuditLog({
    userId: customer.customer_id,
    action: AUDIT_ACTIONS.LOGIN,
    module: 'AUTH',
  });
  return issueTokensForCustomer(customer);
};

export const listLinkedProviders = async (customerId) => {
  const links = await socialAccountRepository.listByCustomer(customerId);
  return links.map((item) => ({
    provider: item.provider,
    provider_email: item.provider_email,
    created_at: item.created_at,
  }));
};

export default {
  startSocialAuth,
  handleSocialCallback,
  completeFacebookLogin,
  exchangeSocialTicket,
  listLinkedProviders,
  resolveSocialIdentity,
};

import userRepository from '../repositories/user.repository.js';
import customerRepository from '../repositories/customer.repository.js';
import customerGroupRepository from '../repositories/customerGroup.repository.js';
import roleRepository from '../repositories/role.repository.js';
import { hashPassword, comparePassword } from '../utils/password.util.js';
import {
  generateAccessToken,
  generateRefreshToken,
  generateResetToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../utils/jwt.util.js';
import { sanitizeUser } from '../models/user.model.js';
import { sanitizeCustomer } from '../models/customer.model.js';
import { USER_STATUS, AUTH_MESSAGES } from '../constants/user.constants.js';
import { CUSTOMER_STATUS } from '../constants/customer.constants.js';
import { AUDIT_ACTIONS } from '../constants/settings.constants.js';
import { createAuditLog } from './audit.service.js';
import { sendPasswordResetEmail, sendRegistrationOtpEmail, sendWelcomeEmail } from './email.service.js';
import { createRegistrationOtp, consumeRegistrationOtp } from './otp.service.js';
import AppError from '../utils/appError.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../constants/error.constants.js';
import logger from '../config/logger.js';
import { isValidIndianMobile, normalizeIndianPhone } from '../utils/phone.util.js';
import {
  getAccountByEmail,
  getAccountByPhoneFlexible,
  getAccountById,
} from '../utils/account.util.js';

const assertUniqueCredentials = async ({ email, phone }) => {
  const normalizedPhone = normalizeIndianPhone(phone);
  const existingEmail = await getAccountByEmail(email);
  if (existingEmail) {
    throw new AppError(AUTH_MESSAGES.EMAIL_ALREADY_REGISTERED, HTTP_STATUS.CONFLICT, ERROR_CODES.RESOURCE_ALREADY_EXISTS);
  }

  const existingPhone = await getAccountByPhoneFlexible(normalizedPhone);
  if (existingPhone) {
    throw new AppError(AUTH_MESSAGES.PHONE_ALREADY_REGISTERED, HTTP_STATUS.CONFLICT, ERROR_CODES.RESOURCE_ALREADY_EXISTS);
  }
};

const issueTokensForAdmin = async (user) => {
  const role = user.role_id ? await roleRepository.getRoleById(user.role_id) : null;
  const tokenPayload = {
    sub: user.user_id,
    email: user.email,
    actor_type: 'admin',
    role_id: user.role_id,
    role_code: role?.role_code || null,
    permissions: role?.permissions || [],
  };
  const accessToken = generateAccessToken(tokenPayload);
  const refreshToken = generateRefreshToken({ sub: user.user_id, actor_type: 'admin' });
  await userRepository.updateUser(user.user_id, {
    last_login: new Date().toISOString(),
    refresh_token: refreshToken,
  });
  return {
    user: { ...sanitizeUser(user), actor_type: 'admin', role_code: role?.role_code || null },
    accessToken,
    refreshToken,
  };
};

const issueTokensForCustomer = async (customer) => {
  const group = customer.customer_group_id
    ? await customerGroupRepository.getGroupById(customer.customer_group_id)
    : null;

  const tokenPayload = {
    sub: customer.customer_id,
    email: customer.email,
    actor_type: 'customer',
    role_id: null,
    role_code: 'CUSTOMER',
    permissions: [],
    customer_group_id: customer.customer_group_id || null,
    customer_group_code: group?.group_code || null,
  };
  const accessToken = generateAccessToken(tokenPayload);
  const refreshToken = generateRefreshToken({ sub: customer.customer_id, actor_type: 'customer' });
  await customerRepository.updateCustomer(customer.customer_id, {
    last_login: new Date().toISOString(),
    refresh_token: refreshToken,
  });
  return {
    user: {
      ...sanitizeCustomer(customer),
      customer_group_code: group?.group_code || null,
      customer_group_name: group?.group_name || null,
      role_code: 'CUSTOMER',
    },
    accessToken,
    refreshToken,
  };
};

/** Staff / admin self-register (pending approval). Never creates storefront customers. */
export const register = async (payload) => {
  try {
    await assertUniqueCredentials(payload);

    const hashedPassword = await hashPassword(payload.password);
    const user = await userRepository.createUser({
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      password: hashedPassword,
      preferred_language: payload.preferred_language || 'en',
      status: USER_STATUS.PENDING,
      role_id: null,
    });

    await createAuditLog({
      userId: user.user_id,
      action: AUDIT_ACTIONS.REGISTER,
      module: 'AUTH',
      newData: sanitizeUser(user),
    });

    return { ...sanitizeUser(user), actor_type: 'admin' };
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') {
      throw new AppError('Email already exists', HTTP_STATUS.CONFLICT, ERROR_CODES.RESOURCE_ALREADY_EXISTS);
    }
    logger.error('register failed', { error: error.message });
    throw error;
  }
};

export const sendCustomerRegistrationOtp = async ({ email, name, phone }) => {
  try {
    const normalizedPhone = normalizeIndianPhone(phone);
    if (!isValidIndianMobile(normalizedPhone)) {
      throw new AppError(
        'Enter a valid 10-digit Indian mobile number starting with 6–9',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    await assertUniqueCredentials({ email, phone: normalizedPhone });

    const { otp, expiresMinutes } = await createRegistrationOtp({
      email,
      name,
      phone: normalizedPhone,
    });

    try {
      await sendRegistrationOtpEmail({
        email,
        name,
        otp,
        expiresMinutes,
      });
    } catch (emailError) {
      logger.error('Failed to send registration OTP email', { error: emailError.message, email });
      throw new AppError(
        'Could not send verification email. Please check SMTP settings and try again.',
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ERROR_CODES.INTERNAL_SERVER_ERROR,
      );
    }

    return {
      message: AUTH_MESSAGES.OTP_SENT,
      email: String(email).trim().toLowerCase(),
      expiresMinutes,
    };
  } catch (error) {
    logger.error('sendCustomerRegistrationOtp failed', { error: error.message, email });
    throw error;
  }
};

export const registerCustomer = async (payload) => {
  try {
    const normalizedPhone = normalizeIndianPhone(payload.phone);
    if (!isValidIndianMobile(normalizedPhone)) {
      throw new AppError(
        'Enter a valid 10-digit Indian mobile number starting with 6–9',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    await consumeRegistrationOtp({ email: payload.email, otp: payload.otp });
    await assertUniqueCredentials({ email: payload.email, phone: normalizedPhone });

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

    const hashedPassword = await hashPassword(payload.password);
    const customer = await customerRepository.createCustomer({
      name: payload.name,
      email: payload.email,
      phone: normalizedPhone,
      password: hashedPassword,
      preferred_language: payload.preferred_language || 'en',
      customer_group_id: retailGroup.group_id,
      status: CUSTOMER_STATUS.ACTIVE,
    });

    await createAuditLog({
      userId: customer.customer_id,
      action: AUDIT_ACTIONS.REGISTER,
      module: 'AUTH',
      newData: sanitizeCustomer(customer),
    });

    try {
      await sendWelcomeEmail({ email: customer.email, name: customer.name });
    } catch (emailError) {
      logger.warn('Welcome email failed after registration', {
        error: emailError.message,
        email: customer.email,
      });
    }

    return issueTokensForCustomer(customer);
  } catch (error) {
    logger.error('registerCustomer failed', { error: error.message });
    throw error;
  }
};

export const getProfile = async (accountId, actorType = null) => {
  if (actorType === 'customer') {
    const customer = await customerRepository.getCustomerById(accountId);
    if (!customer) {
      throw new AppError('Customer not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }
    const group = customer.customer_group_id
      ? await customerGroupRepository.getGroupById(customer.customer_group_id)
      : null;
    return {
      ...sanitizeCustomer(customer),
      customer_group_code: group?.group_code || null,
      customer_group_name: group?.group_name || null,
      role_code: 'CUSTOMER',
    };
  }

  if (actorType === 'admin') {
    const user = await userRepository.getUserById(accountId);
    if (!user || user.is_deleted) {
      throw new AppError('User not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }
    return { ...sanitizeUser(user), actor_type: 'admin' };
  }

  const account = await getAccountById(accountId);
  if (!account) {
    throw new AppError('User not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }
  if (account.actor_type === 'customer') {
    return getProfile(accountId, 'customer');
  }
  return { ...sanitizeUser(account), actor_type: 'admin' };
};

export const updateProfile = async (accountId, payload, actorType = null) => {
  const resolvedType =
    actorType ||
    (await getAccountById(accountId))?.actor_type ||
    'admin';

  if (resolvedType === 'customer') {
    const customer = await customerRepository.getCustomerById(accountId);
    if (!customer) {
      throw new AppError('Customer not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }

    const updates = {};
    if (payload.name !== undefined) updates.name = payload.name;
    if (payload.preferred_language !== undefined) updates.preferred_language = payload.preferred_language;
    if (payload.profile_image !== undefined) updates.profile_image = payload.profile_image;
    if (payload.city !== undefined) updates.city = payload.city;

    if (payload.phone !== undefined) {
      const normalizedPhone = normalizeIndianPhone(payload.phone);
      if (!isValidIndianMobile(normalizedPhone)) {
        throw new AppError(
          'Enter a valid 10-digit Indian mobile number starting with 6–9',
          HTTP_STATUS.BAD_REQUEST,
          ERROR_CODES.VALIDATION_ERROR,
        );
      }
      if (normalizedPhone !== customer.phone) {
        const existingPhone = await getAccountByPhoneFlexible(normalizedPhone);
        if (existingPhone && existingPhone.user_id !== accountId) {
          throw new AppError(AUTH_MESSAGES.PHONE_ALREADY_REGISTERED, HTTP_STATUS.CONFLICT, ERROR_CODES.RESOURCE_ALREADY_EXISTS);
        }
      }
      updates.phone = normalizedPhone;
    }

    const updated = await customerRepository.updateCustomer(accountId, updates);
    return sanitizeCustomer(updated);
  }

  const user = await userRepository.getUserById(accountId);
  if (!user || user.is_deleted) {
    throw new AppError('User not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }

  if (payload.phone !== undefined) {
    const normalizedPhone = normalizeIndianPhone(payload.phone);
    if (!isValidIndianMobile(normalizedPhone)) {
      throw new AppError(
        'Enter a valid 10-digit Indian mobile number starting with 6–9',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
      );
    }
    if (normalizedPhone !== user.phone) {
      const existingPhone = await getAccountByPhoneFlexible(normalizedPhone);
      if (existingPhone && existingPhone.user_id !== accountId) {
        throw new AppError(AUTH_MESSAGES.PHONE_ALREADY_REGISTERED, HTTP_STATUS.CONFLICT, ERROR_CODES.RESOURCE_ALREADY_EXISTS);
      }
    }
    payload = { ...payload, phone: normalizedPhone };
  }

  const updates = {};
  if (payload.name !== undefined) updates.name = payload.name;
  if (payload.phone !== undefined) updates.phone = payload.phone;
  if (payload.preferred_language !== undefined) updates.preferred_language = payload.preferred_language;
  if (payload.profile_image !== undefined) updates.profile_image = payload.profile_image;

  const updated = await userRepository.updateUser(accountId, updates);
  return { ...sanitizeUser(updated), actor_type: 'admin' };
};

const assertAdminCanLogin = (user) => {
  if (user.status === USER_STATUS.PENDING) {
    throw new AppError(AUTH_MESSAGES.ACCOUNT_PENDING, HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }
  if (user.status === USER_STATUS.REJECTED) {
    throw new AppError(AUTH_MESSAGES.ACCOUNT_REJECTED, HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }
  if (user.status === USER_STATUS.BLOCKED) {
    throw new AppError(AUTH_MESSAGES.ACCOUNT_BLOCKED, HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }
};

const assertCustomerCanLogin = (customer) => {
  if (customer.status === CUSTOMER_STATUS.BLOCKED) {
    throw new AppError(AUTH_MESSAGES.ACCOUNT_BLOCKED, HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }
  if (customer.status === CUSTOMER_STATUS.INACTIVE) {
    throw new AppError(AUTH_MESSAGES.ACCOUNT_BLOCKED, HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }
};

export const login = async ({ identifier, email, phone, password }) => {
  const raw = String(identifier || email || phone || '').trim();
  try {
    let account = null;
    if (raw.includes('@')) {
      account = await getAccountByEmail(raw.toLowerCase());
    } else {
      const normalizedPhone = normalizeIndianPhone(raw);
      if (!isValidIndianMobile(normalizedPhone)) {
        throw new AppError(AUTH_MESSAGES.INVALID_CREDENTIALS, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
      }
      account = await getAccountByPhoneFlexible(normalizedPhone);
    }

    if (!account) {
      throw new AppError(AUTH_MESSAGES.INVALID_CREDENTIALS, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }

    if (!account.password) {
      throw new AppError(AUTH_MESSAGES.INVALID_CREDENTIALS, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }

    const isValid = await comparePassword(password, account.password);
    if (!isValid) {
      throw new AppError(AUTH_MESSAGES.INVALID_CREDENTIALS, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }

    if (account.actor_type === 'customer') {
      assertCustomerCanLogin(account);
      await createAuditLog({
        userId: account.customer_id,
        action: AUDIT_ACTIONS.LOGIN,
        module: 'AUTH',
      });
      logger.info('Customer login successful', {
        customer_id: account.customer_id,
        email: account.email,
      });
      return issueTokensForCustomer(account);
    }

    assertAdminCanLogin(account);
    await createAuditLog({
      userId: account.user_id,
      action: AUDIT_ACTIONS.LOGIN,
      module: 'AUTH',
    });
    logger.info('Admin login successful', { user_id: account.user_id, email: account.email });
    return issueTokensForAdmin(account);
  } catch (error) {
    logger.error('login failed', { error: error.message, identifier: raw });
    throw error;
  }
};

export const logout = async (accountId, actorType = null) => {
  try {
    const type = actorType || (await getAccountById(accountId))?.actor_type;
    if (type === 'customer') {
      await customerRepository.updateCustomer(accountId, { refresh_token: null });
    } else {
      await userRepository.updateUser(accountId, { refresh_token: null });
    }

    await createAuditLog({
      userId: accountId,
      action: AUDIT_ACTIONS.LOGOUT,
      module: 'AUTH',
    });

    return { message: AUTH_MESSAGES.LOGOUT_SUCCESS };
  } catch (error) {
    logger.error('logout failed', { error: error.message, userId: accountId });
    throw error;
  }
};

export const forgotPassword = async (email) => {
  try {
    const account = await getAccountByEmail(email);
    if (!account) {
      return { message: AUTH_MESSAGES.FORGOT_PASSWORD_SENT };
    }

    const accountId = account.actor_type === 'customer' ? account.customer_id : account.user_id;
    const resetToken = generateResetToken({
      sub: accountId,
      email: account.email,
      actor_type: account.actor_type,
    });
    const resetTokenExpiry = new Date(Date.now() + 3600000).toISOString();

    if (account.actor_type === 'customer') {
      await customerRepository.updateCustomer(accountId, {
        reset_token: resetToken,
        reset_token_expiry: resetTokenExpiry,
      });
    } else {
      await userRepository.updateUser(accountId, {
        reset_token: resetToken,
        reset_token_expiry: resetTokenExpiry,
      });
    }

    try {
      await sendPasswordResetEmail(account.email, resetToken);
    } catch (emailError) {
      logger.warn('Failed to send reset email', { error: emailError.message });
    }

    return { message: AUTH_MESSAGES.FORGOT_PASSWORD_SENT };
  } catch (error) {
    logger.error('forgotPassword failed', { error: error.message, email });
    throw error;
  }
};

export const resetPassword = async ({ token, password }) => {
  try {
    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      throw new AppError(AUTH_MESSAGES.INVALID_RESET_TOKEN, HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }

    const actorType = decoded.actor_type || null;
    let account = null;
    if (actorType === 'customer') {
      account = await customerRepository.getCustomerById(decoded.sub);
    } else if (actorType === 'admin') {
      account = await userRepository.getUserById(decoded.sub);
    } else {
      account = await getAccountById(decoded.sub);
    }

    if (!account || account.is_deleted) {
      throw new AppError(AUTH_MESSAGES.INVALID_RESET_TOKEN, HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }

    if (account.reset_token !== token) {
      throw new AppError(AUTH_MESSAGES.INVALID_RESET_TOKEN, HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }

    if (account.reset_token_expiry && new Date(account.reset_token_expiry) < new Date()) {
      throw new AppError(AUTH_MESSAGES.INVALID_RESET_TOKEN, HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }

    const hashedPassword = await hashPassword(password);
    const isCustomer = account.actor_type === 'customer' || Boolean(account.customer_id);
    if (isCustomer) {
      await customerRepository.updateCustomer(account.customer_id, {
        password: hashedPassword,
        reset_token: null,
        reset_token_expiry: null,
      });
    } else {
      await userRepository.updateUser(account.user_id, {
        password: hashedPassword,
        reset_token: null,
        reset_token_expiry: null,
      });
    }

    return { message: AUTH_MESSAGES.PASSWORD_RESET_SUCCESS };
  } catch (error) {
    logger.error('resetPassword failed', { error: error.message });
    throw error;
  }
};

export const refresh = async ({ refreshToken }) => {
  try {
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch {
      throw new AppError(AUTH_MESSAGES.INVALID_REFRESH_TOKEN, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }

    const actorType = decoded.actor_type || null;

    if (actorType === 'customer' || (!actorType && (await customerRepository.getCustomerById(decoded.sub)))) {
      const customer = await customerRepository.getCustomerById(decoded.sub);
      if (!customer) {
        throw new AppError(AUTH_MESSAGES.INVALID_REFRESH_TOKEN, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
      }
      if (customer.refresh_token !== refreshToken) {
        throw new AppError(AUTH_MESSAGES.INVALID_REFRESH_TOKEN, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
      }
      assertCustomerCanLogin(customer);

      const group = customer.customer_group_id
        ? await customerGroupRepository.getGroupById(customer.customer_group_id)
        : null;
      const tokenPayload = {
        sub: customer.customer_id,
        email: customer.email,
        actor_type: 'customer',
        role_id: null,
        role_code: 'CUSTOMER',
        permissions: [],
        customer_group_id: customer.customer_group_id || null,
        customer_group_code: group?.group_code || null,
      };
      const accessToken = generateAccessToken(tokenPayload);
      const newRefreshToken = generateRefreshToken({ sub: customer.customer_id, actor_type: 'customer' });
      await customerRepository.updateCustomer(customer.customer_id, { refresh_token: newRefreshToken });
      return { accessToken, refreshToken: newRefreshToken };
    }

    const user = await userRepository.getUserById(decoded.sub);
    if (!user || user.is_deleted) {
      throw new AppError(AUTH_MESSAGES.INVALID_REFRESH_TOKEN, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }
    if (user.refresh_token !== refreshToken) {
      throw new AppError(AUTH_MESSAGES.INVALID_REFRESH_TOKEN, HTTP_STATUS.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
    }
    assertAdminCanLogin(user);

    const role = user.role_id ? await roleRepository.getRoleById(user.role_id) : null;
    const tokenPayload = {
      sub: user.user_id,
      email: user.email,
      actor_type: 'admin',
      role_id: user.role_id,
      role_code: role?.role_code || null,
      permissions: role?.permissions || [],
    };
    const accessToken = generateAccessToken(tokenPayload);
    const newRefreshToken = generateRefreshToken({ sub: user.user_id, actor_type: 'admin' });
    await userRepository.updateUser(user.user_id, { refresh_token: newRefreshToken });
    return { accessToken, refreshToken: newRefreshToken };
  } catch (error) {
    logger.error('refresh failed', { error: error.message });
    throw error;
  }
};

export { issueTokensForCustomer };

export default {
  register,
  sendCustomerRegistrationOtp,
  registerCustomer,
  getProfile,
  updateProfile,
  login,
  logout,
  forgotPassword,
  resetPassword,
  refresh,
  issueTokensForCustomer,
};

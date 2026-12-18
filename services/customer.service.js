import customerRepository from '../repositories/customer.repository.js';
import customerGroupRepository from '../repositories/customerGroup.repository.js';
import userRepository from '../repositories/user.repository.js';
import { sanitizeCustomer } from '../models/customer.model.js';
import { CUSTOMER_MESSAGES, CUSTOMER_STATUS } from '../constants/customer.constants.js';
import { AUTH_MESSAGES } from '../constants/user.constants.js';
import { AUDIT_ACTIONS } from '../constants/settings.constants.js';
import { createAuditLog } from './audit.service.js';
import { hashPassword } from '../utils/password.util.js';
import { isValidIndianMobile, normalizeIndianPhone } from '../utils/phone.util.js';
import AppError from '../utils/appError.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../constants/error.constants.js';
import { parsePaginationQuery, buildPaginationMeta } from '../utils/pagination.util.js';
import logger from '../config/logger.js';

const assertCustomerUnique = async ({ email, phone, excludeCustomerId = null }) => {
  const existingEmail = await customerRepository.getCustomerByEmail(email);
  if (existingEmail && existingEmail.customer_id !== excludeCustomerId) {
    throw new AppError(CUSTOMER_MESSAGES.EMAIL_EXISTS, HTTP_STATUS.CONFLICT, ERROR_CODES.RESOURCE_ALREADY_EXISTS);
  }

  const staffEmail = await userRepository.getUserByEmail(String(email).toLowerCase());
  if (staffEmail && !staffEmail.is_deleted) {
    throw new AppError(AUTH_MESSAGES.EMAIL_ALREADY_REGISTERED, HTTP_STATUS.CONFLICT, ERROR_CODES.RESOURCE_ALREADY_EXISTS);
  }

  if (phone) {
    const existingPhone = await customerRepository.getCustomerByPhoneFlexible(phone);
    if (existingPhone && existingPhone.customer_id !== excludeCustomerId) {
      throw new AppError(CUSTOMER_MESSAGES.PHONE_EXISTS, HTTP_STATUS.CONFLICT, ERROR_CODES.RESOURCE_ALREADY_EXISTS);
    }
    const staffPhone = await userRepository.getUserByPhoneFlexible(phone);
    if (staffPhone && !staffPhone.is_deleted) {
      throw new AppError(AUTH_MESSAGES.PHONE_ALREADY_REGISTERED, HTTP_STATUS.CONFLICT, ERROR_CODES.RESOURCE_ALREADY_EXISTS);
    }
  }
};

const assertValidGroup = async (groupId) => {
  if (!groupId) return null;
  const group = await customerGroupRepository.getGroupById(groupId);
  if (!group) {
    throw new AppError(CUSTOMER_MESSAGES.INVALID_GROUP, HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }
  return group;
};

export const createCustomer = async (payload, adminUserId = null) => {
  try {
    const normalizedPhone = normalizeIndianPhone(payload.phone);
    if (!isValidIndianMobile(normalizedPhone)) {
      throw new AppError(
        'Enter a valid 10-digit Indian mobile number starting with 6–9',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
      );
    }

    await assertCustomerUnique({ email: payload.email, phone: normalizedPhone });
    await assertValidGroup(payload.customer_group_id);

    const hashedPassword = await hashPassword(payload.password);
    const customer = await customerRepository.createCustomer(
      {
        name: payload.name,
        email: payload.email,
        phone: normalizedPhone,
        password: hashedPassword,
        customer_group_id: payload.customer_group_id || null,
        preferred_language: payload.preferred_language || 'en',
        city: payload.city || null,
        notes: payload.notes || '',
        status: payload.status || CUSTOMER_STATUS.ACTIVE,
      },
      adminUserId,
    );

    await createAuditLog({
      userId: adminUserId || customer.customer_id,
      action: AUDIT_ACTIONS.CREATE,
      module: 'CUSTOMERS',
      newData: sanitizeCustomer(customer),
    });

    return sanitizeCustomer(customer);
  } catch (error) {
    logger.error('createCustomer failed', { error: error.message });
    throw error;
  }
};

export const getAllCustomers = async (query = {}) => {
  try {
    const { page, limit, skip } = parsePaginationQuery(query, 20);
    const result = await customerRepository.listCustomers({
      status: query.status,
      groupId: query.customer_group_id || query.group_id,
      search: query.search,
      limit,
      skip,
    });

    return {
      customers: result.items.map(sanitizeCustomer),
      pagination: buildPaginationMeta({
        page,
        limit,
        count: result.items.length,
        total: result.total,
      }),
    };
  } catch (error) {
    logger.error('getAllCustomers failed', { error: error.message });
    throw error;
  }
};

export const getCustomerById = async (customerId) => {
  const customer = await customerRepository.getCustomerById(customerId);
  if (!customer) {
    throw new AppError(CUSTOMER_MESSAGES.CUSTOMER_NOT_FOUND, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }
  return sanitizeCustomer(customer);
};

export const updateCustomer = async (customerId, payload, adminUserId = null) => {
  try {
    const existing = await customerRepository.getCustomerById(customerId);
    if (!existing) {
      throw new AppError(CUSTOMER_MESSAGES.CUSTOMER_NOT_FOUND, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }

    const updates = { updated_by: adminUserId };
    if (payload.name !== undefined) updates.name = payload.name;
    if (payload.preferred_language !== undefined) updates.preferred_language = payload.preferred_language;
    if (payload.city !== undefined) updates.city = payload.city;
    if (payload.notes !== undefined) updates.notes = payload.notes;
    if (payload.status !== undefined) updates.status = payload.status;
    if (payload.profile_image !== undefined) updates.profile_image = payload.profile_image;

    if (payload.customer_group_id !== undefined) {
      await assertValidGroup(payload.customer_group_id);
      updates.customer_group_id = payload.customer_group_id || null;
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
      await assertCustomerUnique({
        email: existing.email,
        phone: normalizedPhone,
        excludeCustomerId: customerId,
      });
      updates.phone = normalizedPhone;
    }

    if (payload.email !== undefined) {
      await assertCustomerUnique({
        email: payload.email,
        phone: updates.phone || existing.phone,
        excludeCustomerId: customerId,
      });
      updates.email = String(payload.email).trim().toLowerCase();
    }

    if (payload.password) {
      updates.password = await hashPassword(payload.password);
    }

    const updated = await customerRepository.updateCustomer(customerId, updates);
    await createAuditLog({
      userId: adminUserId,
      action: AUDIT_ACTIONS.UPDATE,
      module: 'CUSTOMERS',
      oldData: sanitizeCustomer(existing),
      newData: sanitizeCustomer(updated),
    });
    return sanitizeCustomer(updated);
  } catch (error) {
    logger.error('updateCustomer failed', { error: error.message, customerId });
    throw error;
  }
};

export const deleteCustomer = async (customerId, adminUserId = null) => {
  try {
    const existing = await customerRepository.getCustomerById(customerId);
    if (!existing) {
      throw new AppError(CUSTOMER_MESSAGES.CUSTOMER_NOT_FOUND, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }
    const deleted = await customerRepository.softDeleteCustomer(customerId, adminUserId);
    await createAuditLog({
      userId: adminUserId,
      action: AUDIT_ACTIONS.DELETE,
      module: 'CUSTOMERS',
      oldData: sanitizeCustomer(existing),
    });
    return sanitizeCustomer(deleted);
  } catch (error) {
    logger.error('deleteCustomer failed', { error: error.message, customerId });
    throw error;
  }
};

export default {
  createCustomer,
  getAllCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
};

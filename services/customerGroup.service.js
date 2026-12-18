import customerGroupRepository from '../repositories/customerGroup.repository.js';
import customerRepository from '../repositories/customer.repository.js';
import { CUSTOMER_GROUP_MESSAGES } from '../constants/customerGroup.constants.js';
import { AUDIT_ACTIONS } from '../constants/settings.constants.js';
import { createAuditLog } from './audit.service.js';
import AppError from '../utils/appError.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../constants/error.constants.js';
import { parsePaginationQuery, buildPaginationMeta } from '../utils/pagination.util.js';
import logger from '../config/logger.js';

export const createCustomerGroup = async (payload, userId) => {
  try {
    const existing = await customerGroupRepository.getGroupByCode(payload.group_code);
    if (existing) {
      throw new AppError(
        CUSTOMER_GROUP_MESSAGES.GROUP_CODE_EXISTS,
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.RESOURCE_ALREADY_EXISTS,
      );
    }

    const group = await customerGroupRepository.createGroup(payload, userId);
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.CREATE,
      module: 'CUSTOMER_GROUPS',
      newData: group,
    });
    return group;
  } catch (error) {
    logger.error('createCustomerGroup failed', { error: error.message });
    throw error;
  }
};

export const getAllCustomerGroups = async (query = {}) => {
  try {
    const { page, limit, skip } = parsePaginationQuery(query, 20);
    const result = await customerGroupRepository.listGroups({
      status: query.status,
      limit,
      skip,
    });
    return {
      groups: result.items,
      pagination: buildPaginationMeta({
        page,
        limit,
        count: result.items.length,
        total: result.total,
      }),
    };
  } catch (error) {
    logger.error('getAllCustomerGroups failed', { error: error.message });
    throw error;
  }
};

export const getCustomerGroupById = async (groupId) => {
  const group = await customerGroupRepository.getGroupById(groupId);
  if (!group) {
    throw new AppError(CUSTOMER_GROUP_MESSAGES.GROUP_NOT_FOUND, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }
  return group;
};

export const updateCustomerGroup = async (groupId, payload, userId) => {
  try {
    const existing = await customerGroupRepository.getGroupById(groupId);
    if (!existing) {
      throw new AppError(CUSTOMER_GROUP_MESSAGES.GROUP_NOT_FOUND, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }

    if (payload.group_code && payload.group_code.toUpperCase() !== existing.group_code) {
      const duplicate = await customerGroupRepository.getGroupByCode(payload.group_code);
      if (duplicate) {
        throw new AppError(
          CUSTOMER_GROUP_MESSAGES.GROUP_CODE_EXISTS,
          HTTP_STATUS.CONFLICT,
          ERROR_CODES.RESOURCE_ALREADY_EXISTS,
        );
      }
      payload = { ...payload, group_code: payload.group_code.toUpperCase() };
    }

    const updated = await customerGroupRepository.updateGroup(groupId, {
      ...payload,
      updated_by: userId,
    });
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.UPDATE,
      module: 'CUSTOMER_GROUPS',
      oldData: existing,
      newData: updated,
    });
    return updated;
  } catch (error) {
    logger.error('updateCustomerGroup failed', { error: error.message, groupId });
    throw error;
  }
};

export const deleteCustomerGroup = async (groupId, userId) => {
  try {
    const existing = await customerGroupRepository.getGroupById(groupId);
    if (!existing) {
      throw new AppError(CUSTOMER_GROUP_MESSAGES.GROUP_NOT_FOUND, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }

    const assigned = await customerRepository.countByGroup(groupId);
    if (assigned > 0) {
      throw new AppError(CUSTOMER_GROUP_MESSAGES.GROUP_IN_USE, HTTP_STATUS.CONFLICT, ERROR_CODES.BUSINESS_VALIDATION_ERROR);
    }

    const deleted = await customerGroupRepository.softDeleteGroup(groupId, userId);
    await createAuditLog({
      userId,
      action: AUDIT_ACTIONS.DELETE,
      module: 'CUSTOMER_GROUPS',
      oldData: existing,
    });
    return deleted;
  } catch (error) {
    logger.error('deleteCustomerGroup failed', { error: error.message, groupId });
    throw error;
  }
};

export default {
  createCustomerGroup,
  getAllCustomerGroups,
  getCustomerGroupById,
  updateCustomerGroup,
  deleteCustomerGroup,
};

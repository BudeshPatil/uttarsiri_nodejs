import customerGroupService from '../services/customerGroup.service.js';
import { successResponse } from '../utils/response.util.js';
import { CUSTOMER_GROUP_MESSAGES } from '../constants/customerGroup.constants.js';
import { HTTP_STATUS } from '../constants/error.constants.js';
import logger from '../config/logger.js';

export const createCustomerGroup = async (req, res, next) => {
  try {
    const group = await customerGroupService.createCustomerGroup(req.body, req.user?.user_id);
    return successResponse(res, HTTP_STATUS.CREATED, CUSTOMER_GROUP_MESSAGES.GROUP_CREATED, group);
  } catch (error) {
    logger.error('createCustomerGroup controller failed', { error: error.message });
    return next(error);
  }
};

export const getAllCustomerGroups = async (req, res, next) => {
  try {
    const result = await customerGroupService.getAllCustomerGroups(req.query);
    return successResponse(res, HTTP_STATUS.OK, CUSTOMER_GROUP_MESSAGES.GROUPS_FETCHED, result);
  } catch (error) {
    logger.error('getAllCustomerGroups controller failed', { error: error.message });
    return next(error);
  }
};

export const getCustomerGroupById = async (req, res, next) => {
  try {
    const group = await customerGroupService.getCustomerGroupById(req.params.id);
    return successResponse(res, HTTP_STATUS.OK, CUSTOMER_GROUP_MESSAGES.GROUP_FETCHED, group);
  } catch (error) {
    logger.error('getCustomerGroupById controller failed', { error: error.message });
    return next(error);
  }
};

export const updateCustomerGroup = async (req, res, next) => {
  try {
    const group = await customerGroupService.updateCustomerGroup(
      req.params.id,
      req.body,
      req.user?.user_id,
    );
    return successResponse(res, HTTP_STATUS.OK, CUSTOMER_GROUP_MESSAGES.GROUP_UPDATED, group);
  } catch (error) {
    logger.error('updateCustomerGroup controller failed', { error: error.message });
    return next(error);
  }
};

export const deleteCustomerGroup = async (req, res, next) => {
  try {
    const group = await customerGroupService.deleteCustomerGroup(req.params.id, req.user?.user_id);
    return successResponse(res, HTTP_STATUS.OK, CUSTOMER_GROUP_MESSAGES.GROUP_DELETED, group);
  } catch (error) {
    logger.error('deleteCustomerGroup controller failed', { error: error.message });
    return next(error);
  }
};

export default {
  createCustomerGroup,
  getAllCustomerGroups,
  getCustomerGroupById,
  updateCustomerGroup,
  deleteCustomerGroup,
};

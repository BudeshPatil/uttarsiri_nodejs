import customerService from '../services/customer.service.js';
import { successResponse } from '../utils/response.util.js';
import { CUSTOMER_MESSAGES } from '../constants/customer.constants.js';
import { HTTP_STATUS } from '../constants/error.constants.js';
import logger from '../config/logger.js';

export const createCustomer = async (req, res, next) => {
  try {
    const customer = await customerService.createCustomer(req.body, req.user?.user_id);
    return successResponse(res, HTTP_STATUS.CREATED, CUSTOMER_MESSAGES.CUSTOMER_CREATED, customer);
  } catch (error) {
    logger.error('createCustomer controller failed', { error: error.message });
    return next(error);
  }
};

export const getAllCustomers = async (req, res, next) => {
  try {
    const result = await customerService.getAllCustomers(req.query);
    return successResponse(res, HTTP_STATUS.OK, CUSTOMER_MESSAGES.CUSTOMERS_FETCHED, result);
  } catch (error) {
    logger.error('getAllCustomers controller failed', { error: error.message });
    return next(error);
  }
};

export const getCustomerById = async (req, res, next) => {
  try {
    const customer = await customerService.getCustomerById(req.params.id);
    return successResponse(res, HTTP_STATUS.OK, CUSTOMER_MESSAGES.CUSTOMER_FETCHED, customer);
  } catch (error) {
    logger.error('getCustomerById controller failed', { error: error.message });
    return next(error);
  }
};

export const updateCustomer = async (req, res, next) => {
  try {
    const customer = await customerService.updateCustomer(
      req.params.id,
      req.body,
      req.user?.user_id,
    );
    return successResponse(res, HTTP_STATUS.OK, CUSTOMER_MESSAGES.CUSTOMER_UPDATED, customer);
  } catch (error) {
    logger.error('updateCustomer controller failed', { error: error.message });
    return next(error);
  }
};

export const deleteCustomer = async (req, res, next) => {
  try {
    const customer = await customerService.deleteCustomer(req.params.id, req.user?.user_id);
    return successResponse(res, HTTP_STATUS.OK, CUSTOMER_MESSAGES.CUSTOMER_DELETED, customer);
  } catch (error) {
    logger.error('deleteCustomer controller failed', { error: error.message });
    return next(error);
  }
};

export default {
  createCustomer,
  getAllCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
};

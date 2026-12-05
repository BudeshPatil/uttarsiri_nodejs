import categoryService from '../services/category.service.js';
import { successResponse } from '../utils/response.util.js';
import { CATEGORY_MESSAGES } from '../constants/category.constants.js';
import { HTTP_STATUS } from '../constants/error.constants.js';
import logger from '../config/logger.js';

export const createSubcategory = async (req, res, next) => {
  try {
    const subcategory = await categoryService.createSubcategory(req.body, req.user?.user_id);
    return successResponse(res, HTTP_STATUS.CREATED, CATEGORY_MESSAGES.SUBCATEGORY_CREATED, subcategory);
  } catch (error) {
    logger.error('createSubcategory controller failed', { error: error.message });
    return next(error);
  }
};

export const getAllSubcategories = async (req, res, next) => {
  try {
    const result = await categoryService.listSubcategories(req.query);
    return successResponse(res, HTTP_STATUS.OK, CATEGORY_MESSAGES.SUBCATEGORIES_FETCHED, {
      subcategories: result.categories,
      pagination: result.pagination,
    });
  } catch (error) {
    logger.error('getAllSubcategories controller failed', { error: error.message });
    return next(error);
  }
};

export const getSubcategoryById = async (req, res, next) => {
  try {
    const subcategory = await categoryService.getSubcategoryById(req.params.id, req.query);
    return successResponse(res, HTTP_STATUS.OK, CATEGORY_MESSAGES.SUBCATEGORY_FETCHED, subcategory);
  } catch (error) {
    logger.error('getSubcategoryById controller failed', { error: error.message });
    return next(error);
  }
};

export const updateSubcategory = async (req, res, next) => {
  try {
    const subcategory = await categoryService.updateSubcategory(req.params.id, req.body, req.user?.user_id);
    return successResponse(res, HTTP_STATUS.OK, CATEGORY_MESSAGES.SUBCATEGORY_UPDATED, subcategory);
  } catch (error) {
    logger.error('updateSubcategory controller failed', { error: error.message });
    return next(error);
  }
};

export const deleteSubcategory = async (req, res, next) => {
  try {
    const subcategory = await categoryService.deleteSubcategory(req.params.id, req.user?.user_id);
    return successResponse(res, HTTP_STATUS.OK, CATEGORY_MESSAGES.SUBCATEGORY_DELETED, subcategory);
  } catch (error) {
    logger.error('deleteSubcategory controller failed', { error: error.message });
    return next(error);
  }
};

export default {
  createSubcategory,
  getAllSubcategories,
  getSubcategoryById,
  updateSubcategory,
  deleteSubcategory,
};

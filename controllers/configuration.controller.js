import configurationService from '../services/configuration.service.js';
import { successResponse } from '../utils/response.util.js';
import { CONFIGURATION_MESSAGES } from '../constants/configuration.constants.js';
import { HTTP_STATUS } from '../constants/error.constants.js';
import logger from '../config/logger.js';

export const listConfigurations = async (req, res, next) => {
  try {
    const data = await configurationService.listConfigurations({
      category: req.query.category,
      revealSecrets: req.query.reveal_secrets === true || req.query.reveal_secrets === 'true',
    });
    return successResponse(res, HTTP_STATUS.OK, CONFIGURATION_MESSAGES.LIST_FETCHED, data);
  } catch (error) {
    logger.error('listConfigurations failed', { error: error.message });
    return next(error);
  }
};

export const getConfiguration = async (req, res, next) => {
  try {
    const item = await configurationService.getConfiguration(req.params.key, {
      revealSecrets: req.query.reveal_secrets === true || req.query.reveal_secrets === 'true',
    });
    return successResponse(res, HTTP_STATUS.OK, CONFIGURATION_MESSAGES.ITEM_FETCHED, { item });
  } catch (error) {
    logger.error('getConfiguration failed', { error: error.message });
    return next(error);
  }
};

export const updateConfiguration = async (req, res, next) => {
  try {
    const item = await configurationService.updateConfiguration(
      req.params.key,
      req.body.value,
      req.user?.user_id,
    );
    return successResponse(res, HTTP_STATUS.OK, CONFIGURATION_MESSAGES.UPDATED, { item });
  } catch (error) {
    logger.error('updateConfiguration failed', { error: error.message });
    return next(error);
  }
};

export const batchUpdateConfigurations = async (req, res, next) => {
  try {
    const data = await configurationService.batchUpdateConfigurations(
      req.body.updates,
      req.user?.user_id,
    );
    return successResponse(res, HTTP_STATUS.OK, CONFIGURATION_MESSAGES.BATCH_UPDATED, data);
  } catch (error) {
    logger.error('batchUpdateConfigurations failed', { error: error.message });
    return next(error);
  }
};

export const syncFromEnv = async (req, res, next) => {
  try {
    const data = await configurationService.syncFromEnv({
      overwrite: Boolean(req.body?.overwrite),
      userId: req.user?.user_id,
    });
    return successResponse(res, HTTP_STATUS.OK, CONFIGURATION_MESSAGES.SYNCED, data);
  } catch (error) {
    logger.error('syncFromEnv failed', { error: error.message });
    return next(error);
  }
};

export default {
  listConfigurations,
  getConfiguration,
  updateConfiguration,
  batchUpdateConfigurations,
  syncFromEnv,
};

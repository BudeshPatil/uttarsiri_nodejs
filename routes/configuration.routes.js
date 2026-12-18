import express from 'express';
import configurationController from '../controllers/configuration.controller.js';
import { authenticateJWT, authorizeRole } from '../middlewares/auth.middleware.js';
import {
  validate,
  listConfigurationsSchema,
  configurationKeySchema,
  updateConfigurationSchema,
  batchUpdateConfigurationsSchema,
  syncConfigurationsSchema,
} from '../validators/configuration.validator.js';

const configurationRoutes = express.Router();
const adminOnly = [authenticateJWT, authorizeRole(['SUPER_ADMIN', 'ADMIN'])];

/**
 * @swagger
 * tags:
 *   name: Configurations
 *   description: Env-backed application configuration catalog
 */

configurationRoutes.get(
  '/',
  ...adminOnly,
  validate(listConfigurationsSchema),
  configurationController.listConfigurations,
);

configurationRoutes.post(
  '/sync-env',
  ...adminOnly,
  validate(syncConfigurationsSchema),
  configurationController.syncFromEnv,
);

configurationRoutes.put(
  '/batch',
  ...adminOnly,
  validate(batchUpdateConfigurationsSchema),
  configurationController.batchUpdateConfigurations,
);

configurationRoutes.get(
  '/:key',
  ...adminOnly,
  validate(configurationKeySchema),
  configurationController.getConfiguration,
);

configurationRoutes.put(
  '/:key',
  ...adminOnly,
  validate(updateConfigurationSchema),
  configurationController.updateConfiguration,
);

export default configurationRoutes;

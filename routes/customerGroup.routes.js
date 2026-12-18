import express from 'express';
import customerGroupController from '../controllers/customerGroup.controller.js';
import { authenticateJWT, authorizeRole } from '../middlewares/auth.middleware.js';
import {
  validate,
  createCustomerGroupSchema,
  updateCustomerGroupSchema,
  customerGroupIdSchema,
} from '../validators/customerGroup.validator.js';

const customerGroupRoutes = express.Router();

const adminRoles = ['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER'];

/**
 * @swagger
 * tags:
 *   name: Customer Groups
 *   description: Segment storefront customers (retail, wholesale, VIP, etc.)
 */

customerGroupRoutes.post(
  '/',
  authenticateJWT,
  authorizeRole(adminRoles),
  validate(createCustomerGroupSchema),
  customerGroupController.createCustomerGroup,
);

customerGroupRoutes.get(
  '/',
  authenticateJWT,
  authorizeRole(adminRoles),
  customerGroupController.getAllCustomerGroups,
);

customerGroupRoutes.get(
  '/:id',
  authenticateJWT,
  authorizeRole(adminRoles),
  validate(customerGroupIdSchema),
  customerGroupController.getCustomerGroupById,
);

customerGroupRoutes.put(
  '/:id',
  authenticateJWT,
  authorizeRole(adminRoles),
  validate(updateCustomerGroupSchema),
  customerGroupController.updateCustomerGroup,
);

customerGroupRoutes.delete(
  '/:id',
  authenticateJWT,
  authorizeRole(['SUPER_ADMIN', 'ADMIN']),
  validate(customerGroupIdSchema),
  customerGroupController.deleteCustomerGroup,
);

export default customerGroupRoutes;

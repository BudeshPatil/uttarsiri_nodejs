import express from 'express';
import customerController from '../controllers/customer.controller.js';
import { authenticateJWT, authorizeRole } from '../middlewares/auth.middleware.js';
import {
  validate,
  createCustomerSchema,
  updateCustomerSchema,
  customerIdSchema,
} from '../validators/customer.validator.js';

const customerRoutes = express.Router();

const adminRoles = ['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER'];

/**
 * @swagger
 * tags:
 *   name: Customers
 *   description: Storefront customers (separate from admin users)
 */

customerRoutes.post(
  '/',
  authenticateJWT,
  authorizeRole(adminRoles),
  validate(createCustomerSchema),
  customerController.createCustomer,
);

customerRoutes.get(
  '/',
  authenticateJWT,
  authorizeRole(adminRoles),
  customerController.getAllCustomers,
);

customerRoutes.get(
  '/:id',
  authenticateJWT,
  authorizeRole(adminRoles),
  validate(customerIdSchema),
  customerController.getCustomerById,
);

customerRoutes.put(
  '/:id',
  authenticateJWT,
  authorizeRole(adminRoles),
  validate(updateCustomerSchema),
  customerController.updateCustomer,
);

customerRoutes.delete(
  '/:id',
  authenticateJWT,
  authorizeRole(['SUPER_ADMIN', 'ADMIN']),
  validate(customerIdSchema),
  customerController.deleteCustomer,
);

export default customerRoutes;

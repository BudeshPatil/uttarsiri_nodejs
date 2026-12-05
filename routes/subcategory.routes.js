import express from 'express';
import subcategoryController from '../controllers/subcategory.controller.js';
import { authenticateJWT, authorizeRole } from '../middlewares/auth.middleware.js';
import {
  validate,
  createSubcategorySchema,
  updateSubcategorySchema,
  subcategoryIdSchema,
} from '../validators/subcategory.validator.js';

const subcategoryRoutes = express.Router();

/**
 * @swagger
 * tags:
 *   name: Subcategories
 *   description: Manage grocery subcategories under a root category
 */

/**
 * @swagger
 * /api/subcategories:
 *   post:
 *     tags: [Subcategories]
 *     summary: Create a subcategory (requires parent_category_id)
 *     security: [{ bearerAuth: [] }]
 *   get:
 *     tags: [Subcategories]
 *     summary: List subcategories
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: parent_category_id
 *         schema: { type: string, format: uuid }
 *         description: Filter by parent root category
 */
subcategoryRoutes.post(
  '/',
  authenticateJWT,
  authorizeRole(['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER']),
  validate(createSubcategorySchema),
  subcategoryController.createSubcategory,
);
subcategoryRoutes.get(
  '/',
  authenticateJWT,
  authorizeRole(['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER']),
  subcategoryController.getAllSubcategories,
);

/**
 * @swagger
 * /api/subcategories/{id}:
 *   get:
 *     tags: [Subcategories]
 *     summary: Get subcategory by id
 *     security: [{ bearerAuth: [] }]
 *   put:
 *     tags: [Subcategories]
 *     summary: Update subcategory
 *     security: [{ bearerAuth: [] }]
 *   delete:
 *     tags: [Subcategories]
 *     summary: Delete subcategory
 *     security: [{ bearerAuth: [] }]
 */
subcategoryRoutes.get(
  '/:id',
  authenticateJWT,
  authorizeRole(['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER']),
  validate(subcategoryIdSchema),
  subcategoryController.getSubcategoryById,
);
subcategoryRoutes.put(
  '/:id',
  authenticateJWT,
  authorizeRole(['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER']),
  validate(updateSubcategorySchema),
  subcategoryController.updateSubcategory,
);
subcategoryRoutes.delete(
  '/:id',
  authenticateJWT,
  authorizeRole(['SUPER_ADMIN', 'ADMIN']),
  validate(subcategoryIdSchema),
  subcategoryController.deleteSubcategory,
);

export default subcategoryRoutes;

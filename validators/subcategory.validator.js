import { z } from 'zod';
import { validate } from './auth.validator.js';

export { validate };

const subcategoryBody = z
  .object({
    parent_category_id: z.string().uuid('Parent category is required'),
    category_slug: z.string().min(2).optional(),
    name_en: z.string().min(2, 'English name is required'),
    name_kn: z.string().optional(),
    name_hi: z.string().optional(),
    description_en: z.string().optional(),
    description_kn: z.string().optional(),
    description_hi: z.string().optional(),
    image: z.string().optional(),
    gallery_images: z.array(z.string()).optional(),
    display_order: z.number().int().optional(),
    status: z.enum(['active', 'inactive']).optional(),
  })
  .strict();

export const createSubcategorySchema = z.object({
  body: subcategoryBody,
});

export const updateSubcategorySchema = z.object({
  params: z.object({ id: z.string().uuid('Valid subcategory id is required') }),
  body: subcategoryBody
    .partial()
    .extend({
      parent_category_id: z.string().uuid('Parent category is required').optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field is required',
    }),
});

export const subcategoryIdSchema = z.object({
  params: z.object({ id: z.string().uuid('Valid subcategory id is required') }),
});

export default {
  validate,
  createSubcategorySchema,
  updateSubcategorySchema,
  subcategoryIdSchema,
};

import { z } from 'zod';
import { validate } from './auth.validator.js';

export { validate };

export const createCustomerGroupSchema = z.object({
  body: z.object({
    group_name: z.string().min(2, 'Group name is required'),
    group_code: z
      .string()
      .min(2, 'Group code is required')
      .regex(/^[A-Za-z0-9_-]+$/, 'Group code must be alphanumeric'),
    description: z.string().optional(),
    discount_percent: z.number().min(0).max(100).optional(),
    status: z.enum(['active', 'inactive']).optional(),
    display_order: z.number().int().optional(),
  }),
});

export const updateCustomerGroupSchema = z.object({
  params: z.object({ id: z.string().uuid('Valid group id is required') }),
  body: createCustomerGroupSchema.shape.body.partial(),
});

export const customerGroupIdSchema = z.object({
  params: z.object({ id: z.string().uuid('Valid group id is required') }),
});

export default {
  validate,
  createCustomerGroupSchema,
  updateCustomerGroupSchema,
  customerGroupIdSchema,
};

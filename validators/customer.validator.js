import { z } from 'zod';
import { validate } from './auth.validator.js';

export { validate };

const phoneSchema = z.string().min(10, 'Phone is required');

export const createCustomerSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name is required'),
    email: z.string().email('Valid email is required'),
    phone: phoneSchema,
    password: z.string().min(8, 'Password must be at least 8 characters'),
    customer_group_id: z.string().uuid().nullable().optional(),
    preferred_language: z.enum(['en', 'kn', 'hi']).optional(),
    city: z.string().optional(),
    notes: z.string().optional(),
    status: z.enum(['active', 'blocked', 'inactive']).optional(),
  }),
});

export const updateCustomerSchema = z.object({
  params: z.object({ id: z.string().uuid('Valid customer id is required') }),
  body: z.object({
    name: z.string().min(2).optional(),
    email: z.string().email().optional(),
    phone: phoneSchema.optional(),
    password: z.string().min(8).optional(),
    customer_group_id: z.string().uuid().nullable().optional(),
    preferred_language: z.enum(['en', 'kn', 'hi']).optional(),
    city: z.string().nullable().optional(),
    notes: z.string().optional(),
    status: z.enum(['active', 'blocked', 'inactive']).optional(),
    profile_image: z.string().nullable().optional(),
  }),
});

export const customerIdSchema = z.object({
  params: z.object({ id: z.string().uuid('Valid customer id is required') }),
});

export default {
  validate,
  createCustomerSchema,
  updateCustomerSchema,
  customerIdSchema,
};

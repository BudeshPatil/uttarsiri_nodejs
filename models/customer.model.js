import mongoose from 'mongoose';
import { generateId } from '../utils/uuid.util.js';
import { CUSTOMER_STATUS } from '../constants/customer.constants.js';

/**
 * Storefront shoppers live in `customers`.
 * Admin / staff / vendor portal accounts stay in `users` with RBAC roles.
 */
const customerSchema = new mongoose.Schema(
  {
    customer_id: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: null },
    password: { type: String, default: null },
    customer_group_id: { type: String, default: null },
    status: { type: String, default: CUSTOMER_STATUS.ACTIVE },
    profile_image: { type: String, default: null },
    preferred_language: { type: String, default: 'en' },
    city: { type: String, default: null },
    notes: { type: String, default: '' },
    last_login: { type: String, default: null },
    created_at: { type: String },
    updated_at: { type: String },
    created_by: { type: String, default: null },
    updated_by: { type: String, default: null },
    is_deleted: { type: Boolean, default: false },
    refresh_token: { type: String, default: null },
    reset_token: { type: String, default: null },
    reset_token_expiry: { type: String, default: null },
  },
  {
    versionKey: false,
    collection: 'customers',
  },
);

customerSchema.index({ email: 1 });
customerSchema.index({ phone: 1 });
customerSchema.index({ customer_group_id: 1 });
customerSchema.index({ status: 1 });
customerSchema.index({ is_deleted: 1 });
customerSchema.index({ created_at: -1 });

export const buildCustomer = (data, createdBy = null) => {
  const now = new Date().toISOString();
  return {
    customer_id: data.customer_id || generateId(),
    name: data.name,
    email: data.email?.toLowerCase(),
    phone: data.phone || null,
    password: data.password || null,
    customer_group_id: data.customer_group_id || null,
    status: data.status || CUSTOMER_STATUS.ACTIVE,
    profile_image: data.profile_image || null,
    preferred_language: ['en', 'kn', 'hi'].includes(data.preferred_language)
      ? data.preferred_language
      : 'en',
    city: data.city || null,
    notes: data.notes || '',
    last_login: data.last_login || null,
    created_at: data.created_at || now,
    updated_at: data.updated_at || now,
    created_by: createdBy || data.created_by || null,
    updated_by: data.updated_by || null,
    is_deleted: data.is_deleted ?? false,
    refresh_token: data.refresh_token || null,
    reset_token: data.reset_token || null,
    reset_token_expiry: data.reset_token_expiry || null,
  };
};

export const sanitizeCustomer = (customer) => {
  if (!customer) return null;
  const { password, refresh_token, reset_token, reset_token_expiry, ...safe } = customer;
  return {
    ...safe,
    // Commerce modules still key carts/orders/addresses by user_id (= customer_id).
    user_id: customer.customer_id,
    actor_type: 'customer',
  };
};

const Customer = mongoose.models.Customer || mongoose.model('Customer', customerSchema);

export default Customer;

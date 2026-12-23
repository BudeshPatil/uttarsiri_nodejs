import mongoose from 'mongoose';
import { generateId } from '../utils/uuid.util.js';

const customerSocialAccountSchema = new mongoose.Schema(
  {
    social_account_id: { type: String, required: true, unique: true },
    customer_id: { type: String, required: true },
    provider: { type: String, required: true, enum: ['google', 'facebook'] },
    provider_user_id: { type: String, required: true },
    provider_email: { type: String, default: null },
    created_at: { type: String },
    updated_at: { type: String },
  },
  { versionKey: false, collection: 'customer_social_accounts' },
);

customerSocialAccountSchema.index({ provider: 1, provider_user_id: 1 }, { unique: true });
customerSocialAccountSchema.index({ customer_id: 1, provider: 1 }, { unique: true });
customerSocialAccountSchema.index({ provider_email: 1 });

export const buildCustomerSocialAccount = (data) => {
  const now = new Date().toISOString();
  return {
    social_account_id: data.social_account_id || generateId(),
    customer_id: data.customer_id,
    provider: data.provider,
    provider_user_id: String(data.provider_user_id),
    provider_email: data.provider_email ? String(data.provider_email).toLowerCase() : null,
    created_at: data.created_at || now,
    updated_at: data.updated_at || now,
  };
};

const CustomerSocialAccount =
  mongoose.models.CustomerSocialAccount ||
  mongoose.model('CustomerSocialAccount', customerSocialAccountSchema);

export default CustomerSocialAccount;

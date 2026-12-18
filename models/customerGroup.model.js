import mongoose from 'mongoose';
import { generateId } from '../utils/uuid.util.js';
import { CUSTOMER_GROUP_STATUS } from '../constants/customerGroup.constants.js';

const customerGroupSchema = new mongoose.Schema(
  {
    group_id: { type: String, required: true, unique: true },
    group_name: { type: String, required: true },
    group_code: { type: String, required: true },
    description: { type: String, default: '' },
    discount_percent: { type: Number, default: 0 },
    status: { type: String, default: CUSTOMER_GROUP_STATUS.ACTIVE },
    display_order: { type: Number, default: 0 },
    created_at: { type: String },
    updated_at: { type: String },
    created_by: { type: String, default: null },
    updated_by: { type: String, default: null },
    is_deleted: { type: Boolean, default: false },
  },
  {
    versionKey: false,
    collection: 'customer_groups',
  },
);

customerGroupSchema.index({ group_code: 1 }, { unique: true });
customerGroupSchema.index({ status: 1 });
customerGroupSchema.index({ is_deleted: 1 });
customerGroupSchema.index({ display_order: 1 });

export const buildCustomerGroup = (data, createdBy = null) => {
  const now = new Date().toISOString();
  return {
    group_id: data.group_id || generateId(),
    group_name: String(data.group_name || '').trim(),
    group_code: String(data.group_code || '').trim().toUpperCase(),
    description: data.description || '',
    discount_percent: Number.isFinite(Number(data.discount_percent))
      ? Math.max(0, Math.min(100, Number(data.discount_percent)))
      : 0,
    status: data.status || CUSTOMER_GROUP_STATUS.ACTIVE,
    display_order: Number.isFinite(Number(data.display_order)) ? Number(data.display_order) : 0,
    created_at: data.created_at || now,
    updated_at: data.updated_at || now,
    created_by: createdBy || data.created_by || null,
    updated_by: data.updated_by || null,
    is_deleted: data.is_deleted ?? false,
  };
};

const CustomerGroup =
  mongoose.models.CustomerGroup || mongoose.model('CustomerGroup', customerGroupSchema);

export default CustomerGroup;

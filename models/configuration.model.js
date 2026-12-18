import mongoose from 'mongoose';
import { CONFIG_CATEGORIES, CONFIG_VALUE_TYPES } from '../constants/configuration.constants.js';

const configurationSchema = new mongoose.Schema(
  {
    config_key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    label: { type: String, default: '' },
    category: {
      type: String,
      enum: Object.values(CONFIG_CATEGORIES),
      default: CONFIG_CATEGORIES.APP,
    },
    description: { type: String, default: '' },
    value_type: {
      type: String,
      enum: Object.values(CONFIG_VALUE_TYPES),
      default: CONFIG_VALUE_TYPES.STRING,
    },
    is_secret: { type: Boolean, default: false },
    env_locked: { type: Boolean, default: false },
    source: { type: String, default: 'db' }, // db | env | default
    updated_at: { type: String },
    updated_by: { type: String, default: null },
  },
  {
    versionKey: false,
    collection: 'configurations',
  },
);

configurationSchema.index({ category: 1 });
configurationSchema.index({ updated_at: -1 });

export const buildConfiguration = (data = {}, updatedBy = null) => {
  const now = new Date().toISOString();
  return {
    config_key: data.config_key,
    value: data.value ?? null,
    label: data.label || data.config_key,
    category: data.category || CONFIG_CATEGORIES.APP,
    description: data.description || '',
    value_type: data.value_type || CONFIG_VALUE_TYPES.STRING,
    is_secret: Boolean(data.is_secret),
    env_locked: Boolean(data.env_locked),
    source: data.source || 'db',
    updated_at: data.updated_at || now,
    updated_by: updatedBy || data.updated_by || null,
  };
};

const Configuration =
  mongoose.models.Configuration || mongoose.model('Configuration', configurationSchema);

export default Configuration;

import configurationRepository from '../repositories/configuration.repository.js';
import {
  CONFIG_DEFINITIONS,
  CONFIG_KEY_MAP,
  CONFIGURATION_MESSAGES,
} from '../constants/configuration.constants.js';
import { AUDIT_ACTIONS } from '../constants/settings.constants.js';
import { createAuditLog } from './audit.service.js';
import AppError from '../utils/appError.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../constants/error.constants.js';
import logger from '../config/logger.js';

const MASK = '••••••••';

const coerceValue = (raw, valueType) => {
  if (raw === null || raw === undefined || raw === '') return raw === '' ? '' : null;

  switch (valueType) {
    case 'number': {
      const n = Number(raw);
      if (Number.isNaN(n)) {
        throw new AppError('Value must be a number', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
      }
      return n;
    }
    case 'boolean': {
      if (typeof raw === 'boolean') return raw;
      const normalized = String(raw).trim().toLowerCase();
      if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
      if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
      throw new AppError('Value must be a boolean', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }
    case 'json': {
      if (typeof raw === 'object') return raw;
      try {
        return JSON.parse(String(raw));
      } catch {
        throw new AppError('Value must be valid JSON', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
      }
    }
    default:
      return String(raw);
  }
};

const readEnvRaw = (key) => {
  if (Object.prototype.hasOwnProperty.call(process.env, key) && process.env[key] !== '') {
    return process.env[key];
  }
  return undefined;
};

const resolveEffectiveValue = (definition, stored) => {
  if (definition.env_locked) {
    const envValue = readEnvRaw(definition.key);
    if (envValue !== undefined) return { value: envValue, source: 'env' };
    if (stored?.value !== null && stored?.value !== undefined && stored?.value !== '') {
      return { value: stored.value, source: 'db' };
    }
    return { value: definition.default_value ?? null, source: 'default' };
  }

  if (stored && stored.value !== null && stored.value !== undefined && stored.value !== '') {
    return { value: stored.value, source: stored.source || 'db' };
  }

  const envValue = readEnvRaw(definition.key);
  if (envValue !== undefined) return { value: envValue, source: 'env' };

  return { value: definition.default_value ?? null, source: 'default' };
};

const maskIfNeeded = (definition, value, { revealSecrets = false } = {}) => {
  if (!definition.is_secret || revealSecrets) return value;
  if (value === null || value === undefined || value === '') return value;
  return MASK;
};

const serializeRow = (definition, stored, options = {}) => {
  const resolved = resolveEffectiveValue(definition, stored);
  return {
    config_key: definition.key,
    label: definition.label,
    category: definition.category,
    description: definition.description,
    value_type: definition.value_type,
    is_secret: Boolean(definition.is_secret),
    env_locked: Boolean(definition.env_locked),
    editable: !definition.env_locked,
    source: resolved.source,
    value: maskIfNeeded(definition, resolved.value, options),
    has_value: resolved.value !== null && resolved.value !== undefined && resolved.value !== '',
    updated_at: stored?.updated_at || null,
    updated_by: stored?.updated_by || null,
  };
};

export const listConfigurations = async ({ category, revealSecrets = false } = {}) => {
  const storedRows = await configurationRepository.listAll();
  const byKey = Object.fromEntries(storedRows.map((row) => [row.config_key, row]));

  let definitions = CONFIG_DEFINITIONS;
  if (category) {
    definitions = definitions.filter((item) => item.category === category);
  }

  const items = definitions.map((definition) =>
    serializeRow(definition, byKey[definition.key], { revealSecrets }),
  );

  const categories = [...new Set(CONFIG_DEFINITIONS.map((item) => item.category))];

  return { items, categories, total: items.length };
};

export const getConfiguration = async (configKey, { revealSecrets = false } = {}) => {
  const definition = CONFIG_KEY_MAP[configKey];
  if (!definition) {
    throw new AppError(CONFIGURATION_MESSAGES.INVALID_KEY, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }
  const stored = await configurationRepository.getByKey(configKey);
  return serializeRow(definition, stored, { revealSecrets });
};

/**
 * Runtime helper: DB value → env → default.
 * Prefer this over reading process.env directly for non-boot keys.
 */
export const getConfigValue = async (configKey, fallback) => {
  const definition = CONFIG_KEY_MAP[configKey];
  if (!definition) {
    const envValue = readEnvRaw(configKey);
    return envValue !== undefined ? envValue : fallback;
  }

  const stored = definition.env_locked ? null : await configurationRepository.getByKey(configKey);
  const resolved = resolveEffectiveValue(definition, stored);
  if (resolved.value === null || resolved.value === undefined || resolved.value === '') {
    return fallback !== undefined ? fallback : resolved.value;
  }

  try {
    return coerceValue(resolved.value, definition.value_type);
  } catch {
    return resolved.value;
  }
};

export const updateConfiguration = async (configKey, rawValue, userId = null) => {
  const definition = CONFIG_KEY_MAP[configKey];
  if (!definition) {
    throw new AppError(CONFIGURATION_MESSAGES.INVALID_KEY, HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }
  if (definition.env_locked) {
    throw new AppError(CONFIGURATION_MESSAGES.LOCKED, HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }

  const value = coerceValue(rawValue, definition.value_type);
  const existing = await configurationRepository.getByKey(configKey);

  if (!existing) {
    await configurationRepository.upsert(
      configKey,
      {
        config_key: configKey,
        value,
        label: definition.label,
        category: definition.category,
        description: definition.description,
        value_type: definition.value_type,
        is_secret: definition.is_secret,
        env_locked: false,
        source: 'db',
      },
      userId,
    );
  } else {
    await configurationRepository.updateValue(configKey, value, userId);
  }

  await createAuditLog({
    userId,
    action: AUDIT_ACTIONS.SETTINGS_UPDATE,
    module: 'CONFIGURATIONS',
    oldData: { [configKey]: existing?.value ?? null },
    newData: { [configKey]: definition.is_secret ? MASK : value },
  });

  return getConfiguration(configKey);
};

export const batchUpdateConfigurations = async (updates = {}, userId = null) => {
  const entries = Object.entries(updates || {});
  if (!entries.length) {
    throw new AppError('No configuration updates provided', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }

  const results = [];
  for (const [key, value] of entries) {
    // Skip unchanged secret placeholders accidentally re-submitted
    if (value === MASK) continue;
    const row = await updateConfiguration(key, value, userId);
    results.push(row);
  }

  if (!results.length) {
    throw new AppError('No editable configuration values to update', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }

  return { items: results, updated: results.length };
};

/**
 * Upsert catalog rows from process.env / defaults without overwriting existing DB values
 * (unless `overwrite` is true).
 */
export const syncFromEnv = async ({ overwrite = false, userId = null } = {}) => {
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const definition of CONFIG_DEFINITIONS) {
    const existing = await configurationRepository.getByKey(definition.key);
    const envValue = readEnvRaw(definition.key);
    let nextValue = definition.default_value ?? null;
    if (envValue !== undefined) {
      try {
        nextValue = coerceValue(envValue, definition.value_type);
      } catch {
        nextValue = envValue;
      }
    }

    if (existing && !overwrite) {
      skipped += 1;
      continue;
    }

    await configurationRepository.upsert(
      definition.key,
      {
        config_key: definition.key,
        value: nextValue,
        label: definition.label,
        category: definition.category,
        description: definition.description,
        value_type: definition.value_type,
        is_secret: definition.is_secret,
        env_locked: definition.env_locked,
        source: envValue !== undefined ? 'env' : 'default',
      },
      userId,
    );

    if (existing) updated += 1;
    else created += 1;
  }

  logger.info('Configurations synced from environment', { created, updated, skipped, overwrite });

  return {
    created,
    updated,
    skipped,
    overwrite: Boolean(overwrite),
    ...(await listConfigurations()),
  };
};

export default {
  listConfigurations,
  getConfiguration,
  getConfigValue,
  updateConfiguration,
  batchUpdateConfigurations,
  syncFromEnv,
};

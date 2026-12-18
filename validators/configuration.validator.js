import { z } from 'zod';
import { validate } from './auth.validator.js';
import { CONFIG_CATEGORIES } from '../constants/configuration.constants.js';

export const listConfigurationsSchema = z.object({
  query: z.object({
    category: z.nativeEnum(CONFIG_CATEGORIES).optional(),
    reveal_secrets: z
      .preprocess((value) => {
        if (value === undefined || value === null || value === '') return undefined;
        return String(value).toLowerCase() === 'true' || value === '1';
      }, z.boolean().optional()),
  }),
});

export const configurationKeySchema = z.object({
  params: z.object({
    key: z.string().min(1, 'Configuration key is required'),
  }),
});

export const updateConfigurationSchema = z.object({
  params: z.object({
    key: z.string().min(1),
  }),
  body: z.object({
    value: z.any(),
  }),
});

export const batchUpdateConfigurationsSchema = z.object({
  body: z.object({
    updates: z.record(z.any()),
  }),
});

export const syncConfigurationsSchema = z.object({
  body: z
    .object({
      overwrite: z.boolean().optional(),
    })
    .default({}),
});

export { validate };
export default {
  validate,
  listConfigurationsSchema,
  configurationKeySchema,
  updateConfigurationSchema,
  batchUpdateConfigurationsSchema,
  syncConfigurationsSchema,
};

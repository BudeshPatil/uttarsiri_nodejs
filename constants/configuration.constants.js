/**
 * Catalog of application configuration keys.
 * - env_locked: boot-critical; shown from process.env, not editable in DB
 * - is_secret: masked in API responses unless explicitly revealed
 * - editable: stored in `configurations` collection; DB value overrides env when reading
 */

export const CONFIG_CATEGORIES = {
  SERVER: 'server',
  DATABASE: 'database',
  JWT: 'jwt',
  SMTP: 'smtp',
  APP: 'app',
  RATE_LIMIT: 'rate_limit',
  SECURITY: 'security',
  PAYMENTS: 'payments',
  DASHBOARD: 'dashboard',
};

export const CONFIG_VALUE_TYPES = {
  STRING: 'string',
  NUMBER: 'number',
  BOOLEAN: 'boolean',
  URL: 'url',
  JSON: 'json',
};

/** @type {Array<{
 *  key: string,
 *  label: string,
 *  category: string,
 *  description: string,
 *  value_type: string,
 *  is_secret?: boolean,
 *  env_locked?: boolean,
 *  default_value?: string|number|boolean|null,
 * }>} */
export const CONFIG_DEFINITIONS = [
  // —— Server ——
  {
    key: 'PORT',
    label: 'API Port',
    category: CONFIG_CATEGORIES.SERVER,
    description: 'HTTP port for the Node API process',
    value_type: CONFIG_VALUE_TYPES.NUMBER,
    env_locked: true,
    default_value: 5004,
  },
  {
    key: 'NODE_ENV',
    label: 'Node Environment',
    category: CONFIG_CATEGORIES.SERVER,
    description: 'development | staging | production',
    value_type: CONFIG_VALUE_TYPES.STRING,
    env_locked: true,
    default_value: 'development',
  },
  {
    key: 'LOG_LEVEL',
    label: 'Log Level',
    category: CONFIG_CATEGORIES.SERVER,
    description: 'Winston log level (error, warn, info, debug)',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: 'info',
  },

  // —— Database ——
  {
    key: 'MONGODB_URI',
    label: 'MongoDB URI',
    category: CONFIG_CATEGORIES.DATABASE,
    description: 'Primary MongoDB connection string (required at boot)',
    value_type: CONFIG_VALUE_TYPES.STRING,
    is_secret: true,
    env_locked: true,
  },

  // —— JWT ——
  {
    key: 'JWT_ACCESS_SECRET',
    label: 'JWT Access Secret',
    category: CONFIG_CATEGORIES.JWT,
    description: 'Signing secret for access tokens',
    value_type: CONFIG_VALUE_TYPES.STRING,
    is_secret: true,
    env_locked: true,
  },
  {
    key: 'JWT_REFRESH_SECRET',
    label: 'JWT Refresh Secret',
    category: CONFIG_CATEGORIES.JWT,
    description: 'Signing secret for refresh tokens',
    value_type: CONFIG_VALUE_TYPES.STRING,
    is_secret: true,
    env_locked: true,
  },
  {
    key: 'JWT_ACCESS_EXPIRY',
    label: 'JWT Access Expiry',
    category: CONFIG_CATEGORIES.JWT,
    description: 'Access token lifetime (e.g. 30m, 60m)',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: '60m',
  },
  {
    key: 'JWT_REFRESH_EXPIRY',
    label: 'JWT Refresh Expiry',
    category: CONFIG_CATEGORIES.JWT,
    description: 'Refresh token lifetime (e.g. 7d)',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: '7d',
  },
  {
    key: 'JWT_RESET_EXPIRY',
    label: 'JWT Reset Expiry',
    category: CONFIG_CATEGORIES.JWT,
    description: 'Password-reset token lifetime',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: '1h',
  },

  // —— SMTP ——
  {
    key: 'SMTP_HOST',
    label: 'SMTP Host',
    category: CONFIG_CATEGORIES.SMTP,
    description: 'Mail server hostname',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: 'smtp.gmail.com',
  },
  {
    key: 'SMTP_PORT',
    label: 'SMTP Port',
    category: CONFIG_CATEGORIES.SMTP,
    description: 'Mail server port (usually 587 or 465)',
    value_type: CONFIG_VALUE_TYPES.NUMBER,
    default_value: 587,
  },
  {
    key: 'SMTP_USER',
    label: 'SMTP User',
    category: CONFIG_CATEGORIES.SMTP,
    description: 'SMTP login username / email',
    value_type: CONFIG_VALUE_TYPES.STRING,
  },
  {
    key: 'SMTP_PASS',
    label: 'SMTP Password',
    category: CONFIG_CATEGORIES.SMTP,
    description: 'SMTP password or app password',
    value_type: CONFIG_VALUE_TYPES.STRING,
    is_secret: true,
  },
  {
    key: 'SMTP_FROM',
    label: 'SMTP From Email',
    category: CONFIG_CATEGORIES.SMTP,
    description: 'Default From address for transactional mail',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: 'noreply@uttarsiri.com',
  },
  {
    key: 'SMTP_FROM_NAME',
    label: 'SMTP From Name',
    category: CONFIG_CATEGORIES.SMTP,
    description: 'Display name for outbound email',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: 'Uttar Siri',
  },

  // —— App / URLs ——
  {
    key: 'FRONTEND_URL',
    label: 'Frontend URL',
    category: CONFIG_CATEGORIES.APP,
    description: 'Customer storefront base URL',
    value_type: CONFIG_VALUE_TYPES.URL,
    default_value: 'http://localhost:5104',
  },
  {
    key: 'PUBLIC_SITE_URL',
    label: 'Public Site URL',
    category: CONFIG_CATEGORIES.APP,
    description: 'Canonical public site URL (emails, SEO, absolute links)',
    value_type: CONFIG_VALUE_TYPES.URL,
    default_value: 'https://uttarsiri.com',
  },
  {
    key: 'CORS_ORIGIN',
    label: 'CORS Origins',
    category: CONFIG_CATEGORIES.APP,
    description: 'Comma-separated allowed origins for the API',
    value_type: CONFIG_VALUE_TYPES.STRING,
  },
  {
    key: 'EMAIL_LOGO_URL',
    label: 'Email Logo URL',
    category: CONFIG_CATEGORIES.APP,
    description: 'Absolute logo URL used in email templates',
    value_type: CONFIG_VALUE_TYPES.URL,
  },
  {
    key: 'UPLOAD_DIR',
    label: 'Upload Directory',
    category: CONFIG_CATEGORIES.APP,
    description: 'Filesystem path for uploaded media',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: './public/uploads',
  },
  {
    key: 'PUBLIC_DIR',
    label: 'Public Directory',
    category: CONFIG_CATEGORIES.APP,
    description: 'Filesystem path for public static assets',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: './public',
  },

  // —— Rate limiting ——
  {
    key: 'RATE_LIMIT_WINDOW_MS',
    label: 'Rate Limit Window (ms)',
    category: CONFIG_CATEGORIES.RATE_LIMIT,
    description: 'Sliding window duration for general API rate limits',
    value_type: CONFIG_VALUE_TYPES.NUMBER,
    default_value: 900000,
  },
  {
    key: 'RATE_LIMIT_MAX',
    label: 'Rate Limit Max',
    category: CONFIG_CATEGORIES.RATE_LIMIT,
    description: 'Max requests per window (general)',
    value_type: CONFIG_VALUE_TYPES.NUMBER,
    default_value: 100,
  },
  {
    key: 'AUTH_RATE_LIMIT_MAX',
    label: 'Auth Rate Limit Max',
    category: CONFIG_CATEGORIES.RATE_LIMIT,
    description: 'Max auth attempts per window',
    value_type: CONFIG_VALUE_TYPES.NUMBER,
    default_value: 10,
  },

  // —— Security ——
  {
    key: 'BCRYPT_SALT_ROUNDS',
    label: 'Bcrypt Salt Rounds',
    category: CONFIG_CATEGORIES.SECURITY,
    description: 'Password hashing cost factor',
    value_type: CONFIG_VALUE_TYPES.NUMBER,
    default_value: 12,
  },

  // —— Payments ——
  {
    key: 'RAZORPAY_KEY_ID',
    label: 'Razorpay Key ID',
    category: CONFIG_CATEGORIES.PAYMENTS,
    description: 'Razorpay public key id',
    value_type: CONFIG_VALUE_TYPES.STRING,
  },
  {
    key: 'RAZORPAY_KEY_SECRET',
    label: 'Razorpay Key Secret',
    category: CONFIG_CATEGORIES.PAYMENTS,
    description: 'Razorpay secret key',
    value_type: CONFIG_VALUE_TYPES.STRING,
    is_secret: true,
  },
  {
    key: 'RAZORPAY_WEBHOOK_SECRET',
    label: 'Razorpay Webhook Secret',
    category: CONFIG_CATEGORIES.PAYMENTS,
    description: 'Secret used to verify Razorpay webhooks',
    value_type: CONFIG_VALUE_TYPES.STRING,
    is_secret: true,
  },
  {
    key: 'RAZORPAY_CURRENCY',
    label: 'Payment Currency',
    category: CONFIG_CATEGORIES.PAYMENTS,
    description: 'Default checkout currency',
    value_type: CONFIG_VALUE_TYPES.STRING,
    default_value: 'INR',
  },
  {
    key: 'COD_ENABLED',
    label: 'Cash on Delivery',
    category: CONFIG_CATEGORIES.PAYMENTS,
    description: 'Enable COD checkout option',
    value_type: CONFIG_VALUE_TYPES.BOOLEAN,
    default_value: true,
  },

  // —— Dashboard (frontend Vite — informational; set in dashboard .env) ——
  {
    key: 'VITE_API_BASE_URL',
    label: 'Dashboard API Base URL',
    category: CONFIG_CATEGORIES.DASHBOARD,
    description: 'Vite client API base (dashboard .env only)',
    value_type: CONFIG_VALUE_TYPES.URL,
    env_locked: true,
    default_value: '/api',
  },
  {
    key: 'VITE_APP_NAME',
    label: 'Dashboard App Name',
    category: CONFIG_CATEGORIES.DASHBOARD,
    description: 'Display name for the admin shell',
    value_type: CONFIG_VALUE_TYPES.STRING,
    env_locked: true,
    default_value: 'Uttar Siri Dashboard',
  },
  {
    key: 'VITE_APP_ENV',
    label: 'Dashboard App Env',
    category: CONFIG_CATEGORIES.DASHBOARD,
    description: 'development | staging | production',
    value_type: CONFIG_VALUE_TYPES.STRING,
    env_locked: true,
    default_value: 'development',
  },
];

export const CONFIG_KEY_MAP = Object.fromEntries(
  CONFIG_DEFINITIONS.map((item) => [item.key, item]),
);

export const CONFIGURATION_MESSAGES = {
  LIST_FETCHED: 'Configurations fetched successfully',
  ITEM_FETCHED: 'Configuration fetched successfully',
  UPDATED: 'Configuration updated successfully',
  BATCH_UPDATED: 'Configurations updated successfully',
  SYNCED: 'Configurations synced from environment',
  NOT_FOUND: 'Configuration not found',
  LOCKED: 'This configuration is locked to process environment and cannot be edited here',
  INVALID_KEY: 'Unknown configuration key',
};

export const CONFIGURATION_PERMISSIONS = {
  READ: 'CONFIGURATIONS_READ',
  UPDATE: 'CONFIGURATIONS_UPDATE',
};

export default {
  CONFIG_CATEGORIES,
  CONFIG_VALUE_TYPES,
  CONFIG_DEFINITIONS,
  CONFIG_KEY_MAP,
  CONFIGURATION_MESSAGES,
  CONFIGURATION_PERMISSIONS,
};

import dotenv from 'dotenv';
import connectDB from '../config/database.js';
import logger from '../config/logger.js';
import permissionRepository from '../repositories/permission.repository.js';
import roleRepository from '../repositories/role.repository.js';
import userRepository from '../repositories/user.repository.js';
import customerRepository from '../repositories/customer.repository.js';
import customerGroupRepository from '../repositories/customerGroup.repository.js';
import categoryRepository from '../repositories/category.repository.js';
import productRepository from '../repositories/product.repository.js';
import couponRepository from '../repositories/coupon.repository.js';
import vendorRepository from '../repositories/vendor.repository.js';
import productService from '../services/product.service.js';
import { seedDefaultTranslations } from '../services/translation.service.js';
import { hashPassword } from '../utils/password.util.js';
import { CATEGORY_PERMISSIONS } from '../constants/category.constants.js';
import { PRODUCT_PERMISSIONS } from '../constants/product.constants.js';
import { INVENTORY_PERMISSIONS } from '../constants/inventory.constants.js';
import { CUSTOMER_PERMISSIONS } from '../constants/customer.constants.js';
import { CUSTOMER_GROUP_PERMISSIONS } from '../constants/customerGroup.constants.js';
import { PRODUCT_STATUS } from '../constants/product.constants.js';
import { CUSTOMER_STATUS } from '../constants/customer.constants.js';
import { VENDOR_STATUS } from '../constants/vendor.constants.js';
import {
  ROOT_CATEGORIES,
  SUBCATEGORIES,
  LEGACY_CATEGORY_ALIASES,
  SAMPLE_PRODUCTS,
  SAMPLE_COUPONS,
} from './seed-sample-catalog.js';

dotenv.config();

const COMMERCE_PERMISSIONS = [
  { code: CATEGORY_PERMISSIONS.CREATE, name: 'Create Categories', module: 'CATEGORIES' },
  { code: CATEGORY_PERMISSIONS.READ, name: 'Read Categories', module: 'CATEGORIES' },
  { code: CATEGORY_PERMISSIONS.UPDATE, name: 'Update Categories', module: 'CATEGORIES' },
  { code: CATEGORY_PERMISSIONS.DELETE, name: 'Delete Categories', module: 'CATEGORIES' },
  { code: PRODUCT_PERMISSIONS.CREATE, name: 'Create Products', module: 'PRODUCTS' },
  { code: PRODUCT_PERMISSIONS.READ, name: 'Read Products', module: 'PRODUCTS' },
  { code: PRODUCT_PERMISSIONS.UPDATE, name: 'Update Products', module: 'PRODUCTS' },
  { code: PRODUCT_PERMISSIONS.DELETE, name: 'Delete Products', module: 'PRODUCTS' },
  { code: INVENTORY_PERMISSIONS.READ, name: 'Read Inventory', module: 'INVENTORY' },
  { code: INVENTORY_PERMISSIONS.UPDATE, name: 'Update Inventory', module: 'INVENTORY' },
  { code: CUSTOMER_PERMISSIONS.CREATE, name: 'Create Customers', module: 'CUSTOMERS' },
  { code: CUSTOMER_PERMISSIONS.READ, name: 'Read Customers', module: 'CUSTOMERS' },
  { code: CUSTOMER_PERMISSIONS.UPDATE, name: 'Update Customers', module: 'CUSTOMERS' },
  { code: CUSTOMER_PERMISSIONS.DELETE, name: 'Delete Customers', module: 'CUSTOMERS' },
  { code: CUSTOMER_GROUP_PERMISSIONS.CREATE, name: 'Create Customer Groups', module: 'CUSTOMER_GROUPS' },
  { code: CUSTOMER_GROUP_PERMISSIONS.READ, name: 'Read Customer Groups', module: 'CUSTOMER_GROUPS' },
  { code: CUSTOMER_GROUP_PERMISSIONS.UPDATE, name: 'Update Customer Groups', module: 'CUSTOMER_GROUPS' },
  { code: CUSTOMER_GROUP_PERMISSIONS.DELETE, name: 'Delete Customer Groups', module: 'CUSTOMER_GROUPS' },
];

const SAMPLE_CUSTOMER_GROUPS = [
  {
    group_name: 'Retail',
    group_code: 'RETAIL',
    description: 'Default storefront shoppers',
    discount_percent: 0,
    display_order: 1,
  },
  {
    group_name: 'Wholesale',
    group_code: 'WHOLESALE',
    description: 'Bulk / kirana buyers with trade pricing',
    discount_percent: 5,
    display_order: 2,
  },
  {
    group_name: 'VIP',
    group_code: 'VIP',
    description: 'Loyalty and high-frequency customers',
    discount_percent: 8,
    display_order: 3,
  },
  {
    group_name: 'Institutional',
    group_code: 'INSTITUTIONAL',
    description: 'Hotels, hostels, offices and canteens',
    discount_percent: 10,
    display_order: 4,
  },
];

const ensureRole = async (role_code, role_name, description, permissions) => {
  let role = await roleRepository.getRoleByCode(role_code);
  if (!role) {
    role = await roleRepository.createRole({
      role_name,
      role_code,
      description,
      permissions,
      is_active: true,
    });
    logger.info(`${role_code} role created`);
  }
  return role;
};

const ensureUser = async ({ email, name, phone, password, role_id, preferred_language = 'en' }) => {
  let user = await userRepository.getUserByEmail(email);
  if (user) {
    logger.info('User already exists', { email });
    return user;
  }
  user = await userRepository.createUser({
    name,
    email,
    phone,
    password: await hashPassword(password),
    role_id,
    status: 'approved',
    preferred_language,
  });
  logger.info('User created', { email });
  return user;
};

const upsertCategory = async (category, adminUserId, slugToId) => {
  let existing = await categoryRepository.getCategoryBySlug(category.category_slug);
  if (!existing) {
    existing = await categoryRepository.createCategory(
      { ...category, status: 'active' },
      adminUserId,
    );
    logger.info('Category created', {
      slug: category.category_slug,
      parent: category.parent_category_id || null,
    });
  } else {
    await categoryRepository.updateCategory(existing.category_id, {
      name_en: category.name_en,
      name_kn: category.name_kn,
      name_hi: category.name_hi,
      description_en: category.description_en || '',
      display_order: category.display_order,
      parent_category_id: category.parent_category_id ?? null,
      status: 'active',
    });
  }
  const fresh = await categoryRepository.getCategoryBySlug(category.category_slug);
  if (fresh) slugToId.set(fresh.category_slug, fresh.category_id);
};

const seedCategories = async (adminUserId) => {
  logger.info('Seeding North Karnataka categories & subcategories…');
  const slugToId = new Map();

  for (const category of [...ROOT_CATEGORIES, ...LEGACY_CATEGORY_ALIASES]) {
    await upsertCategory({ ...category, parent_category_id: null }, adminUserId, slugToId);
  }

  for (const child of SUBCATEGORIES) {
    const parentId = slugToId.get(child.parent_slug);
    if (!parentId) {
      logger.warn('Skipping subcategory — parent missing', {
        slug: child.category_slug,
        parent_slug: child.parent_slug,
      });
      continue;
    }
    const { parent_slug, ...rest } = child;
    await upsertCategory(
      { ...rest, parent_category_id: parentId },
      adminUserId,
      slugToId,
    );
  }

  return slugToId;
};

/** Resolve subcategory + parent root (+ extras/legacy) so parent pages still list products. */
const resolveProductCategoryIds = (item, slugToId) => {
  const ids = new Set();
  const primary = slugToId.get(item.category_slug);
  if (primary) ids.add(primary);

  const sub = SUBCATEGORIES.find((c) => c.category_slug === item.category_slug);
  if (sub) {
    const parentId = slugToId.get(sub.parent_slug);
    if (parentId) ids.add(parentId);
  }

  for (const slug of item.extra_category_slugs || []) {
    const id = slugToId.get(slug);
    if (id) ids.add(id);
    const extraSub = SUBCATEGORIES.find((c) => c.category_slug === slug);
    if (extraSub) {
      const parentId = slugToId.get(extraSub.parent_slug);
      if (parentId) ids.add(parentId);
    }
  }

  // Legacy alias attachment for older homepage heuristics / links
  if (
    (item.category_slug === 'raw-grains-millets' || item.category_slug === 'grain-atta-ready') &&
    slugToId.get('traditional-grains-cereals')
  ) {
    ids.add(slugToId.get('traditional-grains-cereals'));
  }
  if (
    (item.category_slug === 'nk-ready-mixes' || item.category_slug === 'nk-specialty-ingredients') &&
    slugToId.get('north-karnataka-specials')
  ) {
    ids.add(slugToId.get('north-karnataka-specials'));
  }

  return [...ids];
};

const seedProducts = async (adminUserId, slugToId) => {
  logger.info('Seeding sample products with variants & stock…');
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const item of SAMPLE_PRODUCTS) {
    const categoryIds = resolveProductCategoryIds(item, slugToId);
    if (!categoryIds.length) {
      logger.warn('Skipping product — category missing', {
        sku: item.sku,
        category_slug: item.category_slug,
      });
      skipped += 1;
      continue;
    }

    const existing = await productRepository.getProductBySku(item.sku);
    if (existing) {
      await productRepository.updateProduct(existing.product_id, {
        category_ids: categoryIds,
        updated_by: adminUserId,
      });
      updated += 1;
      continue;
    }

    await productService.createProduct(
      {
        sku: item.sku,
        name_en: item.name_en,
        name_kn: item.name_kn || '',
        name_hi: item.name_hi || '',
        description_en: item.description_en || '',
        description_kn: item.description_kn || '',
        description_hi: item.description_hi || '',
        category_ids: categoryIds,
        brand: item.brand || 'Uttar Siri',
        origin: item.origin || 'North Karnataka',
        search_aliases: item.search_aliases || [],
        status: PRODUCT_STATUS.ACTIVE,
        is_featured: Boolean(item.is_featured),
        is_best_seller: Boolean(item.is_best_seller),
        variants: (item.variants || []).map((v) => ({
          sku: v.sku,
          weight: v.weight,
          unit: v.unit,
          selling_price: v.selling_price,
          original_price: v.original_price ?? v.selling_price,
          stock_quantity: v.stock_quantity ?? 0,
          minimum_order_quantity: 1,
          status: 'active',
          low_stock_threshold: v.stock_quantity != null && v.stock_quantity <= 10 ? 10 : 5,
        })),
      },
      adminUserId,
    );
    created += 1;
    logger.info('Product created', { sku: item.sku });
  }

  logger.info('Products seed summary', {
    created,
    updated,
    skipped,
    total: SAMPLE_PRODUCTS.length,
  });
};

const seedCoupons = async (adminUserId) => {
  logger.info('Seeding sample coupons…');
  const yearFromNow = new Date();
  yearFromNow.setFullYear(yearFromNow.getFullYear() + 1);

  for (const coupon of SAMPLE_COUPONS) {
    const existing = await couponRepository.getByCode(coupon.code);
    if (existing) {
      logger.info('Coupon already exists', { code: coupon.code });
      continue;
    }
    await couponRepository.createCoupon(
      {
        ...coupon,
        starts_at: new Date().toISOString(),
        expires_at: yearFromNow.toISOString(),
      },
      adminUserId,
    );
    logger.info('Coupon created', { code: coupon.code });
  }
};

const seedCustomerGroups = async (adminUserId) => {
  logger.info('Seeding customer groups…');
  const codeToId = new Map();
  for (const group of SAMPLE_CUSTOMER_GROUPS) {
    let existing = await customerGroupRepository.getGroupByCode(group.group_code);
    if (!existing) {
      existing = await customerGroupRepository.createGroup(group, adminUserId);
      logger.info('Customer group created', { code: group.group_code });
    } else {
      await customerGroupRepository.updateGroup(existing.group_id, {
        group_name: group.group_name,
        description: group.description,
        discount_percent: group.discount_percent,
        display_order: group.display_order,
        status: 'active',
        updated_by: adminUserId,
      });
      existing = await customerGroupRepository.getGroupByCode(group.group_code);
    }
    codeToId.set(group.group_code, existing.group_id);
  }
  return codeToId;
};

const ensureCustomer = async ({
  email,
  name,
  phone,
  password,
  customer_group_id,
  preferred_language = 'en',
  city = null,
  notes = '',
}) => {
  let customer = await customerRepository.getCustomerByEmail(email);
  if (customer) {
    logger.info('Customer already exists', { email });
    if (customer_group_id && customer.customer_group_id !== customer_group_id) {
      await customerRepository.updateCustomer(customer.customer_id, {
        customer_group_id,
      });
      customer = await customerRepository.getCustomerById(customer.customer_id);
    }
    return customer;
  }

  customer = await customerRepository.createCustomer({
    name,
    email,
    phone,
    password: await hashPassword(password),
    customer_group_id: customer_group_id || null,
    preferred_language,
    city,
    notes,
    status: CUSTOMER_STATUS.ACTIVE,
  });
  logger.info('Customer created', { email, group: customer_group_id });
  return customer;
};

/** Move legacy users that had CUSTOMER role into the customers collection. */
const migrateLegacyCustomerUsers = async (customerRoleId, groupCodeToId) => {
  if (!customerRoleId) return 0;

  const retailGroupId = groupCodeToId.get('RETAIL');
  const listed = await userRepository.listUsers({
    roleId: customerRoleId,
    limit: 200,
    skip: 0,
  });

  let migrated = 0;
  for (const user of listed.items || []) {
    if (user.is_deleted) continue;

    const existingCustomer =
      (await customerRepository.getCustomerByEmail(user.email)) ||
      (await customerRepository.getCustomerByPhoneFlexible(user.phone));

    if (!existingCustomer) {
      await customerRepository.createCustomer({
        customer_id: user.user_id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        password: user.password,
        customer_group_id: retailGroupId || null,
        preferred_language: user.preferred_language || 'en',
        status: CUSTOMER_STATUS.ACTIVE,
        profile_image: user.profile_image || null,
        last_login: user.last_login || null,
        refresh_token: user.refresh_token || null,
      });
      migrated += 1;
      logger.info('Migrated legacy customer user → customers', { email: user.email });
    }

    await userRepository.softDeleteUser(user.user_id, 'seed-migration');
  }

  return migrated;
};

const seedSampleCustomers = async (groupCodeToId) => {
  logger.info('Seeding sample customers…');
  const defaultPassword = process.env.SEED_CUSTOMER_PASSWORD || 'Customer@12345';

  const samples = [
    {
      email: process.env.SEED_CUSTOMER_EMAIL || 'customer@uttarsiri.com',
      name: 'Demo Customer',
      phone: process.env.SEED_CUSTOMER_PHONE || '9777777777',
      password: defaultPassword,
      group: 'RETAIL',
      city: 'Hubballi',
      preferred_language: 'en',
      notes: 'Primary demo storefront account',
    },
    {
      email: 'priya.hubballi@uttarsiri.com',
      name: 'Priya Desai',
      phone: '9876500001',
      password: defaultPassword,
      group: 'RETAIL',
      city: 'Hubballi',
      preferred_language: 'kn',
    },
    {
      email: 'ramesh.belagavi@uttarsiri.com',
      name: 'Ramesh Patil',
      phone: '9876500002',
      password: defaultPassword,
      group: 'WHOLESALE',
      city: 'Belagavi',
      preferred_language: 'kn',
      notes: 'Kirana wholesale buyer',
    },
    {
      email: 'anjali.dharwad@uttarsiri.com',
      name: 'Anjali Kulkarni',
      phone: '9876500003',
      password: defaultPassword,
      group: 'VIP',
      city: 'Dharwad',
      preferred_language: 'en',
    },
    {
      email: 'canteen.kalaburagi@uttarsiri.com',
      name: 'Kalaburagi Hostel Canteen',
      phone: '9876500004',
      password: defaultPassword,
      group: 'INSTITUTIONAL',
      city: 'Kalaburagi',
      preferred_language: 'hi',
      notes: 'Monthly institutional orders',
    },
  ];

  const created = [];
  for (const sample of samples) {
    const customer = await ensureCustomer({
      email: sample.email,
      name: sample.name,
      phone: sample.phone,
      password: sample.password,
      customer_group_id: groupCodeToId.get(sample.group) || null,
      preferred_language: sample.preferred_language,
      city: sample.city,
      notes: sample.notes || '',
    });
    created.push(customer.email);
  }
  return created;
};

const seedDemoVendor = async (adminUserId, vendorRoleId) => {
  const email = process.env.SEED_VENDOR_EMAIL || 'vendor@uttarsiri.com';
  const password = process.env.SEED_VENDOR_PASSWORD || 'Vendor@12345';

  const user = await ensureUser({
    email,
    name: 'Demo Vendor Owner',
    phone: process.env.SEED_VENDOR_PHONE || '9888888888',
    password,
    role_id: vendorRoleId,
  });

  let vendor = await vendorRepository.getByUserId(user.user_id);

  if (!vendor) {
    vendor = await vendorRepository.createVendor({
      user_id: user.user_id,
      business_name: 'North Karnataka Farm Co-op',
      owner_name: 'Demo Vendor Owner',
      mobile: user.phone,
      email: user.email,
      address: {
        line1: 'APMC Yard',
        city: 'Hubballi',
        state: 'Karnataka',
        pincode: '580020',
      },
      gstin: '29ABCDE1234F1Z5',
      status: VENDOR_STATUS.APPROVED,
      preferred_language: 'en',
      approved_at: new Date().toISOString(),
      approved_by: adminUserId,
    });
    logger.info('Demo vendor created & approved', { email });
  } else if (vendor.status !== VENDOR_STATUS.APPROVED) {
    await vendorRepository.updateVendor(vendor.vendor_id, {
      status: VENDOR_STATUS.APPROVED,
      approved_at: new Date().toISOString(),
      approved_by: adminUserId,
    });
    logger.info('Demo vendor approved', { email });
  } else {
    logger.info('Demo vendor already exists', { email });
  }

  return vendor;
};

const run = async () => {
  await connectDB();

  logger.info('Seeding commerce permissions…');
  const permissionCodes = [];
  for (const perm of COMMERCE_PERMISSIONS) {
    const existing = await permissionRepository.getPermissionByCode(perm.code);
    if (!existing) {
      await permissionRepository.createPermission(perm);
    }
    permissionCodes.push(perm.code);
  }

  logger.info('Ensuring roles…');
  let adminRole = await roleRepository.getRoleByCode('SUPER_ADMIN');
  if (!adminRole) {
    adminRole = await roleRepository.createRole({
      role_name: 'Super Admin',
      role_code: 'SUPER_ADMIN',
      description: 'Full platform access',
      permissions: permissionCodes,
      is_active: true,
    });
  } else {
    const merged = [...new Set([...(adminRole.permissions || []), ...permissionCodes])];
    adminRole = await roleRepository.updateRole(adminRole.role_id, { permissions: merged });
  }

  const contentPerms = permissionCodes.filter((code) => !code.endsWith('_DELETE'));
  await ensureRole(
    'ADMIN',
    'Admin',
    'Operations admin for catalogue, customers and orders',
    permissionCodes,
  );
  await ensureRole(
    'CONTENT_MANAGER',
    'Content Manager',
    'Catalogue and content management',
    contentPerms,
  );
  await ensureRole(
    'ORDER_MANAGER',
    'Order Manager',
    'Order and customer support access',
    [
      CUSTOMER_PERMISSIONS.READ,
      CUSTOMER_PERMISSIONS.UPDATE,
      CUSTOMER_GROUP_PERMISSIONS.READ,
      PRODUCT_PERMISSIONS.READ,
      INVENTORY_PERMISSIONS.READ,
    ],
  );
  // Kept for JWT/role_code compatibility only — shoppers live in `customers`, not `users`.
  const customerRole = await ensureRole(
    'CUSTOMER',
    'Customer',
    'Legacy marker — storefront accounts use customers collection',
    [],
  );
  const vendorRole = await ensureRole('VENDOR', 'Vendor', 'Grocery supplier portal access', []);

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@uttarsiri.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe@12345';
  const adminUser = await ensureUser({
    email: adminEmail,
    name: 'Uttar Siri Admin',
    phone: process.env.SEED_ADMIN_PHONE || '9999999999',
    password: adminPassword,
    role_id: adminRole.role_id,
  });

  const groupCodeToId = await seedCustomerGroups(adminUser.user_id);
  const migrated = await migrateLegacyCustomerUsers(customerRole?.role_id, groupCodeToId);
  const customerEmails = await seedSampleCustomers(groupCodeToId);

  const slugToId = await seedCategories(adminUser.user_id);
  await seedProducts(adminUser.user_id, slugToId);
  await seedCoupons(adminUser.user_id);
  await seedDemoVendor(adminUser.user_id, vendorRole.role_id);

  logger.info('Seeding default UI translations…');
  await seedDefaultTranslations();

  logger.info('Seed completed successfully', {
    admin: adminEmail,
    admin_roles: ['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER', 'ORDER_MANAGER', 'VENDOR'],
    customer_groups: SAMPLE_CUSTOMER_GROUPS.map((g) => g.group_code),
    customers: customerEmails,
    migrated_legacy_customers: migrated,
    vendor: process.env.SEED_VENDOR_EMAIL || 'vendor@uttarsiri.com',
    coupons: SAMPLE_COUPONS.map((c) => c.code),
    products: SAMPLE_PRODUCTS.length,
  });
  process.exit(0);
};

run().catch((error) => {
  logger.error('Seed failed', { message: error.message, stack: error.stack });
  process.exit(1);
});

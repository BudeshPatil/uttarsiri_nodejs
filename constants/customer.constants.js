export const CUSTOMER_STATUS = {
  ACTIVE: 'active',
  BLOCKED: 'blocked',
  INACTIVE: 'inactive',
};

export const CUSTOMER_MESSAGES = {
  CUSTOMER_CREATED: 'Customer created successfully',
  CUSTOMER_FETCHED: 'Customer fetched successfully',
  CUSTOMERS_FETCHED: 'Customers fetched successfully',
  CUSTOMER_UPDATED: 'Customer updated successfully',
  CUSTOMER_DELETED: 'Customer deleted successfully',
  CUSTOMER_NOT_FOUND: 'Customer not found',
  EMAIL_EXISTS: 'Customer email already exists',
  PHONE_EXISTS: 'Customer phone already exists',
  CUSTOMER_BLOCKED: 'Customer blocked successfully',
  CUSTOMER_UNBLOCKED: 'Customer unblocked successfully',
  INVALID_GROUP: 'Invalid customer group',
};

export const CUSTOMER_PERMISSIONS = {
  CREATE: 'CUSTOMERS_CREATE',
  READ: 'CUSTOMERS_READ',
  UPDATE: 'CUSTOMERS_UPDATE',
  DELETE: 'CUSTOMERS_DELETE',
};

export default {
  CUSTOMER_STATUS,
  CUSTOMER_MESSAGES,
  CUSTOMER_PERMISSIONS,
};

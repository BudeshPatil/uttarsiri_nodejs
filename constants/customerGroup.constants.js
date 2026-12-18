export const CUSTOMER_GROUP_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
};

export const CUSTOMER_GROUP_MESSAGES = {
  GROUP_CREATED: 'Customer group created successfully',
  GROUP_FETCHED: 'Customer group fetched successfully',
  GROUPS_FETCHED: 'Customer groups fetched successfully',
  GROUP_UPDATED: 'Customer group updated successfully',
  GROUP_DELETED: 'Customer group deleted successfully',
  GROUP_NOT_FOUND: 'Customer group not found',
  GROUP_CODE_EXISTS: 'Customer group code already exists',
  GROUP_IN_USE: 'Customer group is assigned to customers and cannot be deleted',
};

export const CUSTOMER_GROUP_PERMISSIONS = {
  CREATE: 'CUSTOMER_GROUPS_CREATE',
  READ: 'CUSTOMER_GROUPS_READ',
  UPDATE: 'CUSTOMER_GROUPS_UPDATE',
  DELETE: 'CUSTOMER_GROUPS_DELETE',
};

export default {
  CUSTOMER_GROUP_STATUS,
  CUSTOMER_GROUP_MESSAGES,
  CUSTOMER_GROUP_PERMISSIONS,
};

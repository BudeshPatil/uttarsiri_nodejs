export const CATEGORY_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
};

export const CATEGORY_MESSAGES = {
  CATEGORY_CREATED: 'Category created successfully',
  CATEGORY_FETCHED: 'Category fetched successfully',
  CATEGORIES_FETCHED: 'Categories fetched successfully',
  CATEGORY_UPDATED: 'Category updated successfully',
  CATEGORY_DELETED: 'Category deleted successfully',
  CATEGORY_NOT_FOUND: 'Category not found',
  CATEGORY_SLUG_EXISTS: 'Category slug already exists',
  PARENT_NOT_FOUND: 'Parent category not found',
  INVALID_PARENT: 'A category cannot be its own parent',
  PARENT_MUST_BE_ROOT: 'Parent must be a root category',
  SUBCATEGORY_CREATED: 'Subcategory created successfully',
  SUBCATEGORY_FETCHED: 'Subcategory fetched successfully',
  SUBCATEGORIES_FETCHED: 'Subcategories fetched successfully',
  SUBCATEGORY_UPDATED: 'Subcategory updated successfully',
  SUBCATEGORY_DELETED: 'Subcategory deleted successfully',
  SUBCATEGORY_NOT_FOUND: 'Subcategory not found',
  SUBCATEGORY_PARENT_REQUIRED: 'Parent category is required for a subcategory',
  NOT_A_SUBCATEGORY: 'This item is a root category, not a subcategory',
  NOT_A_ROOT_CATEGORY: 'This item is a subcategory, not a root category',
};

export const CATEGORY_PERMISSIONS = {
  CREATE: 'CATEGORIES_CREATE',
  READ: 'CATEGORIES_READ',
  UPDATE: 'CATEGORIES_UPDATE',
  DELETE: 'CATEGORIES_DELETE',
};

export default { CATEGORY_STATUS, CATEGORY_MESSAGES, CATEGORY_PERMISSIONS };

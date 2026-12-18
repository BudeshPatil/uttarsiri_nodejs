import userRepository from '../repositories/user.repository.js';
import customerRepository from '../repositories/customer.repository.js';
import { sanitizeUser } from '../models/user.model.js';
import { sanitizeCustomer } from '../models/customer.model.js';

/**
 * Resolve a cart/order subject id from either customers or admin users.
 * Commerce collections store the subject as `user_id` (= customer_id for shoppers).
 */
export const getAccountById = async (accountId) => {
  if (!accountId) return null;

  const customer = await customerRepository.getCustomerById(accountId);
  if (customer) {
    return {
      ...customer,
      user_id: customer.customer_id,
      actor_type: 'customer',
    };
  }

  const user = await userRepository.getUserById(accountId);
  if (user && !user.is_deleted) {
    return {
      ...user,
      actor_type: 'admin',
    };
  }

  return null;
};

export const getAccountByEmail = async (email) => {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;

  const customer = await customerRepository.getCustomerByEmail(normalized);
  if (customer) {
    return { ...customer, user_id: customer.customer_id, actor_type: 'customer' };
  }

  const user = await userRepository.getUserByEmail(normalized);
  if (user && !user.is_deleted) {
    return { ...user, actor_type: 'admin' };
  }

  return null;
};

export const getAccountByPhoneFlexible = async (phone) => {
  const customer = await customerRepository.getCustomerByPhoneFlexible(phone);
  if (customer) {
    return { ...customer, user_id: customer.customer_id, actor_type: 'customer' };
  }

  const user = await userRepository.getUserByPhoneFlexible(phone);
  if (user && !user.is_deleted) {
    return { ...user, actor_type: 'admin' };
  }

  return null;
};

export const sanitizeAccount = (account) => {
  if (!account) return null;
  if (account.actor_type === 'customer' || account.customer_id) {
    return sanitizeCustomer(account);
  }
  return { ...sanitizeUser(account), actor_type: 'admin' };
};

export default {
  getAccountById,
  getAccountByEmail,
  getAccountByPhoneFlexible,
  sanitizeAccount,
};

import BaseRepository from './base.repository.js';
import Customer, { buildCustomer } from '../models/customer.model.js';
import logger from '../config/logger.js';

class CustomerRepository extends BaseRepository {
  constructor() {
    super(Customer);
  }

  async createCustomer(data, createdBy = null) {
    try {
      const customer = buildCustomer(data, createdBy);
      await this.createItem(customer);
      return customer;
    } catch (error) {
      logger.error('createCustomer repository failed', { error: error.message });
      throw error;
    }
  }

  async getCustomerById(customerId) {
    try {
      const customer = await this.getItem({ customer_id: customerId });
      if (customer?.is_deleted) return null;
      return customer;
    } catch (error) {
      logger.error(`getCustomerById failed for ${customerId}`, { error: error.message });
      throw error;
    }
  }

  async getCustomerByEmail(email) {
    try {
      const customer = await this.getItem({ email: String(email).toLowerCase() });
      if (customer?.is_deleted) return null;
      return customer;
    } catch (error) {
      logger.error('getCustomerByEmail failed', { error: error.message });
      throw error;
    }
  }

  async getCustomerByPhone(phone) {
    try {
      const customer = await this.getItem({ phone });
      if (customer?.is_deleted) return null;
      return customer;
    } catch (error) {
      logger.error('getCustomerByPhone failed', { error: error.message });
      throw error;
    }
  }

  async getCustomerByPhoneFlexible(phone) {
    const { phoneLookupCandidates } = await import('../utils/phone.util.js');
    const candidates = phoneLookupCandidates(phone);
    for (const candidate of candidates) {
      const customer = await this.getCustomerByPhone(candidate);
      if (customer) return customer;
    }
    return null;
  }

  async updateCustomer(customerId, updates) {
    try {
      return await this.updateItem(
        { customer_id: customerId },
        { ...updates, updated_at: new Date().toISOString() },
        { extraFilter: { is_deleted: false } },
      );
    } catch (error) {
      logger.error(`updateCustomer failed for ${customerId}`, { error: error.message });
      throw error;
    }
  }

  async softDeleteCustomer(customerId, updatedBy = null) {
    try {
      return await this.updateItem(
        { customer_id: customerId },
        {
          is_deleted: true,
          updated_at: new Date().toISOString(),
          updated_by: updatedBy,
        },
        { extraFilter: { is_deleted: false } },
      );
    } catch (error) {
      logger.error(`softDeleteCustomer failed for ${customerId}`, { error: error.message });
      throw error;
    }
  }

  async listCustomers({ status, groupId, search, limit = 20, skip = 0 } = {}) {
    try {
      const filter = { is_deleted: false };
      if (status) filter.status = status;
      if (groupId) filter.customer_group_id = groupId;
      if (search) {
        const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const term = new RegExp(escaped, 'i');
        filter.$or = [{ name: term }, { email: term }, { phone: term }, { city: term }];
      }
      return await this.findItems(filter, { limit, skip, sort: { created_at: -1 } });
    } catch (error) {
      logger.error('listCustomers failed', { error: error.message });
      throw error;
    }
  }

  async countByStatus(status) {
    try {
      return await this.countItems({ status, is_deleted: false });
    } catch (error) {
      logger.error(`countByStatus failed for ${status}`, { error: error.message });
      throw error;
    }
  }

  async countByGroup(groupId) {
    try {
      return await this.countItems({ customer_group_id: groupId, is_deleted: false });
    } catch (error) {
      logger.error(`countByGroup failed for ${groupId}`, { error: error.message });
      throw error;
    }
  }

  async countCreatedSince(isoDate) {
    try {
      return await this.countItems({
        is_deleted: false,
        created_at: { $gte: isoDate },
      });
    } catch (error) {
      logger.error('countCreatedSince failed', { error: error.message });
      throw error;
    }
  }
}

export default new CustomerRepository();

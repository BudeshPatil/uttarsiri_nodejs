import BaseRepository from './base.repository.js';
import CustomerGroup, { buildCustomerGroup } from '../models/customerGroup.model.js';
import logger from '../config/logger.js';

class CustomerGroupRepository extends BaseRepository {
  constructor() {
    super(CustomerGroup);
  }

  async createGroup(data, createdBy = null) {
    try {
      const group = buildCustomerGroup(data, createdBy);
      await this.createItem(group);
      return group;
    } catch (error) {
      logger.error('createGroup repository failed', { error: error.message });
      throw error;
    }
  }

  async getGroupById(groupId) {
    try {
      const group = await this.getItem({ group_id: groupId });
      if (group?.is_deleted) return null;
      return group;
    } catch (error) {
      logger.error(`getGroupById failed for ${groupId}`, { error: error.message });
      throw error;
    }
  }

  async getGroupByCode(groupCode) {
    try {
      const group = await this.getItem({ group_code: String(groupCode).toUpperCase() });
      if (group?.is_deleted) return null;
      return group;
    } catch (error) {
      logger.error('getGroupByCode failed', { error: error.message });
      throw error;
    }
  }

  async updateGroup(groupId, updates) {
    try {
      return await this.updateItem(
        { group_id: groupId },
        { ...updates, updated_at: new Date().toISOString() },
        { extraFilter: { is_deleted: false } },
      );
    } catch (error) {
      logger.error(`updateGroup failed for ${groupId}`, { error: error.message });
      throw error;
    }
  }

  async softDeleteGroup(groupId, updatedBy = null) {
    try {
      return await this.updateItem(
        { group_id: groupId },
        {
          is_deleted: true,
          updated_at: new Date().toISOString(),
          updated_by: updatedBy,
        },
        { extraFilter: { is_deleted: false } },
      );
    } catch (error) {
      logger.error(`softDeleteGroup failed for ${groupId}`, { error: error.message });
      throw error;
    }
  }

  async listGroups({ status, limit = 50, skip = 0 } = {}) {
    try {
      const filter = { is_deleted: false };
      if (status) filter.status = status;
      return await this.findItems(filter, {
        limit,
        skip,
        sort: { display_order: 1, created_at: -1 },
      });
    } catch (error) {
      logger.error('listGroups failed', { error: error.message });
      throw error;
    }
  }
}

export default new CustomerGroupRepository();

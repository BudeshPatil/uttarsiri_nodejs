import BaseRepository from './base.repository.js';
import CustomerSocialAccount, { buildCustomerSocialAccount } from '../models/customerSocialAccount.model.js';
import logger from '../config/logger.js';

class SocialAccountRepository extends BaseRepository {
  constructor() {
    super(CustomerSocialAccount);
  }

  async createLink(data) {
    try {
      const item = buildCustomerSocialAccount(data);
      await this.createItem(item);
      return item;
    } catch (error) {
      logger.error('createLink social account failed', { error: error.message, provider: data.provider });
      throw error;
    }
  }

  async findByProviderUser(provider, providerUserId) {
    try {
      return await this.getItem({ provider, provider_user_id: String(providerUserId) });
    } catch (error) {
      logger.error('findByProviderUser failed', { error: error.message, provider });
      throw error;
    }
  }

  async findByCustomerProvider(customerId, provider) {
    try {
      return await this.getItem({ customer_id: customerId, provider });
    } catch (error) {
      logger.error('findByCustomerProvider failed', { error: error.message, provider });
      throw error;
    }
  }

  async listByCustomer(customerId) {
    try {
      const result = await this.findItems({ customer_id: customerId }, { sort: { created_at: 1 } });
      return result.items;
    } catch (error) {
      logger.error('listByCustomer social accounts failed', { error: error.message });
      throw error;
    }
  }
}

export default new SocialAccountRepository();

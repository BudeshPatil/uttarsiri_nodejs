import BaseRepository from './base.repository.js';
import Configuration, { buildConfiguration } from '../models/configuration.model.js';
import logger from '../config/logger.js';

class ConfigurationRepository extends BaseRepository {
  constructor() {
    super(Configuration);
  }

  async getByKey(configKey) {
    try {
      return await this.getItem({ config_key: configKey });
    } catch (error) {
      logger.error(`getByKey failed for ${configKey}`, { error: error.message });
      throw error;
    }
  }

  async listAll() {
    try {
      const items = await this.model.find({}).sort({ category: 1, config_key: 1 }).lean();
      return this.toPlainMany(items);
    } catch (error) {
      logger.error('listAll configurations failed', { error: error.message });
      throw error;
    }
  }

  async upsert(configKey, data, updatedBy = null) {
    try {
      const payload = buildConfiguration({ ...data, config_key: configKey }, updatedBy);
      const updated = await this.model
        .findOneAndUpdate(
          { config_key: configKey },
          { $set: payload },
          { upsert: true, new: true },
        )
        .lean();
      return this.toPlain(updated);
    } catch (error) {
      logger.error(`upsert configuration failed for ${configKey}`, { error: error.message });
      throw error;
    }
  }

  async updateValue(configKey, value, updatedBy = null) {
    try {
      return await this.updateItem(
        { config_key: configKey },
        {
          value,
          source: 'db',
          updated_at: new Date().toISOString(),
          updated_by: updatedBy,
        },
      );
    } catch (error) {
      logger.error(`updateValue failed for ${configKey}`, { error: error.message });
      throw error;
    }
  }
}

export default new ConfigurationRepository();

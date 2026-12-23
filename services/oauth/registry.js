import googleProvider from './google.provider.js';
import facebookProvider from './facebook.provider.js';
import AppError from '../../utils/appError.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/error.constants.js';

const providers = {
  google: googleProvider,
  facebook: facebookProvider,
};

export const getOauthProvider = (name) => {
  const provider = providers[String(name || '').toLowerCase()];
  if (!provider) {
    throw new AppError('Unsupported login provider', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }
  if (!provider.isConfigured()) {
    throw new AppError(
      `${provider.id} login is not configured`,
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ERROR_CODES.INTERNAL_SERVER_ERROR,
    );
  }
  return provider;
};

export default { getOauthProvider };

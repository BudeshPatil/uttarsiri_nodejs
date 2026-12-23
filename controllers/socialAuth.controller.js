import socialAuthService from '../services/socialAuth.service.js';
import { successResponse } from '../utils/response.util.js';
import { AUTH_MESSAGES } from '../constants/user.constants.js';
import { ERROR_CODES, HTTP_STATUS } from '../constants/error.constants.js';
import AppError from '../utils/appError.util.js';
import logger from '../config/logger.js';

const start = (providerName) => async (req, res, next) => {
  try {
    const result = await socialAuthService.startSocialAuth({
      providerName,
      intent: 'login',
      locale: req.query.locale,
      nextPath: req.query.next,
    });
    return res.redirect(result.url);
  } catch (error) {
    logger.error('social start failed', { provider: providerName, error: error.message });
    return next(error);
  }
};

const callback = (providerName) => async (req, res) => {
  const result = await socialAuthService.handleSocialCallback({
    providerName,
    query: req.query,
  });
  return res.redirect(result.redirectUrl);
};

export const startGoogle = start('google');
export const googleCallback = callback('google');
export const startFacebook = start('facebook');
export const facebookCallback = callback('facebook');

export const facebookLogin = async (req, res, next) => {
  try {
    if (req.body?.code && req.body?.state) {
      const result = await socialAuthService.handleSocialCallback({
        providerName: 'facebook',
        query: { code: req.body.code, state: req.body.state },
      });
      return successResponse(res, HTTP_STATUS.OK, AUTH_MESSAGES.LOGIN_SUCCESS, result);
    }
    const started = await socialAuthService.startSocialAuth({
      providerName: 'facebook',
      intent: 'login',
      locale: req.body?.locale || req.query.locale,
      nextPath: req.body?.next || req.query.next,
    });
    return successResponse(res, HTTP_STATUS.OK, 'Facebook login started', started);
  } catch (error) {
    logger.error('facebookLogin failed', { error: error.message });
    return next(error);
  }
};

export const startLink = async (req, res, next) => {
  try {
    if (req.user.actor_type !== 'customer') {
      throw new AppError('Only customers can link social accounts', HTTP_STATUS.FORBIDDEN, ERROR_CODES.FORBIDDEN);
    }
    const result = await socialAuthService.startSocialAuth({
      providerName: req.params.provider,
      intent: 'link',
      customerId: req.user.customer_id || req.user.user_id,
      locale: req.body?.locale || req.query.locale,
      nextPath: req.body?.next,
    });
    return successResponse(res, HTTP_STATUS.OK, 'Social account linking started', result);
  } catch (error) {
    logger.error('startLink failed', { error: error.message });
    return next(error);
  }
};

export const exchangeTicket = async (req, res, next) => {
  try {
    const result = await socialAuthService.exchangeSocialTicket(req.body.ticket);
    return successResponse(res, HTTP_STATUS.OK, AUTH_MESSAGES.LOGIN_SUCCESS, result);
  } catch (error) {
    logger.error('exchangeTicket failed', { error: error.message });
    return next(error);
  }
};

export const listLinks = async (req, res, next) => {
  try {
    const links = await socialAuthService.listLinkedProviders(req.user.customer_id || req.user.user_id);
    return successResponse(res, HTTP_STATUS.OK, 'Linked accounts fetched', { links });
  } catch (error) {
    return next(error);
  }
};

export default {
  startGoogle,
  googleCallback,
  startFacebook,
  facebookCallback,
  facebookLogin,
  startLink,
  exchangeTicket,
  listLinks,
};

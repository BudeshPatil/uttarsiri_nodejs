import jwt from 'jsonwebtoken';
import userRepository from '../repositories/user.repository.js';
import customerRepository from '../repositories/customer.repository.js';
import roleRepository from '../repositories/role.repository.js';
import appConfig from '../config/appConfig.js';
import logger from '../config/logger.js';
import { errorResponse } from '../utils/response.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../constants/error.constants.js';
import { CUSTOMER_STATUS } from '../constants/customer.constants.js';
import { USER_STATUS } from '../constants/user.constants.js';

export const authenticateJWT = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return errorResponse(res, HTTP_STATUS.UNAUTHORIZED, 'Authorization header required', ERROR_CODES.UNAUTHORIZED);
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return errorResponse(res, HTTP_STATUS.UNAUTHORIZED, 'Bearer token required', ERROR_CODES.UNAUTHORIZED);
    }

    if (!appConfig.jwt.accessSecret) {
      logger.error('JWT access secret is not configured');
      return errorResponse(res, HTTP_STATUS.INTERNAL_SERVER_ERROR, 'Server configuration error', ERROR_CODES.INTERNAL_SERVER_ERROR);
    }

    const decoded = jwt.verify(token, appConfig.jwt.accessSecret);
    const actorType = decoded.actor_type || null;

    // Prefer explicit actor_type; fall back for older tokens.
    if (actorType === 'customer' || (!actorType && !(await userRepository.getUserById(decoded.sub)))) {
      const customer = await customerRepository.getCustomerById(decoded.sub);
      if (!customer) {
        return errorResponse(res, HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired token', ERROR_CODES.UNAUTHORIZED);
      }
      if (customer.status === CUSTOMER_STATUS.BLOCKED || customer.status === CUSTOMER_STATUS.INACTIVE) {
        return errorResponse(res, HTTP_STATUS.FORBIDDEN, 'Account has been blocked', ERROR_CODES.FORBIDDEN);
      }

      req.user = {
        user_id: customer.customer_id,
        customer_id: customer.customer_id,
        email: customer.email,
        actor_type: 'customer',
        role_id: null,
        role_code: 'CUSTOMER',
        permissions: [],
        customer_group_id: customer.customer_group_id || null,
        status: customer.status,
      };

      logger.info('Customer authentication succeeded', {
        customer_id: customer.customer_id,
        email: customer.email,
      });
      return next();
    }

    const user = await userRepository.getUserById(decoded.sub);
    if (!user || user.is_deleted) {
      // Legacy CUSTOMER-role rows may still exist in users during migration.
      const customer = await customerRepository.getCustomerById(decoded.sub);
      if (customer) {
        req.user = {
          user_id: customer.customer_id,
          customer_id: customer.customer_id,
          email: customer.email,
          actor_type: 'customer',
          role_id: null,
          role_code: 'CUSTOMER',
          permissions: [],
          customer_group_id: customer.customer_group_id || null,
          status: customer.status,
        };
        return next();
      }
      return errorResponse(res, HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired token', ERROR_CODES.UNAUTHORIZED);
    }

    if (user.status === USER_STATUS.BLOCKED) {
      return errorResponse(res, HTTP_STATUS.FORBIDDEN, 'Account has been blocked', ERROR_CODES.FORBIDDEN);
    }

    let permissions = decoded.permissions || [];
    let roleCode = decoded.role_code || null;
    if (user.role_id) {
      const role = await roleRepository.getRoleById(user.role_id);
      permissions = role?.permissions || permissions;
      roleCode = role?.role_code || roleCode;
    }

    req.user = {
      user_id: user.user_id,
      email: user.email,
      actor_type: 'admin',
      role_id: user.role_id,
      role_code: roleCode,
      permissions,
      status: user.status,
    };

    logger.info('Authentication succeeded', { user_id: user.user_id, email: user.email });
    return next();
  } catch (error) {
    logger.warn('Unauthorized access attempt', { endpoint: req.originalUrl, ip: req.ip, error: error.message });
    return errorResponse(res, HTTP_STATUS.UNAUTHORIZED, 'Invalid or expired token', ERROR_CODES.UNAUTHORIZED);
  }
};

export const authorizeRole = (allowedRoles = []) => async (req, res, next) => {
  try {
    if (!req.user) {
      return errorResponse(res, HTTP_STATUS.UNAUTHORIZED, 'Authentication required', ERROR_CODES.UNAUTHORIZED);
    }

    if (!allowedRoles.length) return next();

    if (req.user.actor_type === 'customer' && !allowedRoles.includes('CUSTOMER')) {
      return errorResponse(res, HTTP_STATUS.FORBIDDEN, 'You do not have permission to perform this action', ERROR_CODES.FORBIDDEN);
    }

    const userRole = req.user.role_code;
    if (!allowedRoles.includes(userRole)) {
      logger.warn('Role authorization failed', { userRole, requiredRoles: allowedRoles });
      return errorResponse(res, HTTP_STATUS.FORBIDDEN, 'You do not have permission to perform this action', ERROR_CODES.FORBIDDEN);
    }

    return next();
  } catch (error) {
    logger.error('authorizeRole middleware error', { error: error.message });
    return errorResponse(res, HTTP_STATUS.INTERNAL_SERVER_ERROR, 'Internal server error', ERROR_CODES.INTERNAL_SERVER_ERROR);
  }
};

export const authorizePermission = (requiredPermissions = []) => async (req, res, next) => {
  try {
    if (!req.user) {
      return errorResponse(res, HTTP_STATUS.UNAUTHORIZED, 'Authentication required', ERROR_CODES.UNAUTHORIZED);
    }

    if (!requiredPermissions.length) return next();

    if (req.user.actor_type === 'customer') {
      return errorResponse(res, HTTP_STATUS.FORBIDDEN, 'You do not have permission to perform this action', ERROR_CODES.FORBIDDEN);
    }

    const userPermissions = req.user.permissions || [];
    const hasPermission = requiredPermissions.every((perm) => userPermissions.includes(perm));

    if (!hasPermission) {
      logger.warn('Permission authorization failed', { userPermissions, requiredPermissions });
      return errorResponse(res, HTTP_STATUS.FORBIDDEN, 'You do not have permission to perform this action', ERROR_CODES.FORBIDDEN);
    }

    return next();
  } catch (error) {
    logger.error('authorizePermission middleware error', { error: error.message });
    return errorResponse(res, HTTP_STATUS.INTERNAL_SERVER_ERROR, 'Internal server error', ERROR_CODES.INTERNAL_SERVER_ERROR);
  }
};

export default { authenticateJWT, authorizeRole, authorizePermission };

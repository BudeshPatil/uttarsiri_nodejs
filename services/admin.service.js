import userRepository from '../repositories/user.repository.js';
import roleRepository from '../repositories/role.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import serviceRepository from '../repositories/service.repository.js';
import projectRepository from '../repositories/project.repository.js';
import blogRepository from '../repositories/blog.repository.js';
import testimonialRepository from '../repositories/testimonial.repository.js';
import contactRepository from '../repositories/contact.repository.js';
import Cart from '../models/cart.model.js';
import Wishlist from '../models/wishlist.model.js';
import Customer from '../models/customer.model.js';
import analyticsService from './analytics.service.js';
import { USER_STATUS } from '../constants/user.constants.js';
import { AUDIT_ACTIONS } from '../constants/settings.constants.js';
import { parsePaginationQuery, buildPaginationMeta } from '../utils/pagination.util.js';
import logger from '../config/logger.js';

const customerLookupMap = async (userIds = []) => {
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  if (!uniqueIds.length) return {};
  const customers = await Customer.find(
    { customer_id: { $in: uniqueIds }, is_deleted: { $ne: true } },
    { customer_id: 1, name: 1, email: 1, phone: 1, _id: 0 },
  ).lean();
  return customers.reduce((acc, customer) => {
    acc[customer.customer_id] = customer;
    return acc;
  }, {});
};

export const getDashboardStats = async () => {
  try {
    const notDeleted = { is_deleted: { $ne: true } };

    const [
      pendingUsers,
      approvedUsers,
      rejectedUsers,
      blockedUsers,
      totalRoles,
      loginsToday,
      registrationsToday,
      totalServices,
      totalProjects,
      totalBlogs,
      totalTestimonials,
      totalInquiries,
      newInquiries,
      convertedLeads,
      commerce,
    ] = await Promise.all([
      userRepository.countByStatus(USER_STATUS.PENDING),
      userRepository.countByStatus(USER_STATUS.APPROVED),
      userRepository.countByStatus(USER_STATUS.REJECTED),
      userRepository.countByStatus(USER_STATUS.BLOCKED),
      roleRepository.countRoles(),
      auditRepository.countTodayByAction(AUDIT_ACTIONS.LOGIN),
      auditRepository.countTodayByAction(AUDIT_ACTIONS.REGISTER),
      serviceRepository.countItems(notDeleted),
      projectRepository.countItems(notDeleted),
      blogRepository.countItems(notDeleted),
      testimonialRepository.countItems(notDeleted),
      contactRepository.countItems({}),
      contactRepository.countItems({ lead_status: 'new' }),
      contactRepository.countItems({ lead_status: 'converted' }),
      analyticsService.getOverview({}).catch((error) => {
        logger.warn('commerce overview unavailable for dashboard', { error: error.message });
        return null;
      }),
    ]);

    const totalUsers = pendingUsers + approvedUsers + rejectedUsers + blockedUsers;

    return {
      total_users: totalUsers,
      active_users: approvedUsers,
      pending_users: pendingUsers,
      blocked_users: blockedUsers,
      rejected_users: rejectedUsers,
      total_roles: totalRoles,
      total_logins_today: loginsToday,
      total_registrations_today: registrationsToday,
      total_services: totalServices,
      total_projects: totalProjects,
      total_blogs: totalBlogs,
      total_testimonials: totalTestimonials,
      total_inquiries: totalInquiries,
      new_inquiries: newInquiries,
      converted_leads: convertedLeads,
      // Live commerce KPIs from analytics aggregations (never fabricated).
      total_orders: commerce?.orders?.total_orders || 0,
      pending_orders: commerce?.orders?.pending_orders || 0,
      completed_orders: commerce?.orders?.completed_orders || 0,
      cancelled_orders: commerce?.orders?.cancelled_orders || 0,
      average_order_value: commerce?.orders?.average_order_value || 0,
      total_revenue: commerce?.sales?.total_revenue || 0,
      daily_revenue: commerce?.sales?.daily_revenue || 0,
      weekly_revenue: commerce?.sales?.weekly_revenue || 0,
      monthly_revenue: commerce?.sales?.monthly_revenue || 0,
      total_customers: commerce?.customers?.total_customers || 0,
      total_vendors: commerce?.vendors?.total_vendors || 0,
      low_stock: commerce?.inventory?.low_stock_skus || 0,
      out_of_stock: commerce?.inventory?.out_of_stock_skus || 0,
      sales_trends: commerce?.sales?.trends || [],
    };
  } catch (error) {
    logger.error('getDashboardStats service failed', { error: error.message });
    throw error;
  }
};

export const listCarts = async (query = {}) => {
  const { page, limit, skip } = parsePaginationQuery(query, 20);
  const [items, total, withItems] = await Promise.all([
    Cart.find({})
      .sort({ updated_at: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Cart.countDocuments({}),
    Cart.countDocuments({ 'items.0': { $exists: true } }),
  ]);

  const customers = await customerLookupMap(items.map((cart) => cart.user_id));
  const carts = items.map((cart) => {
    const customer = customers[cart.user_id] || {};
    return {
      cart_id: cart.cart_id,
      user_id: cart.user_id,
      customer_name: customer.name || null,
      customer_email: customer.email || null,
      customer_phone: customer.phone || null,
      items: cart.items || [],
      item_count: (cart.items || []).length,
      coupon_code: cart.coupon_code || null,
      created_at: cart.created_at,
      updated_at: cart.updated_at,
    };
  });

  return {
    carts,
    stats: {
      total,
      with_items: withItems,
      empty: Math.max(0, total - withItems),
    },
    pagination: buildPaginationMeta({ page, limit, count: carts.length, total }),
  };
};

export const getCartById = async (cartId) => {
  const cart = await Cart.findOne({ cart_id: cartId }).lean();
  if (!cart) return null;
  const customers = await customerLookupMap([cart.user_id]);
  const customer = customers[cart.user_id] || {};
  return {
    cart_id: cart.cart_id,
    user_id: cart.user_id,
    customer_name: customer.name || null,
    customer_email: customer.email || null,
    customer_phone: customer.phone || null,
    items: cart.items || [],
    item_count: (cart.items || []).length,
    coupon_code: cart.coupon_code || null,
    created_at: cart.created_at,
    updated_at: cart.updated_at,
  };
};

export const listWishlists = async (query = {}) => {
  const { page, limit, skip } = parsePaginationQuery(query, 20);
  const [items, total, withItems] = await Promise.all([
    Wishlist.find({})
      .sort({ updated_at: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Wishlist.countDocuments({}),
    Wishlist.countDocuments({ 'items.0': { $exists: true } }),
  ]);

  const customers = await customerLookupMap(items.map((wishlist) => wishlist.user_id));
  const wishlists = items.map((wishlist) => {
    const customer = customers[wishlist.user_id] || {};
    const itemCount = (wishlist.items || []).length;
    return {
      wishlist_id: wishlist.wishlist_id,
      user_id: wishlist.user_id,
      customer_name: customer.name || null,
      customer_email: customer.email || null,
      customer_phone: customer.phone || null,
      items: wishlist.items || [],
      item_count: itemCount,
      created_at: wishlist.created_at,
      updated_at: wishlist.updated_at,
    };
  });

  const totalItems = wishlists.reduce((sum, row) => sum + (row.item_count || 0), 0);

  return {
    wishlists,
    stats: {
      total,
      with_items: withItems,
      total_items: totalItems,
    },
    pagination: buildPaginationMeta({ page, limit, count: wishlists.length, total }),
  };
};

export const getWishlistById = async (wishlistId) => {
  const wishlist = await Wishlist.findOne({ wishlist_id: wishlistId }).lean();
  if (!wishlist) return null;
  const customers = await customerLookupMap([wishlist.user_id]);
  const customer = customers[wishlist.user_id] || {};
  return {
    wishlist_id: wishlist.wishlist_id,
    user_id: wishlist.user_id,
    customer_name: customer.name || null,
    customer_email: customer.email || null,
    customer_phone: customer.phone || null,
    items: wishlist.items || [],
    item_count: (wishlist.items || []).length,
    created_at: wishlist.created_at,
    updated_at: wishlist.updated_at,
  };
};

export default {
  getDashboardStats,
  listCarts,
  getCartById,
  listWishlists,
  getWishlistById,
};

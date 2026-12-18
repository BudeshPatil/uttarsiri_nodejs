import mongoose from 'mongoose';
import { generateId } from '../utils/uuid.util.js';

const wishlistItemSchema = new mongoose.Schema(
  {
    product_id: { type: String, required: true },
    variant_id: { type: String, default: null },
    product_name: { type: String, default: '' },
    added_at: { type: String },
  },
  { _id: false },
);

const wishlistSchema = new mongoose.Schema(
  {
    wishlist_id: { type: String, required: true, unique: true },
    user_id: { type: String, required: true, unique: true },
    items: { type: [wishlistItemSchema], default: [] },
    created_at: { type: String },
    updated_at: { type: String },
  },
  {
    versionKey: false,
    collection: 'wishlists',
  },
);

wishlistSchema.index({ user_id: 1 });

export const buildWishlist = (data) => {
  const now = new Date().toISOString();
  return {
    wishlist_id: data.wishlist_id || generateId(),
    user_id: data.user_id,
    items: data.items || [],
    created_at: data.created_at || now,
    updated_at: data.updated_at || now,
  };
};

const Wishlist = mongoose.models.Wishlist || mongoose.model('Wishlist', wishlistSchema);

export default Wishlist;

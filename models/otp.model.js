import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    purpose: { type: String, required: true, default: 'register' },
    otp_hash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expires_at: { type: Date, required: true },
    consumed_at: { type: Date, default: null },
    meta: {
      name: { type: String, default: null },
      phone: { type: String, default: null },
    },
  },
  {
    versionKey: false,
    collection: 'otps',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  },
);

otpSchema.index({ email: 1, purpose: 1 });
otpSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

const Otp = mongoose.models.Otp || mongoose.model('Otp', otpSchema);

export default Otp;

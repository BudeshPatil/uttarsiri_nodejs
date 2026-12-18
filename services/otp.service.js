import crypto from 'crypto';
import Otp from '../models/otp.model.js';
import AppError from '../utils/appError.util.js';
import { ERROR_CODES, HTTP_STATUS } from '../constants/error.constants.js';
import logger from '../config/logger.js';

const OTP_LENGTH = 6;
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp)).digest('hex');

const generateOtpCode = () => {
  const n = crypto.randomInt(0, 10 ** OTP_LENGTH);
  return String(n).padStart(OTP_LENGTH, '0');
};

export const createRegistrationOtp = async ({ email, name, phone }) => {
  const normalizedEmail = String(email).trim().toLowerCase();
  const code = generateOtpCode();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await Otp.deleteMany({ email: normalizedEmail, purpose: 'register' });

  await Otp.create({
    email: normalizedEmail,
    purpose: 'register',
    otp_hash: hashOtp(code),
    attempts: 0,
    expires_at: expiresAt,
    consumed_at: null,
    meta: {
      name: name || null,
      phone: phone || null,
    },
  });

  return {
    email: normalizedEmail,
    otp: code,
    expiresAt,
    expiresMinutes: Math.round(OTP_TTL_MS / 60000),
  };
};

export const consumeRegistrationOtp = async ({ email, otp }) => {
  const normalizedEmail = String(email).trim().toLowerCase();
  const code = String(otp || '').trim();

  if (!/^\d{6}$/.test(code)) {
    throw new AppError('Enter the 6-digit OTP sent to your email', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }

  const record = await Otp.findOne({
    email: normalizedEmail,
    purpose: 'register',
    consumed_at: null,
  }).sort({ created_at: -1 });

  if (!record) {
    throw new AppError('OTP expired or not found. Please request a new code.', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }

  if (record.expires_at.getTime() < Date.now()) {
    await Otp.deleteOne({ _id: record._id });
    throw new AppError('OTP expired. Please request a new code.', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    await Otp.deleteOne({ _id: record._id });
    throw new AppError('Too many incorrect attempts. Please request a new code.', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
  }

  const ok = record.otp_hash === hashOtp(code);
  if (!ok) {
    record.attempts += 1;
    await record.save();
    const left = MAX_ATTEMPTS - record.attempts;
    throw new AppError(
      left > 0 ? `Incorrect OTP. ${left} attempt${left === 1 ? '' : 's'} left.` : 'Incorrect OTP. Please request a new code.',
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
    );
  }

  record.consumed_at = new Date();
  await record.save();
  logger.info('Registration OTP consumed', { email: normalizedEmail });
  return true;
};

export default {
  createRegistrationOtp,
  consumeRegistrationOtp,
};

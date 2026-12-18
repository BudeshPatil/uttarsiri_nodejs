import mongoose from 'mongoose';
import logger from '../config/logger.js';

let transactionsSupported = null;

/**
 * Normalize MongoDB URI options for the current deployment.
 * Standalone local MongoDB rejects retryable writes / multi-doc transactions.
 */
export const normalizeMongoUri = (uri) => {
  const trimmed = String(uri || '').trim();
  if (!trimmed) return trimmed;

  const isLocalStandalone =
    /localhost|127\.0\.0\.1/i.test(trimmed) && !/replicaSet=/i.test(trimmed);

  try {
    const hasScheme = /^mongodb(\+srv)?:\/\//i.test(trimmed);
    if (!hasScheme) return trimmed;

    const parsed = new URL(trimmed);
    if (isLocalStandalone) {
      parsed.searchParams.set('retryWrites', 'false');
      if (!parsed.searchParams.has('w')) {
        parsed.searchParams.set('w', '1');
      }
    }
    return parsed.toString();
  } catch {
    if (!isLocalStandalone) return trimmed;
    if (/retryWrites=/i.test(trimmed)) {
      return trimmed.replace(/retryWrites=[^&]*/i, 'retryWrites=false');
    }
    return `${trimmed}${trimmed.includes('?') ? '&' : '?'}retryWrites=false`;
  }
};

export const isLocalMongoUri = (uri = process.env.MONGODB_URI || process.env.MONGO_URI || '') =>
  /localhost|127\.0\.0\.1/i.test(String(uri)) && !/replicaSet=/i.test(String(uri));

export const isTransactionUnsupportedError = (error) => {
  const message = String(error?.message || error || '');
  return (
    /retryable writes/i.test(message) ||
    /transaction numbers are only allowed/i.test(message) ||
    /does not support (transactions|retryable writes)/i.test(message) ||
    error?.code === 20 ||
    error?.codeName === 'IllegalOperation'
  );
};

const shouldSkipTransactions = () => {
  if (transactionsSupported === false) return true;
  if (transactionsSupported === true) return false;
  // Local standalone almost never supports multi-doc transactions.
  return isLocalMongoUri();
};

/**
 * Run work inside a Mongo transaction when supported.
 * Falls back to sequential atomic ops on standalone local MongoDB.
 * `work(session)` receives a ClientSession or null.
 */
export const runWithOptionalTransaction = async (work) => {
  if (shouldSkipTransactions()) {
    return work(null);
  }

  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    transactionsSupported = true;
    return result;
  } catch (error) {
    if (!isTransactionUnsupportedError(error)) {
      throw error;
    }

    transactionsSupported = false;
    logger.warn('Mongo transactions unavailable; continuing without session', {
      error: error.message,
    });

    return work(null);
  } finally {
    if (session) {
      session.endSession();
    }
  }
};

export default {
  normalizeMongoUri,
  isLocalMongoUri,
  isTransactionUnsupportedError,
  runWithOptionalTransaction,
};

import { createHash, randomBytes } from 'crypto';

const base64Url = (buffer) =>
  buffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

export const randomUrlToken = (bytes = 32) => base64Url(randomBytes(bytes));

export const createPkcePair = () => {
  const codeVerifier = randomUrlToken(32);
  const codeChallenge = base64Url(createHash('sha256').update(codeVerifier).digest());
  return { codeVerifier, codeChallenge };
};

export const safeNextPath = (next, fallback = null) => {
  if (!next || typeof next !== 'string') return fallback;
  const value = next.trim();
  if (!value.startsWith('/') || value.startsWith('//')) return fallback;
  return value;
};

export default { randomUrlToken, createPkcePair, safeNextPath };

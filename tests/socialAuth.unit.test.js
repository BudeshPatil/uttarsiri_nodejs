import test from 'node:test';
import assert from 'node:assert/strict';
import { createPkcePair, safeNextPath } from '../utils/pkce.util.js';
import { getOauthProvider } from '../services/oauth/registry.js';
import socialAccountRepository from '../repositories/socialAccount.repository.js';

test('PKCE pair is unique and S256-shaped', () => {
  const a = createPkcePair();
  const b = createPkcePair();
  assert.notEqual(a.codeVerifier, b.codeVerifier);
  assert.match(a.codeChallenge, /^[A-Za-z0-9_-]+$/);
  assert.ok(a.codeVerifier.length >= 32);
});

test('safeNextPath rejects open redirects', () => {
  assert.equal(safeNextPath('/en/account'), '/en/account');
  assert.equal(safeNextPath('https://evil.example'), null);
  assert.equal(safeNextPath('//evil.example'), null);
});

test('unknown oauth provider is rejected', () => {
  assert.throws(() => getOauthProvider('twitter'), /Unsupported login provider/);
});

test('social accounts list returns the items from the paginated repository result', async () => {
  const originalFindItems = socialAccountRepository.findItems;
  const expectedLinks = [{ provider: 'google', provider_email: 'user@example.com' }];
  socialAccountRepository.findItems = async () => ({ items: expectedLinks, total: 1 });

  try {
    assert.deepEqual(await socialAccountRepository.listByCustomer('customer-id'), expectedLinks);
  } finally {
    socialAccountRepository.findItems = originalFindItems;
  }
});

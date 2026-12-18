import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPair, SignJWT } from 'jose';
import { verifyGoogleCredential } from './verify.ts';

test('checks signature, issuer, audience, nonce and expiry for Google identity', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const id = '123456-test.apps.googleusercontent.com';
  const make = (overrides: { issuer?: string; audience?: string; nonce?: string; expires?: string } = {}) => new SignJWT({ nonce: overrides.nonce ?? 'random-nonce' }).setProtectedHeader({ alg: 'RS256' }).setIssuer(overrides.issuer ?? 'https://accounts.google.com').setAudience(overrides.audience ?? id).setSubject('test-subject').setIssuedAt().setExpirationTime(overrides.expires ?? '5m').sign(privateKey);
  const token = await make();
  assert.equal((await verifyGoogleCredential(token, id, 'random-nonce', publicKey)).subject, 'test-subject');
  await assert.rejects(verifyGoogleCredential(token, id, 'wrong', publicKey));
  await assert.rejects(verifyGoogleCredential(await make({ audience: 'other' }), id, 'random-nonce', publicKey));
  await assert.rejects(verifyGoogleCredential(await make({ issuer: 'https://example.org' }), id, 'random-nonce', publicKey));
  await assert.rejects(verifyGoogleCredential(await make({ expires: '-1s' }), id, 'random-nonce', publicKey));
  const otherKey = (await generateKeyPair('RS256')).publicKey;
  await assert.rejects(verifyGoogleCredential(token, id, 'random-nonce', otherKey));
});

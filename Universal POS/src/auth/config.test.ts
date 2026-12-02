import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readGoogleClientId } from './config.ts';

test('only accepts a public Google Web client ID', () => {
  assert.equal(readGoogleClientId(' 123456-abc.apps.googleusercontent.com '), '123456-abc.apps.googleusercontent.com');
  for (const value of [undefined, '', 'client-secret', 'https://example.com', 'a.apps.googleusercontent.com.attacker.test', 'a.apps.googleusercontent.com/evil', 'a apps.googleusercontent.com']) assert.equal(readGoogleClientId(value), null);
});

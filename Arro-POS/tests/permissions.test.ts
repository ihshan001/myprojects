/**
 * The permission gate. Getting this wrong in the strict direction locks the
 * owner out of their own shop; wrong in the loose direction makes the whole
 * matrix decorative.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { permissionDenied } from '../.test-build/lib/runAction.js';

test('nobody signed in means nobody is blocked', () => {
  // The owner working alone must never be locked out.
  assert.equal(permissionDenied(null, 'void_sale', false), false);
  assert.equal(permissionDenied({}, 'void_sale', false), false);
});

test('signed in with no grants recorded denies by default', () => {
  assert.equal(permissionDenied(null, 'void_sale', true), true);
  assert.equal(permissionDenied({}, 'void_sale', true), true);
});

test('an explicit false denies and an explicit true allows', () => {
  assert.equal(permissionDenied({ void_sale: false }, 'void_sale', true), true);
  assert.equal(permissionDenied({ void_sale: true }, 'void_sale', true), false);
});

test('a grant for one permission does not leak to another', () => {
  const grants = { void_sale: true };
  assert.equal(permissionDenied(grants, 'void_sale', true), false);
  assert.equal(permissionDenied(grants, 'give_discount', true), true);
});

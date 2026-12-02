import { test } from 'node:test';
import assert from 'node:assert/strict';
import { businessTypes } from './businessProfiles.ts';
import { languages, onboardingText } from './onboardingTranslations.ts';

test('all setup languages cover the same keys and business types', () => {
  const keys = Object.keys(onboardingText.en).sort();
  for (const { id } of languages) {
    const entry = onboardingText[id];
    assert.deepEqual(Object.keys(entry).sort(), keys);
    assert.equal(entry.types.length, businessTypes.length);
    for (const value of Object.values(entry)) {
      if (Array.isArray(value)) assert.ok(value.every(item => item.trim()));
      else assert.ok(value.trim());
    }
  }
});

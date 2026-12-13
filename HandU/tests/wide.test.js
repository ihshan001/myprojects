import assert from 'node:assert/strict'
import test from 'node:test'
import { isWidePath, narrowRoutes } from '../src/site/routes.js'

test('wide pages cover the landing, catalogues, forms and booking steps', () => {
  for (const route of ['home', 'packages', 'package', 'search', 'departures', 'saved', 'about', 'why-us', 'gallery', 'faqs', 'contact', 'terms', 'privacy', 'customize', 'message', 'book']) {
    assert.equal(isWidePath(route), true, route)
  }
})

test('focused moments stay on the phone layout', () => {
  for (const route of ['', 'menu', 'madinah', 'thank-you', 'booking-success', 'design']) {
    assert.equal(isWidePath(route), false, route)
  }
  assert.equal(isWidePath(undefined), false)
  assert.equal(narrowRoutes.size, 6)
})

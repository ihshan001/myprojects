import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { departures, nextSlot, packages, rooms, payments } from '../src/catalog.js'
import { InvalidRequest, recordRequest, validateRequest } from '../requests.js'

const pkg = packages[0]
const contact = { name: 'Test Pilgrim', phone: '+94 (77) 000-0000', email: 'test@example.com' }
const booking = {
  ...contact, kind: 'booking', packageId: pkg.id, date: nextSlot(pkg).date,
  party: { adults: 2, children: 0, infants: 0 }, tier: 'Standard',
  room: rooms[0], payment: payments[0], accepted: true,
}

test('booking validation recomputes totals and discards extra fields', () => {
  const validated = validateRequest({ ...booking, totalSAR: 1, debug: true })
  assert.equal(validated.totalSAR, pkg.price * 2)
  assert.equal('debug' in validated, false)
})

test('requests require contact information, valid selections and explicit consent', () => {
  for (const update of [
    { email: 'test' }, { phone: 'invalid' }, { name: '  ' }, { payment: 'cash' },
    { accepted: 'true' }, { tier: 'unknown' }, { room: '' }, { packageId: 'invalid' },
    { notes: 'a'.repeat(1201) }, { kind: 'other' },
  ]) assert.throws(() => validateRequest({ ...booking, ...update }), InvalidRequest)
})

test('rejects closed dates, over-capacity and invalid traveler counts', () => {
  const full = departures(pkg).find(s => s.seats === 0)
  for (const date of [full.date, '2000-01-01']) {
    assert.throws(() => validateRequest({ ...booking, date }), InvalidRequest)
  }
  for (const update of [{ adults: 0 }, { adults: 25 }, { infants: 3 }, { children: -1 }, { adults: 1.5 }]) {
    assert.throws(() => validateRequest({ ...booking, party: { ...booking.party, ...update } }), InvalidRequest)
  }
})

test('only complete enquiries and custom trip requests are accepted', () => {
  assert.throws(() => validateRequest({ ...contact, kind: 'contact', notes: ' ' }), InvalidRequest)
  const custom = { ...contact, kind: 'custom', trip: 'Umrah', month: '2099-02', travelers: 4, origin: 'Colombo', hotel: '4-star' }
  assert.equal(validateRequest(custom).travelers, 4)
  assert.throws(() => validateRequest({ ...custom, month: '2020-01' }), InvalidRequest)
})

test('only valid submissions are saved, each under its own server-generated ID', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'handu-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await assert.rejects(recordRequest({}, dir), InvalidRequest)
  const request = { ...contact, kind: 'contact', notes: 'Please call me.' }
  const refs = await Promise.all([recordRequest(request, dir), recordRequest(booking, dir)])
  assert.equal((await readdir(dir)).length, 2)
  for (const ref of refs) {
    assert.match(ref, /^NAH-[0-9A-F]{8}$/)
    const stored = JSON.parse(await readFile(join(dir, `${ref}.json`), 'utf8'))
    assert.equal(stored.reference, ref)
    assert.equal(stored.email, contact.email)
  }
})

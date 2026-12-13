import assert from 'node:assert/strict'
import test from 'node:test'
import { access } from 'node:fs/promises'
import { addDays, bookingLeadTime, departureTime, departures, packages, quote } from '../src/catalog.js'

const now = Date.parse('2026-12-12T12:00:00Z')

test('every package has a unique route, cover and ordered future departures', async () => {
  assert.equal(new Set(packages.map(pkg => pkg.id)).size, packages.length)
  for (const pkg of packages) {
    await access(new URL(`../public/images/${pkg.cover}.webp`, import.meta.url))
    const slots = departures(pkg, now)
    assert.ok(slots.some(slot => slot.seats > 0))
    slots.forEach(({ date }, index) => {
      assert.ok(departureTime(date) > now + bookingLeadTime)
      if (index > 0) assert.ok(slots[index - 1].date < date)
    })
  }
})

test('Umrah calendar omits impossible month days and respects the seasonal closure', () => {
  const slots = departures(packages[0], now)
  const firstAvailable = slots.find(s => s.seats > 0)
  assert.equal(firstAvailable.date, '2026-12-27')
  assert.equal(departureTime(firstAvailable.date), Date.parse('2026-12-27T06:00:00Z'))
  assert.ok(slots.every(s => s.date !== '2027-03-02' && !s.date.startsWith('2027-05')))
  assert.equal(addDays('2026-12-27', 14), '2027-01-10')
})

test('Hajj calendar moves on to the next season after the booking cutoff', () => {
  const pkg = packages.find(p => p.type === 'Hajj')
  const slots = departures(pkg, Date.parse('2027-05-02T06:00:00Z'))
  assert.ok(slots.some(s => s.seats && s.date.startsWith('2028-')))
  assert.ok(slots.every(s => s.date > '2027-05-07'))
})

test('service upgrades and age adjustments use per-traveler rates rounded to SAR', () => {
  assert.equal(quote(packages[0], { adults: 2 }, 'Standard').total, 9998)
  const group = quote(packages[0], { adults: 2, children: 1, infants: 1 }, 'Deluxe')
  assert.deepEqual(group.lines.map(line => line.rate), [5999, 4499, 600])
  assert.equal(group.total, 17097)
})

import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { contactRules } from './src/contact.js'
import { join } from 'node:path'
import { ageGroups, departures, packages, partySize, payments, quote, rooms, tiers } from './src/catalog.js'

export class InvalidRequest extends Error {}
function requireValue(condition, message) {
  if (!condition) throw new InvalidRequest(message)
}

// Only whitelisted fields are written. Never accept the client's quotation or availability.
export function validateRequest(body) {
  const text = (key, max = 100, required = true) => {
    const value = typeof body[key] === 'string' ? body[key].trim() : ''
    requireValue((!required || value) && value.length <= max, `Please check the ${key} field.`)
    return value
  }
  const kind = body?.kind
  requireValue(['booking', 'custom', 'contact'].includes(kind), 'Please select a request type.')
  const request = { kind, notes: text('notes', 1200, kind === 'contact') }
  for (const [key, rule] of Object.entries(contactRules)) {
    const value = text(key, rule.maxLength)
    requireValue(rule.pattern.test(value), rule.message)
    request[key] = value
  }
  if (kind === 'contact') return request

  if (kind === 'custom') {
    requireValue(['Hajj', 'Umrah'].includes(body.trip), 'Choose Hajj or Umrah.')
    requireValue(/^\d{4}-(0[1-9]|1[0-2])$/.test(body.month) && body.month >= new Date().toISOString().slice(0, 7), 'Choose an upcoming month.')
    requireValue(Number.isInteger(body.travelers) && body.travelers >= 1 && body.travelers <= 100, 'Please check your traveler count.')
    return { ...request, trip: body.trip, month: body.month, travelers: body.travelers, origin: text('origin'), hotel: text('hotel') }
  }

  const pkg = packages.find(p => p.id === body.packageId)
  requireValue(pkg, 'Select a valid package.')
  const slot = departures(pkg).find(s => s.date === body.date)
  requireValue(slot?.seats, 'This departure is no longer available. Please choose another date.')
  const party = Object.fromEntries(ageGroups.map(({ id }) => [id, body.party?.[id]]))
  requireValue(Object.values(party).every(n => Number.isInteger(n) && n >= 0) && party.adults >= 1 && party.infants <= party.adults, 'Please check your traveler details.')
  requireValue(partySize(party) <= slot.seats, 'This group needs a departure with more seats.')
  requireValue(tiers.some(t => t.name === body.tier) && rooms.includes(body.room) && payments.includes(body.payment), 'Please check your package options.')
  requireValue(body.accepted === true, 'Please agree to the terms and privacy policy.')
  return {
    ...request, packageId: pkg.id, date: slot.date, party, tier: body.tier, room: body.room,
    payment: body.payment, accepted: true, totalSAR: quote(pkg, party, body.tier).total,
  }
}

// A request is a lead, not a paid reservation. Keep personal information outside the web root.
export async function recordRequest(body, directory = process.env.HANDU_DATA_DIR || join(homedir(), '.local/share/handu/requests')) {
  const request = validateRequest(body)
  const reference = 'NAH-' + randomUUID().slice(0, 8).toUpperCase()
  const record = { reference, received: new Date().toISOString(), ...request }
  await mkdir(directory, { recursive: true, mode: 0o700 })
  await writeFile(join(directory, `${reference}.json`), JSON.stringify(record, null, 2), { flag: 'wx', mode: 0o600 })
  return reference
}

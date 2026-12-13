// The browser and the request API use the same departures, prices and rules.
export const company = {
  name: 'Nur Al-Haram',
  phone: '+94 77 123 4567',
  whatsapp: '94771234567',
  email: 'info@nuralharam.com',
  office: 'Colombo, Sri Lanka',
  address: '128 Galle Road, Colombo 03',
  makkahOffice: 'Jeddah, Saudi Arabia',
  hours: 'Sat–Thu · 9am – 6pm',
  replyTime: 'Usually replies within minutes',
  licence: 'SLTDA TA 2841',
  since: 2011,
  // Departure cities our Sri Lankan pilgrims fly from.
  gateways: ['Colombo', 'Kandy', 'Jaffna'],
}

// Umrah: [day of month, places]. Hajj: [days before the season starts, places].
export const packages = [
  {
    id: 'classic-umrah', type: 'Umrah', name: 'Classic Umrah', cover: 'kaaba-detail',
    price: 4999, days: 12, stars: 3, dates: [[8, 18], [15, 5], [21, 0], [27, 24], [30, 5]],
    description: 'A balanced stay in the two holy cities. Perform Umrah with a guide in Makkah, then spend unhurried days near the Prophet’s Mosque in Madinah.',
  },
  {
    id: 'madinah-first', type: 'Umrah', name: 'Madinah First Umrah', cover: 'madinah',
    price: 5499, days: 10, stars: 4, dates: [[6, 4], [12, 18], [22, 0], [28, 20]],
    description: 'Settle into the peaceful rhythm of Madinah before traveling to Makkah. Your guide will help you prepare for Ihram and your first visit to the Kaaba.',
  },
  {
    id: 'essential-hajj', type: 'Hajj', name: 'Essential Hajj', cover: 'hajj',
    price: 19999, days: 18, stars: 3, dates: [[10, 24], [9, 0], [8, 6]],
    description: 'Prepare for the days of Hajj in Makkah with an experienced group leader. Travel together to Mina, Arafat and Muzdalifah, then visit Madinah after Hajj.',
  },
  {
    id: 'family-umrah', type: 'Umrah', name: 'Family Umrah', cover: 'courtyard',
    price: 6499, days: 13, stars: 4, dates: [[7, 14], [14, 4], [29, 22]],
    description: 'A relaxed itinerary for families traveling across generations, with time to rest between visits, family room options and guided outings in both holy cities.',
  },
  {
    id: 'signature-umrah', type: 'Umrah', name: 'Signature Umrah', cover: 'clock-tower',
    price: 7999, days: 9, stars: 5, dates: [[5, 5], [16, 12], [28, 4]],
    description: 'Enjoy a shorter stay with five-star hotels close to the mosques. Small groups and dedicated transfers leave you more time for prayer and reflection.',
  },
  {
    id: 'comfort-hajj', type: 'Hajj', name: 'Comfort Hajj', cover: 'mina',
    price: 23999, days: 16, stars: 4, dates: [[8, 16], [7, 3], [6, 0]],
    description: 'A guided Hajj with four-star stays in Makkah and Madinah, group transport between the holy sites and a dedicated coordinator during the rites.',
  },
  {
    id: 'signature-hajj', type: 'Hajj', name: 'Signature Hajj', cover: 'makkah-hero',
    price: 29999, days: 20, stars: 5, dates: [[11, 4], [10, 12], [8, 7]],
    description: 'Allow extra time for worship and rest before and after Hajj. Travel in a smaller group with five-star accommodation outside the days at the holy sites.',
  },
]

export const tiers = [
  { name: 'Standard', extra: 0, description: 'Shared transfers & rooms' },
  { name: 'Deluxe', extra: 1000, description: 'Upgraded rooms & breakfast' },
  { name: 'Premium', extra: 2000, description: 'Five-star rooms & private transfers' },
]
export const rooms = ['Double room (2 people)', 'Triple room (3 people)', 'Quad room (4 people)', 'Single room']
export const payments = ['Pay later', 'Request a secure payment link']
export const ageGroups = [
  { id: 'adults', label: 'Adults', ages: '12+ years', factor: 1 },
  { id: 'children', label: 'Children', ages: '2–11 years', factor: 0.75 },
  { id: 'infants', label: 'Infants', ages: 'Under 2 years', factor: 0.1 },
]

// Sri Lankan pilgrims plan in rupees, so the catalogue is priced in LKR and the
// riyal figure travels alongside it as the supplier's reference price.
export const RATE = 92
export const money = n => `LKR ${Math.round(n).toLocaleString('en-US')}`
export const moneySar = n => `SAR ${Math.round(n / RATE).toLocaleString('en-US')}`
// Package prices in the table below stay in riyals; everything shown is rupees.
export const priceOf = pkg => pkg.price * RATE

// What the Colombo office has to show before a family books: a licence number,
// a track record and a person to call. Kept here so every page quotes the same.
export const credentials = [
  ['ShieldCheck', 'SLTDA licensed', 'Registration TA 2841'],
  ['MapPin', 'Colombo office', 'Walk in, or call us'],
  ['Users', 'Since 2011', 'Departures every month'],
  ['BadgeCheck', 'Saudi partners', 'Licensed Makkah guides'],
]
export const isoDate = date => date.toISOString().slice(0, 10)
function formatDate(options) {
  const formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' })
  return iso => formatter.format(Date.parse(iso))
}
export const dateLabel = formatDate({ day: 'numeric', month: 'long', year: 'numeric' })
export const shortDate = formatDate({ day: 'numeric', month: 'short', year: 'numeric' })
const formatMonth = formatDate({ month: 'long', year: 'numeric' })
export const monthLabel = month => formatMonth(`${month}-01`)
export const addDays = (iso, days) => isoDate(new Date(Date.parse(iso) + days * 86400000))
export const routeFor = pkg => pkg.id === 'madinah-first' ? 'Madinah · Makkah · Jeddah' : 'Jeddah · Makkah · Madinah'
export const departureTime = iso => Date.parse(`${iso}T09:00:00+03:00`)

// Illustrative schedules. Confirm lunar dates and official Hajj windows before release.
const seasons = ['2027-05-14', '2028-05-03', '2029-04-22', '2030-04-12', '2031-04-01']
const closures = seasons.map(date => [addDays(date, -28), addDays(date, 18)])
export const bookingLeadTime = 5 * 86400000
export function departures(pkg, now = Date.now()) {
  const cutoff = now + bookingLeadTime
  if (pkg.type === 'Hajj') {
    return seasons.flatMap(season => pkg.dates.map(([before, seats]) => ({ date: addDays(season, -before), seats })))
      .filter(slot => departureTime(slot.date) > cutoff).slice(0, pkg.dates.length)
  }
  const start = new Date(now + 3 * 3600000) // Saudi local calendar day
  const slots = []
  for (let offset = 0; offset < 7; offset++) {
    const month = isoDate(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + offset, 1)))
    for (const [day, seats] of pkg.dates) {
      const date = addDays(month, day - 1)
      if (date.slice(0, 7) !== month.slice(0, 7) || departureTime(date) <= cutoff) continue
      if (closures.some(([from, to]) => date >= from && date <= to)) continue
      slots.push({ date, seats })
    }
  }
  return slots
}
export function nextSlot(pkg, month = '') {
  return departures(pkg).find(slot => slot.seats && slot.date.startsWith(month))
}
/* Every journey on this site leaves as a group: one coach from the airport, one
   hotel block, one guide with the whole party. That is how pilgrimage is
   affordable and how it is normally done — shared transport and shared rooms
   are what bring the price down, and a guide with a set group is what makes the
   rites manageable for someone visiting for the first time.

   So a departure is not just a date with seats left. It carries the size of the
   party it travels with, because that is the number a pilgrim actually weighs:
   a small group is more personal, a large one is cheaper. */
const groupSizes = { 'classic-umrah': [42, 38, 45], 'family-umrah': [30, 26, 34],
  'madinah-first': [36, 40, 32], 'signature-umrah': [18, 16, 20], 'essential-hajj': [50, 46, 54],
  'family-hajj': [28, 30, 26], 'premium-hajj': [22, 18, 24] }

export function groupTrips() {
  return packages.flatMap(pkg => departures(pkg).filter(slot => slot.seats).slice(0, 3)
    .map((slot, i) => ({
      pkg, ...slot,
      // The size of the party this departure travels with.
      group: (groupSizes[pkg.id] || [40, 36, 44])[i % 3],
      // A group that leaves together returns together, so the trip has a span.
      returns: addDays(slot.date, pkg.days - 1),
    }))).sort((a, b) => a.date.localeCompare(b.date))
}
export const partySize = party => party.adults + party.children + party.infants
export function quote(pkg, party, tier) {
  const price = pkg.price + tiers.find(t => t.name === tier).extra
  const lines = ageGroups.filter(a => party[a.id] > 0).map(a => {
    const rate = Math.round(price * a.factor)
    return { label: a.label, count: party[a.id], rate, amount: rate * party[a.id] }
  })
  return { lines, total: lines.reduce((sum, item) => sum + item.amount, 0) }
}

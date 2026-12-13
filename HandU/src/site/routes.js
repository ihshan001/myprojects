// Routes that keep the focused phone layout even on a desktop. Everything else
// with a known path is rendered by the wide modules.
export const narrowRoutes = new Set(['', 'menu', 'madinah', 'thank-you', 'booking-success', 'design'])
export const isWidePath = section => !narrowRoutes.has(section || '')

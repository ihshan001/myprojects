import express from 'express'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { InvalidRequest, recordRequest } from './requests.js'

const app = express()
const server = createServer(app)
const port = Number(process.env.PORT || 5173)
app.disable('x-powered-by')
app.post('/api/requests', express.json({ limit: '12kb' }), async (req, res) => {
  try {
    const reference = await recordRequest(req.body)
    res.status(201).json({ reference })
  } catch (error) {
    if (error instanceof InvalidRequest) return res.status(400).json({ error: error.message })
    console.error('Could not store a travel request:', error.code)
    res.status(503).json({ error: 'Unable to save your request. Please try again or contact our team.' })
  }
})
app.use('/api', (err, req, res, next) => res.status(400).json({ error: 'Invalid request data.' }))
app.use('/api', (req, res) => res.sendStatus(404))

if (process.argv.includes('--dev')) {
  const { createServer: createViteServer } = await import('vite')
  const vite = await createViteServer({ server: { middlewareMode: true, ws: { server } } })
  app.use(vite.middlewares)
} else {
  const dist = fileURLToPath(new URL('./dist/', import.meta.url))
  app.use(express.static(dist))
  app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist }))
}
server.listen(port, '0.0.0.0', () => console.log(`Nur Al-Haram listening on port ${port}`))

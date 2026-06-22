import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import { loadStore, upsert, remove, getAll } from './store.js'
import { initVapid, getPublicKey, sendDue } from './push.js'
import { startScheduler } from './scheduler.js'
import type { PushSubscriptionJSON } from './store.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()

app.use(express.json())
app.use(cors({ origin: true }))

app.get('/api/vapid-public-key', (_req, res) => {
  const key = getPublicKey()
  if (!key) {
    res.status(503).json({ error: 'VAPID not configured — run npm run generate-vapid' })
    return
  }
  res.json({ publicKey: key })
})

app.post('/api/subscribe', async (req, res) => {
  const { subscription, intervalMinutes } = req.body as {
    subscription: PushSubscriptionJSON
    intervalMinutes: number
  }
  if (!subscription?.endpoint || !subscription?.keys?.auth || !subscription?.keys?.p256dh) {
    res.status(400).json({ error: 'Invalid push subscription object' })
    return
  }
  await upsert(subscription.endpoint, {
    subscription,
    intervalMinutes: Math.max(5, Math.min(240, Number(intervalMinutes) || 45)),
    lastSentAt: Date.now(),
  })
  res.json({ ok: true })
})

app.put('/api/subscribe/interval', async (req, res) => {
  const { endpoint, intervalMinutes } = req.body as {
    endpoint: string
    intervalMinutes: number
  }
  const existing = getAll().get(endpoint)
  if (!existing) {
    res.status(404).json({ error: 'Subscription not found' })
    return
  }
  await upsert(endpoint, {
    ...existing,
    intervalMinutes: Math.max(5, Math.min(240, Number(intervalMinutes))),
  })
  res.json({ ok: true })
})

app.delete('/api/subscribe', async (req, res) => {
  const { endpoint } = req.body as { endpoint: string }
  if (endpoint) await remove(endpoint)
  res.json({ ok: true })
})

// In production, serve the built frontend from dist/
if (process.env['NODE_ENV'] === 'production') {
  const distPath = path.join(__dirname, '..', 'dist')
  app.use(express.static(distPath))
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'))
  })
}

await loadStore()
initVapid()
startScheduler()
// Catch up on any notifications missed since last restart
await sendDue().catch(console.error)

const port = Number(process.env['PORT'] ?? 3001)
app.listen(port, () => {
  console.log(`Push server listening on http://localhost:${port}`)
})

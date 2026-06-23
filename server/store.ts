import fs from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const STORE_FILE = process.env['DATA_DIR']
  ? path.join(process.env['DATA_DIR'], 'subscriptions.json')
  : path.join(__dirname, '..', 'subscriptions.json')

export type PushSubscriptionJSON = {
  endpoint: string
  keys: { auth: string; p256dh: string }
  expirationTime?: number | null
}

export type StoredSubscription = {
  subscription: PushSubscriptionJSON
  intervalMinutes: number
  lastSentAt: number
}

let store: Map<string, StoredSubscription> = new Map()

export async function loadStore(): Promise<void> {
  if (!existsSync(STORE_FILE)) return
  try {
    const raw = await fs.readFile(STORE_FILE, 'utf-8')
    const entries = JSON.parse(raw) as Array<[string, StoredSubscription]>
    store = new Map(entries)
    console.log(`Loaded ${store.size} push subscription(s)`)
  } catch {
    store = new Map()
  }
}

async function persist(): Promise<void> {
  await fs.writeFile(STORE_FILE, JSON.stringify([...store.entries()], null, 2))
}

export function getAll(): Map<string, StoredSubscription> {
  return store
}

export async function upsert(endpoint: string, sub: StoredSubscription): Promise<void> {
  store.set(endpoint, sub)
  await persist()
}

export async function remove(endpoint: string): Promise<void> {
  store.delete(endpoint)
  await persist()
}

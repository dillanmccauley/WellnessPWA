import webpush from 'web-push'
import type { PushSubscription as WebPushSubscription } from 'web-push'
import { getAll, upsert, remove } from './store.js'

export function initVapid(): void {
  const subject = process.env['VAPID_SUBJECT'] ?? 'mailto:admin@example.com'
  const publicKey = process.env['VAPID_PUBLIC_KEY'] ?? ''
  const privateKey = process.env['VAPID_PRIVATE_KEY'] ?? ''
  if (!publicKey || !privateKey) {
    console.warn('VAPID keys not configured. Run: npm run generate-vapid')
    return
  }
  webpush.setVapidDetails(subject, publicKey, privateKey)
}

export function getPublicKey(): string {
  return process.env['VAPID_PUBLIC_KEY'] ?? ''
}

export async function sendDue(): Promise<void> {
  const now = Date.now()
  for (const [endpoint, stored] of getAll()) {
    if (now < stored.lastSentAt + stored.intervalMinutes * 60_000) continue
    try {
      await webpush.sendNotification(
        stored.subscription as unknown as WebPushSubscription,
        JSON.stringify({ title: 'Restroom reminder', body: 'Please try to use the restroom now.' }),
      )
      await upsert(endpoint, { ...stored, lastSentAt: now })
    } catch (err: unknown) {
      const status = (err as { statusCode?: number }).statusCode
      if (status === 410 || status === 404) {
        // Subscription expired or removed on the browser side
        await remove(endpoint)
      } else {
        console.error('Push send error:', (err as Error).message)
      }
    }
  }
}

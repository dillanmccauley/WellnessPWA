import webpush from 'web-push'
import { existsSync, writeFileSync, readFileSync } from 'fs'

const keys = webpush.generateVAPIDKeys()
const lines = [
  `VAPID_PUBLIC_KEY=${keys.publicKey}`,
  `VAPID_PRIVATE_KEY=${keys.privateKey}`,
  `VAPID_SUBJECT=mailto:you@example.com`,
  '',
]

if (existsSync('.env')) {
  // Append to existing .env rather than overwriting
  const existing = readFileSync('.env', 'utf-8')
  if (existing.includes('VAPID_PUBLIC_KEY')) {
    console.log('VAPID keys already present in .env — skipping.')
    process.exit(0)
  }
  writeFileSync('.env', existing.trimEnd() + '\n' + lines.join('\n'))
  console.log('VAPID keys appended to existing .env')
} else {
  writeFileSync('.env', lines.join('\n'))
  console.log('VAPID keys written to .env')
}

console.log('\nRemember to update VAPID_SUBJECT to your real email address.')

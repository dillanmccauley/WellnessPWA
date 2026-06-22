import { sendDue } from './push.js'

export function startScheduler(): void {
  // Poll every minute; sendDue() checks each subscription's individual interval
  setInterval(() => {
    sendDue().catch(console.error)
  }, 60_000)
}

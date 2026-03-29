import { loadSettings } from '../store/settings'

let timer: number | null = null
let running = false

export async function showReminderNotification() {
  const title = 'Restroom reminder'
  const body = 'Please try to use the restroom now.'

  if (!('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg?.showNotification) {
    await reg.showNotification(title, {
      body,
      tag: 'restroom-reminder',
      requireInteraction: true,
    })
    return
  }

  // Fallback (page must be open)
  new Notification(title, { body })
}

async function scheduleNext() {
  if (!running) return
  const s = await loadSettings()
  const ms = Math.max(5, s.reminderMinutes) * 60_000
  if (timer != null) window.clearTimeout(timer)
  timer = window.setTimeout(async () => {
    await showReminderNotification()
    await scheduleNext()
  }, ms)
}

export function startReminderLoop() {
  if (running) return
  running = true
  scheduleNext().catch(() => {})
}

export function stopReminderLoop() {
  running = false
  if (timer != null) window.clearTimeout(timer)
  timer = null
}


import { loadSettings } from '../store/settings'
import { db } from '../store/db'

let timer: number | null = null
let running = false

const REMINDER_TIME_KEY = 'lastReminderNotificationTime'

async function storeReminderTime() {
  await db.setItem(REMINDER_TIME_KEY, Date.now())
}

async function getLastReminderTime(): Promise<number> {
  const time = await db.getItem<number>(REMINDER_TIME_KEY)
  return time ?? 0
}

export async function showReminderNotification() {
  const title = 'Restroom reminder'
  const body = 'Please try to use the restroom now.'

  if (!('Notification' in window)) return
  if (Notification.permission !== 'granted') return

  await storeReminderTime()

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

/**
 * Check if a reminder was missed while app was backgrounded/closed (iOS support).
 * Called when app comes to foreground or on startup.
 * iOS: JS timers stop in background, so we check if a notification should have fired
 */
export async function checkMissedReminders() {
  if (Notification.permission !== 'granted') return

  const s = await loadSettings()
  if (!s.remindersEnabled) return

  const lastTime = await getLastReminderTime()
  const now = Date.now()
  const reminderIntervalMs = Math.max(5, s.reminderMinutes) * 60_000

  // If enough time has passed since last notification, show a missed one
  if (now - lastTime >= reminderIntervalMs) {
    await showReminderNotification()
  }
}



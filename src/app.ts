import { renderLayout } from './ui/layout'
import { route, startRouter } from './router'
import { renderLogPage } from './pages/log'
import { renderReportPage } from './pages/report'
import { renderSettingsPage } from './pages/settings'
import { loadSettings, onSettingsChange, type Settings } from './store/settings'
import { startReminderLoop, stopReminderLoop, checkMissedReminders } from './notify/reminders'
import { subscribeToPush, unsubscribeFromPush } from './notify/subscription'
import { getAppStatus, onAppStatusChange } from './pwa'
import { runEndOfDayReportAutosave } from './store/reportAutosave'

type Page = {
  html: string
  bind?: () => void
}

function syncPush(s: Settings): void {
  if (s.remindersEnabled && Notification.permission === 'granted') {
    subscribeToPush(s.reminderMinutes).catch(() => {})
  } else if (!s.remindersEnabled) {
    unsubscribeFromPush().catch(() => {})
  }
}

export function mountApp(root: HTMLElement) {
  const state = { settings: undefined as undefined | Settings }

  function applySettingsToDom(s: Settings) {
    document.documentElement.style.setProperty('--ui-font-scale', String(s.textSizeScale))
  }

  function applyStatusChip() {
    const status = getAppStatus()
    const el = document.getElementById('app-status')
    if (!el) return
    el.className = `status-pill status-${status}`
    el.textContent = status === 'offline' ? 'Offline mode' : status === 'updating' ? 'Updating' : 'Up to date'
  }

  function reRender() {
    const currentRoute = route()
    const page: Page =
      currentRoute.name === 'report'
        ? renderReportPage()
        : currentRoute.name === 'settings'
          ? renderSettingsPage()
          : renderLogPage()

    root.innerHTML = renderLayout(currentRoute.name, page.html, getAppStatus())

    // Page hooks
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault()
        const name = (el as HTMLElement).getAttribute('data-nav')!
        location.hash = `#/${name}`
      })
    })

    page.bind?.()
    applyStatusChip()
  }

  loadSettings().then((s) => {
    state.settings = s
    applySettingsToDom(s)
    if (s.remindersEnabled) startReminderLoop()
    syncPush(s)
    checkMissedReminders().catch(() => {})
    runEndOfDayReportAutosave().catch(() => {})
    reRender()
  })

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkMissedReminders().catch(() => {})
      runEndOfDayReportAutosave().catch(() => {})
    }
  })

  onSettingsChange((s) => {
    state.settings = s
    applySettingsToDom(s)
    if (s.remindersEnabled) startReminderLoop()
    else stopReminderLoop()
    syncPush(s)
    reRender()
  })

  onAppStatusChange(() => {
    applyStatusChip()
  })

  startRouter(reRender)
}

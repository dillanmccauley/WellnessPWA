import { loadSettings, saveSettings } from '../store/settings'
import { showReminderNotification } from '../notify/reminders'
import {
  blockingMessageBeforeNotifyRequest,
  messageForPermission,
} from '../notify/permission'
import {
  subscribeToPush,
  unsubscribeFromPush,
  isPushSubscribed,
} from '../notify/subscription'

export function renderSettingsPage(): { html: string; bind: () => void } {
  const html = `
    <section class="card">
      <h1 class="h1">Settings</h1>
      <p class="muted">Made for big text and simple choices.</p>
    </section>

    <section class="card">
      <h2 class="h2">Profile</h2>
      <form id="settings-form" class="form">
        <label class="field">
          <span class="label">Full name</span>
          <input name="fullName" class="input" autocomplete="name" />
        </label>

        <div class="divider"></div>

        <h2 class="h2">Reminders</h2>
        <label class="field checkbox">
          <input name="remindersEnabled" type="checkbox" />
          <span>Enable reminders</span>
        </label>

        <label class="field">
          <span class="label">Reminder every (minutes)</span>
          <input name="reminderMinutes" class="input" inputmode="numeric" pattern="[0-9]*" />
          <span class="hint">Default 45 minutes.</span>
        </label>

        <button class="btn btn-primary" type="button" id="btn-notify">Allow notifications</button>
        <button class="btn" type="button" id="btn-test-notify">Dev: Send notification now</button>
        <div class="hint" id="notify-hint">
          On iPhone (iOS 16.4+): add to Home Screen, then open only from that icon — not from Safari.
          The site must use https. Once allowed, server push delivers reminders even when the app is closed.
        </div>
        <div class="hint" id="push-status"></div>

        <div class="divider"></div>

        <h2 class="h2">Text size</h2>
        <label class="field">
          <span class="label">Text size</span>
          <input name="textSizeScale" type="range" min="1.0" max="1.6" step="0.05" />
          <div class="kvs">
            <div class="kv"><span class="k">Current</span><span class="v" id="text-size-value">…</span></div>
          </div>
        </label>

        <div class="divider"></div>

        <button class="btn btn-primary" type="submit">Save settings</button>
        <div class="muted" id="settings-status" style="margin-top:10px"></div>
      </form>
    </section>
  `

  const bind = () => {
    const form = document.getElementById('settings-form') as HTMLFormElement | null
    const status = document.getElementById('settings-status')!
    const pushStatusEl = document.getElementById('push-status')!
    const textValue = document.getElementById('text-size-value')!

    async function refreshPushStatus() {
      const subscribed = await isPushSubscribed().catch(() => false)
      pushStatusEl.textContent = subscribed
        ? 'Server push active — notifications will arrive even when the app is closed.'
        : Notification.permission === 'granted'
          ? 'Notifications allowed (local only — server push not active).'
          : ''
    }

    loadSettings().then((s) => {
      ;(form?.elements.namedItem('fullName') as HTMLInputElement | null)!.value = s.fullName
      ;(form?.elements.namedItem('remindersEnabled') as HTMLInputElement | null)!.checked = s.remindersEnabled
      ;(form?.elements.namedItem('reminderMinutes') as HTMLInputElement | null)!.value = String(s.reminderMinutes)
      const slider = form?.elements.namedItem('textSizeScale') as HTMLInputElement | null
      if (slider) slider.value = String(s.textSizeScale)
      textValue.textContent = `${s.textSizeScale}×`
    })

    refreshPushStatus().catch(() => {})

    const slider = form?.elements.namedItem('textSizeScale') as HTMLInputElement | null
    slider?.addEventListener('input', async () => {
      const scale = Number(slider.value)
      textValue.textContent = `${scale}×`
      await saveSettings({ textSizeScale: scale })
    })

    document.getElementById('btn-notify')?.addEventListener('click', async () => {
      const block = blockingMessageBeforeNotifyRequest()
      if (block) {
        status.textContent = block
        setTimeout(() => (status.textContent = ''), 8000)
        return
      }
      const perm = await Notification.requestPermission()
      if (perm === 'granted') {
        const s = await loadSettings()
        if (s.remindersEnabled) {
          const ok = await subscribeToPush(s.reminderMinutes)
          status.textContent = ok
            ? 'Notifications allowed — server push active.'
            : 'Notifications allowed (server unavailable; reminders work while app is open).'
        } else {
          status.textContent = 'Notifications allowed.'
        }
        refreshPushStatus().catch(() => {})
      } else {
        status.textContent = messageForPermission(perm)
      }
      setTimeout(() => (status.textContent = ''), perm === 'granted' ? 4000 : 8000)
    })

    document.getElementById('btn-test-notify')?.addEventListener('click', async () => {
      const block = blockingMessageBeforeNotifyRequest()
      if (block) {
        status.textContent = block
        setTimeout(() => (status.textContent = ''), 8000)
        return
      }
      if (Notification.permission !== 'granted') {
        status.textContent = 'Please tap "Allow notifications" first.'
        return
      }
      await showReminderNotification()
      status.textContent = 'Test notification sent.'
      setTimeout(() => (status.textContent = ''), 2000)
    })

    form?.addEventListener('submit', async (e) => {
      e.preventDefault()
      const fd = new FormData(form)
      const remindersEnabled = fd.get('remindersEnabled') === 'on'
      const reminderMinutes = Number(String(fd.get('reminderMinutes') || '45'))
      await saveSettings({
        fullName: String(fd.get('fullName') || ''),
        remindersEnabled,
        reminderMinutes,
      })
      if (remindersEnabled && Notification.permission === 'granted') {
        await subscribeToPush(reminderMinutes).catch(() => {})
      } else if (!remindersEnabled) {
        await unsubscribeFromPush().catch(() => {})
      }
      refreshPushStatus().catch(() => {})
      status.textContent = 'Saved.'
      setTimeout(() => (status.textContent = ''), 1500)
    })
  }

  return { html, bind }
}

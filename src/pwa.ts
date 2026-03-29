import { registerSW } from 'virtual:pwa-register'

export type AppStatus = 'updating' | 'up-to-date' | 'offline'

let swUpdating = false
const listeners = new Set<(status: AppStatus) => void>()

function currentStatus(): AppStatus {
  if (!navigator.onLine) return 'offline'
  return swUpdating ? 'updating' : 'up-to-date'
}

function emit() {
  const status = currentStatus()
  for (const listener of listeners) listener(status)
}

export function getAppStatus(): AppStatus {
  return currentStatus()
}

export function onAppStatusChange(listener: (status: AppStatus) => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function registerPwa() {
  window.addEventListener('online', emit)
  window.addEventListener('offline', emit)

  registerSW({
    immediate: true,
    onNeedRefresh() {
      swUpdating = true
      emit()
    },
    onOfflineReady() {
      swUpdating = false
      emit()
    },
    onRegisterError() {
      swUpdating = false
      emit()
    },
  })
}


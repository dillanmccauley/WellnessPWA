import { db } from './db'

export type Settings = {
  fullName: string
  reminderMinutes: number
  remindersEnabled: boolean
  textSizeScale: number
}

const KEY = 'settings:v1'

const defaults: Settings = {
  fullName: '',
  reminderMinutes: 45,
  remindersEnabled: true,
  textSizeScale: 1.15,
}

type Listener = (s: Settings) => void
const listeners = new Set<Listener>()

export function onSettingsChange(listener: Listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function emit(s: Settings) {
  for (const l of listeners) l(s)
}

export async function loadSettings(): Promise<Settings> {
  const s = await db.getItem<Settings>(KEY)
  const merged = { ...defaults, ...(s || {}) }
  if (!s) await db.setItem(KEY, merged)
  return merged
}

export async function saveSettings(next: Partial<Settings>) {
  const current = await loadSettings()
  const merged: Settings = {
    ...current,
    ...next,
    reminderMinutes: clampMinutes(next.reminderMinutes ?? current.reminderMinutes),
    textSizeScale: clampScale(next.textSizeScale ?? current.textSizeScale),
  }
  await db.setItem(KEY, merged)
  emit(merged)
  return merged
}

function clampMinutes(n: number) {
  if (!Number.isFinite(n)) return defaults.reminderMinutes
  return Math.min(240, Math.max(5, Math.round(n)))
}

function clampScale(n: number) {
  if (!Number.isFinite(n)) return defaults.textSizeScale
  return Math.min(1.6, Math.max(1.0, Math.round(n * 100) / 100))
}


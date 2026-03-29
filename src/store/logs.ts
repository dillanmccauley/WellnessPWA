import { db } from './db'
import type { DailyMeta, LogEntry } from './types'
import { todayKey } from './utils'

type DayRecord = {
  dateKey: string
  entries: LogEntry[]
  meta: DailyMeta
}

function dayStorageKey(dateKey: string) {
  return `day:${dateKey}`
}

export async function loadDay(dateKey = todayKey()): Promise<DayRecord> {
  const key = dayStorageKey(dateKey)
  const existing = await db.getItem<DayRecord>(key)
  if (existing) return existing
  const fresh: DayRecord = {
    dateKey,
    entries: [],
    meta: { padsUsed: null, comments: '' },
  }
  await db.setItem(key, fresh)
  return fresh
}

export async function saveDay(day: DayRecord) {
  await db.setItem(dayStorageKey(day.dateKey), day)
}

export async function addEntry(entry: LogEntry, dateKey = todayKey()) {
  const day = await loadDay(dateKey)
  day.entries.unshift(entry)
  await saveDay(day)
  return day
}

export async function deleteEntry(entryId: string, dateKey = todayKey()) {
  const day = await loadDay(dateKey)
  day.entries = day.entries.filter((e) => e.id !== entryId)
  await saveDay(day)
  return day
}

export async function updateMeta(meta: Partial<DailyMeta>, dateKey = todayKey()) {
  const day = await loadDay(dateKey)
  day.meta = { ...day.meta, ...meta }
  await saveDay(day)
  return day
}


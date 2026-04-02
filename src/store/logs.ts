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
  if (existing) {
    return {
      ...existing,
      meta: {
        padsUsed: existing.meta?.padsUsed ?? null,
        comments: existing.meta?.comments ?? '',
        reportExportedAt: existing.meta?.reportExportedAt ?? null,
      },
    }
  }
  const fresh: DayRecord = {
    dateKey,
    entries: [],
    meta: { padsUsed: null, comments: '', reportExportedAt: null },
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

/** Past dates that already have stored data (no new empty days created). */
export async function listPastDaysNeedingReportExport(): Promise<string[]> {
  const keys = await db.keys()
  const today = todayKey()
  const out: string[] = []
  for (const key of keys) {
    if (typeof key !== 'string' || !key.startsWith('day:')) continue
    const dateKey = key.slice('day:'.length)
    if (dateKey >= today) continue
    const day = await db.getItem<DayRecord>(key)
    if (!day?.entries?.length) continue
    if (day.meta?.reportExportedAt) continue
    out.push(dateKey)
  }
  return out.sort().reverse()
}


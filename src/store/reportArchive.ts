import localforage from 'localforage'
import { todayKey } from './utils'

const archive = localforage.createInstance({
  name: 'wellness-tracking-pwa',
  storeName: 'reportPdfArchive',
})

export async function putArchivedReportPdf(dateKey: string, pdf: ArrayBuffer) {
  await archive.setItem(dateKey, pdf)
}

export async function getArchivedReportPdf(dateKey: string) {
  return archive.getItem<ArrayBuffer>(dateKey)
}

export async function removeArchivedReportPdf(dateKey: string) {
  await archive.removeItem(dateKey)
}

/** Past calendar dates with an auto-saved PDF, most recent first. */
export async function listRecoverableArchivedDates(): Promise<string[]> {
  const keys = await archive.keys()
  const today = todayKey()
  return (keys as string[])
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k < today)
    .sort()
    .reverse()
}

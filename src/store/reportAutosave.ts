import { createDailyPdf } from '../pdf/dailyReport'
import { listPastDaysNeedingReportExport, loadDay, updateMeta } from './logs'
import { loadSettings } from './settings'
import { putArchivedReportPdf } from './reportArchive'

function tryDownloadPdf(filename: string, pdfBytes: ArrayBuffer) {
  try {
    const blob = new Blob([pdfBytes], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  } catch {
    /* Browsers may block downloads without a gesture; PDF remains in archive. */
  }
}

/**
 * For any past day with entries and no exported report yet: generate a PDF,
 * store a copy locally, mark the day exported, and try one automatic download
 * (most recent past day only) so the user is not flooded with prompts.
 */
export async function runEndOfDayReportAutosave(): Promise<void> {
  const dates = await listPastDaysNeedingReportExport()
  if (dates.length === 0) return

  const settings = await loadSettings()
  for (let i = 0; i < dates.length; i++) {
    const dateKey = dates[i]!
    const day = await loadDay(dateKey)
    if (day.entries.length === 0 || day.meta.reportExportedAt) continue

    const pdfBytes = await createDailyPdf(day, settings)
    await putArchivedReportPdf(dateKey, pdfBytes)
    await updateMeta({ reportExportedAt: new Date().toISOString() }, dateKey)
    if (i === 0) tryDownloadPdf(`Void-Log-${dateKey}.pdf`, pdfBytes)
  }
}

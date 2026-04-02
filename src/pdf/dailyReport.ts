import { jsPDF } from 'jspdf'
import type { Settings } from '../store/settings'
import type { DailyMeta, LogEntry } from '../store/types'

type DayRecord = {
  dateKey: string
  entries: LogEntry[]
  meta: DailyMeta
}

function fmtTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function hourLabel(hour: number) {
  if (hour === 0) return 'Midnight'
  if (hour === 12) return 'Noon'
  const suffix = hour < 12 ? 'am' : 'pm'
  const h = hour % 12 === 0 ? 12 : hour % 12
  return `${h}:00 ${suffix}`
}

type HourAccum = {
  timeOfDay: string
  intake: string
  voidedSeconds: string
  voidCount: number
  leakageAnyYes: boolean
  urgeAnyYes: boolean
  activity: string
}

function toDayRows(entries: LogEntry[]) {
  const accums: HourAccum[] = Array.from({ length: 24 }, (_, hour) => ({
    timeOfDay: hourLabel(hour),
    intake: '',
    voidedSeconds: '',
    voidCount: 0,
    leakageAnyYes: false,
    urgeAnyYes: false,
    activity: '',
  }))

  const sorted = [...entries].sort((a, b) => a.at.localeCompare(b.at))
  for (const entry of sorted) {
    const hour = new Date(entry.at).getHours()
    const row = accums[hour]
    if (entry.kind === 'ingestion') {
      const intakeText = `${fmtTime(entry.at)} ${entry.ingestionType}: ${entry.item}${entry.amount ? ` (${entry.amount})` : ''}`
      row.intake = row.intake ? `${row.intake} |\n${intakeText}` : intakeText
      continue
    }

    const seconds = entry.durationSeconds ?? (entry.durationMinutes ? entry.durationMinutes * 60 : 0)
    const voidText = `${fmtTime(entry.at)}${entry.amountVoided ? ` ${entry.amountVoided}` : ''}${seconds ? ` (${seconds}s)` : ''}`
    row.voidedSeconds = row.voidedSeconds ? `${row.voidedSeconds} | ${voidText}` : voidText
    row.voidCount += 1
    if (entry.leakageBetween) row.leakageAnyYes = true
    if (entry.urgePresent) row.urgeAnyYes = true
    if (entry.notes) row.activity = row.activity ? `${row.activity} | ${entry.notes}` : entry.notes
  }

  return accums.map((r) => ({
    timeOfDay: r.timeOfDay,
    intake: r.intake,
    voidedSeconds: r.voidedSeconds,
    leakage: r.voidCount > 0 ? (r.leakageAnyYes ? 'Yes' : 'No') : '',
    urge: r.voidCount > 0 ? (r.urgeAnyYes ? 'Yes' : 'No') : '',
    activity: r.activity,
  }))
}

export async function createDailyPdf(day: DayRecord, settings: Settings): Promise<ArrayBuffer> {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const left = 30
  const pageWidth = 612
  const right = pageWidth - 30
  let y = 30

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)

  doc.text('Name', left, y + 9)
  doc.line(left + 28, y + 10, left + 190, y + 10)
  if (settings.fullName?.trim()) doc.text(settings.fullName.trim(), left + 32, y + 8)

  doc.text('Date', left, y + 24)
  doc.line(left + 28, y + 25, left + 190, y + 25)
  doc.text(day.dateKey, left + 32, y + 23)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text('DAILY VOIDING LOG', pageWidth / 2, y + 18, { align: 'center' })
  y += 36

  const headers = [
    'Time of Day',
    'Type & Amount of Food & Fluid Intake',
    'Amount Voided (Seconds)',
    'Leakage (Yes/No)',
    'Was Urge Present (Yes/No)',
    'Activity with Leakage',
  ]

  const colWidths = [76, 138, 84, 64, 74, 116]
  const colStarts: number[] = []
  let runningX = left
  for (const w of colWidths) {
    colStarts.push(runningX)
    runningX += w
  }

  const headerHeight = 32
  const lineHeightPt = 9
  const cellPadTop = 6
  const minRowHeight = 16
  const rows = toDayRows(day.entries)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)

  const rowHeights: number[] = rows.map((row) => {
    const values = [row.timeOfDay, row.intake, row.voidedSeconds, row.leakage, row.urge, row.activity]
    let maxLines = 1
    for (let colIdx = 0; colIdx < values.length; colIdx++) {
      const text = values[colIdx]?.trim() ? values[colIdx] : ' '
      const lines = doc.splitTextToSize(text, colWidths[colIdx] - 4)
      maxLines = Math.max(maxLines, lines.length)
    }
    return Math.max(minRowHeight, cellPadTop + maxLines * lineHeightPt + 4)
  })

  const bodyHeight = rowHeights.reduce((a, h) => a + h, 0)
  const tableHeight = headerHeight + bodyHeight

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setDrawColor(50)
  doc.setLineWidth(0.7)
  doc.rect(left, y, right - left, tableHeight)
  for (let i = 1; i < colStarts.length; i++) {
    doc.line(colStarts[i], y, colStarts[i], y + tableHeight)
  }
  doc.line(left, y + headerHeight, right, y + headerHeight)

  let rowTop = y + headerHeight
  for (let i = 0; i < rows.length; i++) {
    doc.line(left, rowTop + rowHeights[i], right, rowTop + rowHeights[i])
    rowTop += rowHeights[i]
  }

  headers.forEach((text, i) => {
    const lines = doc.splitTextToSize(text, colWidths[i] - 4)
    doc.text(lines, colStarts[i] + 2, y + 9)
  })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)

  rowTop = y + headerHeight
  rows.forEach((row, idx) => {
    const values = [row.timeOfDay, row.intake, row.voidedSeconds, row.leakage, row.urge, row.activity]
    values.forEach((value, colIdx) => {
      const text = value?.trim() ? value : ' '
      const lines = doc.splitTextToSize(text, colWidths[colIdx] - 4)
      let cy = rowTop + cellPadTop + lineHeightPt * 0.85
      for (const line of lines) {
        doc.text(line, colStarts[colIdx] + 2, cy)
        cy += lineHeightPt
      }
    })
    rowTop += rowHeights[idx]
  })

  const footerY = y + tableHeight + 26
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Comments', left, footerY)
  doc.line(left + 54, footerY + 1, right, footerY + 1)
  if (day.meta.comments?.trim()) {
    const comments = doc.splitTextToSize(day.meta.comments.trim(), right - left - 60)
    doc.text(comments.slice(0, 2), left + 58, footerY - 1)
  }

  const padsY = footerY + 18
  doc.text('Number of pads used today', left, padsY)
  doc.line(left + 132, padsY + 1, left + 250, padsY + 1)
  if (day.meta.padsUsed != null) doc.text(String(day.meta.padsUsed), left + 136, padsY - 1)

  return doc.output('arraybuffer') as ArrayBuffer
}

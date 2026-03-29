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

function toDayRows(entries: LogEntry[]) {
  const rows = Array.from({ length: 24 }, (_, hour) => ({
    timeOfDay: hourLabel(hour),
    intake: '',
    voidedSeconds: '',
    leakage: '',
    urge: '',
    activity: '',
  }))

  const sorted = [...entries].sort((a, b) => a.at.localeCompare(b.at))
  for (const entry of sorted) {
    const hour = new Date(entry.at).getHours()
    const row = rows[hour]
    if (entry.kind === 'ingestion') {
      const intakeText = `${fmtTime(entry.at)} ${entry.ingestionType}: ${entry.item}${entry.amount ? ` (${entry.amount})` : ''}`
      row.intake = row.intake ? `${row.intake} | ${intakeText}` : intakeText
      continue
    }

    const seconds = entry.durationSeconds ?? (entry.durationMinutes ? entry.durationMinutes * 60 : 0)
    const voidText = `${fmtTime(entry.at)}${entry.amountVoided ? ` ${entry.amountVoided}` : ''}${seconds ? ` (${seconds}s)` : ''}`
    row.voidedSeconds = row.voidedSeconds ? `${row.voidedSeconds} | ${voidText}` : voidText
    row.leakage = row.leakage ? `${row.leakage}, ${entry.leakageBetween ? 'Yes' : 'No'}` : entry.leakageBetween ? 'Yes' : 'No'
    row.urge = row.urge ? `${row.urge}, ${entry.urgePresent ? 'Yes' : 'No'}` : entry.urgePresent ? 'Yes' : 'No'
    if (entry.notes) row.activity = row.activity ? `${row.activity} | ${entry.notes}` : entry.notes
  }

  return rows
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
  const rowHeight = 18
  const rows = toDayRows(day.entries)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setDrawColor(50)
  doc.setLineWidth(0.7)
  doc.rect(left, y, right - left, headerHeight + rows.length * rowHeight)
  for (let i = 1; i < colStarts.length; i++) {
    doc.line(colStarts[i], y, colStarts[i], y + headerHeight + rows.length * rowHeight)
  }
  doc.line(left, y + headerHeight, right, y + headerHeight)
  for (let i = 1; i <= rows.length; i++) {
    doc.line(left, y + headerHeight + i * rowHeight, right, y + headerHeight + i * rowHeight)
  }

  headers.forEach((text, i) => {
    const lines = doc.splitTextToSize(text, colWidths[i] - 4)
    doc.text(lines, colStarts[i] + 2, y + 9)
  })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  rows.forEach((row, idx) => {
    const rowY = y + headerHeight + idx * rowHeight + 7
    const values = [row.timeOfDay, row.intake, row.voidedSeconds, row.leakage, row.urge, row.activity]
    values.forEach((value, colIdx) => {
      const trimmed = value.length > 48 ? `${value.slice(0, 45)}...` : value
      doc.text(trimmed, colStarts[colIdx] + 2, rowY, { maxWidth: colWidths[colIdx] - 4 })
    })
  })

  const footerY = y + headerHeight + rows.length * rowHeight + 26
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


export type IngestionType = 'Fluid' | 'Food'

export type IngestionEntry = {
  id: string
  kind: 'ingestion'
  at: string // ISO
  ingestionType: IngestionType
  item: string
  amount?: string
}

export type VoidEntry = {
  id: string
  kind: 'void'
  at: string // ISO
  durationSeconds: number
  amountVoided?: string
  leakageBetween: boolean
  urgePresent: boolean
  notes: string
  // Backward compatibility with early data model.
  durationMinutes?: number
}

export type LogEntry = IngestionEntry | VoidEntry

export type DailyMeta = {
  padsUsed: number | null
  comments: string
  /** ISO timestamp when a PDF was generated, shared, or end-of-day auto-saved. */
  reportExportedAt: string | null
}


import { loadDay, updateMeta } from '../store/logs'
import { todayKey } from '../store/utils'
import { createDailyPdf } from '../pdf/dailyReport'
import { loadSettings } from '../store/settings'

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

export function renderReportPage(): { html: string; bind: () => void } {
  const html = `
    <section class="card">
      <h1 class="h1">Daily report</h1>
      <p class="muted">Generate a PDF for medical records.</p>

      <div class="panel">
        <div class="kvs">
          <div class="kv"><span class="k">Date</span><span class="v" id="r-date">${todayKey()}</span></div>
          <div class="kv"><span class="k">Entries</span><span class="v" id="r-count">…</span></div>
        </div>
      </div>
    </section>

    <section class="card">
      <h2 class="h2">Add daily notes</h2>
      <form id="meta-form" class="form">
        <label class="field">
          <span class="label">Pads used today</span>
          <input name="padsUsed" class="input" inputmode="numeric" pattern="[0-9]*" placeholder="0" />
        </label>
        <label class="field">
          <span class="label">Comments</span>
          <textarea name="comments" class="input" rows="4" placeholder="Anything important about today…"></textarea>
        </label>
        <button class="btn btn-primary" type="submit">Save notes</button>
      </form>
    </section>

    <section class="card">
      <h2 class="h2">PDF</h2>
      <div class="grid2">
        <button class="btn btn-primary" id="btn-generate">Generate PDF</button>
        <button class="btn" id="btn-share">Share / email</button>
      </div>
      <div class="muted" id="pdf-status" style="margin-top:10px"></div>
      <div class="divider"></div>
      <div class="muted">
        On iPhone, use “Share / email” to open the share sheet (Mail, Messages, etc).
      </div>
    </section>
  `

  const bind = () => {
    const status = document.getElementById('pdf-status')!
    const metaForm = document.getElementById('meta-form') as HTMLFormElement | null

    const hydrate = async () => {
      const day = await loadDay()
      const countEl = document.getElementById('r-count')!
      countEl.textContent = String(day.entries.length)
      const padsInput = metaForm?.elements.namedItem('padsUsed') as HTMLInputElement | null
      const commentsInput = metaForm?.elements.namedItem('comments') as HTMLTextAreaElement | null
      if (padsInput) padsInput.value = day.meta.padsUsed == null ? '' : String(day.meta.padsUsed)
      if (commentsInput) commentsInput.value = day.meta.comments || ''
    }

    hydrate().catch(() => {
      status.textContent = 'Could not load today’s data.'
    })

    metaForm?.addEventListener('submit', async (e) => {
      e.preventDefault()
      const fd = new FormData(metaForm)
      const padsRaw = String(fd.get('padsUsed') || '').trim()
      const padsUsed = padsRaw === '' ? null : Number(padsRaw)
      const comments = String(fd.get('comments') || '')
      await updateMeta({
        padsUsed: padsUsed != null && Number.isFinite(padsUsed) ? Math.max(0, Math.round(padsUsed)) : null,
        comments,
      })
      status.textContent = 'Saved.'
      setTimeout(() => (status.textContent = ''), 1500)
      await hydrate()
    })

    async function buildPdfFile() {
      const [day, settings] = await Promise.all([loadDay(), loadSettings()])
      const pdfBytes = await createDailyPdf(day, settings)
      const filename = `Void-Log-${day.dateKey}.pdf`
      return { pdfBytes, filename }
    }

    document.getElementById('btn-generate')?.addEventListener('click', async () => {
      status.textContent = 'Generating…'
      try {
        const { pdfBytes, filename } = await buildPdfFile()
        const blob = new Blob([pdfBytes], { type: 'application/pdf' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        a.click()
        URL.revokeObjectURL(url)
        status.textContent = 'Downloaded.'
      } catch (err) {
        status.textContent = `Could not generate PDF: ${escapeHtml(String(err))}`
      }
    })

    document.getElementById('btn-share')?.addEventListener('click', async () => {
      status.textContent = 'Preparing…'
      try {
        const { pdfBytes, filename } = await buildPdfFile()
        const file = new File([pdfBytes], filename, { type: 'application/pdf' })

        // iOS share sheet (preferred)
        const nav: any = navigator
        if (nav.share && nav.canShare?.({ files: [file] })) {
          await nav.share({
            title: 'Daily void log',
            text: 'Daily void tracking report (PDF).',
            files: [file],
          })
          status.textContent = 'Shared.'
          return
        }

        // Fallback: download and provide mailto
        const blob = new Blob([pdfBytes], { type: 'application/pdf' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        a.click()
        URL.revokeObjectURL(url)

        const subject = encodeURIComponent(`Void log report ${todayKey()}`)
        const body = encodeURIComponent(`Attached is the void tracking report PDF for ${todayKey()}.\n\n(If no attachment: please attach the downloaded PDF named ${filename}.)`)
        location.href = `mailto:?subject=${subject}&body=${body}`
        status.textContent = 'Downloaded (attach it to your email).'
      } catch (err) {
        status.textContent = `Could not share: ${escapeHtml(String(err))}`
      }
    })
  }

  return { html, bind }
}


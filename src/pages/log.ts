import { addEntry, deleteEntry, loadDay } from '../store/logs'
import type { IngestionType, LogEntry } from '../store/types'
import { uid } from '../store/utils'

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function formatTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function entryRow(e: LogEntry) {
  if (e.kind === 'ingestion') {
    const detail = [e.ingestionType, e.item, e.amount ? `(${e.amount})` : ''].filter(Boolean).join(' ')
    return `
      <div class="row">
        <div class="row-main">
          <div class="row-title">${escapeHtml(detail)}</div>
          <div class="row-sub">${formatTime(e.at)} · Intake</div>
        </div>
        <button class="btn btn-ghost" data-del="${e.id}" aria-label="Delete entry">Delete</button>
      </div>
    `
  }
  const seconds = e.durationSeconds ?? (e.durationMinutes ? e.durationMinutes * 60 : 0)
  const voidDetail = e.amountVoided ? ` · Amount: ${escapeHtml(e.amountVoided)}` : ''
  return `
    <div class="row">
      <div class="row-main">
        <div class="row-title">Void · ${seconds} sec${voidDetail}</div>
        <div class="row-sub">${formatTime(e.at)} · Urge: ${e.urgePresent ? 'Yes' : 'No'} · Leakage: ${e.leakageBetween ? 'Yes' : 'No'}</div>
        ${e.notes ? `<div class="row-notes">${escapeHtml(e.notes)}</div>` : ''}
      </div>
      <button class="btn btn-ghost" data-del="${e.id}" aria-label="Delete entry">Delete</button>
    </div>
  `
}

export function renderLogPage(): { html: string; bind: () => void } {
  const html = `
    <section class="card">
      <h1 class="h1">Today</h1>
      <p class="muted">Tap one button, fill a few fields, save.</p>

      <div class="grid2">
        <button class="btn btn-primary" id="open-intake">Add food / fluid</button>
        <button class="btn btn-primary" id="open-void">Add void</button>
      </div>

      <div class="divider"></div>

      <div id="form-intake" class="panel hidden" aria-hidden="true">
        <h2 class="h2">Food / fluid</h2>
        <form id="intake-form" class="form">
          <label class="field">
            <span class="label">Type</span>
            <select name="ingestionType" class="input">
              <option>Fluid</option>
              <option>Food</option>
            </select>
          </label>
          <label class="field">
            <span class="label">What was it?</span>
            <input name="item" class="input" inputmode="text" autocomplete="off" required />
          </label>
          <label class="field">
            <span class="label">Amount (optional)</span>
            <input name="amount" class="input" inputmode="text" autocomplete="off" placeholder="e.g. 8 oz / 1 cup / small snack" />
          </label>
          <div class="grid2">
            <button class="btn btn-primary" type="submit">Save</button>
            <button class="btn" type="button" id="cancel-intake">Cancel</button>
          </div>
        </form>
      </div>

      <div id="form-void" class="panel hidden" aria-hidden="true">
        <h2 class="h2">Void</h2>
        <form id="void-form" class="form">
          <label class="field">
            <span class="label">Amount voided</span>
            <input name="amountVoided" class="input" inputmode="text" autocomplete="off" placeholder="e.g. small / medium / 200 ml" />
          </label>
          <label class="field">
            <span class="label">Void duration (seconds)</span>
            <input name="durationSeconds" class="input" inputmode="numeric" pattern="[0-9]*" required />
          </label>
          <label class="field checkbox">
            <input name="leakageBetween" type="checkbox" />
            <span>Leakage since last void?</span>
          </label>
          <label class="field checkbox">
            <input name="urgePresent" type="checkbox" />
            <span>Urge present?</span>
          </label>
          <label class="field">
            <span class="label">Notes (activity with leakage)</span>
            <textarea name="notes" class="input" rows="3" placeholder="Walking, sitting, sleeping, coughing, etc."></textarea>
          </label>
          <div class="grid2">
            <button class="btn btn-primary" type="submit">Save</button>
            <button class="btn" type="button" id="cancel-void">Cancel</button>
          </div>
        </form>
      </div>
    </section>

    <section class="card">
      <h2 class="h2">Entries</h2>
      <div id="entries" class="list">
        <div class="muted" id="entries-loading">Loading…</div>
      </div>
    </section>
  `

  const bind = () => {
    const intakePanel = document.getElementById('form-intake')!
    const voidPanel = document.getElementById('form-void')!

    const show = (panel: HTMLElement) => {
      ;[intakePanel, voidPanel].forEach((p) => {
        p.classList.add('hidden')
        p.setAttribute('aria-hidden', 'true')
      })
      panel.classList.remove('hidden')
      panel.setAttribute('aria-hidden', 'false')
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
    const hideAll = () => {
      ;[intakePanel, voidPanel].forEach((p) => {
        p.classList.add('hidden')
        p.setAttribute('aria-hidden', 'true')
      })
    }

    document.getElementById('open-intake')?.addEventListener('click', () => show(intakePanel))
    document.getElementById('open-void')?.addEventListener('click', () => show(voidPanel))
    document.getElementById('cancel-intake')?.addEventListener('click', hideAll)
    document.getElementById('cancel-void')?.addEventListener('click', hideAll)

    const entriesEl = document.getElementById('entries')!

    const refresh = async () => {
      const day = await loadDay()
      if (!day.entries.length) {
        entriesEl.innerHTML = `<div class="muted">No entries yet today.</div>`
        return
      }
      entriesEl.innerHTML = day.entries.map(entryRow).join('')
    }

    refresh().catch(() => {
      entriesEl.innerHTML = `<div class="error">Could not load entries.</div>`
    })

    entriesEl.addEventListener('click', async (e) => {
      const target = e.target as HTMLElement
      const id = target.getAttribute('data-del')
      if (!id) return
      await deleteEntry(id)
      await refresh()
    })

    const intakeForm = document.getElementById('intake-form') as HTMLFormElement | null
    intakeForm?.addEventListener('submit', async (e) => {
      e.preventDefault()
      const fd = new FormData(intakeForm)
      const ingestionType = (fd.get('ingestionType') || 'Fluid') as IngestionType
      const item = String(fd.get('item') || '').trim()
      const amount = String(fd.get('amount') || '').trim()
      if (!item) return
      await addEntry({
        id: uid(),
        kind: 'ingestion',
        at: new Date().toISOString(),
        ingestionType,
        item,
        amount: amount || undefined,
      })
      intakeForm.reset()
      hideAll()
      await refresh()
    })

    const voidForm = document.getElementById('void-form') as HTMLFormElement | null
    voidForm?.addEventListener('submit', async (e) => {
      e.preventDefault()
      const fd = new FormData(voidForm)
      const durationSeconds = Number(fd.get('durationSeconds') || 0)
      if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return
      await addEntry({
        id: uid(),
        kind: 'void',
        at: new Date().toISOString(),
        durationSeconds: Math.round(durationSeconds),
        amountVoided: String(fd.get('amountVoided') || '').trim() || undefined,
        leakageBetween: fd.get('leakageBetween') === 'on',
        urgePresent: fd.get('urgePresent') === 'on',
        notes: String(fd.get('notes') || '').trim(),
      })
      voidForm.reset()
      hideAll()
      await refresh()
    })
  }

  return { html, bind }
}


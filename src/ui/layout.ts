import type { RouteName } from '../router'
import type { AppStatus } from '../pwa'

export function renderLayout(active: RouteName, mainHtml: string, appStatus: AppStatus) {
  const statusLabel =
    appStatus === 'offline' ? 'Offline mode' : appStatus === 'updating' ? 'Updating' : 'Up to date'

  return `
  <div class="app">
    <header class="topbar">
      <div class="brand">
        <div class="brand-title">Wellness Log</div>
        <div class="brand-subtitle">Simple daily tracking</div>
      </div>
      <div id="app-status" class="status-pill status-${appStatus}" aria-live="polite">${statusLabel}</div>
    </header>

    <main class="main" role="main">
      ${mainHtml}
    </main>

    <nav class="tabbar" aria-label="Main navigation">
      <a class="tab ${active === 'log' ? 'active' : ''}" href="#/log" data-nav="log">Log</a>
      <a class="tab ${active === 'report' ? 'active' : ''}" href="#/report" data-nav="report">Report</a>
      <a class="tab ${active === 'settings' ? 'active' : ''}" href="#/settings" data-nav="settings">Settings</a>
    </nav>
  </div>
  `
}


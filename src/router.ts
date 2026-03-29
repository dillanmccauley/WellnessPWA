export type RouteName = 'log' | 'report' | 'settings'

export function route(): { name: RouteName } {
  const hash = location.hash || '#/log'
  const path = hash.replace(/^#/, '')
  const seg = path.split('/').filter(Boolean)[0]
  if (seg === 'report' || seg === 'settings' || seg === 'log') return { name: seg }
  return { name: 'log' }
}

export function startRouter(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  if (!location.hash) location.hash = '#/log'
  onChange()
}


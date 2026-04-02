/** iOS only reliably allows the notification prompt for installed PWAs opened from the Home Screen. */
export function isLikelyIos(): boolean {
  const ua = navigator.userAgent
  if (/iPad|iPhone|iPod/i.test(ua)) return true
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
}

export function isStandalonePwa(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean }
  if (nav.standalone === true) return true
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches
  )
}

/** Non-HTTPS (except localhost) blocks the Notifications API. */
export function notificationsBlockedByInsecureContext(): boolean {
  return !window.isSecureContext
}

export function blockingMessageBeforeNotifyRequest(): string | null {
  if (!('Notification' in window)) {
    return 'Notifications are not supported on this browser. On iPhone you need iOS 16.4 or later for web app notifications.'
  }
  if (notificationsBlockedByInsecureContext()) {
    return 'This page is not loaded over HTTPS. iPhone blocks notification permission on plain http (for example a dev URL like http://192.168.x.x). Use https or a hosted build, or test on localhost from a desktop browser.'
  }
  if (isLikelyIos() && !isStandalonePwa()) {
    return 'On iPhone, open this app using the Home Screen icon — not inside Safari. Close this tab, then tap the Wellness Log icon on your home screen and tap Allow notifications again.'
  }
  return null
}

export function messageForPermission(perm: NotificationPermission): string {
  if (perm === 'granted') return 'Notifications allowed.'
  if (perm === 'default') {
    return 'No choice was made. If no popup appeared, use the Home Screen icon (iPhone) or check that this site uses https.'
  }
  if (isLikelyIos()) {
    return 'Notifications are blocked. On iPhone: Settings → Notifications → Wellness Log (or Settings → Apps → Safari → Notifications for websites), or reset the site’s permissions in Safari and try again from the Home Screen icon.'
  }
  return 'Notifications not allowed. You can change this in your browser’s site settings for this page.'
}

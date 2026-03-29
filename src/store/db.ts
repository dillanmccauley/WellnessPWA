import localforage from 'localforage'

export const db = localforage.createInstance({
  name: 'wellness-tracking-pwa',
  storeName: 'data',
})


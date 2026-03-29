import './style.css'
import { mountApp } from './app'
import { registerPwa } from './pwa'

registerPwa()
mountApp(document.querySelector<HTMLDivElement>('#app')!)

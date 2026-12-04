import { isGeinstalleerd } from './installatie'

/*
 * De pistekaart (1,1 MB) zit niet meer in de precache van de service worker, zodat hij niet meteen bij
 * het eerste bezoek via de QR-code binnenkomt. In de app op het beginscherm (die mee de berg op gaat)
 * halen we hem rustig op de achtergrond op; de service worker bewaart hem dan in 'tweeslag-kaart'
 * (vite.config.ts), zodat Kaart ook zonder bereik werkt. In de browser gebeurt dat pas als je Kaart opent.
 */
const KAART = `${import.meta.env.BASE_URL}img/pistekaart.webp`

export function bewaarPistekaart() {
  if (!isGeinstalleerd() || !('serviceWorker' in navigator)) return
  const haal = () => {
    // Pas als de service worker de pagina beheert, anders komt de kaart niet in zijn cache
    if (!navigator.serviceWorker.controller) return
    fetch(KAART).catch(() => {})
  }
  // Safari kent requestIdleCallback niet
  const later = () =>
    typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback(haal, { timeout: 10_000 })
      : setTimeout(haal, 4000)
  navigator.serviceWorker.ready.then(() => {
    if (navigator.serviceWorker.controller) later()
    else navigator.serviceWorker.addEventListener('controllerchange', later, { once: true })
  })
}

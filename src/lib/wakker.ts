import { useEffect } from 'react'

/*
 * Houdt het scherm aan zolang `actief` waar is en de app zichtbaar is (Screen Wake Lock API).
 * App.tsx zet hem aan zolang Zuinig op de berg uit staat; gaat Zuinig aan (zelf of door een lege
 * batterij), dan laten we het slot meteen los.
 * De telefoon laat het slot zelf los als je van de app wegschakelt; bij terugkomen (visibilitychange)
 * vragen we het opnieuw aan. Lukt het niet (bijv. batterijbesparing), dan proberen we het bij
 * de volgende tik nog eens. Kan de browser het helemaal niet, dan gebeurt er niets (geen melding).
 *
 * Ondersteuning: Chrome op Android al lang. iPhone: Safari vanaf iOS 16.4, maar in een app op het
 * beginscherm (zoals Wispo meestal draait) pas betrouwbaar vanaf iOS 18.4; daarvoor faalt hij stil
 * en gaat het scherm gewoon op slot.
 */
export function useSchermWakker(actief: boolean) {
  useEffect(() => {
    if (!actief || !('wakeLock' in navigator)) return
    let slot: WakeLockSentinel | null = null
    let weg = false

    const vraag = async () => {
      if (weg || document.visibilityState !== 'visible' || (slot && !slot.released)) return
      try {
        slot = await navigator.wakeLock.request('screen')
        // Intussen naar een ander scherm: meteen weer loslaten
        if (weg) void slot.release()
      } catch {
        slot = null
      }
    }

    const opZichtbaar = () => void vraag()
    document.addEventListener('visibilitychange', opZichtbaar)
    document.addEventListener('pointerdown', opZichtbaar)
    void vraag()
    return () => {
      weg = true
      document.removeEventListener('visibilitychange', opZichtbaar)
      document.removeEventListener('pointerdown', opZichtbaar)
      void slot?.release()
    }
  }, [actief])
}

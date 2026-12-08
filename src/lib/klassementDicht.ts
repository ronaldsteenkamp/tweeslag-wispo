import { config } from '../config'
import { useBackend } from './backend'
import { nu, useNu } from './nu'
import { lokaalNaarDate } from './tijd'

/*
 * De laatste dagen is de stand geheim (config.klassementDicht tot config.thuiskomst), zodat de
 * prijsuitreiking in de terugbus een verrassing is. Alleen afgeplakt in de app: de prijsuitreiking
 * zelf en de beheerders halen de stand gewoon op.
 */

const dicht = lokaalNaarDate(config.klassementDicht).getTime()
const thuis = lokaalNaarDate(config.thuiskomst).getTime()

/** Is het scorebord op dit moment afgeplakt? (los van wie er kijkt) */
export function klassementDicht(t: Date = nu()): boolean {
  const ms = t.getTime()
  return ms >= dicht && ms < thuis
}

/** Afgeplakt, en ververst vanzelf als het tijdstip voorbijkomt (ook bij een andere testtijd) */
export function useKlassementDicht(): boolean {
  return klassementDicht(useNu(30_000))
}

/** Moet deze kijker de stand níet zien? Beheerders zien hem altijd */
export function useStandVerborgen(): boolean {
  const dicht = useKlassementDicht()
  const { beheerder } = useBackend()
  return dicht && !beheerder
}

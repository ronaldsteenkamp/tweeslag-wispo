import { config } from '../config'
import { schrijfEnMeld, useOpgeslagen } from './opslag'

/*
 * Schakelaar voor de nieuwe prijsuitreiking (zie config.nieuwePrijsuitreiking).
 * In de stand 'test' ziet alleen wie de app één keer opende met #nieuwpodium de nieuwe versie;
 * dat wordt op die telefoon bewaard. Met #oudpodium gaat het weer terug.
 */

const SLEUTEL = 'nieuwePrijsuitreiking.test'

/** Verwerkt #nieuwpodium of #oudpodium uit het adres. Geeft true als het adres zo'n schakelaar was. */
export function verwerkPodiumSchakelaar(hash: string): boolean {
  if (config.nieuwePrijsuitreiking !== 'test') return false
  if (hash !== 'nieuwpodium' && hash !== 'oudpodium') return false
  schrijfEnMeld(SLEUTEL, hash === 'nieuwpodium')
  return true
}

/** Moet de prijsuitreiking de nieuwe versie tonen? */
export function useNieuwePrijsuitreiking(): boolean {
  const [test] = useOpgeslagen<boolean>(SLEUTEL, false)
  if (config.nieuwePrijsuitreiking === 'aan') return true
  return config.nieuwePrijsuitreiking === 'test' && test
}

// ---------- Avondceremonie (config.avondPrijsuitreiking) ----------

const AVOND = 'avondPrijsuitreiking.test'

/** Verwerkt #avondpodium of #gewoonpodium uit het adres. Geeft true als het adres zo'n schakelaar was. */
export function verwerkAvondSchakelaar(hash: string): boolean {
  if (config.avondPrijsuitreiking !== 'test') return false
  if (hash !== 'avondpodium' && hash !== 'gewoonpodium') return false
  schrijfEnMeld(AVOND, hash === 'avondpodium')
  return true
}

/** Toont het podium de avondceremonie? */
export function useAvondPrijsuitreiking(): boolean {
  const [test] = useOpgeslagen<boolean>(AVOND, false)
  if (config.avondPrijsuitreiking === 'aan') return true
  return config.avondPrijsuitreiking === 'test' && test
}

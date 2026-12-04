/*
 * De bewegingstokens uit theme.css (--duur-*, --gemak*, --veer) voor animaties in JavaScript
 * (Web Animations, requestAnimationFrame). Zo houden JS en CSS dezelfde maat.
 */

const lees = (naam: string) => getComputedStyle(document.documentElement).getPropertyValue(naam).trim()

/** Een duur-token in milliseconden, bijv. duur('--duur-weg') → 180 */
export function duur(naam: string, anders: number): number {
  const w = lees(naam)
  const n = parseFloat(w)
  if (!Number.isFinite(n)) return anders
  return w.endsWith('ms') ? n : n * 1000
}

/** Een curve-token als easing-tekst, bijv. curve('--gemak') → 'cubic-bezier(0.2, 0.8, 0.2, 1)' */
export function curve(naam: string, anders: string): string {
  return lees(naam) || anders
}

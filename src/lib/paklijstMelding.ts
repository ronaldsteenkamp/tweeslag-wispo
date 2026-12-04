import { CATEGORIE_ALGEMEEN, CATEGORIE_SPECIAAL, UITVINKEN, VOORTGANG, type Niveau } from './paklijstTeksten'

/*
 * Kiest en vult de melding bovenaan de Paklijst (teksten: lib/paklijstTeksten.ts).
 * Willekeurig, maar nooit twee keer achter elkaar dezelfde tekst: de laatst gekozen index wordt per
 * pool onthouden (in het geheugen, dus zolang de app open is).
 */

export type MeldingSoort = 'voortgang' | 'uit' | 'categorie'

export interface Melding {
  soort: MeldingSoort
  /** Sjabloon met {n}, {totaal} enz.; wordt bij het tekenen ingevuld met de stand van dat moment */
  sjabloon: string
  /** Bij 'categorie': welk onderwerp, voor de naam en de kleur */
  categorie?: string
  /** Telt op bij elke nieuwe melding (key voor de binnenkomst-animatie) */
  nr: number
}

const laatste = new Map<string, number>()

function kies(pool: string[], sleutel: string) {
  if (!pool.length) return ''
  const vorige = laatste.get(sleutel)
  let i = Math.floor(Math.random() * pool.length)
  // nooit dezelfde als de vorige keer: schuif door naar een andere
  if (pool.length > 1 && i === vorige) i = (i + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length
  laatste.set(sleutel, i)
  return pool[i]
}

export function niveau(klaar: number, totaal: number): Niveau {
  if (totaal > 0 && klaar >= totaal) return 'top'
  if (klaar <= 0) return 'leeg'
  if (klaar === 1) return 'een'
  const p = klaar / totaal
  if (p < 0.2) return 'groen'
  if (p < 0.45) return 'blauw'
  if (p < 0.75) return 'rood'
  return 'zwart'
}

export const kiesVoortgang = (klaar: number, totaal: number) => {
  const n = niveau(klaar, totaal)
  return kies(VOORTGANG[n], n)
}

export const kiesUitvinken = () => kies(UITVINKEN, 'uit')

export function kiesCategorie(categorie: string) {
  const eigen = CATEGORIE_SPECIAAL[categorie]
  return eigen?.length ? kies(eigen, `cat:${categorie}`) : kies(CATEGORIE_ALGEMEEN, 'cat')
}

export function vulIn(
  sjabloon: string,
  w: { klaar: number; totaal: number; dagen: number; categorie?: string },
) {
  const pct = w.totaal ? Math.floor((w.klaar / w.totaal) * 100) : 0
  const waarden: Record<string, string> = {
    n: String(w.klaar),
    totaal: String(w.totaal),
    rest: String(Math.max(0, w.totaal - w.klaar)),
    pct: String(pct),
    nachtjes: `${w.dagen} ${w.dagen === 1 ? 'nachtje' : 'nachtjes'}`,
    categorie: w.categorie ?? '',
  }
  const tekst = sjabloon.replace(/\{(\w+)\}/g, (heel, naam: string) => waarden[naam] ?? heel)
  // een categorienaam vooraan de zin met een hoofdletter
  return tekst.charAt(0).toUpperCase() + tekst.slice(1)
}

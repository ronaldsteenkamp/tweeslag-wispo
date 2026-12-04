import { CATEGORIE_ALGEMEEN, CATEGORIE_SPECIAAL, UITVINKEN, VOORTGANG, type Niveau } from './paklijstTeksten'

/*
 * Kiest en vult de melding bovenaan de Paklijst (teksten: lib/paklijstTeksten.ts).
 *
 * Voortgang is vast: bij hetzelfde aantal ingepakte spullen ziet iedereen dezelfde tekst (zie
 * vasteVoortgang). Een compleet onderwerp ook: per onderwerp en per dag één tekst (zie vasteCategorie).
 * Alleen uitvinken is willekeurig, maar nooit twee keer achter elkaar dezelfde: de laatst gekozen
 * index wordt onthouden (zolang de app open is).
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

/**
 * De vaste voortgangstekst. Telt alleen de standaardlijst (`std` van `stdTotaal`), want eigen spullen
 * verschillen per persoon; `klaar`/`totaal` = alles samen (ook eigen spullen).
 * - Binnen een pistekleur krijgt elk aantal de volgende tekst uit de pool: het eerste aantal van dat
 *   niveau de eerste tekst, enzovoort (zijn er meer aantallen dan teksten, dan begint hij opnieuw).
 * - Leeg, één ding en de top hebben maar één moment: daar wisselt de tekst per dag (voor iedereen gelijk).
 * - De top pas als alles erin zit, ook eigen spullen; tot dan blijft het op zwart.
 */
export function vasteVoortgang(w: { std: number; stdTotaal: number; klaar: number; totaal: number; dag: number }) {
  // zonder standaardlijst (alleen eigen spullen): dan maar alles tellen
  const T = w.stdTotaal || w.totaal
  let s = w.stdTotaal ? w.std : w.klaar
  if (w.totaal > 0 && w.klaar >= w.totaal) s = T
  else s = Math.min(s, T - 1)
  // al eigen spullen ingepakt maar nog niks van de standaardlijst: geen 'lege tas'
  if (s === 0 && w.klaar > 0) s = 1
  const n = niveau(s, T)
  const pool = VOORTGANG[n]
  if (!pool.length) return ''
  if (n === 'leeg' || n === 'een' || n === 'top') return pool[((w.dag % pool.length) + pool.length) % pool.length]
  let eerste = s
  while (eerste > 2 && niveau(eerste - 1, T) === n) eerste--
  return pool[(s - eerste) % pool.length]
}

/** Dagnummer van de (app-)datum, voor de teksten die per dag wisselen */
export const dagNummer = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)

export const kiesUitvinken = () => kies(UITVINKEN, 'uit')

/** Vast getal bij een naam, zodat elk onderwerp op dezelfde dag op een andere plek in de pool begint */
const naamGetal = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/**
 * De tekst bij een compleet onderwerp: voor iedereen gelijk. Elk onderwerp heeft per dag één tekst
 * uit zijn eigen teksten (of de algemene, als het er geen heeft); de volgende dag de volgende.
 */
export function vasteCategorie(categorie: string, dag: number) {
  const eigen = CATEGORIE_SPECIAAL[categorie]
  const pool = eigen?.length ? eigen : CATEGORIE_ALGEMEEN
  if (!pool.length) return ''
  return pool[(naamGetal(categorie) + dag) % pool.length]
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

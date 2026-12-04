import { useEffect, useState } from 'react'
import { draaitAlsApp } from './installatie'
import { isTestmodus } from './nu'
import { bewaard, schrijf } from './opslag'
import { minderBeweging } from './zuinig'

/*
 * Eenmalige intro bij de allereerste start vanaf het beginscherm (concept C 'Uit de mist',
 * design-review/welkom). Het is de gewone opstart (main.tsx: het logo van het laadscherm groeit weg,
 * Home groeit naar volledig scherm) met één beweging meer: de verre bergen van Home komen achter de
 * voorste kam omhoog, de vlag gaat op La Meije en de tekst van de kop verschijnt. Daarna schuift het
 * skipas-blad omhoog (App wacht met useNaIntro). Daarna start de app gewoon direct.
 *
 * Testmodus: ?test=1&intro=1 speelt hem nog eens af (zonder iets te bewaren).
 */
const GEHAD = 'intro.gehad'
/** Hoe lang de intro duurt vanaf het tekenen van Home (laadscherm vervaagt na ± 0,1 s) */
export const INTRO_DUUR = 1450

let bezig = false
const wachters = new Set<() => void>()

/** Vóór het eerste tekenen: komt er een intro? Zo ja, dan staat hij meteen als bezig gemarkeerd. */
export function bepaalIntro(): boolean {
  const proef = isTestmodus() && new URLSearchParams(window.location.search).get('intro') === '1'
  const eerste = draaitAlsApp() && !bewaard(GEHAD) && !bewaard('welkom.gehad') && !bewaard('naam')
  if (!proef && !eerste) return false
  if (eerste) schrijf(GEHAD, true)
  if (minderBeweging() || document.documentElement.hasAttribute('data-zuinig')) return false
  bezig = true
  return true
}

/** De intro is klaar (of afgebroken): het skipas-blad mag komen */
export function introKlaar() {
  if (!bezig) return
  bezig = false
  wachters.forEach((f) => f())
  wachters.clear()
}

/** false zolang de intro loopt */
export function useNaIntro(): boolean {
  const [klaar, setKlaar] = useState(!bezig)
  useEffect(() => {
    if (klaar) return
    const f = () => setKlaar(true)
    wachters.add(f)
    if (!bezig) f()
    return () => {
      wachters.delete(f)
    }
  }, [klaar])
  return klaar
}

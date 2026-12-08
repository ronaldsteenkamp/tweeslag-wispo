import { useEffect, useState } from 'react'
import { config } from '../config'
import { datumISO, lokaalNaarDate } from './tijd'

/*
 * App-tijd: de klok waar alles wat met de reis te maken heeft naar kijkt (fase, aftelling,
 * programma van vandaag, challenges, stemmingen). Gewoon de echte tijd, behalve in testmodus.
 *
 * Testmodus (alleen voor wie de app één keer opent met ?test=1; ?test=0 zet hem weer uit):
 * een paneel om de app-tijd te verzetten (zie components/TestPaneel.tsx). Het verzette moment
 * loopt gewoon door, en blijft bewaard tot je op 'Echte tijd' tikt.
 *
 * Gebruik echteNu() (of Date.now()) voor alles wat iets bewaart of naar de server stuurt:
 * badges, het wissen na de testperiode, cachetijden. Anders kan testen echte voortgang wissen.
 *
 * Test-URL's: ?test=1&fase=voor|vertrekdag|tijdens|na, &dag=1..10, &tijd=18:30, of
 * &nu=2027-03-08T10:00. ?unlock=1 opent het spel en alle challenges direct.
 * ?test=1&welkom=1 toont het welkomstscherm van de QR-code (zie bekijkWelkom).
 */

const params = new URLSearchParams(window.location.search)
// Eigen voorvoegsel: niet 'tweeslag-wispo.', zodat het nooit met de persoonsdata meegaat en
// 'Reset lokale data' het laat staan
const TESTSLEUTEL = 'tweeslag-wispo-test'

interface TestStand {
  /** Het gekozen moment (ms) en wanneer dat gekozen werd (echte tijd, ms) */
  verzet: { doel: number; op: number } | null
  /** Testdata tonen (zie lib/testdata.ts) */
  data: boolean
  /** Paneel ingeklapt */
  klein: boolean
  /** Randgeval voor het podium van de prijsuitreiking (zie lib/testdata.ts) */
  podium?: PodiumTest
}

export type PodiumTest = 'gewoon' | 'gelijk' | 'weinig' | 'leeg' | 'lang'

function leesTest(): TestStand | null {
  try {
    const ruw = window.localStorage.getItem(TESTSLEUTEL)
    return ruw ? (JSON.parse(ruw) as TestStand) : null
  } catch {
    return null
  }
}
function bewaarTest(s: TestStand | null) {
  try {
    if (s) window.localStorage.setItem(TESTSLEUTEL, JSON.stringify(s))
    else window.localStorage.removeItem(TESTSLEUTEL)
  } catch {
    // Privémodus: dan alleen tot herladen
  }
}

let test: TestStand | null = params.get('test') === '0' ? null : leesTest()
if (params.get('test') === '0') bewaarTest(null)
if (params.get('test') === '1' && !test) test = { verzet: null, data: false, klein: false }

// ---------- reismomenten (één plek: config.ts) ----------

/** De dagen van de reis, 'JJJJ-MM-DD' (dag 1 = vertrekdag, dag 10 = thuiskomst) */
export const REISDAGEN: string[] = (() => {
  const eerste = lokaalNaarDate(`${config.vertrek.slice(0, 10)}T12:00`).getTime()
  const laatste = config.thuiskomst.slice(0, 10)
  const uit: string[] = []
  for (let i = 0; i < 31; i++) {
    const d = datumISO(new Date(eerste + i * 864e5))
    uit.push(d)
    if (d >= laatste) break
  }
  return uit
})()

/** Een logisch moment binnen een fase (voor de knoppen en ?fase=) */
export function momentVoorFase(fase: string, dag?: number, tijd?: string): number | null {
  const t = (iso: string, standaard: string) => lokaalNaarDate(`${iso}T${tijd ?? standaard}`).getTime()
  if (fase === 'voor') return t(datumISO(new Date(lokaalNaarDate(config.vertrek).getTime() - 7 * 864e5)), '20:00')
  if (fase === 'vertrekdag') return t(REISDAGEN[0], '15:00')
  if (fase === 'tijdens') {
    // Dag 1 is de vertrekdag: de bus vertrekt pas 's avonds
    const n = Math.min(REISDAGEN.length, Math.max(1, dag ?? 3))
    return t(REISDAGEN[n - 1], n === 1 ? config.vertrek.slice(11) : n === REISDAGEN.length ? '09:00' : '11:00')
  }
  if (fase === 'na') return t(datumISO(new Date(lokaalNaarDate(config.thuiskomst).getTime() + 2 * 864e5)), '20:00')
  return null
}

// ---------- startmoment uit het adres ----------

const uitAdres = (() => {
  const waarde = params.get('nu')
  if (waarde) {
    const t = lokaalNaarDate(waarde.includes('T') ? waarde : `${waarde}T${params.get('tijd') ?? '09:00'}`).getTime()
    return Number.isNaN(t) ? null : t
  }
  const fase = params.get('fase')
  if (!fase) return null
  const dag = params.get('dag')
  return momentVoorFase(fase, dag ? Number(dag) : undefined, params.get('tijd') ?? undefined)
})()

if (uitAdres !== null) {
  if (test) {
    test = { ...test, verzet: { doel: uitAdres, op: Date.now() } }
    // Uit het adres halen: anders zet herladen de tijd terug naar wat je in het paneel veranderde
    const url = new URL(window.location.href)
    for (const p of ['fase', 'dag', 'tijd', 'nu']) url.searchParams.delete(p)
    window.history.replaceState(window.history.state, '', url)
  }
}
// Het welkomstscherm bekijken: niet bewaard, dus herladen sluit het
let welkomBekijken = test !== null && params.get('welkom') === '1'
if (params.has('welkom')) {
  const url = new URL(window.location.href)
  url.searchParams.delete('welkom')
  window.history.replaceState(window.history.state, '', url)
}
if (test) bewaarTest(test)

// ?nu= zonder testmodus (oude testhulp): alleen tot herladen, niets bewaard
// (?fase= en ?dag= werken alleen in testmodus)
const losVerzet = !test && uitAdres !== null && params.has('nu') ? { doel: uitAdres, op: Date.now() } : null

export const testOntgrendeld = params.get('unlock') === '1'
export const isTestmodus = () => test !== null

// ---------- de klok ----------

/** De echte tijd, ook in testmodus */
export function echteNu(): Date {
  return new Date()
}

/** De app-tijd */
export function nu(): Date {
  const v = test?.verzet ?? losVerzet
  return v ? new Date(v.doel + (Date.now() - v.op)) : new Date()
}

/** Staat de app-tijd verzet? */
export const isVerzet = () => (test?.verzet ?? losVerzet) !== null

// ---------- testmodus: wijzigen en meeluisteren ----------

const luisteraars = new Set<() => void>()
let versie = 0
export function meld() {
  versie++
  luisteraars.forEach((f) => f())
}
export function abonneerTest(f: () => void) {
  luisteraars.add(f)
  return () => {
    luisteraars.delete(f)
  }
}
/** Telt op bij elke wijziging van de testmodus */
export const testVersie = () => versie

export const testStand = () => test

function wijzig(nieuw: Partial<TestStand>) {
  if (!test) return
  test = { ...test, ...nieuw }
  bewaarTest(test)
  meld()
}

/** App-tijd verzetten (null = echte tijd) */
export function zetAppTijd(doel: number | null) {
  wijzig({ verzet: doel === null ? null : { doel, op: Date.now() } })
}
export const zetTestData = (aan: boolean) => wijzig({ data: aan })
export const zetPaneelKlein = (klein: boolean) => wijzig({ klein })
export const zetPodiumTest = (podium: PodiumTest) => wijzig({ podium })

/**
 * Het welkomstscherm van de QR-code opnieuw tonen, zonder iets te wissen. De naam die je erin
 * kiest is weg zodra je het sluit (App zet de oude terug), zie components/Welkom.tsx.
 */
export const welkomInBeeld = () => welkomBekijken
export function bekijkWelkom(aan: boolean) {
  if (!test) return
  welkomBekijken = aan
  meld()
}

/** Testmodus helemaal uit (en het adres weer zonder ?test) */
export function stopTestmodus() {
  test = null
  welkomBekijken = false
  bewaarTest(null)
  const url = new URL(window.location.href)
  for (const p of ['test', 'fase', 'dag', 'tijd', 'nu']) url.searchParams.delete(p)
  window.history.replaceState(window.history.state, '', url)
  meld()
}

/** Zet de testmodus de app-tijd of testdata anders: opnieuw tekenen */
export function useTestVersie(): number {
  const [v, setV] = useState(versie)
  useEffect(() => abonneerTest(() => setV(versie)), [])
  return v
}

/** Huidige app-tijd die elke `interval` ms ververst (en meteen bij een andere testtijd) */
export function useNu(interval = 1000): Date {
  const [tijd, setTijd] = useState(nu)
  useEffect(() => {
    const id = window.setInterval(() => setTijd(nu()), interval)
    const bijTerugkomst = () => setTijd(nu())
    document.addEventListener('visibilitychange', bijTerugkomst)
    const stop = abonneerTest(bijTerugkomst)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', bijTerugkomst)
      stop()
    }
  }, [interval])
  return tijd
}

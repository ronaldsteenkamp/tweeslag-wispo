import { laad, type Kamers, type Spel } from './data'
import type { Foto } from './fotos'
import type { Klassement, PersoonScore, KamerScore } from './scorebord'
import type { Stukje } from './stukjes'
import { abonneerTest, meld, nu, REISDAGEN, testStand } from './nu'
import { lokaalNaarDate } from './tijd'

/*
 * Testdata voor de testmodus (zie lib/nu.ts): foto's, stukjes en een klassement, zodat elke fase er
 * gevuld uitziet. Alleen in het geheugen van deze telefoon: nooit opgeslagen, nooit naar de server.
 * De hooks (useFotos, useKlassement, useGeplaatsteStukjes) tonen dit in plaats van de serverdata
 * zolang de testmodus aan staat met 'Vul met testdata'. Er is alleen te zien wat er op de app-tijd
 * al gebeurd is: vóór de reis niets, op dag 3 de foto's van dag 1 t/m 3.
 *
 * Namen en kamers komen uit kamers.json, de challenges uit spel.json (zonder die bestanden: verzonnen).
 */

export const testDataAan = () => testStand()?.data === true
export const isTestId = (id: string) => id.startsWith('test-')

let kamers: Kamers | null = null
let spel: Spel | null = null
let geladen = false
function laadBronnen() {
  if (geladen) return
  geladen = true
  void Promise.all([laad('kamers').catch(() => null), laad('spel').catch(() => null)]).then(([k, s]) => {
    kamers = k
    spel = s
    cache = null
    if (testDataAan()) meld()
  })
}
abonneerTest(() => {
  if (testDataAan()) laadBronnen()
})
if (testDataAan()) laadBronnen()

const NEPNAMEN = ['Femke', 'Joost', 'Lotte', 'Sem', 'Iris', 'Bram', 'Mila', 'Daan', 'Noor', 'Thijs', 'Eva', 'Ruben']
const ONDERSCHRIFTEN = [
  'Op 3400 meter en nog steeds geen zuurstofmasker nodig.',
  'Iedereen kijkt naar de verkeerde camera.',
  'De sneeuw was beter dan de après-ski. Bijna.',
  'Hier ging het nog goed.',
  'Niemand weet wie de foto nam.',
  null,
  null,
  // Randgeval: zo lang als het mag (140 tekens)
  'Wie had gedacht dat we om half negen al boven zouden staan? Niemand. Toch stonden we er, met koude tenen en een thermoskan vol chocomel. Top.',
]

/*
 * Randgevallen voor de fotomuur, zodat je in de testmodus ziet of alles strak blijft: een heel
 * lange naam, een korte, een met emoji en (al kan dat in het echt niet) geen naam, plus vierkante
 * en panoramafoto's naast staand en liggend. Elke dag heeft een oneven aantal foto's of één.
 */
const RANDNAMEN: [(n: number) => boolean, string][] = [
  [(n) => n % 10 === 3, 'Anne-Marie van der Heijden-Bosscher'],
  [(n) => n % 10 === 6, 'Bo'],
  [(n) => n % 10 === 8, 'Sanne 🏂⛷️'],
  [(n) => n % 15 === 11, ''],
]
type Vorm = 'liggend' | 'staand' | 'vierkant' | 'panorama'
/** Maat van de getekende foto (lange zijde 480 px, zoals een kleine versie) */
const MATEN: Record<Vorm, [number, number]> = { liggend: [480, 360], staand: [360, 480], vierkant: [420, 420], panorama: [480, 180] }
const vormVan = (n: number): Vorm => (n % 9 === 4 ? 'panorama' : n % 7 === 2 ? 'vierkant' : n % 3 === 0 ? 'staand' : 'liggend')
const STUKJES = [
  'Om 07:58 stond de hele kamer klaar bij de lift. Om 08:01 bleek dat de skipassen nog op tafel lagen.',
  'Bericht van de redactie: de fondue is op, de kaasgeur blijft nog een paar dagen.',
  'Wie vannacht om drie uur "Dancing Queen" zong in de gang: we weten wie je bent.',
  'Liftpraatje van de dag: een Fransman die dacht dat Tweeslag een skimerk was.',
]

/** Vast 'toeval' per tekst, zodat de testdata bij elke keer tekenen hetzelfde is */
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967296
}

function deelnemers(): { naam: string; kamer: string | null }[] {
  const lijst = kamers?.kamers.flatMap((k) => k.bewoners.map((naam) => ({ naam, kamer: k.nummer as string | null }))) ?? []
  if (lijst.length) return lijst
  return NEPNAMEN.map((naam, i) => ({ naam, kamer: String(101 + (i % 4)) }))
}

// ---------- foto's: getekend, in de kleuren van de app ----------

const beelden = new Map<number, string>()
function teken(n: number, w: number, h: number): string {
  const bewaard = beelden.get(n)
  if (bewaard) return bewaard
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) return ''
  const luchten = [
    ['#5d9fd3', '#dcebf6'],
    ['#0d0058', '#5b4b8a'],
    ['#7fcbe2', '#eef8fb'],
    ['#e7a86b', '#f6e2c6'],
    ['#4f7fb8', '#c9dbee'],
  ]
  const l = luchten[n % luchten.length]
  const gr = g.createLinearGradient(0, 0, 0, h)
  gr.addColorStop(0, l[0])
  gr.addColorStop(1, l[1])
  g.fillStyle = gr
  g.fillRect(0, 0, w, h)
  const basis = h * 0.68
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.moveTo(0, basis)
  const pieken = 3 + (n % 3)
  for (let i = 0; i <= pieken; i++) {
    const x = (w / pieken) * i
    g.lineTo(x - w / pieken / 2, basis - h * (0.22 + ((n * 7 + i * 13) % 10) / 40))
    g.lineTo(x, basis - h * 0.08)
  }
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.fill()
  const kleuren = ['#0d0058', '#099fc4', '#c4212f', '#2d6a4f', '#d49a1a']
  const aantal = 1 + (n % 4)
  const maat = Math.min(w, h) / 10
  for (let i = 0; i < aantal; i++) {
    const x = w / 2 + (i - (aantal - 1) / 2) * maat * 2.1
    const y = basis + maat * 0.2
    g.fillStyle = '#f1d3b5'
    g.beginPath()
    g.arc(x, y, maat * 0.55, 0, 7)
    g.fill()
    g.fillStyle = kleuren[(i + n) % kleuren.length]
    g.fillRect(x - maat * 0.75, y + maat * 0.55, maat * 1.5, maat * 2.2)
    g.fillRect(x - maat * 0.6, y - maat * 0.75, maat * 1.2, maat * 0.35)
  }
  // Stempel: zo zie je altijd dat dit testdata is
  g.fillStyle = 'rgba(255,255,255,.88)'
  g.fillRect(10, 10, 66, 24)
  g.fillStyle = '#0d0058'
  g.font = '700 14px "Barlow Condensed", sans-serif'
  g.fillText(`TEST #${n}`, 16, 27)
  const url = c.toDataURL('image/jpeg', 0.8)
  beelden.set(n, url)
  return url
}

/** Tijden per dag waarop er foto's genomen worden (dag 1: in de bus) */
const MOMENTEN = ['10:15', '12:40', '15:05', '17:20', '22:10']

interface Alles {
  fotos: Foto[]
  stukjes: Stukje[]
}
let cache: Alles | null = null

function alles(): Alles {
  if (cache) return cache
  const mensen = deelnemers()
  const fotos: Foto[] = []
  const stukjes: Stukje[] = []
  REISDAGEN.forEach((datum, d) => {
    const items = spel?.challenges.find((c) => c.datum === datum)?.items ?? []
    const tijden = d === 0 ? ['20:15', '21:40', '23:05'] : d === REISDAGEN.length - 1 ? ['08:30', '10:45'] : MOMENTEN
    tijden.forEach((tijd, i) => {
      const n = fotos.length + 1
      const wie = mensen[Math.floor(hash(`${datum}${i}`) * mensen.length)]
      const ch = items.length ? items[i % items.length] : { id: `vrij-${i}`, titel: 'Vrije foto', punten: 5 }
      const moment = lokaalNaarDate(`${datum}T${tijd}`).toISOString()
      const [breedte, hoogte] = MATEN[vormVan(n)]
      const randnaam = RANDNAMEN.find(([past]) => past(n))
      fotos.push({
        id: `test-foto-${n}`,
        user_id: 'test',
        naam: randnaam ? randnaam[1] : wie.naam,
        kamer: wie.kamer,
        challenge_id: ch.id,
        challenge_titel: ch.titel,
        pad: `test/${n}.jpg`,
        breedte,
        hoogte,
        gemaakt: moment,
        genomen: moment,
        jury: n % 7 === 0,
        status: 'goed',
        zichtbaar: 'iedereen',
        punten: ch.punten,
        onderschrift: ONDERSCHRIFTEN[n % ONDERSCHRIFTEN.length],
      })
    })
    if (d > 0 && d % 2 === 0) {
      const wie = mensen[Math.floor(hash(`stukje${datum}`) * mensen.length)]
      const moment = lokaalNaarDate(`${datum}T21:30`).toISOString()
      stukjes.push({
        id: `test-stukje-${d}`,
        user_id: 'test',
        naam: wie.naam,
        kamer: wie.kamer,
        challenge_id: null,
        challenge_titel: null,
        tekst: STUKJES[(d / 2 - 1) % STUKJES.length],
        punten: 0,
        status: 'goed',
        reden: null,
        gemaakt: moment,
        beoordeeld_op: moment,
      })
    }
  })
  cache = { fotos, stukjes }
  return cache
}

/** Foto's die op de app-tijd al genomen zijn, nieuwste eerst (zoals useFotos) */
export function testFotos(van?: Date, tot?: Date): Foto[] {
  const t = nu().getTime()
  return alles()
    .fotos.filter((f) => {
      const m = Date.parse(f.genomen!)
      return m <= t && (!van || m >= van.getTime()) && (!tot || m < tot.getTime())
    })
    .sort((a, b) => Date.parse(b.genomen!) - Date.parse(a.genomen!))
    .map((f, i) => ({ ...f, klein: teken(Number(f.id.slice(10)) || i, f.breedte ?? 480, f.hoogte ?? 360) }))
}

export function testStukjes(): Stukje[] {
  const t = nu().getTime()
  return alles().stukjes.filter((s) => Date.parse(s.gemaakt) <= t).reverse()
}

/** Klassement dat met de reis meegroeit: vóór het spel iedereen op 0 */
export function testKlassement(): Klassement {
  const t = nu().getTime()
  const begin = lokaalNaarDate(`${REISDAGEN[0]}T18:00`).getTime()
  const eind = lokaalNaarDate(`${REISDAGEN[REISDAGEN.length - 1]}T12:00`).getTime()
  const deel = Math.min(1, Math.max(0, (t - begin) / (eind - begin)))
  const personen: PersoonScore[] = deelnemers().map(({ naam, kamer }) => {
    const r = hash(naam)
    const challenge = Math.round(deel * (60 + r * 140) / 5) * 5
    const bingo = deel > 0 ? Math.round(5 + r * 25) : 0
    return { naam, kamer, challenge_punten: challenge, bingo_punten: bingo, correcties: 0, totaal: challenge + bingo }
  })
  personen.sort((a, b) => b.totaal - a.totaal || a.naam.localeCompare(b.naam))
  const perKamer = new Map<string, KamerScore>()
  for (const p of personen) {
    if (!p.kamer) continue
    const k = perKamer.get(p.kamer) ?? { kamer: p.kamer, aantal: 0, personen_punten: 0, kamer_bonus: 0, totaal: 0 }
    k.aantal++
    k.personen_punten += p.totaal
    perKamer.set(p.kamer, k)
  }
  const kamersStand = [...perKamer.values()].map((k) => {
    const bonus = deel > 0.3 ? Math.round(hash(`bonus${k.kamer}`) * 4) * 5 : 0
    return { ...k, kamer_bonus: bonus, totaal: Math.round(k.personen_punten / Math.max(1, k.aantal)) + bonus }
  })
  kamersStand.sort((a, b) => b.totaal - a.totaal || a.kamer.localeCompare(b.kamer))
  // Per minuut afgerond: een nieuwe tijd bij elke render liet Klassement eindeloos opnieuw tekenen
  return podiumGeval({ personen, kamers: kamersStand, correcties: [], opgehaald: Math.floor(Date.now() / 60_000) * 60_000 })
}

// ---------- randgevallen voor het podium (prijsuitreiking) ----------

const LANGE_NAMEN = ['Anne-Marie van der Heijden-Bosscher', 'Maximiliaan Wolfgang', 'Jan-Willem Oosterbroek']

/** Past het gekozen randgeval uit het testpaneel toe op het testklassement */
function podiumGeval(k: Klassement): Klassement {
  const geval = testStand()?.podium ?? 'gewoon'
  const p = k.personen.map((x) => ({ ...x }))
  const kamersStand = k.kamers.map((x) => ({ ...x }))
  const zet = (x: { totaal: number }, totaal: number) => {
    x.totaal = totaal
  }
  if (geval === 'gelijk' && p.length >= 4 && kamersStand.length >= 2) {
    // Gedeelde eerste plek (blok 2 blijft leeg) en een gedeelde derde plek
    zet(p[1], p[0].totaal)
    zet(p[3], p[2].totaal)
    zet(kamersStand[1], kamersStand[0].totaal)
  } else if (geval === 'weinig') {
    // Pas twee mensen en één appartement met punten
    p.forEach((x, i) => i >= 2 && zet(x, 0))
    kamersStand.forEach((x, i) => i >= 1 && zet(x, 0))
  } else if (geval === 'leeg') {
    p.forEach((x) => zet(x, 0))
    kamersStand.forEach((x) => zet(x, 0))
  } else if (geval === 'lang') {
    p.slice(0, 3).forEach((x, i) => (x.naam = LANGE_NAMEN[i]))
  }
  p.sort((a, b) => b.totaal - a.totaal || a.naam.localeCompare(b.naam))
  kamersStand.sort((a, b) => b.totaal - a.totaal || a.kamer.localeCompare(b.kamer))
  return { ...k, personen: p, kamers: kamersStand }
}

/**
 * Een getekende testfoto als profielfoto (met TEST-stempel), voor ongeveer twee op de drie namen;
 * de rest houdt initialen, zodat je allebei ziet. Alleen in de testmodus met testdata.
 */
export function testPortret(naam: string): string | null {
  if (!testDataAan()) return null
  const r = hash(`portret${naam}`)
  return r < 0.66 ? teken(Math.floor(r * 1000), 240, 240) : null
}

/** Fiches in het Jaccasino als testdata (anders je eigen stand) */
export const testFiches = () => Math.round(400 + hash(String(Math.floor(nu().getTime() / 864e5))) * 2400)

// ---------- badges van de anderen ----------

/** Telefoonbadges die vóór de reis al kunnen, en die er tijdens de reis bij komen */
const TEST_BADGES_VOOR = ['vaste-gast', 'wekker', 'socialite', 'aftellen', 'middernachtskind', 'speurneus', 'kameleon']
const TEST_BADGES_REIS = ['nachtbus', 'eerste-lift', 'sneeuwpop', 'whiteout', 'lift-jojo', 'bergbeklimmer', 'nachtuil', 'kingmaker']

/**
 * Een badgestand van de server zoals badges.ts die ophaalt, maar dan verzonnen: per naam een vaste
 * greep uit de telefoonbadges, soms ingepakt, en de punten van het testklassement. Alleen in het
 * geheugen, nooit naar de server, en alleen in de testmodus met testdata (zoals de rest hier).
 */
export function testBadgeStand() {
  const t = nu().getTime()
  const vertrek = lokaalNaarDate(`${REISDAGEN[0]}T19:30`).getTime()
  const totalen = new Map(testKlassement().personen.map((p) => [p.naam.toLowerCase(), p.totaal]))
  const personen = deelnemers().map(({ naam }) => {
    const telefoon: Record<string, number> = {}
    for (const id of [...TEST_BADGES_VOOR, ...(t >= vertrek ? TEST_BADGES_REIS : [])]) if (hash(`${naam}${id}`) < 0.35) telefoon[id] = 1
    const r = hash(`pak${naam}`)
    const ingepaktOp = r < 0.5 ? Math.min(t, vertrek - Math.round(r * 80) * 864e5) : null
    return {
      naam,
      challenges: 0,
      challengeIds: [] as string[],
      bingoVakjes: 0,
      bingoPunten: 0,
      ingepakt: ingepaktOp !== null,
      ingepaktOp,
      telefoon,
      totaal: totalen.get(naam.toLowerCase()) ?? 0,
    }
  })
  return { versie: 3, personen, fotos: {} as Record<string, number>, rad: {} as Record<string, number>, radDagen: {}, opgehaald: t }
}

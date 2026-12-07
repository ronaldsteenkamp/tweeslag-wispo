import { useEffect, useState } from 'react'
import { lees, schrijf } from './opslag'

export interface PlanningItem {
  tijd: string
  titel: string
  omschrijving?: string
  locatie?: string
  /** Iedereen met meldingen aan krijgt 30 minuten van tevoren een seintje */
  melding?: boolean
  /** Eindtijd 'UU:MM'. Zonder eindtijd loopt een item tot het volgende begint. */
  eind?: string
  /** 'hoog' = hoogtepunt (groot), 'routine' = ontbijt, diner e.d. (in de regel "Vaste tijden") */
  gewicht?: 'hoog' | 'routine'
  /** Doet niet iedereen mee, bijv. 'wie wil'. Staat ingesprongen en telt niet mee voor de eindtijd van het vorige. */
  optioneel?: string
  /** Tijd verschoven: de oude tijd, bijv. '21:00' */
  was?: string
  /** Gaat niet door: de reden (of leeg) */
  vervallen?: string
}
export interface Dag {
  datum: string
  titel: string
  /** Eén zin bovenaan de dag, op de toon van het clubblad (mag leeg) */
  intro?: string
  /** Eén (grappige) zin in de kop van Home op deze dag (mag leeg) */
  kopzin?: string
  /** Reisdag: de kop van Home toont de tijdlijn van de dag (de vertrekdag doet dat altijd) */
  tijdlijn?: boolean
  items: PlanningItem[]
}
export interface Planning {
  dagen: Dag[]
}

export interface Categorie {
  naam: string
  icoon?: string
  items: string[]
}
export interface Paklijst {
  categorieen: Categorie[]
}

export interface Kamer {
  nummer: string
  naam?: string
  /** Aantal bedden (mag ontbreken) */
  bedden?: number
  bewoners: string[]
}
export interface Kamers {
  verblijf?: string
  kamers: Kamer[]
  /** Deelnemers die nog geen kamer hebben (kunnen wel al hun naam kiezen) */
  zonderKamer: string[]
}

/** Iedereen die meegaat: de bewoners van alle kamers plus wie nog geen kamer heeft */
export const alleDeelnemers = (k?: Kamers | null) => [
  ...new Set([...(k?.kamers ?? []).flatMap((kamer) => kamer.bewoners), ...(k?.zonderKamer ?? [])].filter(Boolean)),
]

export interface Challenge {
  id: string
  titel: string
  omschrijving?: string
  punten: number
  /** Wat voor bewijs de challenge vraagt; zonder dit veld een foto. Bij 'stukje' opent eerst het stukjesscherm. */
  bewijs?: 'foto' | 'stukje'
}
/** Punten op de dagkaart; 0 punten = voor de saus (telt niet mee, bijv. dagkaart 10 na de prijsuitreiking) */
export const puntenLabel = (punten: number) => (punten > 0 ? `+${punten}` : 'saus')

export interface ChallengeDag {
  datum: string
  openOm?: string
  items: Challenge[]
}
export interface Spel {
  punten: { bingoVakje: number; bingoRij: number; bingoVolleKaart: number }
  challenges: ChallengeDag[]
  bingo: { vrijVakje?: string; vakjes: string[] }
}

export interface Stemming {
  id: string
  datum: string
  vraag: string
  /** 'JJJJ-MM-DDTUU:MM' (Nederlandse tijd); 'UU:MM' in de JSON wordt aangevuld met de datum */
  open: string
  sluit: string
  /** Eén regel onder de vraag op het stembiljet (alleen in de app, niet op de server) */
  uitleg?: string
  /** Hoort bij het eindgala: zwaarder vormgegeven dan een dagstemming */
  gala?: boolean
  /** Waarop je stemt (migratie 0026): een persoon (standaard), een appartement, een keuze of een foto */
  soort?: StemSoort
  /** Op jezelf stemmen mag (bijv. Valpartij, Rode Lantaarn) */
  opJezelf?: boolean
  /** Bij een keuze: de stand is al zichtbaar terwijl hij open is */
  tussenstand?: boolean
  /** Bij een keuze: de opties (elk hooguit 40 tekens) */
  opties?: string[]
  /** Bij een foto: de foto's van die dag uit het clubblad, of alle foto's met een jurystempel */
  fotos?: 'dag' | 'jury'
  /** Badge voor de winnaar(s); bij een appartement voor alle bewoners */
  badge?: string
  /** Eindgala: alleen de zoveel personen met de meeste lintjes (dagwinsten) staan op het biljet */
  nominaties?: number
  /** Eindgala: één extra genomineerde, gekozen door De VakanCie */
  wildcard?: string
}
export type StemSoort = 'persoon' | 'appartement' | 'keuze' | 'foto'
export const STEM_SOORTEN: StemSoort[] = ['persoon', 'appartement', 'keuze', 'foto']
export interface Stemmingen {
  stemmingen: Stemming[]
}

export type PisteKleur = 'groen' | 'blauw' | 'rood' | 'zwart'
export const PISTE_KLEUREN: PisteKleur[] = ['groen', 'blauw', 'rood', 'zwart']

/** Inhoud van het rad (Spel → Rad) */
export interface Rad {
  pistes: { naam: string; kleur: PisteKleur }[]
  drankjes: string[]
  klosOpdrachten: string[]
  /** Ondertitels onder de uitslag; er wordt er steeds één gekozen */
  drankZinnen: string[]
  pisteZinnen: { algemeen: string[] } & Record<PisteKleur, string[]>
}

interface DataTypes {
  planning: Planning
  paklijst: Paklijst
  kamers: Kamers
  spel: Spel
  stemmingen: Stemmingen
  rad: Rad
}
export type DataNaam = keyof DataTypes

export class DataFout extends Error {
  bestand: DataNaam
  soort: 'offline' | 'json'
  constructor(bestand: DataNaam, soort: 'offline' | 'json', detail = '') {
    super(detail)
    this.bestand = bestand
    this.soort = soort
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ruw = any

const lijst = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : [])

// Ontbrekende velden opvangen, zodat een typefout in de JSON de app niet laat crashen
const normaliseer: { [K in DataNaam]: (ruw: Ruw) => DataTypes[K] } = {
  planning: (r) => ({
    dagen: lijst<Ruw>(r?.dagen).map((d) => ({
      datum: String(d?.datum ?? ''),
      titel: String(d?.titel ?? ''),
      intro: typeof d?.intro === 'string' && d.intro.trim() ? d.intro.trim() : undefined,
      kopzin: typeof d?.kopzin === 'string' && d.kopzin.trim() ? d.kopzin.trim() : undefined,
      tijdlijn: d?.tijdlijn === true || undefined,
      items: lijst<Ruw>(d?.items)
        .map((i) => {
          const tekst = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : undefined)
          const tijdVeld = (x: unknown) => (typeof x === 'string' && /^\d\d:\d\d$/.test(x.trim()) ? x.trim() : undefined)
          return {
            ...(i as PlanningItem),
            tijd: String(i?.tijd ?? '').trim(),
            titel: String(i?.titel ?? ''),
            eind: tijdVeld(i?.eind),
            gewicht: i?.gewicht === 'hoog' || i?.gewicht === 'routine' ? i.gewicht : undefined,
            optioneel: tekst(i?.optioneel),
            was: tekst(i?.was),
            // "vervallen": true mag ook (zonder reden)
            vervallen: i?.vervallen === true ? '' : tekst(i?.vervallen),
          } as PlanningItem
        })
        .sort((a, b) => a.tijd.localeCompare(b.tijd)),
    })),
  }),
  paklijst: (r) => ({
    categorieen: lijst<Ruw>(r?.categorieen).map((c) => ({
      naam: String(c?.naam ?? ''),
      icoon: c?.icoon,
      items: lijst<unknown>(c?.items).map(String),
    })),
  }),
  kamers: (r) => ({
    verblijf: r?.verblijf,
    kamers: lijst<Ruw>(r?.kamers).map((k) => ({
      nummer: String(k?.nummer ?? ''),
      naam: k?.naam,
      bedden: Number(k?.bedden) > 0 ? Number(k.bedden) : undefined,
      bewoners: lijst<unknown>(k?.bewoners).map((b) => String(b).trim()),
    })),
    zonderKamer: lijst<unknown>(r?.zonderKamer)
      .map((b) => String(b).trim())
      .filter(Boolean),
  }),
  spel: (r) => ({
    punten: { bingoVakje: 2, bingoRij: 10, bingoVolleKaart: 50, ...(r?.punten ?? {}) },
    challenges: lijst<Ruw>(r?.challenges).map((d) => ({
      datum: String(d?.datum ?? ''),
      openOm: d?.openOm,
      items: lijst<Ruw>(d?.items).map((c) => ({
        id: String(c?.id ?? c?.titel ?? ''),
        titel: String(c?.titel ?? ''),
        omschrijving: c?.omschrijving,
        punten: Number(c?.punten) || 0,
        bewijs: c?.bewijs === 'stukje' ? ('stukje' as const) : ('foto' as const),
      })),
    })),
    bingo: {
      vrijVakje: r?.bingo?.vrijVakje,
      vakjes: lijst<unknown>(r?.bingo?.vakjes).map((v) => String(v).trim()).filter(Boolean),
    },
  }),
  stemmingen: (r) => ({
    stemmingen: lijst<Ruw>(r?.stemmingen)
      .map((s) => {
        const datum = String(s?.datum ?? '')
        const tijd = (t: unknown, standaard: string) => {
          const x = String(t ?? standaard).trim()
          return x.includes('T') ? x : `${datum}T${x}`
        }
        const vraag = String(s?.vraag ?? '').trim()
        return {
          id: String(s?.id ?? `${datum}-${vraag}`).trim(),
          datum,
          vraag,
          open: tijd(s?.open, '00:00'),
          sluit: tijd(s?.sluit, '23:59'),
          uitleg: typeof s?.uitleg === 'string' && s.uitleg.trim() ? s.uitleg.trim() : undefined,
          gala: s?.gala === true || undefined,
          soort: STEM_SOORTEN.includes(s?.soort as StemSoort) ? (s.soort as StemSoort) : undefined,
          opJezelf: s?.opJezelf === true || undefined,
          tussenstand: s?.tussenstand === true || undefined,
          opties: Array.isArray(s?.opties)
            ? lijst<unknown>(s.opties)
                .map((o) => String(o).trim().slice(0, 40))
                .filter(Boolean)
            : undefined,
          fotos: s?.fotos === 'dag' || s?.fotos === 'jury' ? (s.fotos as 'dag' | 'jury') : undefined,
          badge: typeof s?.badge === 'string' && s.badge.trim() ? s.badge.trim() : undefined,
          nominaties: typeof s?.nominaties === 'number' && s.nominaties > 0 ? Math.floor(s.nominaties) : undefined,
          wildcard: typeof s?.wildcard === 'string' && s.wildcard.trim() ? s.wildcard.trim() : undefined,
        }
      })
      .filter((s) => s.id && s.vraag && /^\d{4}-\d\d-\d\d$/.test(s.datum)),
  }),
  rad: (r) => {
    const teksten = (x: unknown) => lijst<unknown>(x).map((t) => String(t).trim()).filter(Boolean)
    return {
      pistes: lijst<Ruw>(r?.pistes)
        .map((p) => ({ naam: String(p?.naam ?? '').trim(), kleur: String(p?.kleur ?? '').trim().toLowerCase() as PisteKleur }))
        .filter((p) => p.naam && PISTE_KLEUREN.includes(p.kleur)),
      drankjes: teksten(r?.drankjes),
      klosOpdrachten: teksten(r?.klosOpdrachten),
      drankZinnen: teksten(r?.drankZinnen),
      pisteZinnen: {
        algemeen: teksten(r?.pisteZinnen?.algemeen),
        groen: teksten(r?.pisteZinnen?.groen),
        blauw: teksten(r?.pisteZinnen?.blauw),
        rood: teksten(r?.pisteZinnen?.rood),
        zwart: teksten(r?.pisteZinnen?.zwart),
      },
    }
  },
}

export const DATA_BESTANDEN: DataNaam[] = ['planning', 'paklijst', 'kamers', 'spel', 'stemmingen', 'rad']

const cache = new Map<DataNaam, Promise<unknown>>()
/** Al binnengekomen bestanden, zodat een scherm ze meteen heeft (zonder een leeg moment dat verspringt) */
const klaar = new Map<DataNaam, unknown>()

/*
 * De laatst binnengekomen versie van elk bestand, ook na het sluiten van de app. Bij goed bereik
 * opent de app met de verse versie (zie wachtOp); bij traag bereik na even wachten met deze, en
 * zodra de verse er is, werkt het scherm zichzelf bij (useData), dus niet pas bij de volgende keer.
 */
const BEWAARD = (naam: DataNaam) => `data.${naam}`
const bewaard = new Map<DataNaam, unknown>()
for (const naam of ['planning', 'paklijst', 'kamers', 'spel', 'stemmingen', 'rad'] as DataNaam[]) {
  const b = lees<unknown>(BEWAARD(naam), null)
  if (b !== null) bewaard.set(naam, b)
}

// ---------- Kamerverdeling van de server ----------
// Slaat de reisleiding de kamerverdeling op in de app (zie kamerverdeling.ts), dan gaat die voor op
// kamers.json. Namen die alleen in kamers.json staan (later toegevoegd) komen onder "Nog geen kamer".

const SERVER_KAMERS = 'kamers.server'
let serverKamers: Kamers | null = lees<Kamers | null>(SERVER_KAMERS, null)
const kamersLuisteraars = new Set<() => void>()

export const normaliseerKamers = (ruw: unknown): Kamers => normaliseer.kamers(ruw)

/** De verdeling van de server (of null als er geen is); wordt ook bewaard voor gebruik zonder internet */
export function zetServerKamers(k: Kamers | null) {
  if (JSON.stringify(k) === JSON.stringify(serverKamers)) return
  serverKamers = k
  schrijf(SERVER_KAMERS, k)
  kamersLuisteraars.forEach((f) => f())
}

function combineer(json: Kamers): Kamers {
  if (!serverKamers) return json
  const bekend = new Set(alleDeelnemers(serverKamers))
  const later = alleDeelnemers(json).filter((n) => !bekend.has(n))
  return { ...serverKamers, zonderKamer: [...serverKamers.zonderKamer, ...later] }
}

async function haalOp<K extends DataNaam>(naam: K): Promise<DataTypes[K]> {
  let antwoord: Response
  try {
    // De service worker haalt eerst van internet en valt terug op de bewaarde versie
    antwoord = await fetch(`${import.meta.env.BASE_URL}data/${naam}.json`, { cache: 'no-cache' })
  } catch {
    throw new DataFout(naam, 'offline')
  }
  if (!antwoord.ok) throw new DataFout(naam, 'offline', String(antwoord.status))
  const tekst = await antwoord.text()
  try {
    return normaliseer[naam](JSON.parse(tekst))
  } catch (e) {
    throw new DataFout(naam, 'json', e instanceof Error ? e.message : String(e))
  }
}

export function laad<K extends DataNaam>(naam: K, opnieuw = false): Promise<DataTypes[K]> {
  if (opnieuw || !cache.has(naam)) {
    const belofte = haalOp(naam)
    cache.set(naam, belofte)
    belofte.then(
      (data) => {
        klaar.set(naam, data)
        bewaard.set(naam, data)
        schrijf(BEWAARD(naam), data)
      },
      () => {
        if (cache.get(naam) === belofte) cache.delete(naam)
      },
    )
  }
  const belofte = cache.get(naam) as Promise<DataTypes[K]>
  if (naam !== 'kamers') return belofte
  // Kamers: de verdeling van de server gaat voor; zonder kamers.json is die alleen ook goed
  return belofte.then(
    (json) => combineer(json as Kamers) as DataTypes[K],
    (fout) => {
      if (serverKamers) return serverKamers as DataTypes[K]
      throw fout
    },
  )
}

/**
 * Haalt alle bestanden op, zodat ze ook offline klaarstaan als je een tabblad nog niet geopend hebt.
 * opnieuw: ook de bestanden die deze sessie al binnen zijn (als de service worker de pagina overneemt).
 */
export function haalAllesVooraf(opnieuw = false) {
  for (const naam of DATA_BESTANDEN) laad(naam, opnieuw).catch(() => {})
}

function alKlaar<K extends DataNaam>(naam: K): DataTypes[K] | undefined {
  // vers van deze sessie, anders de laatst bewaarde versie
  const data = (klaar.get(naam) ?? bewaard.get(naam)) as DataTypes[K] | undefined
  if (data === undefined) return naam === 'kamers' ? ((serverKamers ?? undefined) as DataTypes[K] | undefined) : undefined
  return naam === 'kamers' ? (combineer(data as Kamers) as DataTypes[K]) : data
}

/** Zo lang mag de eerste tekening op verse gegevens wachten als er al een bewaarde versie is */
const WACHT_OP_VERS = 300

/**
 * Wacht tot deze bestanden er zijn (of mislukt zijn), bijv. voordat de app voor het eerst tekent.
 * Staat van elk bestand al een versie bewaard, dan niet langer dan WACHT_OP_VERS: bij goed bereik
 * is de verse er dan al, bij traag bereik opent de app met de bewaarde en werkt hij zichzelf bij.
 */
export function wachtOp(namen: DataNaam[]): Promise<void> {
  const alles = Promise.all(namen.map((n) => laad(n).catch(() => {}))).then(() => {})
  if (!namen.every((n) => bewaard.has(n))) return alles
  return Promise.race([alles, new Promise<void>((r) => setTimeout(r, WACHT_OP_VERS))])
}

export function useData<K extends DataNaam>(naam: K) {
  const [staat, setStaat] = useState<{ data?: DataTypes[K]; fout?: DataFout }>(() => ({ data: alKlaar(naam) }))
  // Opnieuw zodra er een nieuwe kamerverdeling van de server is
  const [versie, setVersie] = useState(0)
  useEffect(() => {
    if (naam !== 'kamers') return
    const f = () => setVersie((v) => v + 1)
    kamersLuisteraars.add(f)
    return () => {
      kamersLuisteraars.delete(f)
    }
  }, [naam])
  useEffect(() => {
    let actief = true
    laad(naam).then(
      (data) => {
        if (actief) setStaat({ data })
      },
      (fout) => {
        if (actief) setStaat({ fout: fout instanceof DataFout ? fout : new DataFout(naam, 'offline') })
      },
    )
    return () => {
      actief = false
    }
  }, [naam, versie])
  return staat
}

import { useEffect, useMemo, useState } from 'react'
import { abonneerBackend, backendIngesteld, backendStand, supabase } from './backend'
import { alleDeelnemers, laad, useData, type Kamers, type StemSoort, type Stemming } from './data'
import { lees, schrijf, schrijfEnMeld } from './opslag'
import { isTestStemming, isTestperiode, testStemmingen } from './testperiode'
import { echteNu } from './nu'
import { lokaalNaarDate } from './tijd'

/*
 * Dagelijkse stemming. De vragen staan in stemmingen.json; de app van een ingelogde
 * beheerder zet ze in de database (met de namen uit kamers.json als kandidaten).
 * De database bewaakt de regels: alleen stemmen als hij open is, niet op jezelf,
 * één stem per naam, en de uitslag pas na de sluitingstijd.
 */

export interface StemmingInfo {
  id: string
  datum: string
  vraag: string
  open: number
  sluit: number
  /** Kandidaten volgens de server; leeg = de namen uit kamers.json */
  kandidaten: string[]
  /** Staat (nog) niet op de server */
  alleenLokaal: boolean
  /** Uit stemmingen.json (niet op de server) */
  uitleg?: string
  gala?: boolean
  soort: StemSoort
  opJezelf?: boolean
  tussenstand?: boolean
  opties?: string[]
  fotos?: 'dag' | 'jury'
  badge?: string
  nominaties?: number
  wildcard?: string
}

/** De velden die alleen in stemmingen.json staan (de server kent alleen wat hij moet bewaken) */
const extraVelden = (s: Stemming | StemmingInfo | undefined) => ({
  uitleg: s?.uitleg,
  gala: s?.gala,
  soort: s?.soort ?? ('persoon' as StemSoort),
  opJezelf: s?.opJezelf,
  tussenstand: s?.tussenstand,
  opties: s?.opties,
  fotos: s?.fotos,
  badge: s?.badge,
  nominaties: s?.nominaties,
  wildcard: s?.wildcard,
})

export interface Uitslag {
  kandidaat: string
  stemmen: number
}

export interface StemStand {
  /** Stemmingen zoals ze op de server staan */
  server: { id: string; datum: string; vraag: string; open: string; sluit: string; kandidaten: string[] }[]
  /** Aantal stemmen per stemming */
  totalen: Record<string, number>
  /** Pas na sluiting: stemmen per kandidaat, meeste eerst */
  uitslagen: Record<string, Uitslag[]>
  /** Op wie jij stemde, per stemming */
  mijn: Record<string, string>
  /**
   * Wanneer de uitslag opengaat (ms), per stemming: als De VakanCie de bus opent, uiterlijk 12 uur na
   * sluiten (migratie 0025). Ontbreekt dit (oudere server), dan is dat de sluitingstijd.
   */
  onthulling?: Record<string, number>
  /** Per open stemming: hoeveel bewoners per appartement (kamernummer, '' = zonder) al stemden */
  voortgang?: Record<string, Record<string, number>>
  /** De server kent stem wijzigen, stemmen zonder bereik en samen onthullen (migratie 0025) */
  fase2?: boolean
  opgehaald: number
}

/** Een stem die (nog) niet naar de server kon: zonder bereik getikt */
export interface WachtendeStem {
  stemming: string
  kandidaat: string
  /** Moment van de tik (echte tijd, ms) */
  getikt: number
}

const WACHTRIJ = 'stemming.wachtrij'
const MISLUKT = 'stemming.wachtrij.mislukt'

export const wachtrij = () => lees<WachtendeStem[]>(WACHTRIJ, [])

/** Moment dat de uitslag van een stemming zichtbaar wordt (ms) */
export const onthullingVan = (s: { id: string; sluit: number }, st: StemStand | null) => st?.onthulling?.[s.id] ?? s.sluit

const CACHE = 'stemming.stand'

let stand: StemStand | null = lees<StemStand | null>(CACHE, null)
let mislukt = false
const luisteraars = new Set<() => void>()
const meld = () => luisteraars.forEach((f) => f())

let lopend: Promise<void> | null = null

/** Haalt stemmingen, tellingen, uitslagen en je eigen stemmen op */
export function verversStemstand(): Promise<void> {
  lopend ??= haal().finally(() => {
    lopend = null
  })
  return lopend
}

async function haal() {
  const cb = supabase()
  const b = backendStand()
  if (!cb || b.status !== 'verbonden') {
    mislukt = true
    meld()
    return
  }
  try {
    const c = await cb
    const [s, t, m, v] = await Promise.all([
      c.from('stemmingen').select('id, datum, vraag, open, sluit, kandidaten'),
      c.rpc('stemstand'),
      c.from('stemmen').select('stemming_id, kandidaat'),
      // Bestaat pas na migratie 0025; een fout hier is geen probleem
      c.rpc('stemvoortgang'),
    ])
    const fout = s.error ?? t.error ?? m.error
    if (fout) throw fout
    const totalen: StemStand['totalen'] = {}
    const uitslagen: StemStand['uitslagen'] = {}
    const onthulling: Record<string, number> = {}
    let fase2 = false
    for (const r of (t.data ?? []) as { stemming_id: string; kandidaat: string | null; stemmen: number; onthulling?: string }[]) {
      if (r.onthulling) {
        fase2 = true
        onthulling[r.stemming_id] = Date.parse(r.onthulling)
      }
      if (r.kandidaat === null) totalen[r.stemming_id] = r.stemmen
      else (uitslagen[r.stemming_id] ??= []).push({ kandidaat: r.kandidaat, stemmen: r.stemmen })
    }
    const voortgang: Record<string, Record<string, number>> = {}
    if (!v.error) for (const r of (v.data ?? []) as { stemming_id: string; kamer: string; gestemd: number }[]) (voortgang[r.stemming_id] ??= {})[r.kamer] = r.gestemd
    for (const lijst of Object.values(uitslagen)) {
      lijst.sort((a, b) => b.stemmen - a.stemmen || a.kandidaat.localeCompare(b.kandidaat, 'nl'))
    }
    const mijn: StemStand['mijn'] = {}
    for (const r of (m.data ?? []) as { stemming_id: string; kandidaat: string }[]) mijn[r.stemming_id] = r.kandidaat
    stand = { server: (s.data ?? []) as StemStand['server'], totalen, uitslagen, mijn, onthulling, voortgang, fase2, opgehaald: Date.now() }
    mislukt = false
    schrijf(CACHE, stand)
  } catch {
    mislukt = true
  }
  meld()
}

/**
 * Stemmingen (JSON + server samengevoegd) en de laatst bekende stand.
 * Ververst bij openen, elke 30 seconden en zodra de verbinding terugkomt.
 */
export function useStemmingen(actief = true) {
  const [, ververs] = useState(0)
  const { data: json } = useData('stemmingen')

  useEffect(() => {
    const f = () => ververs((n) => n + 1)
    luisteraars.add(f)
    return () => {
      luisteraars.delete(f)
    }
  }, [])

  useEffect(() => {
    if (!actief || !backendIngesteld) return
    void verversStemstand()
    const id = window.setInterval(() => void verversStemstand(), 30_000)
    let vorige = backendStand().status
    const stop = abonneerBackend(() => {
      const nu = backendStand().status
      if (nu === 'verbonden' && vorige !== 'verbonden') void verversStemstand()
      vorige = nu
    })
    return () => {
      window.clearInterval(id)
      stop()
    }
  }, [actief])

  const lijst = useMemo<StemmingInfo[]>(() => {
    const map = new Map<string, StemmingInfo>()
    for (const s of [...(json?.stemmingen ?? []), ...testStemmingen()]) {
      map.set(s.id, {
        id: s.id,
        datum: s.datum,
        vraag: s.vraag,
        open: lokaalNaarDate(s.open).getTime(),
        sluit: lokaalNaarDate(s.sluit).getTime(),
        kandidaten: [],
        alleenLokaal: true,
        ...extraVelden(s),
      })
    }
    // De server is leidend voor de tijden: daar wordt het gecontroleerd
    for (const s of stand?.server ?? []) {
      const lokaal = map.get(s.id)
      map.set(s.id, {
        ...extraVelden(lokaal),
        id: s.id,
        datum: s.datum,
        vraag: s.vraag,
        open: Date.parse(s.open),
        sluit: Date.parse(s.sluit),
        kandidaten: s.kandidaten ?? [],
        alleenLokaal: false,
      })
    }
    // Na de testperiode zijn teststemmingen weg, ook als ze nog op de server staan
    const test = isTestperiode()
    return [...map.values()]
      .filter((s) => test || !isTestStemming(s.id))
      .sort((a, b) => a.open - b.open || a.sluit - b.sluit || a.id.localeCompare(b.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json, stand?.opgehaald])

  // Stemmen die nog in de wachtrij staan, tellen op deze telefoon alvast als 'jouw stem'
  const wachtend = new Map(wachtrij().map((w) => [w.stemming, w.kandidaat]))
  const metWachtrij: StemStand | null = wachtend.size
    ? { ...(stand ?? { server: [], totalen: {}, uitslagen: {}, mijn: {}, opgehaald: 0 }), mijn: { ...(stand?.mijn ?? {}), ...Object.fromEntries(wachtend) } }
    : stand
  return { stemmingen: lijst, stand: metWachtrij, mislukt, wachtend: new Set(wachtend.keys()), mislukteWachtrij: lees<string[]>(MISLUKT, []) }
}

/** Winnaar(s): iedereen met het hoogste aantal stemmen */
export function winnaars(uitslag: Uitslag[] | undefined): Uitslag[] {
  if (!uitslag?.length) return []
  const max = uitslag[0].stemmen
  return max > 0 ? uitslag.filter((u) => u.stemmen === max) : []
}

const FOUTEN: Record<string, string> = {
  geen_naam: 'Je naam is nog niet doorgegeven aan de server. Kies je naam op Home en probeer het zo opnieuw.',
  onbekend: 'Deze stemming staat nog niet op de server. Vraag de reisleiding de app even te openen.',
  nog_niet_open: 'Deze stemming is nog niet open.',
  gesloten: 'Deze stemming is al gesloten.',
  geen_kandidaat: 'Deze naam staat niet in de kandidatenlijst op de server. Vraag de reisleiding de app even te openen.',
  niet_op_jezelf: 'Op jezelf stemmen telt niet.',
  eigen_appartement: 'Op je eigen appartement stemmen telt niet.',
  eigen_foto: 'Op je eigen foto stemmen telt niet.',
  al_gestemd: 'Je hebt al gestemd op deze vraag. Wijzigen kan nog niet.',
}

const isNetwerkFout = (e: unknown) => {
  const t = String((e as { message?: string })?.message ?? e).toLowerCase()
  return !navigator.onLine || t.includes('fetch') || t.includes('network') || t.includes('timeout') || t.includes('load failed')
}

/** De stem naar de server; met p_getikt als hij zonder bereik getikt was (valt terug op de oude stem() zonder) */
async function stuurStem(stemmingId: string, kandidaat: string, getikt?: number) {
  const c = await supabase()!
  const basis = { p_stemming: stemmingId, p_kandidaat: kandidaat }
  if (getikt === undefined) return c.rpc('stem', basis)
  const r = await c.rpc('stem', { ...basis, p_getikt: new Date(getikt).toISOString() })
  // Oudere server (vóór migratie 0025) kent p_getikt niet
  if (r.error && (r.error.code === 'PGRST202' || /function .*does not exist|could not find the function/i.test(r.error.message))) return c.rpc('stem', basis)
  return r
}

function zetMijn(stemmingId: string, kandidaat: string, nieuw: boolean) {
  if (!stand) return
  stand = {
    ...stand,
    mijn: { ...stand.mijn, [stemmingId]: kandidaat },
    totalen: { ...stand.totalen, [stemmingId]: (stand.totalen[stemmingId] ?? 0) + (nieuw ? 1 : 0) },
  }
  schrijf(CACHE, stand)
}

function inWachtrij(w: WachtendeStem) {
  schrijfEnMeld(WACHTRIJ, [...wachtrij().filter((x) => x.stemming !== w.stemming), w])
  meld()
}

export type StemUitkomst = { fout: string | null; wachtend?: boolean }

/**
 * Stemmen (of je stem wijzigen). Zonder bereik gaat hij in de wachtrij en later vanzelf naar de
 * server, met het moment van de tik. Geeft een foutmelding, of null als het gelukt (of bewaard) is.
 */
export async function stem(stemmingId: string, kandidaat: string): Promise<StemUitkomst> {
  const getikt = echteNu().getTime()
  const was = stand?.mijn[stemmingId]
  if (!supabase() || backendStand().status !== 'verbonden') {
    if (!supabase()) return { fout: 'Stemmen is in deze versie niet gekoppeld.' }
    inWachtrij({ stemming: stemmingId, kandidaat, getikt })
    return { fout: null, wachtend: true }
  }
  try {
    const { error } = await stuurStem(stemmingId, kandidaat)
    if (error) {
      if (isNetwerkFout(error)) {
        inWachtrij({ stemming: stemmingId, kandidaat, getikt })
        return { fout: null, wachtend: true }
      }
      void verversStemstand()
      return { fout: FOUTEN[error.message] ?? `Stemmen lukte niet: ${error.message}` }
    }
    schrijfEnMeld(WACHTRIJ, wachtrij().filter((x) => x.stemming !== stemmingId))
    zetMijn(stemmingId, kandidaat, !was)
    meld()
    void verversStemstand()
    return { fout: null }
  } catch (e) {
    if (isNetwerkFout(e)) {
      inWachtrij({ stemming: stemmingId, kandidaat, getikt })
      return { fout: null, wachtend: true }
    }
    return { fout: 'Stemmen lukte niet. Probeer het zo opnieuw.' }
  }
}

let wachtrijBezig = false

/** De wachtrij versturen (bij verbinding, bij starten en bij elke verversing) */
export async function verstuurWachtrij() {
  const lijst = wachtrij()
  if (!lijst.length || wachtrijBezig || !supabase() || backendStand().status !== 'verbonden') return
  wachtrijBezig = true
  try {
    for (const w of lijst) {
      try {
        const { error } = await stuurStem(w.stemming, w.kandidaat, w.getikt)
        if (error && isNetwerkFout(error)) break
        schrijfEnMeld(WACHTRIJ, wachtrij().filter((x) => !(x.stemming === w.stemming && x.getikt === w.getikt)))
        if (error) {
          // Te laat of niet (meer) geldig: niet nog eens proberen, wel laten weten
          schrijfEnMeld(MISLUKT, [...lees<string[]>(MISLUKT, []), w.stemming])
        } else zetMijn(w.stemming, w.kandidaat, false)
      } catch (e) {
        if (isNetwerkFout(e)) break
      }
    }
  } finally {
    wachtrijBezig = false
    meld()
    void verversStemstand()
  }
}

/** De melding over een te laat verstuurde stem gezien */
export const wisMislukteWachtrij = () => schrijfEnMeld(MISLUKT, [])

/** De VakanCie opent de bus voor iedereen (migratie 0025). Geeft een foutmelding of null. */
export async function onthul(stemmingId: string): Promise<string | null> {
  const cb = supabase()
  if (!cb || backendStand().status !== 'verbonden') return 'Geen verbinding.'
  const c = await cb
  const { error } = await c.rpc('onthul', { p_stemming: stemmingId })
  if (error) return error.message === 'nog_open' ? 'Deze stemming is nog open.' : error.message === 'geen_beheerder' ? 'Alleen De VakanCie kan de bus openen.' : `Openen lukte niet: ${error.message}`
  await verversStemstand()
  return null
}

// ---------- Beheer ----------

export interface SyncResultaat {
  tijd: number
  aantal: number
  bijgewerkt: number
  /** Van de server gehaald omdat ze niet meer in de JSON staan (en nog geen stemmen hadden) */
  verwijderd: number
  fouten: string[]
  /** Op de server en niet meer in stemmingen.json, maar er is al op gestemd (blijft staan) */
  extra: string[]
}

let syncResultaat: SyncResultaat | null = null
let syncBezig = false
const syncLuisteraars = new Set<() => void>()
const meldSync = () => syncLuisteraars.forEach((f) => f())

/**
 * Kandidaten op de server, per soort: personen (alle namen), appartementen (kamernummers met
 * bewoners), keuzes (de opties). Foto's controleert de server zelf in het clubblad.
 */
function kandidatenVoor(s: Stemming, namen: string[], kamers: Kamers): string[] {
  switch (s.soort ?? 'persoon') {
    case 'appartement':
      return kamers.kamers.filter((k) => k.bewoners.length).map((k) => k.nummer)
    case 'keuze':
      return s.opties ?? []
    case 'foto':
      return []
    default:
      return namen
  }
}

/** Zet stemmingen.json (met de namen uit kamers.json) in de database. Alleen voor beheerders. */
export async function synchroniseerStemmingen(): Promise<SyncResultaat | null> {
  const cb = supabase()
  const b = backendStand()
  if (!cb || syncBezig || b.status !== 'verbonden' || !b.beheerder) return null
  syncBezig = true
  meldSync()
  const fouten: string[] = []
  try {
    const [json, kamers, c] = await Promise.all([laad('stemmingen', true), laad('kamers', true), cb])
    const kandidaten = alleDeelnemers(kamers)
    const rijen = [...json.stemmingen, ...testStemmingen()].flatMap((s: Stemming) => {
      const open = lokaalNaarDate(s.open)
      const sluit = lokaalNaarDate(s.sluit)
      if (Number.isNaN(open.getTime()) || Number.isNaN(sluit.getTime()) || sluit <= open) {
        fouten.push(`${s.id}: open/sluit klopt niet`)
        return []
      }
      const soort = s.soort ?? 'persoon'
      if (soort === 'keuze' && !s.opties?.length) fouten.push(`${s.id}: een keuze zonder opties`)
      return [
        {
          id: s.id,
          datum: s.datum,
          vraag: s.vraag,
          open: open.toISOString(),
          sluit: sluit.toISOString(),
          kandidaten: kandidatenVoor(s, kandidaten, kamers),
          soort,
          op_jezelf: !!s.opJezelf,
          tussenstand: !!s.tussenstand,
        },
      ]
    })
    // Migratie 0026 (soort, op_jezelf, tussenstand) nog niet gedraaid? Dan zonder die velden
    let soorten = true
    let { data: bestaand, error } = await c.from('stemmingen').select('id, datum, vraag, open, sluit, kandidaten, soort, op_jezelf, tussenstand')
    if (error) {
      soorten = false
      ;({ data: bestaand, error } = await c.from('stemmingen').select('id, datum, vraag, open, sluit, kandidaten'))
    }
    if (error) throw error
    const opServer = new Map((bestaand ?? []).map((r) => [r.id as string, r]))
    const gelijk = (a: (typeof rijen)[number], b: (typeof bestaand & object)[number] | undefined) =>
      !!b &&
      a.datum === b.datum &&
      a.vraag === b.vraag &&
      Date.parse(a.open) === Date.parse(b.open) &&
      Date.parse(a.sluit) === Date.parse(b.sluit) &&
      a.kandidaten.join('|') === (b.kandidaten ?? []).join('|') &&
      (!soorten || (a.soort === b.soort && a.op_jezelf === b.op_jezelf && a.tussenstand === b.tussenstand))
    const gewijzigd = rijen
      .filter((r) => !gelijk(r, opServer.get(r.id)))
      .map((r) => (soorten ? r : { id: r.id, datum: r.datum, vraag: r.vraag, open: r.open, sluit: r.sluit, kandidaten: r.kandidaten }))
    if (gewijzigd.length) {
      const { error: e2 } = await c.from('stemmingen').upsert(gewijzigd, { onConflict: 'id' })
      if (e2) throw e2
    }
    // Uit de JSON gehaald: van de server af, maar alleen als er nog niet op gestemd is
    const inJson = new Set(rijen.map((r) => r.id))
    let extra = [...opServer.keys()].filter((id) => !inJson.has(id))
    let verwijderd = 0
    if (extra.length) {
      const { data: tellingen, error: e3 } = await c.rpc('stemstand')
      if (e3) throw e3
      const metStemmen = new Set(
        ((tellingen ?? []) as { stemming_id: string; kandidaat: string | null; stemmen: number }[])
          .filter((t) => t.kandidaat === null && t.stemmen > 0)
          .map((t) => t.stemming_id),
      )
      // Teststemmingen mogen altijd weg (met hun stemmen); echte alleen zonder stemmen
      const weg = extra.filter((id) => isTestStemming(id) || !metStemmen.has(id))
      if (weg.length) {
        const { error: e4 } = await c.from('stemmingen').delete().in('id', weg)
        if (e4) throw e4
        verwijderd = weg.length
      }
      extra = extra.filter((id) => !weg.includes(id))
    }
    syncResultaat = {
      tijd: Date.now(),
      aantal: rijen.length,
      bijgewerkt: gewijzigd.length,
      verwijderd,
      fouten,
      extra,
    }
    if (gewijzigd.length || verwijderd) void verversStemstand()
  } catch (e) {
    syncResultaat = {
      tijd: Date.now(),
      aantal: 0,
      bijgewerkt: 0,
      verwijderd: 0,
      fouten: [...fouten, `Bijwerken lukte niet: ${e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)}`],
      extra: [],
    }
  } finally {
    syncBezig = false
    meldSync()
  }
  return syncResultaat
}

export function useStemmingSync() {
  const [, ververs] = useState(0)
  useEffect(() => {
    const f = () => ververs((n) => n + 1)
    syncLuisteraars.add(f)
    return () => {
      syncLuisteraars.delete(f)
    }
  }, [])
  return { resultaat: syncResultaat, bezig: syncBezig }
}

/** Beheerder haalt iemands stem weg, zodat diegene opnieuw kan stemmen */
export async function trekStemIn(stemmingId: string, kiezer: string): Promise<string | null> {
  const cb = supabase()
  if (!cb) return 'Geen verbinding'
  const c = await cb
  const { data, error } = await c.rpc('stem_intrekken', { p_stemming: stemmingId, p_kiezer: kiezer })
  if (error) return error.message
  void verversStemstand()
  return data === true ? null : `${kiezer} had op deze vraag nog niet gestemd.`
}

let gestart = false

/** Eén keer bij het starten: is dit apparaat een ingelogde beheerder, dan de stemmingen bijwerken */
export function startStemming() {
  if (gestart || !backendIngesteld) return
  gestart = true
  let gedaan = false
  // Stemmen die zonder bereik getikt zijn: versturen zodra er verbinding is
  window.addEventListener('online', () => void verstuurWachtrij())
  abonneerBackend(() => {
    const b = backendStand()
    if (b.status === 'verbonden') void verstuurWachtrij()
    if (!gedaan && b.status === 'verbonden' && b.beheerder) {
      gedaan = true
      void synchroniseerStemmingen()
    }
    if (!b.beheerder) gedaan = false
  })
}

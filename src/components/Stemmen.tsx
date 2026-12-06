import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useBackend } from '../lib/backend'
import { useToonNaam } from '../lib/bijnamen'
import { alleDeelnemers, useData, type Kamers } from '../lib/data'
import { momentVan, useFotos, type Foto } from '../lib/fotos'
import { useKamerNaam } from '../lib/kamernamen'
import { useNu } from '../lib/nu'
import { useOpgeslagen } from '../lib/opslag'
import { klank, minderBeweging, trilSpel } from '../lib/spelgeluid'
import { onthul, onthullingVan, stem, useStemmingen, winnaars, wisMislukteWachtrij, type StemmingInfo, type StemStand, type Uitslag } from '../lib/stemming'
import { datumISO, datumLabel, tijdUUMM } from '../lib/tijd'
import { Icoon } from './Icoon'
import { normaal } from './NaamKiezer'
import { Verbinding } from './Verbinding'
import '../styles/stemmen.css'

/*
 * Stemmen in de stijl "stembureau" (gekozen uit mockups/stemming-index.html, richting A, met het
 * podium uit C). Een stemming is een stembiljet: kandidaten per appartement als genummerde lijst,
 * één wit stipje rood maken, het biljet naar de stembus schuiven. Na de sluitingstijd gaat de bus
 * open op de telavond: de biljetten worden één voor één geturfd (één keer per telefoon), daarna
 * het stempel 'Gekozen', het podium en het proces-verbaal.
 *
 * De server geeft alleen tellingen per kandidaat, niet de volgorde van de biljetten. De volgorde
 * van het voorlezen is dus toneel: vast per stemming (zelfde op elke telefoon), met de winnaar
 * pas aan het eind voorop.
 */

/** '21:30' voor vandaag, anders 'vr 12 om 12:00' */
export function wanneer(ms: number, nu: Date) {
  const d = new Date(ms)
  return datumISO(d) === datumISO(nu) ? tijdUUMM(d) : `${datumLabel(datumISO(d), 'kort')} om ${tijdUUMM(d)}`
}

const stemmenTekst = (n: number) => `${n} ${n === 1 ? 'stem' : 'stemmen'}`

type Status = 'komend' | 'open' | 'gestemd' | 'telt' | 'nieuw' | 'uitslag' | 'leeg'

/** Waar een stemming staat, voor deze telefoon */
function statusVan(s: StemmingInfo, t: number, stand: StemStand | null, geteld: string[]): Status {
  if (t < s.open) return 'komend'
  if (t < s.sluit) return stand?.mijn[s.id] ? 'gestemd' : 'open'
  // Opgehaald vóór de sluitingstijd? Dan weten we nog niets
  if (!stand || stand.opgehaald < s.sluit) return 'telt'
  if (!winnaars(stand.uitslagen[s.id]).length) {
    // Wel biljetten in de bus maar nog geen uitslag: wacht op De VakanCie (of de volgende verversing)
    return (stand.totalen[s.id] ?? 0) > 0 ? 'telt' : 'leeg'
  }
  return geteld.includes(s.id) ? 'uitslag' : 'nieuw'
}

/** Welke uitslagen je op deze telefoon al hebt laten tellen (heette eerder: opengekrast) */
const useGeteld = () => useOpgeslagen<string[]>('spel.gekrast', [])

/** Foto's uit het clubblad, alleen geladen als een fotostemming ze nodig heeft (gedeelde cache) */
function useStemFotos(nodig: boolean): Map<string, Foto> {
  const { fotos } = useFotos(200, nodig)
  return useMemo(() => new Map((fotos ?? []).map((f) => [f.id, f])), [fotos])
}

/** Hoe een kandidaat heet, per soort stemming: naam, appartement, keuze of foto */
function useLabel(s: StemmingInfo): { label: (k: string) => string; foto: (k: string) => Foto | undefined } {
  const toon = useToonNaam()
  const kamerNaam = useKamerNaam()
  const { data: kamers } = useData('kamers')
  const fotos = useStemFotos(s.soort === 'foto')
  const label = useCallback(
    (k: string) => {
      switch (s.soort) {
        case 'appartement': {
          const kamer = kamers?.kamers.find((x) => x.nummer === k)
          return (kamer && kamerNaam(kamer)) ?? `Appartement ${k}`
        }
        case 'keuze':
          return k
        case 'foto': {
          const f = fotos.get(k)
          return f ? `Foto van ${toon(f.naam)}` : 'Foto uit het clubblad'
        }
        default:
          return toon(k)
      }
    },
    [s.soort, kamers, kamerNaam, fotos, toon],
  )
  return { label, foto: (k) => fotos.get(k) }
}

/**
 * Lintjes: dagwinsten op een persoon (niet het gala), per naam. Alleen uitslagen die al open zijn,
 * en met `tot` alleen wat vóór dat moment openging (zo blijven nominaties vast tijdens het gala).
 */
export function lintjesVan(stemmingen: StemmingInfo[], stand: StemStand | null, tot = Infinity): Map<string, number> {
  const uit = new Map<string, number>()
  for (const s of stemmingen) {
    if ((s.soort ?? 'persoon') !== 'persoon' || s.gala || s.sluit > tot || onthullingVan(s, stand) > tot) continue
    for (const w of winnaars(stand?.uitslagen[s.id])) uit.set(w.kandidaat, (uit.get(w.kandidaat) ?? 0) + 1)
  }
  return uit
}

/** Alle stemmen die iemand in de dagstemmingen kreeg (om een gelijke stand in lintjes te beslissen) */
function dagstemmenVan(stemmingen: StemmingInfo[], stand: StemStand | null, tot: number): Map<string, number> {
  const uit = new Map<string, number>()
  for (const s of stemmingen) {
    if ((s.soort ?? 'persoon') !== 'persoon' || s.gala || s.sluit > tot || onthullingVan(s, stand) > tot) continue
    for (const u of stand?.uitslagen[s.id] ?? []) uit.set(u.kandidaat, (uit.get(u.kandidaat) ?? 0) + u.stemmen)
  }
  return uit
}

/**
 * Genomineerden van een galastemming: de zoveel met de meeste lintjes; bij gelijk aantal lintjes
 * beslissen alle stemmen uit de dagstemmingen, en wie dan nog precies gelijk staat op de grens
 * komt er ook bij. Plus de wildcard van De VakanCie.
 */
function genomineerden(s: StemmingInfo, stemmingen: StemmingInfo[], stand: StemStand | null): string[] | null {
  if (!s.nominaties) return null
  const stemmen = dagstemmenVan(stemmingen, stand, s.open)
  const rij = [...lintjesVan(stemmingen, stand, s.open)]
    .map(([naam, lintjes]) => ({ naam, lintjes, stemmen: stemmen.get(naam) ?? 0 }))
    .sort((a, b) => b.lintjes - a.lintjes || b.stemmen - a.stemmen || a.naam.localeCompare(b.naam, 'nl'))
  if (!rij.length) return null // nog geen lintjes uitgedeeld: iedereen staat op het biljet
  const grens = rij[Math.min(s.nominaties, rij.length) - 1]
  const namen = rij.filter((r, i) => i < s.nominaties! || (r.lintjes === grens.lintjes && r.stemmen === grens.stemmen)).map((r) => r.naam)
  if (s.wildcard && !namen.some((n) => n.toLowerCase() === s.wildcard!.toLowerCase())) namen.push(s.wildcard)
  return namen
}

// ---------- Kleine tekeningen (inline SVG, geen emoji) ----------

/** Hokje met wit stipje; rood = jouw keuze */
function Hokje({ rood }: { rood?: boolean }) {
  return (
    <span className={`hokje${rood ? ' is-rood' : ''}`} aria-hidden="true">
      <i />
    </span>
  )
}

function Turfje() {
  return (
    <svg className="turfje" viewBox="0 0 40 20" aria-hidden="true">
      <path d="M4 2v16M11 2v16M18 2v16M25 2v16M1 16 30 4" />
    </svg>
  )
}

// ---------- Strookje: één stemming in het overzicht (ook op Home) ----------

export function Strook({ s, status, nu, stand, aantal, wachtend, onKies }: { s: StemmingInfo; status: Status; nu: Date; stand: StemStand | null; aantal: number; wachtend?: boolean; onKies?: () => void }) {
  const { label } = useLabel(s)
  const totaal = stand?.totalen[s.id] ?? 0
  const top = winnaars(stand?.uitslagen[s.id])
  const mijn = stand?.mijn[s.id]
  let onder: ReactNode
  let rechts: ReactNode
  switch (status) {
    case 'komend':
      onder = s.uitleg ?? 'Nog dicht'
      rechts = (
        <>
          <Icoon naam="slot" grootte={22} />
          Opent <span className="cijfer">{wanneer(s.open, nu)}</span>
        </>
      )
      break
    case 'open':
      onder = (
        <>
          Tot <span className="cijfer">{wanneer(s.sluit, nu)}</span>
          {stand && (
            <>
              {' '}
              · <span className="cijfer">{totaal}</span>
              {aantal ? (
                <>
                  {' '}
                  van <span className="cijfer">{aantal}</span>
                </>
              ) : null}{' '}
              in de bus
            </>
          )}
        </>
      )
      rechts = (
        <>
          <Hokje />
          Stem
        </>
      )
      break
    case 'gestemd':
      onder = (
        <>
          {wachtend ? 'Klaar voor de bus: gaat mee zodra er bereik is' : <>Jij stemde op {mijn ? label(mijn) : '…'}</>} · dicht om <span className="cijfer">{wanneer(s.sluit, nu)}</span>
        </>
      )
      rechts = (
        <>
          <Hokje rood />
          {wachtend ? 'Klaar' : 'In de bus'}
        </>
      )
      break
    case 'telt':
      onder =
        stand?.fase2 && nu.getTime() < onthullingVan(s, stand) ? (
          <>
            De bus is dicht. De VakanCie opent hem samen met jullie, uiterlijk <span className="cijfer">{wanneer(onthullingVan(s, stand), nu)}</span>.
          </>
        ) : (
          'De bus is dicht. De uitslag komt zodra er verbinding is.'
        )
      rechts = (
        <>
          <Turfje />
          Wordt geteld
        </>
      )
      break
    case 'nieuw':
      onder = (
        <>
          <span className="cijfer">{totaal}</span> biljetten in de bus. Tel mee.
        </>
      )
      rechts = (
        <>
          <Turfje />
          Telavond
        </>
      )
      break
    case 'uitslag':
      onder = (
        <>
          <b className="strook__winnaar naam">{top.map((w) => label(w.kandidaat)).join(' & ')}</b> · <span className="cijfer">{top[0]?.stemmen}</span> van{' '}
          <span className="cijfer">{totaal}</span>
        </>
      )
      rechts = top.length > 1 ? 'Gedeeld' : 'Gekozen'
      break
    case 'leeg':
      onder = 'Er is niet gestemd.'
      rechts = 'Geen stemmen'
      break
  }
  const inhoud = (
    <>
      <b className="strook__vraag">{s.vraag}</b>
      <span className="strook__status">{rechts}</span>
      <span className="strook__onder">{onder}</span>
    </>
  )
  const klasse = `strook strook--${status}${s.gala ? ' strook--gala' : ''}`
  return onKies ? (
    <button type="button" className={klasse} onClick={onKies}>
      {inhoud}
    </button>
  ) : (
    <div className={klasse}>{inhoud}</div>
  )
}

// ---------- Het onderdeel Stemmen ----------

export function Stemmen({ geluid }: { geluid: boolean }) {
  const nu = useNu(5000)
  const backend = useBackend()
  const { stemmingen, stand, mislukt, wachtend, mislukteWachtrij } = useStemmingen(backend.status !== 'uit')
  const { data: kamers } = useData('kamers')
  const [naam] = useOpgeslagen<string | null>('naam', null)
  const [geteld] = useGeteld()
  // De stemming die open staat (biljet of telavond); Home kan er ook een klaarzetten
  const [openId, setOpenId] = useOpgeslagen<string | null>('stemming.open', null)
  const boven = useRef<HTMLDivElement>(null)

  const alleNamen = useMemo(() => alleDeelnemers(kamers), [kamers])
  const gekozen = stemmingen.find((s) => s.id === openId)
  const stemFotos = useStemFotos(gekozen?.soort === 'foto')
  // Wie of wat er op het biljet staat, per soort (de server controleert hetzelfde)
  const biljetKandidaten = useMemo(() => {
    if (!gekozen) return { lijst: [] as string[], alle: 0 }
    switch (gekozen.soort) {
      case 'appartement': {
        const nrs = (kamers?.kamers ?? []).filter((k) => k.bewoners.length).map((k) => k.nummer)
        return { lijst: nrs, alle: nrs.length }
      }
      case 'keuze':
        return { lijst: gekozen.opties ?? [], alle: gekozen.opties?.length ?? 0 }
      case 'foto': {
        const fotos = [...stemFotos.values()]
          .filter((f) => (f.status ?? 'goed') === 'goed' && f.zichtbaar !== 'redactie')
          .filter((f) => (gekozen.fotos === 'jury' ? !!f.jury : datumISO(momentVan(f)) === gekozen.datum))
          .sort((a, b) => momentVan(a).getTime() - momentVan(b).getTime())
          .map((f) => f.id)
        return { lijst: fotos, alle: fotos.length }
      }
      default: {
        const basis = gekozen.kandidaten.length ? gekozen.kandidaten : alleNamen
        const genomineerd = genomineerden(gekozen, stemmingen, stand)
        const lijst = genomineerd ? basis.filter((n) => genomineerd.some((g) => g.toLowerCase() === n.toLowerCase())) : basis
        return { lijst, alle: basis.length }
      }
    }
  }, [gekozen, kamers, stemFotos, alleNamen, stemmingen, stand])

  useEffect(() => {
    if (gekozen) boven.current?.scrollIntoView({ block: 'start', behavior: minderBeweging() ? 'auto' : 'smooth' })
  }, [gekozen?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (backend.status === 'uit') {
    return <p className="spel__voetnoot">Stemmen is in deze versie niet gekoppeld.</p>
  }

  const t = nu.getTime()
  const geenVerbinding = backend.status !== 'verbonden' || mislukt
  const status = (s: StemmingInfo) => statusVan(s, t, stand, geteld)

  if (gekozen) {
    const st = status(gekozen)
    return (
      <div className="stemmen" ref={boven}>
        <button type="button" className="stemmen__terug" onClick={() => setOpenId(null)}>
          <Icoon naam="links" grootte={20} /> Alle stemmingen
        </button>
        {st === 'open' || st === 'gestemd' || st === 'komend' ? (
          <Biljet
            s={gekozen}
            nu={nu}
            stand={stand}
            naam={naam}
            kamers={kamers ?? null}
            kandidaten={biljetKandidaten.lijst}
            alleKandidaten={biljetKandidaten.alle}
            kanStemmen={st === 'open' || (st === 'gestemd' && t < gekozen.sluit)}
            aantal={alleNamen.length}
            wachtend={wachtend.has(gekozen.id)}
            geluid={geluid}
          />
        ) : (
          <Telavond s={gekozen} stand={stand} naam={naam} geluid={geluid} nu={nu} vakancie={backend.beheerder || backend.redactie} />
        )}
        {geenVerbinding && <VerbindingRegel stand={stand} nu={nu} />}
      </div>
    )
  }

  const vandaag = datumISO(nu)
  const nuOpen = stemmingen.filter((s) => s.open <= t && t < s.sluit)
  const straksVandaag = stemmingen.filter((s) => t < s.open && datumISO(new Date(s.open)) === vandaag)
  const volgende = stemmingen.filter((s) => t < s.open && datumISO(new Date(s.open)) !== vandaag)[0]
  const gesloten = stemmingen.filter((s) => s.sluit <= t).sort((a, b) => b.sluit - a.sluit)
  const perDag = new Map<string, StemmingInfo[]>()
  for (const s of gesloten) perDag.set(s.datum, [...(perDag.get(s.datum) ?? []), s])
  const teStemmen = nuOpen.filter((s) => !stand?.mijn[s.id]).length
  const gisteren = datumISO(new Date(t - 86_400_000))
  const dagKop = (d: string) => (d === vandaag ? 'Vandaag' : d === gisteren ? 'Gisteren' : datumLabel(d, 'kort'))

  return (
    <div className="stemmen" ref={boven}>
      {geenVerbinding && <VerbindingRegel stand={stand} nu={nu} />}

      {mislukteWachtrij.length > 0 && (
        <div className="stemmen__te-laat" role="status">
          <p>
            Je biljet voor <b>{mislukteWachtrij.map((id) => stemmingen.find((s) => s.id === id)?.vraag ?? id).join(', ')}</b> kwam te laat in de bus: er was te lang geen
            bereik. Het telt niet mee.
          </p>
          <button type="button" className="tekstknop" onClick={wisMislukteWachtrij}>
            Begrepen
          </button>
        </div>
      )}

      {stemmingen.length === 0 && (
        <div className="stemmen__leeg">
          <Stembus label="Nog leeg" />
          <p>Er staan nog geen stemmingen klaar. De eerste opent als de bus vertrekt.</p>
        </div>
      )}

      {(nuOpen.length > 0 || straksVandaag.length > 0) && (
        <section className="stemmen__groep">
          <h2 className="stemmen__kop">
            Nu <small>{teStemmen ? `${teStemmen} om te stemmen` : 'alles in de bus'}</small>
          </h2>
          {[...nuOpen, ...straksVandaag].map((s) => (
            <Strook key={s.id} s={s} status={status(s)} nu={nu} stand={stand} aantal={alleNamen.length} wachtend={wachtend.has(s.id)} onKies={() => setOpenId(s.id)} />
          ))}
        </section>
      )}

      {volgende && (
        <section className="stemmen__groep">
          <h2 className="stemmen__kop">
            Hierna <small>{datumLabel(datumISO(new Date(volgende.open)), 'kort')}</small>
          </h2>
          <Strook s={volgende} status="komend" nu={nu} stand={stand} aantal={alleNamen.length} onKies={() => setOpenId(volgende.id)} />
        </section>
      )}

      <GalaBlok stemmingen={stemmingen} stand={stand} nu={nu} naam={naam} />

      {[...perDag].map(([datum, lijst]) => (
        <section key={datum} className="stemmen__groep">
          <h2 className="stemmen__kop">
            {dagKop(datum)} <small>{datum === vandaag || datum === gisteren ? datumLabel(datum, 'kort') : 'uitslagen'}</small>
          </h2>
          {lijst.map((s) => (
            <Strook key={s.id} s={s} status={status(s)} nu={nu} stand={stand} aantal={alleNamen.length} wachtend={wachtend.has(s.id)} onKies={() => setOpenId(s.id)} />
          ))}
        </section>
      ))}

      {stemmingen.length > 0 && <AlleStemmingen stemmingen={stemmingen} nu={nu} beheerder={backend.beheerder} />}
    </div>
  )
}

function VerbindingRegel({ stand, nu }: { stand: StemStand | null; nu: Date }) {
  return (
    <div className="stemmen__verbinding">
      <Verbinding />
      <p>
        Stemmen kan alleen met internet.
        {stand ? ` Laatst bijgewerkt om ${wanneer(stand.opgehaald, nu)}.` : ''}
      </p>
    </div>
  )
}

// ---------- Het stembiljet ----------

interface Lijst {
  titel: string
  nummer?: string
  namen: { naam: string; nr: number; onder?: string }[]
}

/** Kandidaten per appartement, genummerd zoals op een echt stembiljet */
function maakLijsten(kandidaten: string[], kamers: Kamers | null, kamerNaam: (k: { nummer: string; naam?: string }) => string | undefined): Lijst[] {
  const over = new Map(kandidaten.map((k) => [k.toLowerCase(), k]))
  const lijsten: Lijst[] = []
  let nr = 0
  for (const k of [...(kamers?.kamers ?? [])].sort((a, b) => a.nummer.localeCompare(b.nummer, 'nl', { numeric: true }))) {
    const namen = k.bewoners.map((b) => over.get(b.toLowerCase())).filter((b): b is string => !!b)
    if (!namen.length) continue
    namen.forEach((n) => over.delete(n.toLowerCase()))
    lijsten.push({ titel: kamerNaam(k) ?? `Appartement ${k.nummer}`, nummer: k.nummer, namen: namen.map((n) => ({ naam: n, nr: ++nr })) })
  }
  if (over.size) lijsten.push({ titel: 'Zonder appartement', namen: [...over.values()].map((n) => ({ naam: n, nr: ++nr })) })
  return lijsten
}

/** Lijsten op het biljet per soort: personen per appartement, of één lijst appartementen of keuzes */
function lijstenVoor(s: StemmingInfo, kandidaten: string[], kamers: Kamers | null, kamerNaam: (k: { nummer: string; naam?: string }) => string | undefined, stand: StemStand | null): Lijst[] {
  if (s.soort === 'appartement') {
    const lijst = [...(kamers?.kamers ?? [])].filter((k) => k.bewoners.length).sort((a, b) => a.nummer.localeCompare(b.nummer, 'nl', { numeric: true }))
    return [{ titel: 'Appartementen', namen: lijst.map((k, i) => ({ naam: k.nummer, nr: i + 1, onder: `app. ${k.nummer} · ${k.bewoners.length} bewoners` })) }]
  }
  if (s.soort === 'keuze') {
    const tussen = new Map((s.tussenstand ? (stand?.uitslagen[s.id] ?? []) : []).map((u) => [u.kandidaat, u.stemmen]))
    return [
      {
        titel: 'Keuzes',
        namen: (s.opties ?? []).map((o, i) => ({ naam: o, nr: i + 1, onder: s.tussenstand ? `${tussen.get(o) ?? 0} ${(tussen.get(o) ?? 0) === 1 ? 'stem' : 'stemmen'} tot nu toe` : undefined })),
      },
    ]
  }
  return maakLijsten(kandidaten, kamers, kamerNaam)
}

function Biljet({
  s,
  nu,
  stand,
  naam,
  kamers,
  kandidaten,
  alleKandidaten,
  kanStemmen,
  aantal,
  wachtend,
  geluid,
}: {
  s: StemmingInfo
  nu: Date
  stand: StemStand | null
  naam: string | null
  kamers: Kamers | null
  kandidaten: string[]
  /** Zonder nominaties: zoveel kandidaten zouden er zijn */
  alleKandidaten: number
  kanStemmen: boolean
  aantal: number
  wachtend: boolean
  geluid: boolean
}) {
  const [keuze, setKeuze] = useState<string | null>(null)
  // Je biljet teruggehaald om een ander hokje te kiezen (kan tot de sluitingstijd, migratie 0025)
  const [wijzigen, setWijzigen] = useState(false)
  const [bezig, setBezig] = useState(false)
  const [fout, setFout] = useState<string | null>(null)
  const [zoek, setZoek] = useState('')
  const [netGestemd, setNetGestemd] = useState(false)
  const { label: toon, foto } = useLabel(s)
  const kamerNaam = useKamerNaam()
  const mijn = stand?.mijn[s.id]
  const totaal = stand?.totalen[s.id] ?? 0
  const eigen = naam?.toLowerCase()
  const eigenKamer = kamers?.kamers.find((k) => k.bewoners.some((b) => b.toLowerCase() === eigen))?.nummer
  const isZelf = (k: string) =>
    s.soort === 'appartement' ? k === eigenKamer : s.soort === 'foto' ? foto(k)?.naam.toLowerCase() === eigen : s.soort === 'keuze' ? false : !s.opJezelf && k.toLowerCase() === eigen
  const zelfTekst = s.soort === 'appartement' ? 'jullie eigen appartement' : 'dat ben jij'
  const lijsten = useMemo(() => lijstenVoor(s, kandidaten, kamers, kamerNaam, stand), [s, kandidaten, kamers, kamerNaam, stand])
  const q = normaal(zoek)
  const zichtbaar = q
    ? lijsten
        .map((l) => ({ ...l, namen: l.namen.filter((n) => normaal(n.naam).includes(q) || normaal(toon(n.naam)).includes(q)) }))
        .filter((l) => l.namen.length)
    : lijsten

  const kop = (
    <div className="biljet2__kop">
      <span className="spel__caps">
        Stembiljet · {datumLabel(s.datum, 'kort')} · {nu.getTime() < s.open ? `opent ${wanneer(s.open, nu)}` : `sluit ${wanneer(s.sluit, nu)}`}
      </span>
      <h2>{s.vraag}</h2>
      {s.uitleg && <p>{s.uitleg}</p>}
    </div>
  )
  const voortgang = stand?.fase2 && nu.getTime() >= s.open && nu.getTime() < s.sluit && <Voortgang s={s} stand={stand} kamers={kamers} />
  const magWijzigen = !!stand?.fase2 && kanStemmen && nu.getTime() < s.sluit

  if (mijn && !wijzigen) {
    return (
      <section className={`biljet2${s.gala ? ' biljet2--gala' : ''}`}>
        {kop}
        {wachtend ? (
          <div className="inbus">
            <Stembus label={s.vraag} />
            <h3>Klaar voor de bus</h3>
            <p className="inbus__wacht">
              <Icoon naam="offline" grootte={22} />
              <span>
                Geen bereik. Je biljet voor <b className="naam">{toon(mijn)}</b> zit gevouwen in je zak en gaat vanzelf in de bus zodra je weer bereik hebt, ook als je de app
                dichtdoet.
              </span>
            </p>
            <p>
              Het telt als je vóór <b className="cijfer">{wanneer(s.sluit, nu)}</b> tikte
              {stand?.fase2 ? ' en hij binnen een half uur daarna verstuurd is.' : ' en hij er vóór die tijd in zit.'}
            </p>
          </div>
        ) : (
          <div className={`inbus${netGestemd ? ' is-net' : ''}`}>
            <Stembus label={s.vraag} vallend={netGestemd} />
            <p className="inbus__teller">
              <span className="cijfer">{totaal}</span>
              <small>
                {aantal ? `van ${aantal}` : 'biljetten'}
                <br />
                in de bus
              </small>
            </p>
            <h3>In de bus</h3>
            <p>
              Je maakte het hokje van <b className="naam">{toon(mijn)}</b> rood. Om <b className="cijfer">{wanneer(s.sluit, nu)}</b> gaat de bus dicht
              {stand?.fase2 ? '; De VakanCie opent hem samen met jullie.' : ' en wordt er geteld.'}
            </p>
          </div>
        )}
        {voortgang}
        {magWijzigen && (
          <button
            type="button"
            className="tekstknop inbus__terug"
            onClick={() => {
              setKeuze(mijn)
              setNetGestemd(false)
              setWijzigen(true)
            }}
          >
            Toch een ander hokje? Biljet terughalen (kan tot {wanneer(s.sluit, nu)})
          </button>
        )}
      </section>
    )
  }

  if (nu.getTime() < s.open) {
    return (
      <section className="biljet2">
        {kop}
        <p className="spel__voetnoot">Het stembureau gaat open {wanneer(s.open, nu).includes(' om ') ? 'op' : 'om'} {wanneer(s.open, nu)}.</p>
      </section>
    )
  }

  if (!naam) {
    return (
      <section className="biljet2">
        {kop}
        <p className="spel__voetnoot">Kies eerst je naam op Home, dan krijg je een stembiljet.</p>
      </section>
    )
  }

  const kies = (k: string) => {
    if (isZelf(k)) {
      klank('fout', geluid)
      trilSpel('fout', geluid)
      setFout(s.soort === 'appartement' ? 'Op je eigen appartement? Mooi geprobeerd.' : s.soort === 'foto' ? 'Je eigen foto? Mooi geprobeerd.' : 'Op jezelf? Mooi geprobeerd.')
      return
    }
    if (!kanStemmen || bezig) {
      klank('fout', geluid)
      trilSpel('fout', geluid)
      if (!kanStemmen) setFout('Deze stemming is niet meer open.')
      return
    }
    setFout(null)
    klank('pen', geluid)
    trilSpel('tik', geluid)
    setKeuze(keuze === k ? null : k)
  }

  const inleveren = async () => {
    if (!keuze || bezig) return
    setBezig(true)
    setFout(null)
    const { fout: f, wachtend: bewaard } = await stem(s.id, keuze)
    setBezig(false)
    setFout(f)
    if (!f) {
      setWijzigen(false)
      setNetGestemd(!bewaard)
      setKeuze(null)
      klank('stempel', geluid)
      trilSpel('stempel', geluid)
    } else {
      klank('fout', geluid)
      trilSpel('fout', geluid)
    }
  }

  return (
    <section className={`biljet2${s.gala ? ' biljet2--gala' : ''}`}>
      {kop}
      {voortgang}
      <p className="biljet2__instructie">
        <Hokje />
        {wijzigen
          ? 'Nieuw biljet: maak één hokje rood. Je vorige gaat uit de bus.'
          : s.soort === 'appartement'
            ? 'Maak één hokje rood. Op je eigen appartement stemmen telt niet.'
            : s.soort === 'foto'
              ? 'Maak één hokje rood. Op je eigen foto stemmen telt niet.'
              : s.soort === 'keuze' || s.opJezelf
                ? 'Maak één hokje rood.' + (s.opJezelf ? ' Op jezelf stemmen mag deze keer.' : '')
                : 'Maak één hokje rood. Op jezelf stemmen telt niet.'}
      </p>
      {s.nominaties && kandidaten.length < alleKandidaten && <p className="biljet2__nominaties">Genomineerd door de lintjes van deze week{s.wildcard ? ', plus de wildcard van De VakanCie' : ''}.</p>}
      {s.soort === 'foto' && (
        <div className="fotokeuze">
          {kandidaten.map((k, i) => {
            const f = foto(k)
            const zelf = isZelf(k)
            return (
              <button
                key={k}
                type="button"
                className={`fotokeuze__foto${zelf ? ' is-zelf' : ''}`}
                aria-pressed={keuze === k}
                aria-disabled={zelf || !kanStemmen || bezig}
                aria-label={`${i + 1}: ${toon(k)}${f?.challenge_titel ? `, ${f.challenge_titel}` : ''}${zelf ? ', je eigen foto' : ''}`}
                onClick={() => kies(k)}
              >
                {f?.klein ? <img src={f.klein} alt="" loading="lazy" /> : <span className="fotokeuze__leeg" />}
                <span className="fotokeuze__nr cijfer">{i + 1}</span>
                <span className="kandidaat__vak" aria-hidden="true">
                  <svg viewBox="0 0 40 40">
                    <path d="M14 17l11-3-12 7 13-5-13 8 12-4-9 5" />
                  </svg>
                </span>
                <span className="fotokeuze__onder naam">{zelf ? 'Je eigen foto' : toon(k).replace(/^Foto van /, '')}</span>
              </button>
            )
          })}
          {kandidaten.length === 0 && <p className="spel__voetnoot">Er staan nog geen foto's in het clubblad voor deze stemming.</p>}
        </div>
      )}
      {s.soort !== 'foto' && kandidaten.length > 8 && (
        <label className="biljet__zoek">
          <Icoon naam="zoek" grootte={22} />
          <span className="verborgen">Zoek een naam</span>
          <input type="search" placeholder="Zoek een naam" value={zoek} onChange={(e) => setZoek(e.target.value)} autoComplete="off" enterKeyHint="search" />
        </label>
      )}
      {s.soort !== 'foto' && zichtbaar.map((l, i) => (
        <div key={l.titel} className="kieslijst" role="group" aria-label={`Lijst ${i + 1}: ${l.titel}`}>
          <h3>
            <span>
              Lijst {lijsten.indexOf(lijsten.find((x) => x.titel === l.titel)!) + 1} · {l.titel}
            </span>
            {l.nummer && <span>app. {l.nummer}</span>}
          </h3>
          {l.namen.map(({ naam: k, nr, onder }) => {
            const zelf = isZelf(k)
            return (
              <button
                key={k}
                type="button"
                className={`kandidaat${zelf ? ' is-zelf' : ''}`}
                aria-pressed={keuze === k}
                aria-disabled={zelf || !kanStemmen || bezig}
                onClick={() => kies(k)}
              >
                <span className="kandidaat__nr cijfer">{nr}</span>
                <span className="kandidaat__naam naam">
                  {toon(k)}
                  {zelf ? <small>{zelfTekst}</small> : onder && <small>{onder}</small>}
                </span>
                <span className="kandidaat__vak" aria-hidden="true">
                  <svg viewBox="0 0 40 40">
                    <path d="M14 17l11-3-12 7 13-5-13 8 12-4-9 5" />
                  </svg>
                </span>
              </button>
            )
          })}
        </div>
      ))}
      {s.soort !== 'foto' && zichtbaar.length === 0 && <p className="laadtekst">Geen naam gevonden met ‘{zoek}’.</p>}
      {fout && (
        <p className="spel__fout" role="alert">
          {fout}
        </p>
      )}
      <div className="inleveren">
        <Schuif
          actief={!!keuze && !bezig}
          tekst={bezig ? 'In de bus…' : keuze ? 'Schuif naar de bus' : 'Eerst een hokje rood'}
          label={keuze ? `Stop je biljet voor ${toon(keuze)} in de bus` : 'Eerst een hokje rood maken'}
          onKlaar={() => void inleveren()}
          geluid={geluid}
        />
        <p>
          {keuze ? (
            <>
              Op <b className="naam">{toon(keuze)}</b>.{' '}
              {stand?.fase2 ? `Tot ${wanneer(s.sluit, nu)} kun je hem nog terughalen. Wie op wie stemt, blijft geheim.` : 'Daarna ligt je stem vast en is hij geheim.'}
            </>
          ) : (
            'Schuif je biljet naar de bus. Daarna is het geheim, ook voor De VakanCie.'
          )}
        </p>
      </div>
    </section>
  )
}

/** Hoeveel bewoners per appartement al een biljet in de bus deden (uit richting B). Nooit wie. */
function Voortgang({ s, stand, kamers }: { s: StemmingInfo; stand: StemStand; kamers: Kamers | null }) {
  const kamerNaam = useKamerNaam()
  const per = stand.voortgang?.[s.id] ?? {}
  const rijen = (kamers?.kamers ?? [])
    .filter((k) => k.bewoners.length)
    .sort((a, b) => a.nummer.localeCompare(b.nummer, 'nl', { numeric: true }))
    .map((k) => ({ nummer: k.nummer, naam: kamerNaam(k) ?? k.nummer, gestemd: Math.min(per[k.nummer] ?? 0, k.bewoners.length), van: k.bewoners.length }))
  if (!rijen.length) return null
  return (
    <div className="voortgang" aria-label="In de bus per appartement">
      <span className="spel__caps">In de bus per appartement</span>
      <ul>
        {rijen.map((r) => (
          <li key={r.nummer} className={r.gestemd >= r.van ? 'is-vol' : ''}>
            <span className="voortgang__naam">{r.naam}</span>
            <span className="voortgang__getal cijfer">
              {r.gestemd}/{r.van}
            </span>
            <span className="voortgang__balkjes" aria-hidden="true">
              {Array.from({ length: r.van }, (_, i) => (
                <i key={i} className={i < r.gestemd ? 'is-aan' : ''} />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Het biljet naar de bus schuiven: met je duim (ook met handschoenen: 64 px hoog), of met
 * toetsenbord en schermlezer gewoon activeren. Losse tik doet niets, dus geen stem per ongeluk.
 */
function Schuif({ actief, tekst, label, onKlaar, geluid }: { actief: boolean; tekst: string; label: string; onKlaar: () => void; geluid: boolean }) {
  const baan = useRef<HTMLDivElement>(null)
  const duim = useRef<HTMLButtonElement>(null)
  const sleep = useRef<{ x: number; max: number; id: number } | null>(null)
  const zet = (dx: number, vloeiend = false) => {
    if (!duim.current) return
    duim.current.style.transition = vloeiend ? 'transform var(--duur-wissel) var(--gemak)' : 'none'
    duim.current.style.transform = dx ? `translateX(${dx}px)` : ''
  }
  const max = () => (baan.current && duim.current ? baan.current.clientWidth - duim.current.offsetWidth - 76 : 0)
  useEffect(() => {
    if (!actief) zet(0)
  }, [actief])

  return (
    <div className={`schuif${actief ? '' : ' is-uit'}`} ref={baan}>
      <span className="schuif__tekst" aria-hidden="true">
        {tekst}
      </span>
      <span className="schuif__gleuf" aria-hidden="true">
        <svg viewBox="0 0 32 32">
          <path d="M9 10h14" />
          <rect x="5" y="14" width="22" height="14" />
        </svg>
      </span>
      <button
        ref={duim}
        type="button"
        className="schuif__duim"
        aria-label={label}
        aria-disabled={!actief}
        onPointerDown={(e) => {
          if (!actief) return
          sleep.current = { x: e.clientX, max: max(), id: e.pointerId }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const s = sleep.current
          if (!s) return
          zet(Math.max(0, Math.min(s.max, e.clientX - s.x)))
        }}
        onPointerUp={(e) => {
          const s = sleep.current
          sleep.current = null
          if (!s) return
          const gelukt = e.clientX - s.x > s.max * 0.8
          zet(gelukt ? s.max : 0, true)
          if (gelukt) {
            klank('papier', geluid)
            window.setTimeout(onKlaar, minderBeweging() ? 0 : 180)
          }
        }}
        onPointerCancel={() => {
          sleep.current = null
          zet(0, true)
        }}
        onClick={(e) => {
          // Toetsenbord en schermlezer: een klik zonder aanwijzer (detail 0) levert het biljet in
          if (e.detail === 0 && actief) onKlaar()
        }}
      >
        <svg viewBox="0 0 34 34" aria-hidden="true">
          <path d="M6 8h22v18H6z" />
          <path d="M6 17h22" strokeDasharray="2 3" />
          <circle cx="22" cy="12" r="2.4" />
        </svg>
      </button>
    </div>
  )
}

/** De stembus, met het gevouwen biljet dat erin valt */
function Stembus({ label, vallend }: { label: string; vallend?: boolean }) {
  return (
    <svg className={`stembus${vallend ? ' is-vallend' : ''}`} viewBox="0 0 200 190" aria-hidden="true">
      <g className="stembus__briefje">
        <rect x="70" y="18" width="60" height="26" />
        <path d="M70 31h60" />
        <circle cx="118" cy="25" r="4" />
      </g>
      <g className="stembus__romp">
        <path className="stembus__inkt" d="M28 60h144l-8-14H36z" />
        <rect className="stembus__gleuf" x="66" y="49" width="68" height="6" rx="2" />
        <rect className="stembus__inkt" x="34" y="62" width="132" height="118" />
        <text x="100" y="124" textAnchor="middle">
          STEMBUS
        </text>
        <text className="stembus__klein" x="100" y="146" textAnchor="middle">
          {label.length > 22 ? label.slice(0, 21) + '…' : label}
        </text>
      </g>
    </svg>
  )
}

// ---------- Telavond: de uitslag turven ----------

/** Plaats met gedeelde plekken: 10, 10, 7, 5 stemmen geeft 1, 1, 3, 4 */
const plaats = (uitslag: Uitslag[], i: number) => 1 + uitslag.filter((u) => u.stemmen > uitslag[i].stemmen).length

/** Vaste, per stemming gelijke voorleesvolgorde; de laatste biljetten zijn voor de winnaar */
function voorleesvolgorde(uitslag: Uitslag[], id: string): string[] {
  let zaad = [...id].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7)
  const toeval = () => {
    zaad = (Math.imul(zaad, 1103515245) + 12345) | 0
    return ((zaad >>> 0) % 10_000) / 10_000
  }
  const stapel = uitslag.flatMap((u) => Array<string>(u.stemmen).fill(u.kandidaat))
  for (let i = stapel.length - 1; i > 0; i--) {
    const j = Math.floor(toeval() * (i + 1))
    ;[stapel[i], stapel[j]] = [stapel[j], stapel[i]]
  }
  const top = winnaars(uitslag)
  if (top.length === 1) {
    const w = top[0].kandidaat
    const naarAchter = Math.min(3, Math.ceil(top[0].stemmen / 2))
    for (let n = 0; n < naarAchter; n++) {
      const i = stapel.indexOf(w)
      stapel.splice(i, 1)
      stapel.push(w)
    }
  }
  return stapel
}

function Turven({ n, gezet }: { n: number; gezet: number }) {
  const groepen = Math.ceil(n / 5)
  const D = ['M4 3v20', 'M10 3v20', 'M16 3v20', 'M22 3v20', 'M1 20 27 6']
  return (
    <span className="turven" aria-hidden="true">
      {Array.from({ length: groepen }, (_, g) => (
        <svg key={g} viewBox="0 0 30 26">
          {D.slice(0, Math.min(5, n - g * 5)).map((d, i) => (
            <path key={i} d={d} className={g * 5 + i < gezet ? 'is-gezet' : ''} />
          ))}
        </svg>
      ))}
    </span>
  )
}

function Telavond({ s, stand, naam, geluid, nu, vakancie }: { s: StemmingInfo; stand: StemStand | null; naam: string | null; geluid: boolean; nu: Date; vakancie: boolean }) {
  const { label: toon, foto } = useLabel(s)
  const [geteld, setGeteld] = useGeteld()
  const uitslag = stand?.uitslagen[s.id] ?? []
  const totaal = stand?.totalen[s.id] ?? 0
  const bekend = !!stand && stand.opgehaald >= s.sluit
  const onthulling = onthullingVan(s, stand)
  const wachtOpVakancie = !!stand?.fase2 && nu.getTime() < onthulling && totaal > 0
  const top = winnaars(uitslag)
  const mijn = stand?.mijn[s.id]
  const al = geteld.includes(s.id)
  // Tijdens het tellen: hoeveel biljetten er al voorgelezen zijn (null = nog niet begonnen)
  const [voorgelezen, setVoorgelezen] = useState<number | null>(null)
  const [klaar, setKlaar] = useState(false)
  const stapel = useMemo(() => voorleesvolgorde(uitslag, s.id), [uitslag, s.id])
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const kop = (
    <div className="biljet2__kop">
      <span className="spel__caps">
        Telavond · {datumLabel(s.datum, 'kort')} · <span className="cijfer">{totaal}</span> {totaal === 1 ? 'biljet' : 'biljetten'}
      </span>
      <h2>{s.vraag}</h2>
    </div>
  )

  if (!bekend || !top.length) {
    return (
      <section className="telblad">
        {kop}
        <div className="telblad__dicht">
          <Stembus label={s.vraag} />
          {wachtOpVakancie ? (
            <p>
              De bus is dicht met <b className="cijfer">{totaal}</b> {totaal === 1 ? 'biljet' : 'biljetten'} erin. De VakanCie opent hem samen met jullie, uiterlijk{' '}
              <b className="cijfer">{wanneer(onthulling, nu)}</b>.
            </p>
          ) : (
            <p>{!bekend || totaal > 0 ? 'De bus is dicht. De uitslag komt zodra er verbinding is.' : 'Er zat niets in de bus: er is niet gestemd.'}</p>
          )}
          {wachtOpVakancie && vakancie && <BusOpenen s={s} />}
        </div>
      </section>
    )
  }

  const afronden = () => {
    setGeteld((oud) => (oud.includes(s.id) ? oud : [...oud, s.id]))
    setKlaar(true)
    klank('stempel', geluid)
    trilSpel('winnaar', geluid)
  }
  const tel = (direct: boolean) => {
    window.clearTimeout(timer.current)
    setKlaar(false)
    if (direct || minderBeweging()) {
      setVoorgelezen(stapel.length)
      afronden()
      return
    }
    const n = stapel.length
    const stap = (i: number) => {
      setVoorgelezen(i)
      if (i > 0) klank('tik', geluid)
      if (i >= n) {
        timer.current = window.setTimeout(afronden, 500)
        return
      }
      // Langzaam beginnen, vlot in het midden, de laatste vier weer langzaam
      const pauze = i < 3 ? 850 : i >= n - 4 ? 1000 : Math.max(140, Math.min(320, 6000 / n))
      timer.current = window.setTimeout(() => stap(i + 1), pauze)
    }
    stap(0)
  }

  // Nog niet geteld op deze telefoon: eerst de bus openen
  if (!al && voorgelezen === null) {
    return (
      <section className="telblad">
        {kop}
        <div className="telblad__dicht">
          <Stembus label={s.vraag} />
          <p>
            De bus is dicht sinds <b className="cijfer">{tijdUUMM(new Date(s.sluit))}</b>. Er zitten <b className="cijfer">{totaal}</b> biljetten in.
          </p>
          <button type="button" className="knop knop--breed telblad__open" onClick={() => tel(false)}>
            Bus openen en tellen
          </button>
          <button type="button" className="tekstknop" onClick={() => tel(true)}>
            Meteen de uitslag
          </button>
        </div>
      </section>
    )
  }

  const gelezen = al && voorgelezen === null ? stapel.length : (voorgelezen ?? 0)
  const stand2 = new Map<string, number>()
  for (const k of stapel.slice(0, gelezen)) stand2.set(k, (stand2.get(k) ?? 0) + 1)
  const af = al && (klaar || voorgelezen === null || gelezen >= stapel.length)
  const bezig = !af
  const laatste = gelezen > 0 ? stapel[gelezen - 1] : null
  const winnaarNamen = top.map((w) => w.kandidaat)

  return (
    <section className="telblad">
      {kop}
      <div className="telblad__voorlezen" aria-live="polite">
        <small className="cijfer">{bezig ? `Biljet ${Math.max(1, gelezen)} van ${stapel.length}` : `${stapel.length} geldige biljetten`}</small>
        <span className="naam">{bezig ? (laatste ? toon(laatste) : 'De bus gaat open…') : top.length > 1 ? 'Gedeelde eerste plek' : 'Alle biljetten geteld'}</span>
      </div>
      <ol className="telrijen">
        {uitslag.map((u, i) => {
          const winnaar = af && winnaarNamen.includes(u.kandidaat)
          return (
            <li key={u.kandidaat} className={`telrij${winnaar ? ' is-winnaar' : ''}${u.kandidaat === mijn ? ' is-mijn' : ''}${u.kandidaat === naam ? ' is-eigen' : ''}`}>
              <span className="telrij__plek cijfer">{af ? `${plaats(uitslag, i)}${uitslag.filter((x) => x.stemmen === u.stemmen).length > 1 ? '=' : ''}` : ''}</span>
              <span className="telrij__naam naam">
                {s.soort === 'foto' && foto(u.kandidaat)?.klein && <img className="telrij__foto" src={foto(u.kandidaat)!.klein!} alt="" loading="lazy" />}
                {toon(u.kandidaat)}
                {u.kandidaat === mijn && <small>jouw stem</small>}
              </span>
              <Turven n={u.stemmen} gezet={stand2.get(u.kandidaat) ?? 0} />
              <span className="telrij__totaal cijfer">{stand2.get(u.kandidaat) ?? 0}</span>
              {winnaar && (
                <span className={`gekozen${klaar ? ' is-nieuw' : ''}`} aria-hidden="true">
                  {top.length > 1 ? 'Gedeeld' : 'Gekozen'}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      {af && <Podium s={s} uitslag={uitslag} nieuw={klaar} />}
      {af && s.badge === 'gouden-gondel' && <Wisselbeker s={s} winnaars={top.map((w) => toon(w.kandidaat))} nieuw={klaar} />}
      {af && (
        <p className="telblad__pv">
          Proces-verbaal: <span className="cijfer">{totaal}</span> {totaal === 1 ? 'biljet' : 'biljetten'}, vastgesteld op {datumLabel(datumISO(new Date(s.sluit)), 'kort')} om{' '}
          <span className="cijfer">{tijdUUMM(new Date(s.sluit))}</span>. {mijn ? `Jij stemde op ${toon(mijn)}. ` : ''}Wie op wie stemde, blijft in de bus.
        </p>
      )}
      {bezig && (
        <button type="button" className="tekstknop" onClick={() => tel(true)}>
          Meteen de uitslag
        </button>
      )}
      {af && !klaar && (
        <button type="button" className="tekstknop" onClick={() => tel(false)}>
          Nog een keer tellen
        </button>
      )}
    </section>
  )
}

/** Voor De VakanCie: de bus voor iedereen openen. Twee tikken, want iedereen ziet het meteen. */
function BusOpenen({ s }: { s: StemmingInfo }) {
  const [zeker, setZeker] = useState(false)
  const [bezig, setBezig] = useState(false)
  const [fout, setFout] = useState<string | null>(null)
  return (
    <div className="busopenen">
      <button
        type="button"
        className={`knop knop--breed${zeker ? ' busopenen__zeker' : ''}`}
        disabled={bezig}
        onClick={async () => {
          if (!zeker) {
            setZeker(true)
            return
          }
          setBezig(true)
          setFout(await onthul(s.id))
          setBezig(false)
          setZeker(false)
        }}
      >
        {bezig ? 'Bus gaat open…' : zeker ? 'Ja, open hem voor iedereen' : 'Bus openen voor iedereen'}
      </button>
      <p className="spel__voetnoot">{zeker ? 'Iedereen kan dan meteen meetellen. Tik nog een keer om te bevestigen.' : 'Alleen De VakanCie ziet deze knop.'}</p>
      {fout && (
        <p className="spel__fout" role="alert">
          {fout}
        </p>
      )}
    </div>
  )
}

/** Podium (uit richting C): 2, 1, 3, met gedeelde plekken samen op één trede */
function Podium({ s, uitslag, nieuw }: { s: StemmingInfo; uitslag: Uitslag[]; nieuw: boolean }) {
  const { label: toon } = useLabel(s)
  if (uitslag.length < 2) return null
  const opPlek = (p: number) => uitslag.filter((_, i) => plaats(uitslag, i) === p)
  const treden = [2, 1, 3].map((p) => ({ p, wie: opPlek(p) })).filter((t) => t.wie.length)
  return (
    <div className={`podium${nieuw ? ' is-nieuw' : ''}`} aria-label="Podium">
      {treden.map(({ p, wie }) => (
        <div key={p} className={`podium__trede podium__trede--${p}`}>
          <span className="podium__wie naam">{wie.map((w) => toon(w.kandidaat)).join(' & ')}</span>
          <span className="podium__medaille" aria-hidden="true" />
          <span className="podium__blok cijfer">
            {p}
            <small>{stemmenTekst(wie[0].stemmen)}</small>
          </span>
        </div>
      ))}
    </div>
  )
}

/** De Gouden Gondel als wisselbeker (uit richting C): de naam van de winnaar gegraveerd, volgend jaar de volgende */
function Wisselbeker({ s, winnaars: namen, nieuw }: { s: StemmingInfo; winnaars: string[]; nieuw: boolean }) {
  const jaar = s.datum.slice(0, 4)
  return (
    <div className={`wisselbeker${nieuw ? ' is-nieuw' : ''}`}>
      <svg className="wisselbeker__beker" viewBox="0 0 150 170" aria-hidden="true">
        <path className="wisselbeker__metaal" d="M35 10h80v34c0 30-18 50-40 50S35 74 35 44z" />
        <path className="wisselbeker__schaduw" d="M95 10h20v34c0 24-12 42-28 48 10-10 8-40 8-82z" />
        <path className="wisselbeker__oor" d="M35 22H18c0 22 8 34 22 36M115 22h17c0 22-8 34-22 36" />
        <rect className="wisselbeker__metaal" x="66" y="92" width="18" height="24" />
        <rect className="wisselbeker__voet" x="44" y="116" width="62" height="16" />
        <rect className="wisselbeker__voet" x="36" y="132" width="78" height="30" />
        <text x="75" y="151" textAnchor="middle">
          WISSELBEKER
        </text>
        <path className="wisselbeker__gondel" d="M55 36h40l-6 8H61zM75 26v10" />
      </svg>
      <div className="wisselbeker__gravure">
        <div className="wisselbeker__nieuw">
          <span className="cijfer">{jaar} · Les Deux Alpes</span>
          <span className="naam">{namen.join(' & ')}</span>
        </div>
        <div>
          <span className="cijfer">{Number(jaar) + 1}</span>
          <span>…</span>
        </div>
      </div>
      <p>De naam blijft op de beker staan voor de volgende wispo.</p>
    </div>
  )
}

/** Het eindgala in het overzicht: lintjes (dagwinsten) en wie er genomineerd is */
function GalaBlok({ stemmingen, stand, nu, naam }: { stemmingen: StemmingInfo[]; stand: StemStand | null; nu: Date; naam: string | null }) {
  const toon = useToonNaam()
  const gala = stemmingen.filter((s) => s.gala)
  if (!gala.length) return null
  const hoofd = gala.find((s) => s.nominaties) ?? gala.find((s) => s.badge === 'gouden-gondel') ?? gala[0]
  const tot = nu.getTime() < hoofd.open ? Infinity : hoofd.open
  const dagstemmen = dagstemmenVan(stemmingen, stand, tot)
  const rij = [...lintjesVan(stemmingen, stand, tot)].sort(
    (a, b) => b[1] - a[1] || (dagstemmen.get(b[0]) ?? 0) - (dagstemmen.get(a[0]) ?? 0) || a[0].localeCompare(b[0], 'nl'),
  )
  const genomineerd = genomineerden(hoofd, stemmingen, stand)
  const top = rij.slice(0, Math.max(5, genomineerd?.length ?? 0))
  const mijn = naam ? (rij.find(([n]) => n.toLowerCase() === naam.toLowerCase())?.[1] ?? 0) : null
  return (
    <section className="galablok" aria-label="Eindgala">
      <span className="spel__caps">
        Eindgala · {datumLabel(hoofd.datum, 'kort')} · afscheidsdiner
      </span>
      <h2>{hoofd.vraag}</h2>
      <p>
        Elke dagwinst is een lintje.{' '}
        {hoofd.nominaties ? `De ${hoofd.nominaties} met de meeste lintjes staan op het biljet${hoofd.wildcard ? ', plus een wildcard van De VakanCie' : ''}.` : ''}
      </p>
      {top.length > 0 ? (
        <ol className="galablok__lintjes">
          {top.map(([n, aantal]) => (
            <li key={n} className={genomineerd?.includes(n) && nu.getTime() >= hoofd.open ? 'is-genomineerd' : ''}>
              <span className="naam">{toon(n)}</span>
              <span className="lintjes" aria-label={`${aantal} ${aantal === 1 ? 'lintje' : 'lintjes'}`}>
                {Array.from({ length: Math.min(aantal, 8) }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="galablok__leeg">Nog geen lintjes: de eerste uitslag moet nog geteld worden.</p>
      )}
      {mijn !== null && (
        <p className="galablok__mijn">
          Jij: <b className="cijfer">{mijn}</b> {mijn === 1 ? 'lintje' : 'lintjes'}
        </p>
      )}
    </section>
  )
}

// ---------- Alle stemmingen (programma) ----------

/** '15:00–21:30', of met dag erbij als hij op een andere dag opent of sluit */
function venster(s: StemmingInfo) {
  const o = new Date(s.open)
  const z = new Date(s.sluit)
  const dag = (d: Date) => (datumISO(d) === s.datum ? '' : `${datumLabel(datumISO(d), 'kort')} `)
  return `${dag(o)}${tijdUUMM(o)} – ${dag(z)}${tijdUUMM(z)}`
}

function AlleStemmingen({ stemmingen, nu, beheerder }: { stemmingen: StemmingInfo[]; nu: Date; beheerder: boolean }) {
  const t = nu.getTime()
  const perDag = new Map<string, StemmingInfo[]>()
  for (const s of [...stemmingen].sort((a, b) => a.datum.localeCompare(b.datum) || a.open - b.open)) {
    perDag.set(s.datum, [...(perDag.get(s.datum) ?? []), s])
  }
  return (
    <details className="programma">
      <summary>Alle stemmingen ({stemmingen.length})</summary>
      {[...perDag].map(([datum, lijst]) => (
        <div key={datum} className="programma__dag">
          <h3>{datumLabel(datum)}</h3>
          <ul>
            {lijst.map((s) => (
              <li key={s.id} className={s.sluit <= t ? 'is-voorbij' : ''}>
                <span>
                  {s.vraag}
                  <small>
                    {venster(s)}
                    {beheerder && s.alleenLokaal && ' · nog niet op de server'}
                  </small>
                </span>
                {s.open <= t && t < s.sluit ? <span className="programma__label is-open">open</span> : s.sluit <= t ? <span className="programma__label">gesloten</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </details>
  )
}

// ---------- Op Home ----------

/** Op Home: wat nu open staat, en de uitslagen van de laatste dag (zonder te verklappen wat je nog niet telde) */
export function StemmingOpHome({ naarStemmen }: { naarStemmen: (id?: string) => void }) {
  const nu = useNu(15000)
  const backend = useBackend()
  const { stemmingen, stand, wachtend } = useStemmingen(backend.status !== 'uit')
  const { data: kamers } = useData('kamers')
  const [naam] = useOpgeslagen<string | null>('naam', null)
  const [geteld] = useGeteld()
  if (backend.status === 'uit') return null

  const t = nu.getTime()
  const aantal = alleDeelnemers(kamers).length
  const teStemmen = naam ? stemmingen.filter((s) => s.open <= t && t < s.sluit && !stand?.mijn[s.id]) : []
  const gesloten = stemmingen.filter((s) => s.sluit <= t && stand && stand.opgehaald >= s.sluit)
  const laatsteDag = [...gesloten].sort((a, b) => b.sluit - a.sluit)[0]?.datum
  const vanDieDag = gesloten.filter((s) => s.datum === laatsteDag).sort((a, b) => a.open - b.open || a.id.localeCompare(b.id))

  if (!teStemmen.length && !vanDieDag.length) return null

  return (
    <section className="stemhome">
      <div className="stemhome__kop">
        <h2>Stemmen</h2>
        <button type="button" className="tekstknop" onClick={() => naarStemmen()}>
          Alle stemmingen <Icoon naam="pijl" grootte={18} />
        </button>
      </div>
      {[...teStemmen, ...vanDieDag].map((s) => (
        <Strook key={s.id} s={s} status={statusVan(s, t, stand, geteld)} nu={nu} stand={stand} aantal={aantal} wachtend={wachtend.has(s.id)} onKies={() => naarStemmen(s.id)} />
      ))}
    </section>
  )
}

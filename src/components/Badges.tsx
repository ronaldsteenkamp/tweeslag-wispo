import { createContext, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { backendIngesteld } from '../lib/backend'
import { BADGES, badgeDef, TE_HALEN, useActueleStand, useBadges, type Badge, type BadgeDef } from '../lib/badges'
import {
  isEigenaar,
  isStartklaar,
  regelVan,
  telefoonUitFeiten,
  vensterLabel,
  vensterStand,
  voortgangVan,
  type BadgeId,
  type Eigenaar,
  type VensterStand,
  type Voortgang,
} from '../lib/badgeregels'
import { EIGENAAR, REIS, useVerdiend, verdienStartklaar, voorVertrek } from '../lib/badgesTelefoon'
import { useToonNaam } from '../lib/bijnamen'
import { echteNu, nu } from '../lib/nu'
import { testDataAan } from '../lib/testdata'
import { lees, schrijf, schrijfEnMeld, useOpgeslagen } from '../lib/opslag'
import { sleutel } from '../lib/profiel'
import { BadgeIcoon } from './BadgeIcoon'
import { Feestregen } from './Feestregen'
import { toonProfiel } from './Profiel'

const label_ = (b: Badge) => {
  const d = badgeDef(b.id)
  return b.aantal && b.aantal > 1 ? `${d.naam} ×${b.aantal}` : d.naam
}

/** Zoveel rondjes passen op één regel (ook op een smalle telefoon) */
const IN_RIJ = 6

/** Badges die wisselen eerst (je laat zien dat je nu voorop staat), verder in de volgorde van BADGES */
const opVolgorde = (badges: Badge[]) =>
  [...badges].sort((a, b) => Number(!!badgeDef(b.id).wisselt) - Number(!!badgeDef(a.id).wisselt))

/**
 * Het profielvenster geeft hiermee door hoe het badge-overzicht open gaat (in hetzelfde venster).
 * Buiten het venster is er geen overzicht.
 */
export const OpenBadgeOverzicht = createContext<((naam: string) => void) | null>(null)

/**
 * Rij badges onder de naam in het profielvenster. Altijd één regel: passen ze er niet op, dan
 * staan er vijf en een rondje +N dat het overzicht met alle badges opent. Tik op een badge voor
 * de uitleg: die komt als tekstballon over de inhoud heen, zodat de foto en de naam niet
 * verschuiven. Sluiten: dezelfde badge nog eens, ergens anders tikken of Escape.
 * Er staat altijd een weg naar het overzicht met alle badges (ook zonder badges): daar staat
 * wat er te halen is en hoe. Bij jezelf met je voortgang, bij een ander alleen de regels.
 * alles: alle badges tonen, zonder +N (in het overzicht zelf).
 */
export function BadgeRij({ naam, alles = false }: { naam: string; alles?: boolean }) {
  const { van, mijnNaam } = useBadges(true)
  const openOverzicht = useContext(OpenBadgeOverzicht)
  const alle = opVolgorde(van(naam))
  const eigen = !!mijnNaam && sleutel(mijnNaam) === sleutel(naam)
  const kanOpenen = !alles && !!openOverzicht
  const teVeel = kanOpenen && alle.length > IN_RIJ
  const badges = teVeel ? alle.slice(0, IN_RIJ - 1) : alle
  const [gekozen, setGekozen] = useState<Badge['id'] | null>(null)
  // Plek van het pijltje (midden van de gekozen badge) en of de ballon boven de rij moet
  const [pijlX, setPijlX] = useState(0)
  const [boven, setBoven] = useState(false)
  const rij = useRef<HTMLDivElement>(null)
  const ballon = useRef<HTMLDivElement>(null)
  const knoppen = useRef(new Map<Badge['id'], HTMLButtonElement>())
  const ballonId = useId()
  const uitleg = badges.find((b) => b.id === gekozen)

  // Sluiten door ernaast te tikken of met Escape (alleen de ballon, niet het hele venster)
  useEffect(() => {
    if (!gekozen) return
    const buiten = (e: PointerEvent) => {
      if (!rij.current?.contains(e.target as Node)) setGekozen(null)
    }
    const opToets = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Vangfase op window: zo komt de Escape niet meer bij het profielvenster
      e.stopImmediatePropagation()
      setGekozen(null)
    }
    document.addEventListener('pointerdown', buiten)
    window.addEventListener('keydown', opToets, true)
    return () => {
      document.removeEventListener('pointerdown', buiten)
      window.removeEventListener('keydown', opToets, true)
    }
  }, [gekozen])

  // Voor het tekenen meten: pijltje onder de badge, en boven de rij als er onder te weinig plek is
  useLayoutEffect(() => {
    const knop = gekozen ? knoppen.current.get(gekozen) : null
    if (!knop || !rij.current || !ballon.current) return
    setPijlX(knop.offsetLeft + knop.offsetWidth / 2)
    const r = rij.current.getBoundingClientRect()
    const scroller = rij.current.closest('.dialoog--hoog')
    const vak = scroller ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight }
    const nodig = ballon.current.offsetHeight + 12
    const erboven = vak.bottom - r.bottom < nodig && r.top - vak.top >= nodig
    setBoven(erboven)
    // Past hij nergens helemaal, dan het venster een stukje meeschuiven
    if (!erboven && vak.bottom - r.bottom < nodig) ballon.current.scrollIntoView({ block: 'nearest' })
  }, [gekozen])

  const naarOverzicht = (tekst: string) => (
    <button type="button" className="tekstknop badgerij__alles" onClick={() => openOverzicht?.(naam)}>
      {tekst}
    </button>
  )

  if (!alle.length) {
    return kanOpenen ? (
      <p className="badgerij__leeg">
        Nog geen badges. {naarOverzicht(eigen ? 'Bekijk hoe je ze haalt' : 'Bekijk alle badges')}
      </p>
    ) : null
  }
  const d = uitleg ? badgeDef(uitleg.id) : null
  return (
    <div className="badgerij" ref={rij}>
      <ul className="badgerij__lijst" aria-label="Badges">
        {badges.map((b) => {
          const def = badgeDef(b.id)
          return (
            <li key={b.id}>
              <button
                ref={(el) => {
                  if (el) knoppen.current.set(b.id, el)
                  else knoppen.current.delete(b.id)
                }}
                type="button"
                className={`badge badge--${def.soort}${gekozen === b.id ? ' is-gekozen' : ''}`}
                aria-label={`${label_(b)}: ${def.uitleg}`}
                aria-expanded={gekozen === b.id}
                aria-controls={ballonId}
                onClick={() => setGekozen(gekozen === b.id ? null : b.id)}
              >
                <BadgeIcoon id={b.id} />
                {b.aantal && b.aantal > 1 && <span className="badge__aantal">×{b.aantal}</span>}
              </button>
            </li>
          )
        })}
        {teVeel && (
          <li>
            <button
              type="button"
              className="badge badge--meer badgerij__meer"
              aria-label={`Alle ${alle.length} badges bekijken`}
              onClick={() => openOverzicht?.(naam)}
            >
              +{alle.length - badges.length}
            </button>
          </li>
        )}
      </ul>
      {/* Je eigen badges passen op één regel: dan een tekstknop naar wat je nog kunt halen */}
      {kanOpenen && !teVeel && naarOverzicht(eigen ? 'Alle badges en wat je nog kunt halen' : 'Alle badges')}
      {uitleg && d && (
        <div
          ref={ballon}
          id={ballonId}
          className={`badgeballon${boven ? ' badgeballon--boven' : ''}`}
          role="status"
          style={{ '--pijl-x': `${pijlX}px` } as CSSProperties}
        >
          <strong>{label_(uitleg)}</strong>
          <span>{d.zin}</span>
          <span className="badgeballon__regel">
            {regelVan(d)}
            {d.wisselt && ' (gaat naar wie voorop staat)'}
          </span>
        </div>
      )}
    </div>
  )
}

/** Wanneer je je eigen badges haalde: het vroegste moment dat bekend is (zie BadgeMelding) */
function useSinds(): Partial<Record<BadgeId, number>> {
  const [sinds] = useOpgeslagen<Partial<Record<BadgeId, number>>>(SINDS, {})
  const verdiend = useVerdiend()
  return useMemo(() => {
    const uit: Partial<Record<BadgeId, number>> = { ...sinds }
    for (const [id, m] of Object.entries(verdiend) as [BadgeId, number][]) if (!uit[id] || m < uit[id]!) uit[id] = m
    return uit
  }, [sinds, verdiend])
}

/** Datum van vandaag-achtig: '8 december' (met het jaar erbij als het niet dit jaar is) */
const opDatum = (ms: number) => {
  const d = new Date(ms)
  const jaar = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : ''
  return `${d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}${jaar}`
}

/** Alles wat een badgeregel of de popup over één badge moet weten */
interface BadgeInfo {
  def: BadgeDef
  /** Als je hem hebt */
  badge?: Badge
  /** Wanneer behaald (alleen bij jezelf, en alleen als het bekend is) */
  sinds?: number
  /** Nog te halen: voortgang (alleen bij jezelf) */
  voortgang?: Voortgang | null
  /** Nog te halen: vanaf wanneer, oefenen, of niet meer */
  label?: string | null
  stand: VensterStand
  /** Gaat het over jezelf? Dan met datum en voortgang */
  eigen: boolean
}

function Voortgangsbalk({ v }: { v: Voortgang }) {
  const pct = Math.round((Math.min(v.nu, v.doel) / v.doel) * 100)
  return (
    <span className="badgevoortgang">
      <span className="badgevoortgang__balk" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </span>
      <span className="badgevoortgang__tekst">
        {v.nu.toLocaleString('nl-NL')} / {v.doel.toLocaleString('nl-NL')} {v.eenheid}
      </span>
    </span>
  )
}

/** Het stickertje: behaald in kleur, anders een lege plek met stippelrand (raadsel: een vraagteken) */
function Sticker({ info, grootte = 24 }: { info: BadgeInfo; grootte?: number }) {
  const { def, badge } = info
  return (
    <span className={`badge badge--groot badge--${def.soort}${badge ? '' : ' is-leeg'}`} aria-hidden="true">
      {!badge && def.soort === 'raadsel' ? <span className="badge__vraag">?</span> : <BadgeIcoon id={def.id} grootte={grootte} />}
    </span>
  )
}

/** Eén regel in het overzicht: tik voor de popup */
function BadgeRegel({ info, onKies }: { info: BadgeInfo; onKies: () => void }) {
  const { def, badge, sinds, voortgang, label } = info
  const onder = badge
    ? def.wisselt
      ? 'Nu van jou · wisselt'
      : sinds && info.eigen
        ? `Behaald op ${opDatum(sinds)}`
        : def.zin
    : regelVan(def)
  return (
    <li className={`badgekaart__item${badge ? ' is-verdiend' : ''}`}>
      <button type="button" className="badgekaart__knop" onClick={onKies} aria-haspopup="dialog">
        <Sticker info={info} />
        <span className="badgekaart__tekst">
          <strong>{badge ? label_(badge) : def.naam}</strong>
          <span>{onder}</span>
          {!badge && voortgang && voortgang.nu > 0 && <Voortgangsbalk v={voortgang} />}
          {!badge && label && <span className="badgelabel">{label}</span>}
        </span>
      </button>
    </li>
  )
}

/**
 * De popup bij één badge, behaald of niet: groot stickertje, de zin, hoe je hem haalt (bij een
 * raadsel alleen de hint), je voortgang en vanaf wanneer hij te halen is. Boven het profielvenster.
 */
function BadgePopup({ info, onSluit }: { info: BadgeInfo; onSluit: () => void }) {
  const { def, badge, sinds, voortgang, label, eigen } = info
  const sluit = useRef<HTMLButtonElement>(null)
  const titelId = useId()
  const opSluit = useRef(onSluit)
  opSluit.current = onSluit

  // Eén keer bij openen: focus op Sluiten, en bij het sluiten terug naar de badge
  useEffect(() => {
    const terugNaar = document.activeElement as HTMLElement | null
    sluit.current?.focus()
    const opToets = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Vangfase: alleen de popup dicht, niet ook het profielvenster
      e.stopImmediatePropagation()
      opSluit.current()
    }
    window.addEventListener('keydown', opToets, true)
    return () => {
      window.removeEventListener('keydown', opToets, true)
      terugNaar?.focus()
    }
  }, [])

  const status = badge
    ? def.wisselt
      ? 'Nu van jou · gaat naar wie voorop staat'
      : sinds && eigen
        ? `Behaald op ${opDatum(sinds)}`
        : 'Behaald'
    : def.soort === 'raadsel'
      ? 'Raadsel'
      : (label ?? 'Nog te halen')

  return createPortal(
    <div className="dialoog-achtergrond badgepopup-achter" onClick={onSluit}>
      <div
        className={`dialoog badgepopup badgepopup--${def.soort}${badge ? ' is-verdiend' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="badgepopup__kop">
          <Sticker info={info} grootte={34} />
          <div>
            <p className="badgepopup__status">{status}</p>
            <h2 id={titelId} className="badgepopup__naam">
              {badge ? label_(badge) : def.naam}
            </h2>
          </div>
        </div>
        <p className="badgepopup__zin">{def.zin}</p>
        <div className="badgepopup__regel">
          <span className="badgepopup__kopje">{def.hint ? 'Hint' : 'Zo haal je hem'}</span>
          <p>{def.hint ? <em>{def.hint}</em> : def.uitleg}</p>
          {!badge && voortgang && <Voortgangsbalk v={voortgang} />}
          {!badge && label && def.soort === 'raadsel' && <span className="badgelabel">{label}</span>}
        </div>
        <button ref={sluit} type="button" className="knop knop--secundair knop--breed" onClick={onSluit}>
          Sluiten
        </button>
      </div>
    </div>,
    document.body,
  )
}

type Groep = { titel: string; items: BadgeInfo[]; dicht?: boolean }

/**
 * Alle badges, in het profielvenster (na een tik op +N of "Alle badges"). Altijd alle badges van
 * de app, ook vóór de reis: wat je hebt (met datum), wat je nu al kunt halen, wat er tijdens de
 * reis komt, de raadsels en wat niet meer kan. Tik op een badge voor de popup.
 * Bij een ander: wat die heeft, en de rest met alleen de algemene regel (geen voortgang of datums).
 */
export function BadgeOverzicht({ naam, onTerug }: { naam: string; onTerug: () => void }) {
  const { van, feitenVan, mijnNaam } = useBadges(true)
  const toon = useToonNaam()
  const sinds = useSinds()
  const terug = useRef<HTMLButtonElement>(null)
  const [gekozen, setGekozen] = useState<BadgeId | null>(null)
  const eigen = !!mijnNaam && sleutel(mijnNaam) === sleutel(naam)
  const badges = van(naam)
  const feiten = feitenVan(naam)
  const moment = nu().getTime()

  // Bovenaan beginnen, met de focus op Terug
  useEffect(() => {
    terug.current?.closest('.dialoog--hoog')?.scrollTo({ top: 0 })
    terug.current?.focus()
  }, [])

  // Alle badges van de app, ook zonder server (dan met een label dat ze nu niet kunnen)
  const infos: BadgeInfo[] = BADGES.map((def) => {
    const badge = badges.find((b) => b.id === def.id)
    return {
      def,
      badge,
      sinds: eigen && badge ? sinds[def.id] : undefined,
      voortgang: eigen && !badge ? voortgangVan(def, feiten, badges) : null,
      label: badge ? null : !backendIngesteld && def.server ? 'Alleen met verbinding met de server' : vensterLabel(def, moment, REIS),
      stand: vensterStand(def, moment, REIS),
      eigen,
    }
  })

  const behaald = opVolgorde(badges).map((b) => infos.find((i) => i.def.id === b.id)!).filter(Boolean)
  const open = infos.filter((i) => !i.badge)
  const vooraf = voorVertrek(moment)
  const groepen: Groep[] = [
    { titel: 'Behaald', items: behaald },
    { titel: vooraf ? 'Nu al te halen' : 'Nu te halen', items: open.filter((i) => i.def.soort !== 'raadsel' && i.stand === 'open') },
    { titel: vooraf ? 'Tijdens de reis' : 'Straks', items: open.filter((i) => i.def.soort !== 'raadsel' && i.stand === 'straks') },
    { titel: 'Raadsels', items: open.filter((i) => i.def.soort === 'raadsel' && i.stand !== 'voorbij') },
    { titel: 'Niet meer te halen', items: open.filter((i) => i.stand === 'voorbij'), dicht: true },
  ]
  const kies = gekozen ? infos.find((i) => i.def.id === gekozen) : null

  return (
    <section className="badgeoverzicht" aria-labelledby="badgeoverzicht-titel">
      <button ref={terug} type="button" className="tekstknop badgeoverzicht__terug" onClick={onTerug}>
        ← Terug
      </button>
      <h2 id="badgeoverzicht-titel" className="badgekaart__titel">
        {eigen ? 'Jouw badges' : `Badges van ${toon(naam)}`}
        <span>
          {badges.length} van {TE_HALEN.length}
        </span>
      </h2>
      {!badges.length && (
        <p className="badgekaart__leeg">
          {eigen ? 'Nog geen badges. Hieronder staat hoe je ze haalt.' : `${toon(naam)} heeft nog geen badges.`}
        </p>
      )}
      {groepen.map((g) =>
        g.items.length === 0 ? null : g.dicht ? (
          <details key={g.titel} className="badgekaart__groep">
            <summary>
              {g.titel} <span className="badgekaart__aantal">{g.items.length}</span>
            </summary>
            <ul className="badgekaart__lijst">
              {g.items.map((i) => (
                <BadgeRegel key={i.def.id} info={i} onKies={() => setGekozen(i.def.id)} />
              ))}
            </ul>
          </details>
        ) : (
          <div key={g.titel} className="badgekaart__groep">
            <h3 className="badgekaart__kopje">
              {g.titel} <span className="badgekaart__aantal">{g.items.length}</span>
            </h3>
            <ul className="badgekaart__lijst">
              {g.items.map((i) => (
                <BadgeRegel key={i.def.id} info={i} onKies={() => setGekozen(i.def.id)} />
              ))}
            </ul>
          </div>
        ),
      )}
      <button type="button" className="knop knop--secundair knop--breed" onClick={onTerug}>
        Terug naar het profiel
      </button>
      {kies && <BadgePopup info={kies} onSluit={() => setGekozen(null)} />}
    </section>
  )
}

const GEZIEN = 'badges.gezien'
/** Wanneer je een badge voor het eerst had, per badge (per naam, zie persoonsdataregels.ts) */
const SINDS = 'badges.sinds'
/**
 * Ophogen als er nieuwe soorten badges bijkomen. Na het bijwerken van de app worden de nieuwe
 * badges die je al zou hebben dan één keer stil onthouden, zodat er geen stapel meldingen komt.
 * 1: de eerste acht badges; 2: de badges van badgeregels.ts erbij; 3: de twintig van december 2026.
 */
const GEZIEN_VERSIE = 3

interface Gezien {
  naam: string
  ids: string[]
  versie?: number
}

/**
 * Eén keer in App: haal je een nieuwe badge, dan even een melding met wat confetti. Tik erop
 * om je profiel te openen. De eerste keer (en na een update met nieuwe soorten badges) worden
 * de badges die je al had stil onthouden, zodat er niet ineens een rij meldingen komt.
 */
export function BadgeMelding() {
  const { van, feitenVan, mijnNaam, serverBekend, serverActueel, geladen } = useBadges(false)
  // Eén keer de stand van de server ophalen als die nog van een oudere versie is
  useActueleStand()
  const mijn = mijnNaam ? van(mijnNaam) : null

  // De badges die alleen deze telefoon kent klaarzetten voor de server (scorebord.ts stuurt ze mee)
  const telefoon = mijnNaam ? JSON.stringify(telefoonUitFeiten(feitenVan(mijnNaam))) : null
  useEffect(() => {
    if (telefoon !== null && JSON.stringify(lees('badges.telefoon', {})) !== telefoon) schrijfEnMeld('badges.telefoon', JSON.parse(telefoon))
  }, [telefoon])
  const ids = mijn ? mijn.map((b) => b.id).join(',') : null

  // 🏁 Startklaar: vóór vertrek alle badges van de voorbereiding (alleen de eigenaar van de telefoon)
  const [eigenaar] = useOpgeslagen<Eigenaar | null>(EIGENAAR, null)
  useEffect(() => {
    if (!ids || ids.split(',').includes('startklaar') || !isEigenaar(eigenaar, mijnNaam)) return
    if (isStartklaar(ids.split(','), echteNu().getTime(), REIS.vertrek)) verdienStartklaar()
  }, [ids, eigenaar, mijnNaam])
  const [melding, setMelding] = useState<Badge | null>(null)
  // De melding die nu staat, ook buiten het tekenen te lezen (een updater die uit de wachtrij haalt
  // is niet zuiver: React roept die in StrictMode twee keer aan en dan raakt er een melding kwijt)
  const huidig = useRef<Badge | null>(null)
  huidig.current = melding
  const [feest, setFeest] = useState(0)
  const wachtrij = useRef<Badge[]>([])

  useEffect(() => {
    // Pas kijken als spel.json en de kamers er zijn: anders lijken de spelbadges en Kamerkampioen
    // even weg, worden ze vergeten en komen ze bij elke start opnieuw als melding
    if (!mijn || !mijnNaam || !geladen) return
    // Testmodus met testdata: niets onthouden (badges.gezien gaat per naam naar de server)
    if (testDataAan()) return
    const gezien = lees<Gezien | null>(GEZIEN, null)
    if (!gezien || gezien.naam !== mijnNaam) {
      schrijf<Gezien>(GEZIEN, { naam: mijnNaam, ids: mijn.map((b) => b.id), versie: GEZIEN_VERSIE })
      return
    }
    if ((gezien.versie ?? 1) < GEZIEN_VERSIE) {
      // Net bijgewerkt: wat je van de nieuwe badges al hebt stil onthouden. Met een server eerst
      // wachten op een stand van deze versie, anders komen die badges er straks alsnog als melding bij.
      if (backendIngesteld && !serverActueel) return
      schrijf<Gezien>(GEZIEN, { naam: mijnNaam, ids: [...new Set([...gezien.ids, ...mijn.map((b) => b.id)])], versie: GEZIEN_VERSIE })
      return
    }
    const nieuw = mijn.filter((b) => !gezien.ids.includes(b.id))
    // Het moment onthouden waarop je hem kreeg (badges die stil onthouden worden krijgen geen
    // datum: wanneer je die precies haalde weten we niet, en verzinnen doen we niet)
    if (nieuw.length) {
      const sinds = lees<Partial<Record<BadgeId, number>>>(SINDS, {})
      const erbij = nieuw.filter((b) => !sinds[b.id])
      if (erbij.length) schrijfEnMeld(SINDS, { ...sinds, ...Object.fromEntries(erbij.map((b) => [b.id, Date.now()])) })
    }
    // Kwijt (een badge die wisselt, of na het wissen van de testperiode): vergeten, zodat je
    // hem opnieuw gemeld krijgt. Zonder stand van de server de serverbadges niet vergeten.
    const behouden = gezien.ids.filter(
      (id) => mijn.some((b) => b.id === id) || (!serverBekend && badgeDef(id as Badge['id'])?.server),
    )
    schrijf<Gezien>(GEZIEN, { naam: mijnNaam, ids: [...behouden, ...nieuw.map((b) => b.id)], versie: GEZIEN_VERSIE })
    if (nieuw.length) {
      wachtrij.current.push(...nieuw)
      if (!huidig.current) {
        huidig.current = wachtrij.current.shift() ?? null
        setMelding(huidig.current)
      }
    }
    // ids: alleen opnieuw kijken als de set badges verandert
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, mijnNaam, serverBekend, serverActueel, geladen])

  useEffect(() => {
    if (!melding) return
    setFeest((n) => n + 1)
    const id = window.setTimeout(() => setMelding(wachtrij.current.shift() ?? null), 4200)
    return () => window.clearTimeout(id)
  }, [melding])

  const tekst = useMemo(() => (melding ? `Nieuwe badge: ${label_(melding)}` : null), [melding])

  return (
    <>
      {feest > 0 && <Feestregen key={feest} klein onKlaar={() => setFeest(0)} />}
      {melding && mijnNaam && (
        <button
          type="button"
          className="feest feest--klein badgemelding"
          role="status"
          onClick={() => {
            setMelding(wachtrij.current.shift() ?? null)
            toonProfiel(mijnNaam)
          }}
        >
          <span className={`badge badge--groot badge--${badgeDef(melding.id).soort}`} aria-hidden="true">
            <BadgeIcoon id={melding.id} grootte={24} />
          </span>
          <span className="badgemelding__tekst">
            {tekst}
            <small>{badgeDef(melding.id).zin} · tik voor je profiel</small>
          </span>
        </button>
      )}
    </>
  )
}

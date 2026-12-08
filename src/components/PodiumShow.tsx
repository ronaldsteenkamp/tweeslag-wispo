import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Icoon } from './Icoon'
import type { PodiumIndeling, PodiumPlek, Deelnemer } from '../lib/podiumplekken'
import { useProfielFoto } from '../lib/profiel'
import { fanfare, klank, minderBeweging, roffel } from '../lib/spelgeluid'
import { testPortret } from '../lib/testdata'
import '../styles/podium.css'

/*
 * Het podium van de nieuwe prijsuitreiking (config.nieuwePrijsuitreiking). Per tik van De VakanCie
 * één stand, op alle telefoons tegelijk:
 *   0  voorspel: de eervolle vermeldingen (plek 5, dan 4) en het lege podium
 *   1  plek 3: aftellen 3·2·1 met roffel, dan komt het bronzen blok omhoog en landt de winnaar erop
 *   2  plek 2: hetzelfde, zilver
 *   3  plek 1: langer aftellen, het gouden blok het hoogst en als laatste, medaille, glans en sneeuwbui
 *   4  eindbeeld: het hele podium blijft staan (voor de foto), met daaronder het klassement
 *
 * Alleen een stap van precies één verder speelt de animatie af (`speel`); wie later instapt of
 * terugklikt, ziet meteen hoe het staat. Bij minder beweging: dezelfde volgorde en hetzelfde
 * aftellen, maar alles vervaagt alleen in beeld (geen blokken die omhoog komen, geen sneeuwbui).
 * Er bewegen alleen transform en opacity.
 */

export interface PodiumLid extends Deelnemer {
  /** In het rondje zolang er geen foto is: initialen of het kamernummer */
  teken: string
  /** Pad van de profielfoto (alleen personen) */
  fotoPad?: string | null
  /** Echte naam, voor de testportretten in de testmodus */
  portret?: string
  /** Kleine regel onder de naam (bijv. het kamernummer) */
  onder?: string
}

export type PodiumStand = 0 | 1 | 2 | 3 | 4

/** Hoe lang de spanning duurt per plek (ms): drie tellen, bij nummer 1 trager */
const TEL = { 1: 900, 2: 650, 3: 650 } as const
/** Hoe lang de onthulling duurt tot alles staat (ms) */
const ONTHUL = { 1: 2600, 2: 1700, 3: 1700 } as const

/** Welke plek komt er bij deze stand bij? */
export const plekBijStand = (stand: number): 1 | 2 | 3 | null => (stand >= 1 && stand <= 3 ? ((4 - stand) as 1 | 2 | 3) : null)

const SPANNINGSTEKST = { 3: 'Op plek 3…', 2: 'Op plek 2…', 1: 'En de winnaar is…' } as const

export function PodiumShow({
  titel,
  indeling,
  stand,
  speel,
  geluid,
  herhaling = 0,
  onKlaar,
}: {
  titel: string
  indeling: PodiumIndeling<PodiumLid>
  stand: PodiumStand
  /** Animatie afspelen (alleen als de uitreiking net één stap verder ging) */
  speel: boolean
  geluid: boolean
  /** Ophogen om 3 → 2 → 1 op deze telefoon opnieuw af te spelen (alleen in het eindbeeld) */
  herhaling?: number
  /** De scène staat (voor de automatische modus) */
  onKlaar?: () => void
}) {
  // Opnieuw afspelen: alleen hier, de stap van De VakanCie blijft staan
  const [lokaal, setLokaal] = useState<PodiumStand | null>(null)
  useEffect(() => {
    if (herhaling > 0) setLokaal(1)
  }, [herhaling])

  const getoond: PodiumStand = lokaal ?? stand
  const klaarRef = useRef(onKlaar)
  klaarRef.current = onKlaar

  const scèneKlaar = () => {
    if (lokaal === null) {
      klaarRef.current?.()
      return
    }
    // Bij opnieuw afspelen vanzelf door naar de volgende plek, en na nummer 1 terug naar het eindbeeld
    window.setTimeout(
      () => setLokaal((l) => (l === null ? null : l < 3 ? ((l + 1) as PodiumStand) : null)),
      lokaal < 3 ? 900 : 2200,
    )
  }

  if (!indeling.iemand) {
    return (
      <>
        <h2 className="podiumdia__kop">{titel}</h2>
        <div className="podiumdia__midden">
          <p className="podiumdia__tekst">Nog geen punten, dus nog geen podium. Dat komt vanzelf zodra er gescoord is.</p>
        </div>
      </>
    )
  }

  return (
    <Toneel
      // Elke stand (en elke herhaalde stap) begint met een schone lei
      key={`${lokaal === null ? 's' : 'h'}${getoond}`}
      titel={titel}
      indeling={indeling}
      stand={getoond}
      speel={lokaal !== null || speel}
      geluid={geluid}
      onKlaar={scèneKlaar}
    />
  )
}

type Fase = 'spanning' | 'onthul' | 'klaar'

function Toneel({
  titel,
  indeling,
  stand,
  speel,
  geluid,
  onKlaar,
}: {
  titel: string
  indeling: PodiumIndeling<PodiumLid>
  stand: PodiumStand
  speel: boolean
  geluid: boolean
  onKlaar: () => void
}) {
  const nieuwePlek = plekBijStand(stand)
  const leeg = nieuwePlek !== null && !indeling.podium[nieuwePlek - 1]
  // Een lege plek (bijv. geen tweede bij een gedeelde eerste plek) heeft geen spanning nodig
  const [fase, setFase] = useState<Fase>(() => (speel && nieuwePlek !== null ? (leeg ? 'onthul' : 'spanning') : 'klaar'))
  const [tel, setTel] = useState(3)
  const minder = useMemo(() => minderBeweging(), [])

  useEffect(() => {
    const timers: number[] = []
    const na = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms))
    let stopRoffel = () => {}

    if (fase === 'spanning' && nieuwePlek !== null) {
      const tik = TEL[nieuwePlek]
      stopRoffel = roffel(tik * 3, geluid)
      na(tik, () => setTel(2))
      na(tik * 2, () => setTel(1))
      na(tik * 3, () => setFase('onthul'))
    } else if (fase === 'onthul' && nieuwePlek !== null) {
      if (!leeg) {
        if (nieuwePlek === 1) {
          klank('bel', geluid)
          na(500, () => fanfare(geluid))
        } else klank('bel', geluid)
      }
      na(leeg ? 900 : ONTHUL[nieuwePlek], () => setFase('klaar'))
    } else if (fase === 'klaar') {
      // Voorspel met eervolle vermeldingen: even laten binnenkomen
      na(speel && stand === 0 && indeling.eervol.length ? 2400 : 0, onKlaar)
    }
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      stopRoffel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase])

  const boven =
    fase === 'spanning' && nieuwePlek !== null
      ? SPANNINGSTEKST[nieuwePlek]
      : stand === 0
        ? indeling.eervol.length
          ? 'Eerst de eervolle vermeldingen'
          : 'Wie staan er op het podium?'
        : stand === 4
          ? 'Het podium'
          : nieuwePlek === 1
            ? 'De winnaar'
            : `Plek ${nieuwePlek}`

  // Alle smoelen alvast laden, ook die nog geheim zijn, zodat de foto er bij de onthulling al is
  const iedereen = [...indeling.podium.flatMap((p) => p?.wie ?? []), ...indeling.eervol.flatMap((p) => p.wie)]

  return (
    <div className={`p2${minder ? ' is-rustig' : ''}`}>
      <p className={`podiumdia__boven p2__boven${fase === 'spanning' ? ' is-spanning' : ''}`} key={boven}>
        {boven}
      </p>
      <h2 className="podiumdia__kop">{titel}</h2>

      {stand === 0 && indeling.eervol.length > 0 && (
        <ol className="p2__eervol" aria-label="Eervolle vermeldingen">
          {indeling.eervol.map((p, i) => (
            <li key={p.plek} className={speel ? 'is-nieuw' : ''} style={{ '--i': i } as CSSProperties}>
              <span className="p2__eervolplek">{p.plek}</span>
              <span className="p2__smoelen p2__smoelen--klein">
                {p.wie.slice(0, 3).map((w) => (
                  <Smoel key={w.sleutel} lid={w} />
                ))}
              </span>
              <span className="p2__eervolnaam">{p.wie.map((w) => w.naam).join(' & ')}</span>
              <b className="p2__eervolpunten">
                <Teller tot={p.punten} speel={speel && !minder} vertraging={400 + i * 900} />
              </b>
            </li>
          ))}
        </ol>
      )}

      <div className="p2__toneel" role="list" aria-label="Podium">
        {([2, 1, 3] as const).map((plek) => {
          const p = indeling.podium[plek - 1]
          const open = stand >= 4 - plek
          const nu = plek === nieuwePlek
          const inSpanning = nu && fase === 'spanning'
          const zichtbaar = open && !inSpanning
          return (
            <div
              key={plek}
              role="listitem"
              className={[
                'p2__kolom',
                `p2__kolom--${plek}`,
                zichtbaar ? 'is-open' : '',
                zichtbaar && nu && speel ? 'is-nieuw' : '',
                inSpanning ? 'is-spanning' : '',
                p ? '' : 'is-leeg',
              ].join(' ')}
            >
              <div className="p2__plaats">
                {inSpanning ? (
                  <span className="p2__tel" key={tel} aria-live="assertive">
                    {tel}
                  </span>
                ) : zichtbaar && p ? (
                  <Winnaar plek={p} nr={plek} speel={nu && speel} minder={minder} />
                ) : zichtbaar ? (
                  <span className="p2__niemand">{gedeeldDoorHoger(indeling, plek) ? `Geen nr. ${plek}: plek gedeeld` : 'Niemand met punten'}</span>
                ) : (
                  <span className="p2__vraag" aria-label="nog geheim">
                    ?
                  </span>
                )}
              </div>
              <div className="p2__voet">
                <div className="p2__spook" aria-hidden="true" />
                <div className="p2__blok" aria-hidden="true">
                  <span>{plek}</span>
                </div>
              </div>
            </div>
          )
        })}
        {nieuwePlek === 1 && speel && !minder && fase !== 'spanning' && <Sneeuwbui />}
      </div>

      <div className="p2__vooraf" aria-hidden="true">
        {iedereen.map((w) => (
          <Smoel key={w.sleutel} lid={w} />
        ))}
      </div>
    </div>
  )
}

/** Is deze lege plek opgeslokt door een gedeelde hogere plek (1, 1, 3)? Anders is er gewoon niemand */
function gedeeldDoorHoger(indeling: PodiumIndeling<PodiumLid>, plek: number) {
  return indeling.podium.some((p) => p !== null && p.plek < plek && p.plek + p.wie.length > plek)
}

/** Wie er op een blok staat: smoel(en), medaille bij nummer 1, naam en oplopende punten */
function Winnaar({ plek, nr, speel, minder }: { plek: PodiumPlek<PodiumLid>; nr: 1 | 2 | 3; speel: boolean; minder: boolean }) {
  const zichtbaar = plek.wie.slice(0, 3)
  const meer = plek.wie.length - zichtbaar.length
  const gedeeld = plek.wie.length > 1
  return (
    <div className="p2__wie">
      <span className={`p2__smoelen${gedeeld ? ' is-gedeeld' : ''}`}>
        {zichtbaar.map((w) => (
          <Smoel key={w.sleutel} lid={w} />
        ))}
        {meer > 0 && <span className="p2__smoel p2__meer">+{meer}</span>}
        {nr === 1 && <Medaille />}
      </span>
      <span className="p2__namen">
        {plek.wie.map((w) => (
          <b key={w.sleutel} className="p2__naam">
            {w.naam}
          </b>
        ))}
        {!gedeeld && plek.wie[0].onder && <small>{plek.wie[0].onder}</small>}
      </span>
      <span className="p2__punten">
        <Teller tot={plek.punten} speel={speel && !minder} vertraging={nr === 1 ? 900 : 750} /> punten
        {gedeeld && <small> · gedeeld</small>}
      </span>
    </div>
  )
}

function Medaille() {
  return (
    <span className="p2__medaille" aria-hidden="true">
      <span className="p2__lint" />
      <span className="p2__munt">1</span>
    </span>
  )
}

/** Rondje met de profielfoto; tot die er is (of als er geen is) de initialen */
function Smoel({ lid }: { lid: PodiumLid }) {
  const url = useProfielFoto(lid.fotoPad ?? null, lid.portret ? testPortret(lid.portret) : null)
  const [geladen, setGeladen] = useState(false)
  return (
    <span className="p2__smoel">
      <span className="p2__letters">{lid.teken}</span>
      {url && (
        <img
          src={url}
          alt=""
          decoding="async"
          className={geladen ? 'is-geladen' : ''}
          ref={(img) => {
            if (img?.complete && img.naturalWidth && !geladen) setGeladen(true)
          }}
          onLoad={() => setGeladen(true)}
        />
      )}
    </span>
  )
}

/** Punten die van 0 naar het eindtotaal oplopen (alleen deze tekst tekent opnieuw) */
function Teller({ tot, speel, vertraging }: { tot: number; speel: boolean; vertraging: number }) {
  const [getoond, setGetoond] = useState(speel ? 0 : tot)
  useEffect(() => {
    if (!speel) {
      setGetoond(tot)
      return
    }
    const duur = 1100
    let frame = 0
    let begin = 0
    const stap = (t: number) => {
      begin ||= t
      const x = Math.min(1, (t - begin) / duur)
      setGetoond(Math.round(tot * (1 - (1 - x) ** 3)))
      if (x < 1) frame = requestAnimationFrame(stap)
    }
    const wacht = window.setTimeout(() => (frame = requestAnimationFrame(stap)), vertraging)
    return () => {
      window.clearTimeout(wacht)
      cancelAnimationFrame(frame)
    }
  }, [tot, speel, vertraging])
  return <span className="p2__getal">{getoond.toLocaleString('nl-NL')}</span>
}

// Goud, wit en ijsblauw: sneeuwkristallen in de kleuren van de app
const BUI_KLEUREN = ['#f3d36b', '#ffffff', '#fbe58f', '#7fd3ea']

/** Een korte bui van sneeuwkristallen over het podium, één keer (niet bij minder beweging) */
function Sneeuwbui() {
  const vlokken = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        links: 4 + Math.random() * 92,
        opzij: (Math.random() - 0.5) * 70,
        draai: (Math.random() - 0.5) * 540,
        vertraging: 0.35 + Math.random() * 1.1,
        duur: 2.2 + Math.random() * 1.4,
        maat: 12 + Math.random() * 14,
        kleur: BUI_KLEUREN[i % BUI_KLEUREN.length],
      })),
    [],
  )
  return (
    <div className="p2__bui" aria-hidden="true">
      {vlokken.map((v, i) => (
        <span
          key={i}
          style={
            {
              left: `${v.links}%`,
              width: v.maat,
              height: v.maat,
              color: v.kleur,
              animationDelay: `${v.vertraging}s`,
              animationDuration: `${v.duur}s`,
              '--opzij': `${v.opzij}px`,
              '--draai': `${v.draai}deg`,
            } as CSSProperties
          }
        >
          <Icoon naam="sneeuwvlok" />
        </span>
      ))}
    </div>
  )
}

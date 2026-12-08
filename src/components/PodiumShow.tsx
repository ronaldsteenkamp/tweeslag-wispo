import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Bergen } from './Bergen'
import { Icoon } from './Icoon'
import type { PodiumIndeling, PodiumPlek, Deelnemer } from '../lib/podiumplekken'
import { useProfielFoto } from '../lib/profiel'
import { fanfare, klank, minderBeweging, roffel } from '../lib/spelgeluid'
import { testPortret } from '../lib/testdata'
import '../styles/podium.css'
import '../styles/podium-avond.css'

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
  avond = false,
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
  /** Avondceremonie (config.avondPrijsuitreiking): nacht, schijnwerpers, sneeuwblokken en een feestbui */
  avond?: boolean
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
      avond={avond}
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
  avond,
  onKlaar,
}: {
  titel: string
  indeling: PodiumIndeling<PodiumLid>
  stand: PodiumStand
  speel: boolean
  geluid: boolean
  avond: boolean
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
    avond && fase === 'spanning' && nieuwePlek === 1
      ? 'De VakanCie pakt de stempel…'
      : avond && stand === 4
        ? 'Tweeslag Wispo · Les Deux Alpes 2027'
        : avond && nieuwePlek === 1
          ? 'Gestempeld en wel.'
          : fase === 'spanning' && nieuwePlek !== null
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
    <div
      className={[
        'p2',
        minder ? 'is-rustig' : '',
        avond ? 'is-avond' : '',
        avond ? `p2--stand${stand}` : '',
        fase === 'spanning' ? 'is-spanning' : '',
        avond && nieuwePlek === 1 && speel && fase !== 'spanning' ? 'is-klap' : '',
      ].join(' ')}
    >
      {avond && <Avondlucht stand={stand} nieuwePlek={nieuwePlek} fase={fase} speel={speel} />}
      <p className={`podiumdia__boven p2__boven${fase === 'spanning' ? ' is-spanning' : ''}`} key={boven}>
        {boven}
      </p>
      <h2 className="podiumdia__kop">{titel}</h2>
      {avond && stand === 4 && <p className="p2a__protest">Officiële uitslag. Protest: niet behandeld.</p>}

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
                  <Winnaar plek={p} nr={plek} speel={nu && speel} minder={minder} avond={avond} />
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
                  <span className="p2__blokcijfer">{plek}</span>
                </div>
              </div>
            </div>
          )
        })}
        {!avond && nieuwePlek === 1 && speel && !minder && fase !== 'spanning' && <Sneeuwbui />}
      </div>

      {avond && nieuwePlek === 1 && speel && !minder && fase !== 'spanning' && <Feestbui />}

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
function Winnaar({
  plek,
  nr,
  speel,
  minder,
  avond,
}: {
  plek: PodiumPlek<PodiumLid>
  nr: 1 | 2 | 3
  speel: boolean
  minder: boolean
  avond: boolean
}) {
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
        {nr === 1 ? <Medaille /> : avond && <Medaille nr={nr} />}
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

/** Medaille: nummer 1 hangt aan een clublint en zwaait in; 2 en 3 (alleen 's avonds) zitten op de foto */
function Medaille({ nr = 1 }: { nr?: 1 | 2 | 3 }) {
  return (
    <span className={`p2__medaille p2__medaille--${nr}`} aria-hidden="true">
      {nr === 1 && <span className="p2__lint" />}
      <span className="p2__munt">{nr}</span>
    </span>
  )
}

/*
 * ---------- Avondceremonie ----------
 * Achter het podium: de nacht met de eigen bergen in nachtkleuren, de rillen van de pistebully,
 * drie schijnwerpers (één per blok) en een gloed achter nummer 1. Alles staat stil behalve de
 * schijnwerpers (dekking) en bij nummer 1 een flits.
 */
function Avondlucht({ stand, nieuwePlek, fase, speel }: { stand: PodiumStand; nieuwePlek: 1 | 2 | 3 | null; fase: Fase; speel: boolean }) {
  const spot = (plek: 1 | 2 | 3) => {
    const open = stand >= 4 - plek
    if (plek === nieuwePlek && fase === 'spanning') return 'is-flikker'
    return open ? 'is-aan' : ''
  }
  const eenOpen = stand >= 3 && !(nieuwePlek === 1 && fase === 'spanning')
  return (
    <div className="p2a" aria-hidden="true">
      <div className="p2a__nacht">
        <Bergen className="p2a__bergen" venster={[200, 1000]} lucht={10} diepte={60} dal={false} parallax={false} />
      </div>
      <div className="p2a__piste" />
      <div className={`p2a__donker${fase === 'spanning' ? ' is-aan' : ''}`} />
      {([2, 1, 3] as const).map((plek) => (
        <div key={plek} className={`p2a__spot p2a__spot--${plek} ${spot(plek)}`} />
      ))}
      <div className={`p2a__gloed${eenOpen ? ' is-aan' : ''}${eenOpen && speel && nieuwePlek === 1 ? ' is-nieuw' : ''}`} />
      {nieuwePlek === 1 && speel && fase !== 'spanning' && <div className="p2a__flits" />}
      <div className="p2a__korrel" />
    </div>
  )
}

// Clubkleuren en metaal; op de nachtlucht valt navy weg, dus lichtblauw, wit en goud
const BUI = ['#f3d36b', '#ffffff', '#099fc4', '#9fe3f4', '#fbe58f', '#099fc4']

interface Deeltje {
  x: number
  y: number
  vx: number
  vy: number
  hoek: number
  draai: number
  maat: number
  vlok: boolean
  kleur: string
  fase: number
}

/**
 * De feestbui bij nummer 1: confetti die vanaf het gouden blok omhoog schiet en weer neerdwarrelt,
 * met sneeuwkristallen die langzamer zweven. Eén canvas met wat natuurkunde (zwaartekracht,
 * luchtweerstand, draaien, fladderen); stopt en ruimt zichzelf op als alles uit beeld is.
 */
function Feestbui() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const g = c?.getContext('2d')
    if (!c || !g) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const b = c.clientWidth
    const h = c.clientHeight
    c.width = Math.round(b * dpr)
    c.height = Math.round(h * dpr)
    g.scale(dpr, dpr)
    // Het gouden blok: midden, iets onder de helft
    const bronX = b / 2
    const bronY = h * 0.62
    const deeltjes: Deeltje[] = Array.from({ length: 120 }, (_, i) => {
      const vlok = i % 4 === 0
      const knal = i < 80
      return {
        x: knal ? bronX + (Math.random() - 0.5) * 60 : Math.random() * b,
        y: knal ? bronY : -10 - Math.random() * h * 0.6,
        vx: knal ? (Math.random() - 0.5) * 9 : (Math.random() - 0.5) * 0.8,
        vy: knal ? -(5 + Math.random() * 8) : 0.6 + Math.random() * 1.2,
        hoek: Math.random() * Math.PI * 2,
        draai: (Math.random() - 0.5) * 0.35,
        maat: vlok ? 7 + Math.random() * 10 : 5 + Math.random() * 7,
        vlok,
        kleur: BUI[i % BUI.length],
        fase: Math.random() * Math.PI * 2,
      }
    })
    let frame = 0
    let vorige = 0
    let begin = 0
    const teken = (t: number) => {
      begin ||= t
      const dt = vorige ? Math.min(3, (t - vorige) / 16.67) : 1
      vorige = t
      g.clearRect(0, 0, b, h)
      let levend = 0
      for (const d of deeltjes) {
        if (d.y > h + 24) continue
        d.vy = Math.min(d.vy + (d.vlok ? 0.06 : 0.24) * dt, d.vlok ? 1.4 : 4.2)
        d.vx *= 0.985 ** dt
        d.x += (d.vx + Math.sin(t / 420 + d.fase) * (d.vlok ? 0.45 : 0.7)) * dt
        d.y += d.vy * dt
        d.hoek += d.draai * dt
        levend++
        g.save()
        g.translate(d.x, d.y)
        g.rotate(d.hoek)
        if (d.vlok) {
          g.strokeStyle = d.kleur
          g.lineWidth = 1.6
          g.lineCap = 'round'
          g.beginPath()
          for (let k = 0; k < 3; k++) {
            const a = (k * Math.PI) / 3
            g.moveTo(Math.cos(a) * -d.maat * 0.5, Math.sin(a) * -d.maat * 0.5)
            g.lineTo(Math.cos(a) * d.maat * 0.5, Math.sin(a) * d.maat * 0.5)
          }
          g.stroke()
        } else {
          // Fladderen: het snippertje kantelt, dus wordt het afwisselend smal en breed
          g.scale(1, Math.max(0.15, Math.abs(Math.cos(t / 190 + d.fase))))
          g.fillStyle = d.kleur
          g.fillRect(-d.maat / 2, -d.maat / 4, d.maat, d.maat / 2)
        }
        g.restore()
      }
      if (levend && t - begin < 7000) frame = requestAnimationFrame(teken)
      else g.clearRect(0, 0, b, h)
    }
    // Pas als het gouden blok staat en de winnaar landt
    const wacht = window.setTimeout(() => (frame = requestAnimationFrame(teken)), 760)
    return () => {
      window.clearTimeout(wacht)
      cancelAnimationFrame(frame)
    }
  }, [])
  return <canvas ref={ref} className="p2a__bui" aria-hidden="true" />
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

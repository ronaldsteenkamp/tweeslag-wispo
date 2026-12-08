import { useEffect, useMemo, useRef, useState } from 'react'
import { Icoon } from '../components/Icoon'
import { RangLijst } from '../components/Klassement'
import { PodiumShow, plekBijStand, type PodiumLid, type PodiumStand } from '../components/PodiumShow'
import { SchermKop } from '../components/SchermKop'
import { BadgeDia, CijferDia, PodiumDia, StemmenDia } from '../components/WeekDias'
import { useAvondPrijsuitreiking, useNieuwePrijsuitreiking } from '../lib/nieuwePrijsuitreiking'
import { useOpgeslagen } from '../lib/opslag'
import { deelIn } from '../lib/podiumplekken'
import { sleutel, useProfielen } from '../lib/profiel'
import { initialen } from '../lib/rad'
import { klank, useSpelGeluid } from '../lib/spelgeluid'
import { useUitreiking } from '../lib/uitreiking'
import { useWeekUitslag } from '../lib/weekuitslag'
import '../styles/spel.css'
import '../styles/uitreiking.css'

/*
 * De prijsuitreiking in de terugbus. De VakanCie klikt door (lib/uitreiking.ts), iedereen ziet
 * tegelijk hetzelfde: eerst de cijfers van de week, dan de stemmingen en de bijzondere badges, en
 * tot slot de podia.
 *
 * Oud (config.nieuwePrijsuitreiking 'uit'): spelers en dan appartementen, elk van 3 naar 1.
 * Nieuw: eerst de appartementen, dan als finale de spelers, elk met eervolle vermeldingen,
 * spanning per plek, een eindbeeld en het volledige klassement (components/PodiumShow.tsx).
 */

type Dia =
  | { soort: 'intro' }
  | { soort: 'cijfers' }
  | { soort: 'stemmen' }
  | { soort: 'badges' }
  | { soort: 'podium'; wat: 'personen' | 'kamers'; open: number }
  | { soort: 'show'; wat: 'personen' | 'kamers'; stand: PodiumStand }
  | { soort: 'slot' }

const BEGIN: Dia[] = [{ soort: 'intro' }, { soort: 'cijfers' }, { soort: 'stemmen' }, { soort: 'badges' }]

const DIAS_OUD: Dia[] = [
  ...BEGIN,
  ...([0, 1, 2, 3] as const).map((open) => ({ soort: 'podium', wat: 'personen', open }) as Dia),
  ...([0, 1, 2, 3] as const).map((open) => ({ soort: 'podium', wat: 'kamers', open }) as Dia),
  { soort: 'slot' },
]

const STANDEN: PodiumStand[] = [0, 1, 2, 3, 4]
const DIAS_NIEUW: Dia[] = [
  ...BEGIN,
  ...STANDEN.map((stand) => ({ soort: 'show', wat: 'kamers', stand }) as Dia),
  ...STANDEN.map((stand) => ({ soort: 'show', wat: 'personen', stand }) as Dia),
  { soort: 'slot' },
]

/** Automatisch door: zo lang blijft een scène staan nadat hij klaar is (ms) */
function wachtNa(dia: Dia): number {
  if (dia.soort === 'show') return dia.stand === 4 ? 9000 : dia.stand === 0 ? 4000 : 3500
  return 7000
}

export default function Uitreiking({ terug }: { terug: () => void }) {
  const nieuw = useNieuwePrijsuitreiking()
  const avond = useAvondPrijsuitreiking()
  const DIAS = nieuw ? DIAS_NIEUW : DIAS_OUD
  const { stap, samen, bediener, naar, fout } = useUitreiking(DIAS.length)
  const dia = DIAS[stap]
  const [spelGeluid] = useSpelGeluid()
  // De nieuwe uitreiking heeft een eigen geluidsknop, standaard uit
  const [eigenGeluid, setEigenGeluid] = useOpgeslagen<boolean>('uitreiking.geluid', false)
  const geluid = nieuw ? eigenGeluid : spelGeluid
  const week = useWeekUitslag()
  const { personen, appartementen, cijfers, uitslagen, zeldzaam } = week
  const kanKlikken = bediener || !samen

  // Speelt de animatie? Alleen als de uitreiking net precies één stap verder ging (tijdens het tekenen
  // bepaald, zodat de onthulde stand niet eerst even te zien is)
  const vorige = useRef(stap)
  const speelt = useRef(false)
  if (vorige.current !== stap) {
    speelt.current = stap === vorige.current + 1
    vorige.current = stap
  }

  // Oud: een bel bij elke onthulling op het podium
  const belVorige = useRef(stap)
  useEffect(() => {
    if (!nieuw && stap > belVorige.current && dia.soort === 'podium' && dia.open > 0) klank('bel', geluid)
    belVorige.current = stap
  }, [stap, dia, geluid, nieuw])

  // Automatische modus (alleen wie mag doorklikken): na elke scène even wachten, dan verder
  const [auto, setAuto] = useState(false)
  const [klaarStap, setKlaarStap] = useState<number | null>(null)
  useEffect(() => {
    if (dia.soort !== 'show') setKlaarStap(stap)
  }, [stap, dia.soort])
  useEffect(() => {
    if (!auto || !kanKlikken || klaarStap !== stap || stap >= DIAS.length - 1) return
    const t = window.setTimeout(() => naar(stap + 1), wachtNa(dia))
    return () => window.clearTimeout(t)
  }, [auto, kanKlikken, klaarStap, stap, dia, naar, DIAS.length])

  const [herhaling, setHerhaling] = useState(0)
  useEffect(() => setHerhaling(0), [stap])

  const { perNaam } = useProfielen()
  const indeling = useMemo(() => {
    const k = week.klassement
    const lidPersonen: PodiumLid[] = (k?.personen ?? []).map((p) => {
      const naam = week.toon(p.naam)
      return {
        sleutel: p.naam,
        naam,
        punten: p.totaal,
        teken: initialen(naam),
        fotoPad: perNaam.get(sleutel(p.naam))?.foto_pad ?? null,
        portret: p.naam,
      }
    })
    const lidKamers: PodiumLid[] = (k?.kamers ?? []).map((x) => ({
      sleutel: x.kamer,
      naam: week.kamerLabel(x.kamer).split(' · ')[1] ?? `Kamer ${x.kamer}`,
      punten: x.totaal,
      teken: x.kamer,
    }))
    return { personen: deelIn(lidPersonen), kamers: deelIn(lidKamers) }
  }, [week, perNaam])

  const knopTekst =
    dia.soort === 'podium' && dia.open < 3
      ? 'Onthul'
      : dia.soort === 'show' && dia.stand < 3 && indeling[dia.wat].iemand
        ? `Onthul plek ${plekBijStand(dia.stand + 1)}`
        : 'Volgende'

  return (
    <div className="scherm uitreiking">
      <SchermKop titel="Prijsuitreiking" boven="Terugbus · De VakanCie" terug={{ label: 'Terug', onClick: terug }} />

      {nieuw && (
        <div className="podiumopties">
          <button
            type="button"
            className="podiumopties__knop"
            aria-pressed={eigenGeluid}
            aria-label={eigenGeluid ? 'Geluid staat aan' : 'Geluid staat uit'}
            onClick={() => {
              const aan = !eigenGeluid
              setEigenGeluid(aan)
              // Een tik zet het geluid op deze telefoon vrij (browsers willen eerst een aanraking)
              if (aan) klank('tik', true)
            }}
          >
            <Icoon naam={eigenGeluid ? 'geluid' : 'stil'} grootte={20} />
            {eigenGeluid ? 'Aan' : 'Uit'}
          </button>
          {kanKlikken && (
            <button type="button" className="podiumopties__knop" aria-pressed={auto} title="Automatisch doorklikken" onClick={() => setAuto(!auto)}>
              <Icoon naam="draai" grootte={20} />
              {auto ? 'Auto aan' : 'Auto uit'}
            </button>
          )}
          {dia.soort === 'show' && dia.stand === 4 && indeling[dia.wat].iemand && (
            <button type="button" className="podiumopties__knop" onClick={() => setHerhaling((h) => h + 1)}>
              <Icoon naam="herstel" grootte={20} />
              Opnieuw
            </button>
          )}
        </div>
      )}

      <section className={`podiumdia${dia.soort === 'show' ? ` podiumdia--show${avond ? ' podiumdia--avond' : ''}` : ''}`} aria-live="polite" key={stap}>
        {dia.soort === 'intro' && (
          <div className="podiumdia__midden">
            <p className="podiumdia__boven">Wispo 2027 · Les Deux Alpes</p>
            <h2 className="podiumdia__groot">De prijs&shy;uitreiking</h2>
            <p className="podiumdia__tekst">
              {samen ? (bediener ? 'Jij klikt door. Iedereen met dit scherm open ziet hetzelfde.' : 'Laat dit scherm open. De VakanCie klikt door.') : 'Geen verbinding met De VakanCie: klik zelf door.'}
            </p>
          </div>
        )}

        {dia.soort === 'cijfers' && <CijferDia cijfers={cijfers} />}
        {dia.soort === 'stemmen' && <StemmenDia uitslagen={uitslagen} />}
        {dia.soort === 'badges' && <BadgeDia zeldzaam={zeldzaam} />}

        {dia.soort === 'podium' && (
          <PodiumDia
            titel={dia.wat === 'personen' ? 'Beste spelers' : 'Beste appartement'}
            plekken={dia.wat === 'personen' ? personen : appartementen}
            open={dia.open}
          />
        )}

        {dia.soort === 'show' && (
          <PodiumShow
            titel={dia.wat === 'personen' ? 'Beste spelers' : 'Beste appartement'}
            indeling={indeling[dia.wat]}
            stand={dia.stand}
            speel={speelt.current}
            geluid={geluid}
            herhaling={herhaling}
            avond={avond}
            onKlaar={() => setKlaarStap(stap)}
          />
        )}

        {dia.soort === 'slot' && (
          <div className="podiumdia__midden">
            <h2 className="podiumdia__groot">Proost!</h2>
            <p className="podiumdia__tekst">Bedankt voor een geweldige week. Nu slapen, het is nog een eind.</p>
          </div>
        )}
      </section>

      {dia.soort === 'show' && dia.stand === 4 && (
        <section className="clubblad podiumstand">
          <h2 className="spel__tussenkop">{dia.wat === 'personen' ? 'Het hele klassement' : 'Alle appartementen'}</h2>
          <RangLijst
            rijen={
              dia.wat === 'personen'
                ? (week.klassement?.personen ?? []).map((p) => ({
                    sleutel: p.naam,
                    punten: p.totaal,
                    eigen: false,
                    naam: <b className="naam">{week.toon(p.naam)}</b>,
                    onder: week.kamerLabel(p.kamer) || '–',
                  }))
                : (week.klassement?.kamers ?? []).map((k) => ({
                    sleutel: k.kamer,
                    punten: k.totaal,
                    eigen: false,
                    naam: <b className="naam">{week.kamerLabel(k.kamer)}</b>,
                    onder: `${k.aantal} ${k.aantal === 1 ? 'persoon' : 'personen'}`,
                  }))
            }
            leeg="Nog geen stand op deze telefoon."
          />
        </section>
      )}

      <div className="podiumknoppen">
        {kanKlikken ? (
          <>
            <button type="button" className="knop knop--secundair" disabled={stap === 0} onClick={() => naar(stap - 1)}>
              Vorige
            </button>
            <span className="podiumknoppen__teller">
              {stap + 1} / {DIAS.length}
            </span>
            <button type="button" className="knop knop--primair" disabled={stap === DIAS.length - 1} onClick={() => naar(stap + 1)}>
              {knopTekst}
            </button>
          </>
        ) : (
          <p className="podiumknoppen__wacht">De VakanCie klikt door · {stap + 1} / {DIAS.length}</p>
        )}
      </div>
      {fout && <p className="melding">{fout}</p>}
    </div>
  )
}

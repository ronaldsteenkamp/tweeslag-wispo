import { useEffect, useRef } from 'react'
import { SchermKop } from '../components/SchermKop'
import { BadgeDia, CijferDia, PodiumDia, StemmenDia } from '../components/WeekDias'
import { klank, useSpelGeluid } from '../lib/spelgeluid'
import { useUitreiking } from '../lib/uitreiking'
import { useWeekUitslag } from '../lib/weekuitslag'
import '../styles/uitreiking.css'

/*
 * De prijsuitreiking in de terugbus. De VakanCie klikt door (lib/uitreiking.ts), iedereen ziet
 * tegelijk hetzelfde: eerst de cijfers van de week, dan de stemmingen en de bijzondere badges, en
 * tot slot de podia: de top 3 van de spelers en de top 3 van de appartementen, elk van 3 naar 1.
 */

type Dia =
  | { soort: 'intro' }
  | { soort: 'cijfers' }
  | { soort: 'stemmen' }
  | { soort: 'badges' }
  | { soort: 'podium'; wat: 'personen' | 'kamers'; open: number }
  | { soort: 'slot' }

const DIAS: Dia[] = [
  { soort: 'intro' },
  { soort: 'cijfers' },
  { soort: 'stemmen' },
  { soort: 'badges' },
  { soort: 'podium', wat: 'personen', open: 0 },
  { soort: 'podium', wat: 'personen', open: 1 },
  { soort: 'podium', wat: 'personen', open: 2 },
  { soort: 'podium', wat: 'personen', open: 3 },
  { soort: 'podium', wat: 'kamers', open: 0 },
  { soort: 'podium', wat: 'kamers', open: 1 },
  { soort: 'podium', wat: 'kamers', open: 2 },
  { soort: 'podium', wat: 'kamers', open: 3 },
  { soort: 'slot' },
]

export default function Uitreiking({ terug }: { terug: () => void }) {
  const { stap, samen, bediener, naar, fout } = useUitreiking(DIAS.length)
  const dia = DIAS[stap]
  const [geluid] = useSpelGeluid()
  const { personen, appartementen, cijfers, uitslagen, zeldzaam } = useWeekUitslag()

  // Een bel bij elke onthulling op het podium
  const vorige = useRef(stap)
  useEffect(() => {
    if (stap > vorige.current && dia.soort === 'podium' && dia.open > 0) klank('bel', geluid)
    vorige.current = stap
  }, [stap, dia, geluid])

  const kanKlikken = bediener || !samen

  return (
    <div className="scherm uitreiking">
      <SchermKop titel="Prijsuitreiking" boven="Terugbus · De VakanCie" terug={{ label: 'Terug', onClick: terug }} />

      <section className="podiumdia" aria-live="polite" key={stap}>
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

        {dia.soort === 'slot' && (
          <div className="podiumdia__midden">
            <h2 className="podiumdia__groot">Proost!</h2>
            <p className="podiumdia__tekst">Bedankt voor een geweldige week. Nu slapen, het is nog een eind.</p>
          </div>
        )}
      </section>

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
              {dia.soort === 'podium' && dia.open < 3 ? 'Onthul' : 'Volgende'}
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

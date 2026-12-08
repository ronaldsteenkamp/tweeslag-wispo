import { useState } from 'react'
import { reisFase, type ReisFase } from '../lib/navigatie'
import {
  bekijkWelkom,
  isVerzet,
  momentVoorFase,
  REISDAGEN,
  stopTestmodus,
  testStand,
  useNu,
  useTestVersie,
  zetAppTijd,
  zetPaneelKlein,
  zetPodiumTest,
  type PodiumTest,
  zetTestData,
} from '../lib/nu'
import { datumISO, datumLabel, lokaalNaarDate, tijdUUMM } from '../lib/tijd'
import { BevestigDialoog } from './BevestigDialoog'
import '../styles/testpaneel.css'

/** Randgevallen voor het podium van de prijsuitreiking (testklassement) */
const PODIUMGEVALLEN: [PodiumTest, string][] = [
  ['gewoon', 'Podium'],
  ['gelijk', 'Gelijk'],
  ['weinig', 'Weinig'],
  ['leeg', 'Geen pnt'],
  ['lang', 'Lang'],
]

/*
 * Testmodus (alleen na één keer ?test=1, zie lib/nu.ts): een label bovenin dat je nooit vergeet
 * dat je test, en een paneel om de app-tijd te verzetten, testdata te tonen en lokaal op te ruimen.
 * Alles in de app reageert meteen (App tekent de schermen opnieuw bij elke wijziging).
 */

const FASES: { fase: ReisFase; label: string }[] = [
  { fase: 'voor', label: 'Voor' },
  { fase: 'tijdens', label: 'Tijdens' },
  { fase: 'na', label: 'Na' },
]
const TIJDEN = ['08:00', '12:30', '18:30', '23:30']

/** 'Dag 3' tijdens de reis, anders de datum */
function dagLabel(d: Date) {
  const i = REISDAGEN.indexOf(datumISO(d))
  return i >= 0 ? `Dag ${i + 1}` : datumLabel(datumISO(d), 'kort')
}

/** Alles van de app op deze telefoon wissen (niet de testmodus zelf) en opnieuw openen */
async function wisLokaal() {
  try {
    for (const k of Object.keys(window.localStorage)) if (k.startsWith('tweeslag-wispo.')) window.localStorage.removeItem(k)
    window.sessionStorage.clear()
  } catch {
    // niets aan te doen
  }
  try {
    // Alleen de bewaarde gegevens; de app zelf (precache) blijft, dan werkt hij ook offline
    for (const naam of await caches.keys()) if (!naam.includes('precache')) await caches.delete(naam)
  } catch {
    // geen caches (http of oude browser)
  }
  window.location.reload()
}

/** Service worker en alle caches weg: de volgende keer laden is gegarandeerd de nieuwste versie */
async function nieuwsteVersie() {
  try {
    for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? []) await r.unregister()
    for (const naam of await caches.keys()) await caches.delete(naam)
  } catch {
    // dan gewoon herladen
  }
  window.location.reload()
}

export function TestPaneel() {
  useTestVersie()
  const nu = useNu(15_000)
  const stand = testStand()
  const [wissen, setWissen] = useState(false)
  if (!stand) return null

  const fase = reisFase(nu)
  const dag = REISDAGEN.indexOf(datumISO(nu)) + 1
  const label = `${dagLabel(nu)} · ${tijdUUMM(nu)}`
  const verzet = isVerzet()
  const zet = (datum: string, tijd: string) => {
    const t = lokaalNaarDate(`${datum}T${tijd}`).getTime()
    if (!Number.isNaN(t)) zetAppTijd(t)
  }

  if (stand.klein) {
    return (
      <button
        type="button"
        className="testlabel"
        onClick={() => zetPaneelKlein(false)}
        aria-label={`Testmodus, ${label}${verzet ? '' : ', echte tijd'}. Tik voor het testpaneel.`}
      >
        <b>Test</b>
        <span>{label}</span>
        {stand.data && <i>data</i>}
      </button>
    )
  }

  return (
    <>
      <section className="testpaneel" aria-label="Testpaneel">
        <header className="testpaneel__kop">
          <p>
            <b>Test</b> {datumLabel(datumISO(nu))} · {tijdUUMM(nu)}
            <small>{verzet ? `${fase === 'voor' && dag === 1 ? 'vertrekdag' : fase}${dag ? ` · dag ${dag} van ${REISDAGEN.length}` : ''}` : 'echte tijd'}</small>
          </p>
          <button type="button" className="testpaneel__dicht" onClick={() => zetPaneelKlein(true)} aria-label="Testpaneel inklappen">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M5 12.5 10 7.5l5 5" />
            </svg>
          </button>
        </header>

        <div className="testpaneel__fases" role="group" aria-label="Fase">
          {FASES.map((f) => (
            <button
              key={f.fase}
              type="button"
              aria-pressed={fase === f.fase}
              onClick={() => zetAppTijd(momentVoorFase(f.fase))}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="testpaneel__dagen" role="group" aria-label="Dag van de reis">
          {REISDAGEN.map((d, i) => (
            <button
              key={d}
              type="button"
              aria-pressed={dag === i + 1}
              onClick={() => zet(d, dag ? tijdUUMM(nu) : i === 0 ? '15:00' : '11:00')}
              aria-label={`Dag ${i + 1}, ${datumLabel(d)}`}
            >
              <b>{i + 1}</b>
              <small>{datumLabel(d, 'kort')}</small>
            </button>
          ))}
        </div>

        <div className="testpaneel__moment">
          <input
            type="date"
            aria-label="Datum"
            value={datumISO(nu)}
            onChange={(e) => e.target.value && zet(e.target.value, tijdUUMM(nu))}
          />
          <input
            type="time"
            aria-label="Tijd"
            value={tijdUUMM(nu)}
            onChange={(e) => e.target.value && zet(datumISO(nu), e.target.value)}
          />
        </div>
        <div className="testpaneel__tijden" role="group" aria-label="Snel een tijd">
          {TIJDEN.map((t) => (
            <button key={t} type="button" aria-pressed={tijdUUMM(nu) === t} onClick={() => zet(datumISO(nu), t)}>
              {t}
            </button>
          ))}
        </div>

        <label className="testpaneel__schakel">
          <input type="checkbox" checked={stand.data} onChange={(e) => zetTestData(e.target.checked)} />
          <span>
            <b>Vul met testdata</b>
            <small>Foto’s, stukjes en standen. Alleen op deze telefoon, nooit naar de server.</small>
          </span>
        </label>

        {stand.data && (
          <div className="testpaneel__tijden" role="group" aria-label="Podium bij de prijsuitreiking">
            {PODIUMGEVALLEN.map(([geval, label]) => (
              <button key={geval} type="button" aria-pressed={(stand.podium ?? 'gewoon') === geval} onClick={() => zetPodiumTest(geval)}>
                {label}
              </button>
            ))}
          </div>
        )}

        <div className="testpaneel__knoppen">
          {/* Wat je de eerste keer via de QR-code ziet; er wordt niets bewaard (zie Welkom.tsx) */}
          <button
            type="button"
            className="is-breed"
            onClick={() => {
              zetPaneelKlein(true)
              bekijkWelkom(true)
            }}
          >
            Welkomstscherm bekijken
          </button>
          <button type="button" disabled={!verzet} onClick={() => zetAppTijd(null)}>
            Echte tijd
          </button>
          <button type="button" onClick={() => void nieuwsteVersie()}>
            Nieuwste versie
          </button>
          <button type="button" className="is-gevaar" onClick={() => setWissen(true)}>
            Reset lokale data
          </button>
          <button type="button" onClick={stopTestmodus}>
            Testmodus uit
          </button>
        </div>
      </section>
      <BevestigDialoog
        open={wissen}
        titel="Lokale data wissen?"
        tekst="Naam, vinkjes, casino en alles wat de app op deze telefoon bewaarde gaat weg. Wat al op de server staat blijft staan en komt terug zodra je je naam weer kiest. De testmodus blijft aan."
        bevestigLabel="Wissen"
        gevaarlijk
        onBevestig={() => void wisLokaal()}
        onAnnuleer={() => setWissen(false)}
      />
    </>
  )
}

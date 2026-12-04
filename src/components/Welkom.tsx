import { useEffect, useRef, useState } from 'react'
import { useToonNaam } from '../lib/bijnamen'
import { useData } from '../lib/data'
import { useInstallatie } from '../lib/installatie'
import { vraagMeldingenBijWelkom } from '../lib/meldingen'
import { useOpgeslagen } from '../lib/opslag'
import { InstallatieUitleg } from './InstallatieBanner'
import { leegProfiel, profielBestaatVoor, useMijnProfiel } from '../lib/profiel'
import { NaamKiezer, useAlleNamen } from './NaamKiezer'
import { BijnaamVeld, ProfielFormulier } from './Profiel'
import { Sneeuw } from './Sneeuw'
import { Bergen, MEIJE, cameraVoor } from './Bergen'
// Ingebakken in de bundel (?inline), zodat het logo er bij de allereerste keer openen meteen staat
import woordmerk from '../assets/2slag-winter.svg?inline'
import '../styles/barlow.css'
import '../styles/welkom.css'

/**
 * Welkomstscherm bij de allereerste keer openen (bijvoorbeeld via de QR-code):
 * eerst je naam kiezen (je skipas pakken), daarna je plaatje en de app op je beginscherm zetten.
 * Kop zoals Home (donkerblauw, het bergpanorama met La Meije en een vlag), papier eronder. Opmaak in styles/welkom.css.
 *
 * `proef` (testmodus, 'Welkomstscherm bekijken'): precies hetzelfde scherm, maar de naam, het
 * plaatje en de bijnaam die je kiest worden niet bewaard of verstuurd, er wordt niet om meldingen
 * gevraagd, en de stap 'op je beginscherm' komt ook als de app al geïnstalleerd is.
 */
export function Welkom({ onKlaar, proef = false }: { onKlaar: () => void; proef?: boolean }) {
  const { data, fout } = useData('kamers')
  const namen = useAlleNamen(data)
  const [echteNaam, setEchteNaam] = useOpgeslagen<string | null>('naam', null)
  const [proefNaam, setProefNaam] = useState<string | null>(null)
  const naam = proef ? proefNaam : echteNaam
  const setNaam = proef ? setProefNaam : setEchteNaam
  const { platform, geinstalleerd, kanDirectInstalleren } = useInstallatie()
  const [stap, setStap] = useState<'naam' | 'profiel' | 'installeren'>('naam')
  const mijnProfiel = useMijnProfiel()
  const profiel = proef ? (proefNaam ? leegProfiel(proefNaam) : null) : mijnProfiel
  const toon = useToonNaam()
  const vak = useRef<HTMLDivElement>(null)
  const vraagMeldingen = proef ? () => {} : vraagMeldingenBijWelkom

  // Installeren heeft alleen zin als de app nog niet op het beginscherm staat
  const kanInstalleren = proef || (!geinstalleerd && (platform !== 'anders' || kanDirectInstalleren))

  useEffect(() => {
    vak.current?.scrollTo(0, 0)
  }, [stap])

  // Is de app intussen geïnstalleerd (Android), dan zijn we klaar
  useEffect(() => {
    if (stap === 'installeren' && geinstalleerd && !proef) onKlaar()
  }, [stap, geinstalleerd, onKlaar, proef])

  const naNaam = () => (kanInstalleren ? setStap('installeren') : onKlaar())

  return (
    <div className="welkom" role="dialog" aria-modal="true" aria-labelledby="welkom-titel" ref={vak}>
      <header className="welkom__kop">
        <Sneeuw aantal={8} />
        <img src={woordmerk} alt="Tweeslag" className="welkom__logo" width={86} height={40} />
        <h1 id="welkom-titel">
          {stap === 'naam' ? 'Pak je skipas' : stap === 'profiel' ? 'Maak je plaatje' : naam ? `Hoi ${toon(naam)}` : 'Bijna klaar'}
        </h1>
        {stap === 'naam' && (
          <p className="welkom__zin">Er hangt er een met jouw naam. Daarmee weet de app welke kamer en score bij jou horen.</p>
        )}
        <Bergen className="welkom__bergen" camera={cameraVoor('welkom')} vlag={MEIJE} dalHoogte={22} parallax={false} />
      </header>

      <div className="welkom__inhoud">
        {stap === 'naam' ? (
          <>
            {data ? (
              <NaamKiezer
                skipas
                namen={namen}
                // Meteen om meldingen vragen, nog in de tik (na de stempel weigert een iPhone de vraag)
                onTik={vraagMeldingen}
                onKies={(n) => {
                  setNaam(n)
                  // Heeft deze naam al een profiel (bijv. van een andere telefoon), dan meteen door
                  if (profielBestaatVoor(n)) naNaam()
                  else setStap('profiel')
                }}
              />
            ) : (
              <p className="laadtekst">
                {fout ? 'De namenlijst kon niet geladen worden. Je kunt je naam later kiezen bij Kamers.' : 'Even laden…'}
              </p>
            )}
            <button
              type="button"
              className="tekstknop welkom__later"
              onClick={() => {
                vraagMeldingen()
                naNaam()
              }}
            >
              Sla over, ik kies later
            </button>
          </>
        ) : stap === 'profiel' && profiel ? (
          <>
            <p>
              Iedereen krijgt een plaatje in het Tweeslag-album. Vul in wat je wilt; de rest kan later, of nooit. Bij
              Kamers zie je de plaatjes van de anderen.
            </p>
            <BijnaamVeld namen={namen} proefNaam={proef ? (proefNaam ?? undefined) : undefined} />
            <ProfielFormulier profiel={profiel} onKlaar={naNaam} proef={proef} />
          </>
        ) : (
          <>
            <h2>Zet de app op je beginscherm</h2>
            <p>
              Dan staat hij tussen je andere apps, opent hij schermvullend en werkt hij ook op de berg zonder bereik.
            </p>
            <div className="kaartje installatie">
              <InstallatieUitleg direct />
            </div>
            {platform === 'ios' && (
              <p className="klein">
                Op een iPhone heeft de app op je beginscherm een eigen geheugen, los van Safari. Kies daar je naam dus nog
                één keer. Gebruik daarna die app: Safari vergeet je naam als je de site een week niet opent.
              </p>
            )}
            <button type="button" className="knop knop--secundair knop--breed" onClick={onKlaar}>
              {kanDirectInstalleren ? 'Later' : 'Klaar'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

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
// QR-code naar de app (npm run qr), voor wie de link op de computer opent
import qrCode from '../../qr/tweeslag-wispo-qr.svg?inline'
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
 *
 * Op de computer begint het met de QR-code (Wispo is voor je telefoon). In de ingebouwde browser van
 * een andere app (WhatsApp, Instagram, scanner) begint het met 'open in Safari/Chrome', want daar
 * kan installeren niet en ben je wat je invult straks kwijt. Zie design-review/welkom/evaluatie.md.
 */
export function Welkom({ onKlaar, proef = false }: { onKlaar: () => void; proef?: boolean }) {
  const { data, fout } = useData('kamers')
  const namen = useAlleNamen(data)
  const [echteNaam, setEchteNaam] = useOpgeslagen<string | null>('naam', null)
  const [proefNaam, setProefNaam] = useState<string | null>(null)
  const naam = proef ? proefNaam : echteNaam
  const setNaam = proef ? setProefNaam : setEchteNaam
  const { platform, omgeving, geinstalleerd, kanDirectInstalleren } = useInstallatie()
  const opComputer = omgeving.os === 'computer'
  const inApp = omgeving.inApp && !geinstalleerd
  const [stap, setStap] = useState<'computer' | 'naam' | 'profiel' | 'installeren'>(() =>
    opComputer ? 'computer' : inApp ? 'installeren' : 'naam',
  )
  // In de in-app browser toch hier verder: dan na je naam niet nog eens de uitleg
  const [hierVerder, setHierVerder] = useState(false)
  const mijnProfiel = useMijnProfiel()
  const profiel = proef ? (proefNaam ? leegProfiel(proefNaam) : null) : mijnProfiel
  const toon = useToonNaam()
  const vak = useRef<HTMLDivElement>(null)
  // Niet op de computer en niet in een in-app browser: daar heeft het geen zin (en op een iPhone kan het
  // alleen in de app op het beginscherm; vraagMeldingenBijWelkom doet dan zelf al niets)
  const vraagMeldingen = proef || opComputer || inApp ? () => {} : vraagMeldingenBijWelkom

  // Installeren heeft alleen zin als de app nog niet op het beginscherm staat
  const kanInstalleren = proef || (!geinstalleerd && (platform !== 'anders' || kanDirectInstalleren))

  useEffect(() => {
    vak.current?.scrollTo(0, 0)
  }, [stap])

  // Is de app intussen geïnstalleerd (Android), dan zijn we klaar
  useEffect(() => {
    if (stap === 'installeren' && geinstalleerd && !proef) onKlaar()
  }, [stap, geinstalleerd, onKlaar, proef])

  const naNaam = () => (kanInstalleren && !hierVerder ? setStap('installeren') : onKlaar())
  const browserNaam = omgeving.os === 'ios' ? 'Safari' : 'Chrome'

  return (
    <div className="welkom" role="dialog" aria-modal="true" aria-labelledby="welkom-titel" ref={vak}>
      <header className="welkom__kop">
        <Sneeuw aantal={8} />
        <img src={woordmerk} alt="Tweeslag" className="welkom__logo" width={86} height={40} />
        <h1 id="welkom-titel">
          {stap === 'computer'
            ? 'Pak je telefoon'
            : stap === 'naam'
              ? 'Pak je skipas'
              : stap === 'profiel'
                ? 'Maak je plaatje'
                : inApp && !hierVerder
                  ? `Even naar ${browserNaam}`
                  : naam
                    ? `Hoi ${toon(naam)}`
                    : 'Bijna klaar'}
        </h1>
        {stap === 'naam' && (
          <p className="welkom__zin">Er hangt er een met jouw naam. Daarmee weet de app welke kamer en score bij jou horen.</p>
        )}
        <Bergen className="welkom__bergen" camera={cameraVoor('welkom')} vlag={MEIJE} dalHoogte={22} parallax={false} />
      </header>

      <div className="welkom__inhoud">
        {stap === 'computer' ? (
          <>
            <h2>Open Wispo op je telefoon</h2>
            <p>
              Wispo is gemaakt voor in je broekzak op de berg. Richt de camera van je telefoon op de code: binnen een
              minuut staat hij op je beginscherm.
            </p>
            <img className="welkom__qr" src={qrCode} alt="QR-code naar Wispo" width={220} height={220} />
            <p className="klein">
              Of typ op je telefoon: <strong className="kies-tekst">{`${location.host}${import.meta.env.BASE_URL}`}</strong>
            </p>
            <button type="button" className="tekstknop welkom__later" onClick={() => setStap('naam')}>
              Toch hier op de computer verder
            </button>
          </>
        ) : stap === 'naam' ? (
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
        ) : inApp && !hierVerder ? (
          <>
            <div className="kaartje installatie">
              <InstallatieUitleg direct />
            </div>
            <button
              type="button"
              className="tekstknop welkom__later"
              onClick={() => {
                setHierVerder(true)
                setStap('naam')
              }}
            >
              Toch hier verder
            </button>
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

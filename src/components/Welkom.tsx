import { useEffect, useRef } from 'react'
import { useInstallatie } from '../lib/installatie'
import { nu } from '../lib/nu'
import { lokaalNaarDate, resterend } from '../lib/tijd'
import { config } from '../config'
import { InstallatieUitleg, wijzerPlek } from './InstallatieBanner'
import { Icoon } from './Icoon'
import { Sneeuw } from './Sneeuw'
import { Bergen, MEIJE, cameraVoor } from './Bergen'
// Ingebakken in de bundel (?inline), zodat het logo er bij de allereerste keer openen meteen staat
import woordmerk from '../assets/2slag-winter.svg?inline'
// QR-code naar de app (npm run qr), voor wie de link op de computer opent
import qrCode from '../../qr/tweeslag-wispo-qr.svg?inline'
import '../styles/barlow.css'
import '../styles/welkom.css'

/**
 * Welkomstscherm in de browser, bij de allereerste keer openen (bijvoorbeeld via de QR-code). Het
 * doel is één ding: Wispo op je beginscherm. Je naam en plaatje kies je daarna in de app zelf
 * (components/SkipasBlad.tsx): op een iPhone heeft die een eigen opslag, dus wat je hier invult ben
 * je daar kwijt. Ontwerp en onderbouwing: design-review/welkom/evaluatie.md.
 *
 * - Android: één knop 'Installeer de app' (beforeinstallprompt); geen knop binnen 3 s: stappen via het menu.
 * - iPhone/iPad: stappen per Safari-versie, met een pijl naar de knop van de browser.
 * - In-app browser (WhatsApp, Instagram, scanner): eerst naar Safari/Chrome.
 * - Computer: de QR-code.
 * - Net geïnstalleerd (Android, appinstalled): 'Hij staat erop!'.
 * Wie toch in de browser verder wil, kan dat altijd (onVerder): dan komt daar het skipas-blad.
 *
 * `proef` (testmodus, 'Welkomstscherm bekijken'): zelfde scherm, ook als de app al geïnstalleerd is.
 */
export function Welkom({ onVerder }: { onVerder: () => void; proef?: boolean }) {
  const { omgeving: o, kanDirectInstalleren, netGeinstalleerd } = useInstallatie()
  const vak = useRef<HTMLDivElement>(null)
  const browserNaam = o.os === 'ios' ? 'Safari' : 'Chrome'
  const soort = o.os === 'computer' ? 'computer' : netGeinstalleerd ? 'klaar' : o.inApp ? 'inapp' : 'installeren'
  const plek = soort === 'installeren' || soort === 'inapp' ? wijzerPlek(o, kanDirectInstalleren) : null

  useEffect(() => {
    vak.current?.scrollTo(0, 0)
  }, [soort])

  // Het aftellen naar de bus (zoals op Home), alleen vóór vertrek
  const dagen = resterend(lokaalNaarDate(config.vertrek).getTime() - nu().getTime()).dagen
  const aftellen = soort === 'installeren' && dagen >= 1
  const titel = {
    computer: 'Pak je telefoon',
    klaar: 'Hij staat erop!',
    inapp: `Even naar ${browserNaam}`,
    installeren: aftellen ? (
      <>
        Nog{' '}
        <span className="welkom__getal">
          <span>{dagen}</span>
        </span>{' '}
        {dagen === 1 ? 'dag' : 'dagen'}
      </>
    ) : (
      'Welkom bij Wispo'
    ),
  }[soort]

  return (
    <div className="welkom welkom--uit-de-mist" role="dialog" aria-modal="true" aria-labelledby="welkom-titel" ref={vak}>
      <header className="welkom__kop">
        <Sneeuw aantal={8} />
        <img src={woordmerk} alt="Tweeslag" className="welkom__logo" width={86} height={40} />
        <h1 id="welkom-titel">{titel}</h1>
        {soort === 'installeren' && (
          <p className="welkom__zin">
            {aftellen ? 'tot de bus naar Les Deux Alpes vertrekt. ' : 'De app voor Les Deux Alpes. '}
            Zet Wispo op je telefoon, dan gaat hij mee de berg op.
          </p>
        )}
        <Bergen className="welkom__bergen" camera={cameraVoor('welkom')} vlag={MEIJE} dalHoogte={22} parallax={false} />
        {/* Concept C 'Uit de mist' (design-review/welkom): mist trekt op, de verre bergen komen
            achter de voorste kam omhoog, de vlag gaat op La Meije, het aftellen rolt in beeld.
            Alleen CSS (welkom.css), alleen transform en opacity; rustig bij minder beweging. */}
        <span className="welkom__mist welkom__mist--0" aria-hidden="true" />
        <span className="welkom__mist welkom__mist--1" aria-hidden="true" />
        <span className="welkom__mist welkom__mist--2" aria-hidden="true" />
      </header>

      <div className="welkom__inhoud">
        {soort === 'computer' ? (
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
            <button type="button" className="tekstknop welkom__later" onClick={onVerder}>
              Toch hier op de computer verder
            </button>
          </>
        ) : soort === 'klaar' ? (
          <>
            <p className="welkom__groot">
              Wispo staat nu tussen je apps. Open hem daar: dan pak je je skipas en zie je wie er bij je op de kamer
              ligt.
            </p>
            <p className="klein">Je kunt dit tabblad sluiten.</p>
            <button type="button" className="tekstknop welkom__later" onClick={onVerder}>
              Toch hier in de browser verder
            </button>
          </>
        ) : soort === 'inapp' ? (
          <>
            <div className="kaartje installatie">
              <InstallatieUitleg direct />
            </div>
            <button type="button" className="tekstknop welkom__later" onClick={onVerder}>
              Toch hier verder
            </button>
          </>
        ) : (
          <>
            <h2>{o.os === 'android' ? 'Zet Wispo op je telefoon' : 'Zet Wispo op je beginscherm'}</h2>
            <p>Planning, paklijst, kamers en het spel. Werkt ook boven op de gletsjer, zonder bereik.</p>
            <div className="kaartje installatie">
              <InstallatieUitleg direct />
            </div>
            <p className="klein">Je naam en je plaatje kies je straks in de app zelf.</p>
            <button type="button" className="tekstknop welkom__later" onClick={onVerder}>
              Eerst rondkijken in de browser
            </button>
          </>
        )}
      </div>
      {plek && <Wijzer plek={plek} />}
    </div>
  )
}

/** Pijl naar de knop van de browser (buiten de pagina), zachtjes op en neer */
function Wijzer({ plek }: { plek: 'boven-rechts' | 'onder-rechts' | 'onder-midden' }) {
  return (
    <div className={`welkom__wijzer welkom__wijzer--${plek}`} aria-hidden="true">
      <Icoon naam="pijl" grootte={40} />
    </div>
  )
}

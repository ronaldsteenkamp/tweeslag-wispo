import { useEffect, useState, type ReactNode } from 'react'
import { iosUitleg, type Omgeving, useInstallatie } from '../lib/installatie'
import { useOpgeslagen } from '../lib/opslag'
import { Icoon, type IcoonNaam } from './Icoon'

const WEEK = 7 * 24 * 60 * 60 * 1000
const ADRES = `${location.origin}${import.meta.env.BASE_URL}`

interface Stap {
  tekst: ReactNode
  /** Nagetekende knop van de browser, rechts naast de stap */
  icoon?: IcoonNaam
  /** Of een woord in plaats van een icoon (bijv. 'Voeg toe') */
  woord?: string
}

/** Genummerde stappen met rechts de knop zoals je hem in de browser ziet */
function Stappen({ stappen, voet }: { stappen: Stap[]; voet?: ReactNode }) {
  return (
    <>
      <ol className="vstappen">
        {stappen.map((s, i) => (
          <li key={i}>
            <span>{s.tekst}</span>
            {(s.icoon || s.woord) && (
              <span className="vstappen__knop" aria-hidden="true">
                {s.icoon ? <Icoon naam={s.icoon} grootte={22} /> : <b>{s.woord}</b>}
              </span>
            )}
          </li>
        ))}
      </ol>
      {voet && <p className="klein">{voet}</p>}
    </>
  )
}

/*
 * iPhone/iPad: 'Zet op beginscherm' zit per Safari-versie ergens anders (design-review/welkom/evaluatie.md).
 * Safari 26 (compacte tabbalk, standaard): ••• → Deel → Toon meer. Safari 16.4–18: Deel onderin.
 * Safari 27: menu bij het adres (nog niet op een toestel gecontroleerd, daarom ruim omschreven).
 */
function iosStappen(o: Omgeving): { stappen: Stap[]; voet: ReactNode } {
  const zet = (extra = ''): Stap => ({
    tekst: (
      <>
        Kies <strong>Zet op beginscherm</strong>
        {extra}
      </>
    ),
    icoon: 'plusVierkant',
  })
  const voegToe: Stap = {
    tekst: (
      <>
        Laat <strong>Open als webapp</strong> aan staan en tik op <strong>Voeg toe</strong>
      </>
    ),
    woord: 'Voeg toe',
  }
  const nietGevonden = 'Zie je Zet op beginscherm niet? Open deze pagina dan in Safari.'
  // iPad: Safari heeft de knoppen bovenaan
  if (o.ipad && o.browser === 'safari') {
    return {
      stappen: [
        { tekst: <>Tik rechtsboven op <strong>Deel</strong> (soms onder <strong>•••</strong>)</>, icoon: 'deelIos' },
        zet(' (soms onder Toon meer)'),
        voegToe,
      ],
      voet: nietGevonden,
    }
  }
  switch (iosUitleg(o)) {
    case 'safari-18':
      return {
        stappen: [
          { tekst: <>Tik onderin op <strong>Deel</strong></>, icoon: 'deelIos' },
          zet(' (scroll een stukje omlaag)'),
          { tekst: <>Tik rechtsboven op <strong>Voeg toe</strong></>, woord: 'Voeg toe' },
        ],
        voet: nietGevonden,
      }
    case 'safari-26':
      return {
        stappen: [
          { tekst: <>Tik rechtsonder op <strong>•••</strong></>, icoon: 'puntjes' },
          { tekst: <>Tik op <strong>Deel</strong> en dan op <strong>Toon meer</strong></>, icoon: 'deelIos' },
          zet(),
          voegToe,
        ],
        voet: <>Zie je onderin al de Deel-knop? Tik daar dan meteen op. {nietGevonden}</>,
      }
    case 'safari-27':
      return {
        stappen: [
          { tekst: <>Open het menu van Safari (<strong>•••</strong> of <strong>☰</strong> bij het adres)</>, icoon: 'puntjes' },
          { tekst: <>Tik op <strong>Deel</strong> en dan op <strong>Toon meer</strong></>, icoon: 'deelIos' },
          zet(),
          voegToe,
        ],
        voet: nietGevonden,
      }
    case 'chrome':
      return {
        stappen: [
          { tekst: <>Tik rechts in de adresbalk op <strong>Deel</strong></>, icoon: 'deelIos' },
          zet(' (soms onder Toon meer)'),
          { tekst: <>Tik op <strong>Voeg toe</strong></>, woord: 'Voeg toe' },
        ],
        voet: 'Lukt het niet? Open deze pagina dan in Safari.',
      }
    default:
      return {
        stappen: [
          { tekst: <>Open het menu van je browser en tik op <strong>Deel</strong></>, icoon: 'deelIos' },
          zet(),
          { tekst: <>Tik op <strong>Voeg toe</strong></>, woord: 'Voeg toe' },
        ],
        voet: 'Lukt het niet? Open deze pagina dan in Safari.',
      }
  }
}

/** Android zonder installatieknop (Firefox, of de browser gaf geen beforeinstallprompt) */
function androidStappen(o: Omgeving): Stap[] {
  const menu: Stap =
    o.browser === 'samsung'
      ? { tekst: <>Tik onderin op het <strong>menu</strong></>, icoon: 'lijsten' }
      : o.browser === 'chrome' || o.browser === 'edge'
        ? { tekst: <>Tik rechtsboven op het <strong>menu</strong></>, icoon: 'puntjesStaand' }
        : { tekst: <>Open het <strong>menu</strong> van je browser</>, icoon: 'puntjesStaand' }
  return [
    menu,
    { tekst: <>Kies <strong>App installeren</strong> of <strong>Toevoegen aan startscherm</strong></>, icoon: 'installeer' },
    { tekst: <>Bevestig met <strong>Installeren</strong> of <strong>Toevoegen</strong></> },
  ]
}

/** In de ingebouwde browser van een andere app: eerst naar Safari of Chrome */
function InAppUitleg({ o }: { o: Omgeving }) {
  const browser = o.os === 'ios' ? 'Safari' : 'Chrome'
  const [kopie, setKopie] = useState<'ja' | 'mislukt' | null>(null)
  const kopieer = async () => {
    try {
      await navigator.clipboard.writeText(ADRES)
      setKopie('ja')
    } catch {
      setKopie('mislukt')
    }
  }
  // Android: Chrome direct openen. Werkt het niet (geen Chrome, of de app houdt het tegen), dan blijft
  // de pagina hier staan en zijn er nog de stappen en de kopieerknop.
  const intent = `intent://${location.host}${import.meta.env.BASE_URL}#Intent;scheme=https;package=com.android.chrome;end`
  return (
    <>
      <p>
        Je zit nu in de browser van {o.app ?? 'een andere app'}. Daar kan Wispo niet op je beginscherm. Open hem in{' '}
        {browser}:
      </p>
      <Stappen
        stappen={[
          {
            tekst: (
              <>
                Tik op het <strong>menu</strong> (meestal rechtsboven)
              </>
            ),
            icoon: o.os === 'ios' ? 'puntjes' : 'puntjesStaand',
          },
          {
            tekst: (
              <>
                Kies <strong>Open in {browser}</strong> of <strong>Open in browser</strong>
              </>
            ),
            icoon: 'kompas',
          },
        ]}
      />
      {o.os === 'android' && (
        <a className="knop knop--primair knop--breed" href={intent}>
          <Icoon naam="kompas" /> Open in Chrome
        </a>
      )}
      <button type="button" className="knop knop--secundair knop--breed" onClick={kopieer}>
        <Icoon naam="kopieer" /> Kopieer de link
      </button>
      {kopie === 'ja' && (
        <p className="klein" role="status">
          Gekopieerd! Plak hem in de adresbalk van {browser}.
        </p>
      )}
      {kopie === 'mislukt' && (
        <p className="klein" role="status">
          Kopiëren lukt hier niet. Typ in {browser}: <strong className="kies-tekst">{ADRES.replace(/^https?:\/\//, '')}</strong>
        </p>
      )}
    </>
  )
}

/**
 * Waar de pijl van het welkomstscherm naar wijst: de knop van de browser die je als eerste nodig hebt.
 * Alleen waar die plek vaststaat; null = geen pijl (iPad, Safari 27, Firefox, onbekend, of er is een knop).
 */
export type WijzerPlek = 'boven-rechts' | 'onder-rechts' | 'onder-midden'
export function wijzerPlek(o: Omgeving, kanDirectInstalleren: boolean): WijzerPlek | null {
  if (o.inApp) return 'boven-rechts'
  if (kanDirectInstalleren || o.ipad) return null
  if (o.os === 'ios') {
    const v = iosUitleg(o)
    return v === 'safari-18' ? 'onder-midden' : v === 'safari-26' ? 'onder-rechts' : v === 'chrome' ? 'boven-rechts' : null
  }
  if (o.os === 'android') {
    return o.browser === 'samsung' ? 'onder-rechts' : o.browser === 'chrome' || o.browser === 'edge' ? 'boven-rechts' : null
  }
  return null
}

/** Android: Chrome geeft beforeinstallprompt soms pas na een tel; zo lang wachten we op de knop */
const WACHT_OP_KNOP = 3000

/**
 * Installatieknop (Android/Chrome) of de stappen voor iPhone, Android of de in-app browser.
 * `direct`: meteen de stappen (welkomstscherm), anders eerst een knop 'Hoe doe ik dat?' (banner op Home).
 */
export function InstallatieUitleg({ direct = false }: { direct?: boolean }) {
  const { omgeving: o, kanDirectInstalleren, installeer } = useInstallatie()
  const [uitleg, setUitleg] = useState(direct)
  // Op het welkomstscherm op Android: de eerste 3 s (sinds het openen) nog op de knop wachten
  const [geduld, setGeduld] = useState(() => direct && o.os === 'android' && !o.inApp && performance.now() < WACHT_OP_KNOP)
  useEffect(() => {
    if (!geduld) return
    const t = window.setTimeout(() => setGeduld(false), Math.max(0, WACHT_OP_KNOP - performance.now()))
    return () => window.clearTimeout(t)
  }, [geduld])

  if (o.inApp) return <InAppUitleg o={o} />
  if (!kanDirectInstalleren && geduld) {
    return (
      <button type="button" className="knop knop--primair knop--breed" disabled aria-busy="true">
        <Icoon naam="installeer" /> Even klaarzetten…
      </button>
    )
  }
  if (kanDirectInstalleren) {
    return (
      <button type="button" className="knop knop--primair knop--breed" onClick={installeer}>
        <Icoon naam="installeer" /> Installeer de app
      </button>
    )
  }
  if (!uitleg) {
    return (
      <button type="button" className="knop knop--primair knop--breed" onClick={() => setUitleg(true)}>
        Hoe doe ik dat?
      </button>
    )
  }
  if (o.os === 'ios') {
    const { stappen, voet } = iosStappen(o)
    return <Stappen stappen={stappen} voet={voet} />
  }
  if (o.os === 'android')
    return <Stappen stappen={androidStappen(o)} voet="Staat Wispo al op je telefoon? Open hem dan vanaf je beginscherm." />
  return <p>Open deze pagina op je telefoon om Wispo op je beginscherm te zetten.</p>
}

export function InstallatieBanner() {
  const { omgeving: o, geinstalleerd, kanDirectInstalleren } = useInstallatie()
  const [verborgenOp, setVerborgenOp] = useOpgeslagen<number>('installatie.verborgen', 0)

  if (geinstalleerd) return null
  if (Date.now() - verborgenOp < WEEK) return null
  if (o.os === 'computer' && !kanDirectInstalleren) return null

  return (
    <section className="kaartje installatie" aria-labelledby="installatie-titel">
      <button
        type="button"
        className="installatie__sluit"
        aria-label="Melding verbergen"
        onClick={() => setVerborgenOp(Date.now())}
      >
        <Icoon naam="kruis" />
      </button>
      <h2 id="installatie-titel">{o.inApp ? `Open Wispo in ${o.os === 'ios' ? 'Safari' : 'Chrome'}` : 'Zet Wispo op je beginscherm'}</h2>
      {!o.inApp && <p>Dan opent hij schermvullend en werkt hij ook op de berg zonder bereik.</p>}
      <InstallatieUitleg />
    </section>
  )
}

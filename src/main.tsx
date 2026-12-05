import React from 'react'
import { flushSync } from 'react-dom'
import ReactDOM from 'react-dom/client'
import App from './App'
import { resetCasinoAlsNodig } from './components/Roulette'
import { startBackend } from './lib/backend'
import { wachtOp } from './lib/data'
import { platform, vangInstallatieMelding } from './lib/installatie'
import { bepaalIcoonVersie } from './lib/icoonversie'
import { startKamerverdeling } from './lib/kamerverdeling'
import { resetVoortgangAlsNodig, startPersoonsdata } from './lib/persoonsdata'
import { startProfielen } from './lib/profiel'
import { startBijnamen } from './lib/bijnamen'
import { startKamernamen } from './lib/kamernamen'
import { startScorebord } from './lib/scorebord'
import { startTestperiode } from './lib/testperiode'
import { startLocatie } from './lib/locatie'
import { startMeldingen } from './lib/meldingen'
import { startFotoWachtrij } from './lib/fotowachtrij'
import { startStukjesWachtrij } from './lib/stukjes'
import { startStemming } from './lib/stemming'
import { startBadges } from './lib/badgesTelefoon'
import { startRadUitslagen } from './lib/radUitslagen'
import { startZuinig } from './lib/zuinig'
import { startUitgang } from './lib/uitgang'
import { bewaarPistekaart } from './lib/pistekaartBewaren'
import { bepaalIntro, INTRO_DUUR, introKlaar } from './lib/intro'
import './styles/theme.css'
import './styles/app.css'

// Safari negeert user-scalable=no: knijpen naar de pagina hier tegenhouden (de kaart zoomt zelf)
document.addEventListener('gesturestart', (e) => e.preventDefault())

// Zo vroeg mogelijk, anders missen we het beforeinstallprompt-event van Chrome
vangInstallatieMelding()
// Zuinig op de berg: zelf aangezet, of vanzelf bij weinig batterij (zie lib/zuinig.ts)
startZuinig()
startUitgang()
// Vóór het welkomstscherm: is dit een app die er al stond met het oude icoon? (zie icoonversie.ts)
bepaalIcoonVersie()
// Gedeelde functies (alleen als Supabase is ingesteld; anders gebeurt er niets)
startBackend()
// Eenmalig: voortgang van iedereen wissen (zie persoonsdata.ts)
resetVoortgangAlsNodig()
// Vóór alles wat persoonlijke waarden schrijft (testperiode, casino-reset, badges)
startPersoonsdata()
startTestperiode()
startScorebord()
startProfielen()
startBijnamen()
startKamernamen()
startKamerverdeling()
startStemming()
startMeldingen()
startLocatie()
startFotoWachtrij()
startStukjesWachtrij()
startRadUitslagen()
resetCasinoAlsNodig()
// Na het casino-reset: anders telt een oude stand nog voor High roller of Blut
startBadges()

/*
 * Het laadscherm (logo, in index.html) blijft heel even staan tot de lettertypes en de gegevens
 * voor Home er zijn. Anders tekent Home eerst met een ander lettertype en zonder paklijst en
 * planning, en verspringt alles als die binnenkomen. Nooit langer dan 1,5 seconde (slecht bereik).
 */
const LETTERTYPES = ['400 1em Barlow', '600 1em Barlow', '600 1em "Barlow Condensed"', '700 1em "Barlow Condensed"']
const klaarVoorHome = Promise.all([
  ...LETTERTYPES.map((f) => document.fonts?.load(f).catch(() => {})),
  wachtOp(['planning', 'paklijst', 'kamers']),
])

/**
 * Home groeit onder het vervagende laadscherm van iets kleiner naar volledig scherm, vanuit het
 * midden van wat je ziet: zo voelt openen als een gewone app die opengaat, niet als een plaatje dat
 * wegvaagt. Niet bij minder beweging of Zuinig op de berg (daar staan animaties uit).
 */
function groeiHome(): boolean {
  const root = document.getElementById('root')
  const html = document.documentElement
  if (!root?.animate || html.hasAttribute('data-zuinig') || matchMedia('(prefers-reduced-motion: reduce)').matches)
    return false
  // Tijdens het groeien zijn vaste onderdelen (tabbalk) vast ten opzichte van #root i.p.v. het scherm.
  // Daarom #root even precies schermhoog maken, dan blijft de tabbalk onderaan het scherm staan.
  // Bij het opstarten staat de pagina bovenaan, dus er verspringt niets.
  if (window.scrollY > 0) return false
  const s = root.style
  s.height = '100dvh'
  s.overflow = 'hidden'
  s.transformOrigin = '50% 50%'
  const a = root.animate([{ transform: 'scale(0.94)' }, { transform: 'none' }], {
    duration: 420,
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
  })
  const herstel = () => {
    s.removeProperty('height')
    s.removeProperty('overflow')
    s.removeProperty('transform-origin')
  }
  a.finished.then(herstel, herstel)
  return true
}

/**
 * Bij elke start (behalve de eenmalige intro): de verre bergen van het scherm waarmee de app opent
 * schuiven in een halve seconde omhoog, tegelijk met het groeien van Home. De tekst staat er meteen,
 * dus openen duurt niet langer. De voorste kam blijft staan (geen naad). Alleen transform en opacity.
 */
function bergenOp() {
  const achter = document.querySelector('.inhoud.huidig .bergen-vlak__svg--achter')
  if (!achter) return
  const a = achter.animate(
    [{ transform: 'translateY(36px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }],
    { duration: 520, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' },
  )
  a.finished.then(() => a.cancel(), () => {})
}

/**
 * Eenmalige intro (lib/intro.ts, concept C 'Uit de mist'): tegelijk met het groeien van Home komen
 * de verre bergen van de kop achter de voorste kam omhoog, gaat de vlag op La Meije en verschijnt de
 * tekst. De voorste kam en het dal blijven staan (geen naad). Alleen transform en opacity; na afloop
 * worden de animaties weer weggehaald.
 */
function speelIntro() {
  const kop = document.querySelector<HTMLElement>('.homekop')
  const gemak = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
  const speel = (el: Element | null | undefined, kf: Keyframe[], o: KeyframeAnimationOptions) => {
    if (!el) return
    const a = el.animate(kf, { fill: 'both', easing: gemak, ...o })
    a.finished.then(() => a.cancel(), () => {})
  }
  speel(kop?.querySelector('.bergen-vlak__svg--achter'), [{ transform: 'translateY(80px)', opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 950, delay: 60 })
  // De vlag wordt geplant: de stok valt van boven in de top en plooit even in, dan waait de vlag uit
  const stok = kop?.querySelector<SVGElement>('.vlag-stok')
  const vlag = kop?.querySelector<SVGElement>('.vlag')
  if (stok && vlag) {
    stok.style.transformBox = 'fill-box'
    stok.style.transformOrigin = '50% 100%'
    vlag.style.transformBox = 'fill-box'
    vlag.style.transformOrigin = '0 50%'
    speel(
      stok,
      [
        { transform: 'translateY(-34px)', opacity: 0, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
        { opacity: 1, offset: 0.15 },
        { transform: 'translateY(0) scaleY(1)', offset: 0.7, easing: 'ease-out' },
        { transform: 'translateY(1px) scaleY(0.9)', offset: 0.82 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 420, delay: 850, easing: 'linear' },
    )
    speel(vlag, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 420, delay: 1250, easing: 'cubic-bezier(0.3, 1.45, 0.5, 1)' })
  }
  kop?.querySelectorAll('.homekop__rij, .homekop__titel, .homekop__zin').forEach((t, i) =>
    speel(t, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 320 + i * 90 }),
  )
}

/**
 * Laadscherm laten wegvagen zodra de app echt op het scherm staat: twee frames na het tekenen en
 * dan nog even, zodat iOS alles onder het laadscherm al geschilderd heeft voordat het vervagen
 * begint (anders soms heel even een zwart vlak).
 */
function verbergLaadscherm() {
  const laden = document.getElementById('laden')
  if (!laden) {
    introKlaar()
    return void document.documentElement.classList.add('is-geladen')
  }
  // Na de intro mag het skipas-blad komen
  if (intro) window.setTimeout(introKlaar, INTRO_DUUR)
  requestAnimationFrame(() =>
    requestAnimationFrame(() =>
      window.setTimeout(() => {
        laden.classList.add('weg')
        const gegroeid = groeiHome()
        if (intro) speelIntro()
        else if (gegroeid) bergenOp()
        let klaar = false
        const weg = () => {
          if (klaar) return
          klaar = true
          laden.remove()
          // Pas nu glas (backdrop-filter) op de tabbalk: tijdens het opstarten tekent iOS dat soms zwart
          document.documentElement.classList.add('is-geladen')
        }
        // Alleen het vervagen van het laadscherm zelf telt (het groeien van het logo bubbelt ook op)
        laden.addEventListener('transitionend', (e) => {
          if (e.target === laden && e.propertyName === 'opacity') weg()
        })
        window.setTimeout(weg, 700)
      }, 80),
    ),
  )
}

// Glas op de tabbalk: alleen iOS tekent backdrop-filter bij het opstarten soms zwart, dus daar pas
// na het laadscherm (verbergLaadscherm). Elders meteen, anders is de balk eerst even wit.
if (platform() !== 'ios') document.documentElement.classList.add('is-geladen')

// Vóór het eerste tekenen beslissen, zodat het skipas-blad meteen weet dat het moet wachten
const intro = bepaalIntro()

Promise.race([klaarVoorHome, new Promise((r) => window.setTimeout(r, 1500))]).finally(() => {
  const root = ReactDOM.createRoot(document.getElementById('root')!)
  // Synchroon tekenen, zodat Home er al staat als het laadscherm begint te vervagen
  flushSync(() =>
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    ),
  )
  verbergLaadscherm()
  // In de app op het beginscherm: de pistekaart op de achtergrond bewaren voor op de berg
  bewaarPistekaart()
})

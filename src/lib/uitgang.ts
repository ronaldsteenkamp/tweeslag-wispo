import { curve, duur as tokenDuur } from './beweging'
import { minderBeweging } from './zuinig'

/*
 * Weggaan voor dialogen, bladen en toasts (motion-lab, voorstel 1 en 3).
 *
 * React haalt een dialoog of toast in één frame weg. In plaats van in elk onderdeel een
 * 'sluit-stand' bij te houden, kijkt één MutationObserver naar de pagina: verdwijnt er een element
 * met een van de klassen hieronder, dan zet hij meteen (nog vóór het volgende beeld) een stille
 * kopie op dezelfde plek, laat die wegschuiven of vervagen, en ruimt hem daarna op.
 * De kopie is inert en onzichtbaar voor schermlezers; de echte app-staat is al verder.
 *
 * Geen kopie als:
 * - het element samen met zijn scherm verdwijnt (dan staat alleen het scherm in de mutatie),
 * - er in dezelfde mutatie een nieuw element met dezelfde klasse bijkomt (bijv. een volgende toast),
 * - minder beweging aan staat én er niets te vervagen valt (dan vervaagt hij alleen kort).
 */

type Soort = 'achtergrond' | 'scherm' | 'blad' | 'toast' | 'popup'

const SOORTEN: [string, Soort][] = [
  ['.dialoog-achtergrond', 'achtergrond'],
  ['.bewijs-achtergrond', 'scherm'],
  ['.kaartblad', 'blad'],
  ['.toast', 'toast'],
  ['.spel__toast', 'toast'],
  ['.casino__popup', 'popup'],
]

function soortVan(el: Element): [string, Soort] | undefined {
  return SOORTEN.find(([sel]) => el.matches(sel))
}

function animeerWeg(kopie: HTMLElement, soort: Soort) {
  const rustig = minderBeweging()
  const duur = rustig ? tokenDuur('--duur-tik', 120) : tokenDuur('--duur-weg', 180)
  const gemak = rustig ? 'linear' : curve('--gemak-uit', 'cubic-bezier(0.4, 0, 1, 1)')
  const opties: KeyframeAnimationOptions = { duration: duur, easing: gemak, fill: 'forwards' }
  const animaties: Animation[] = []
  const kind = kopie.firstElementChild as HTMLElement | null

  if (rustig) {
    animaties.push(kopie.animate([{ opacity: 1 }, { opacity: 0 }], opties))
  } else if (soort === 'achtergrond' || (soort === 'scherm' && kopie.querySelector(':scope > .redenblad'))) {
    // Achtergrond wordt weer licht, het blad zakt naar de onderrand
    const kleur = getComputedStyle(kopie).backgroundColor
    animaties.push(kopie.animate([{ backgroundColor: kleur }, { backgroundColor: 'rgba(0, 0, 0, 0)' }], opties))
    if (kind) animaties.push(kind.animate([{ transform: 'none' }, { transform: 'translateY(calc(100% + 32px))' }], opties))
  } else if (soort === 'scherm') {
    animaties.push(kopie.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px)' }], opties))
  } else if (soort === 'blad') {
    animaties.push(kopie.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], opties))
  } else if (soort === 'toast') {
    animaties.push(
      kopie.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(calc(100% + 16px))' }], opties),
    )
  } else {
    animaties.push(kopie.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.97)' }], opties))
  }

  let weg = false
  const ruimOp = () => {
    if (weg) return
    weg = true
    kopie.remove()
  }
  Promise.all(animaties.map((a) => a.finished)).then(ruimOp, ruimOp)
  // Vangnet: als de app naar de achtergrond gaat lopen animaties niet af
  window.setTimeout(ruimOp, duur + 400)
}

function verwerk(lijst: MutationRecord[]) {
  for (const m of lijst) {
    if (!m.removedNodes.length || !(m.target as Element).isConnected) continue
    for (const oud of m.removedNodes) {
      if (!(oud instanceof HTMLElement) || oud.hasAttribute('data-uitgang')) continue
      const s = soortVan(oud)
      if (!s) continue
      const [sel, soort] = s
      // Vervangen door een nieuwe van dezelfde soort (volgende toast): niet dubbel tonen
      if ([...m.addedNodes].some((n) => n instanceof Element && n.matches(sel))) continue
      const kopie = oud.cloneNode(true) as HTMLElement
      kopie.setAttribute('data-uitgang', '')
      kopie.setAttribute('aria-hidden', 'true')
      kopie.inert = true
      kopie.removeAttribute('id')
      kopie.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'))
      const voor = m.nextSibling && m.nextSibling.parentNode === m.target ? m.nextSibling : null
      m.target.insertBefore(kopie, voor)
      animeerWeg(kopie, soort)
    }
  }
}

let gestart = false
/** Eén keer starten (main.tsx) */
export function startUitgang() {
  if (gestart || typeof MutationObserver === 'undefined' || !('animate' in HTMLElement.prototype)) return
  gestart = true
  new MutationObserver(verwerk).observe(document.body, { childList: true, subtree: true })
}

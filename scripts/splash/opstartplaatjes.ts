// iOS-opstartplaatjes (apple-touch-startup-image) in dezelfde opbouw als het laadscherm in index.html:
// sterren, het witte 2slag-woordmerk met de regel eronder, en onderaan de bergen met La Meije en het
// vlaggetje. iOS toont dit plaatje terwijl de app opstart; daarna neemt het laadscherm het naadloos over.
//
// Wordt bij `vite build` gebruikt door de plugin 'ios-opstartplaatjes' in vite.config.ts: die zet de
// plaatjes in dist/ en de links in index.html. Pas je het laadscherm in index.html aan, pas dit dan mee aan.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as fontkit from 'fontkit'
import sharp from 'sharp'

const root = new URL('../../', import.meta.url)

/** Schermen (in beeldpunten, staand) waarvoor iOS een eigen plaatje wil. Liggend volgt vanzelf. */
export const SPLASH_MATEN: { breedte: number; hoogte: number; schaal: number }[] = [
  // iPad
  { breedte: 2048, hoogte: 2732, schaal: 2 },
  { breedte: 1668, hoogte: 2388, schaal: 2 },
  { breedte: 1536, hoogte: 2048, schaal: 2 },
  { breedte: 1668, hoogte: 2224, schaal: 2 },
  { breedte: 1620, hoogte: 2160, schaal: 2 },
  // iPhone
  { breedte: 1320, hoogte: 2868, schaal: 3 }, // 16 Pro Max en nieuwer
  { breedte: 1206, hoogte: 2622, schaal: 3 }, // 16 Pro en nieuwer
  { breedte: 1290, hoogte: 2796, schaal: 3 },
  { breedte: 1179, hoogte: 2556, schaal: 3 },
  { breedte: 1284, hoogte: 2778, schaal: 3 },
  { breedte: 1170, hoogte: 2532, schaal: 3 },
  { breedte: 1125, hoogte: 2436, schaal: 3 },
  { breedte: 1242, hoogte: 2688, schaal: 3 },
  { breedte: 828, hoogte: 1792, schaal: 2 },
  { breedte: 1242, hoogte: 2208, schaal: 3 },
  { breedte: 750, hoogte: 1334, schaal: 2 },
  { breedte: 640, hoogte: 1136, schaal: 2 },
]

export interface Splash {
  bestand: string
  media: string
  breedte: number
  hoogte: number
  schaal: number
}

/** Alle plaatjes, staand en liggend, met de media-query die iOS gebruikt om het juiste te kiezen. */
export function splashLijst(): Splash[] {
  return SPLASH_MATEN.flatMap(({ breedte, hoogte, schaal }) =>
    (['portrait', 'landscape'] as const).map((stand) => {
      const [b, h] = stand === 'portrait' ? [breedte, hoogte] : [hoogte, breedte]
      return {
        bestand: `apple-splash-${stand}-${b}x${h}.png`,
        media:
          `screen and (device-width: ${breedte / schaal}px) and (device-height: ${hoogte / schaal}px)` +
          ` and (-webkit-device-pixel-ratio: ${schaal}) and (orientation: ${stand})`,
        breedte: b,
        hoogte: h,
        schaal,
      }
    }),
  )
}

// ---- Onderdelen, letterlijk uit het laadscherm in index.html ----

const NACHT = '#0d0058'
const STERREN =
  '<g fill="#fff"><circle cx="42" cy="90" r="1.4" opacity=".7"/><circle cx="120" cy="160" r="1" opacity=".5"/><circle cx="300" cy="70" r="1.6" opacity=".8"/><circle cx="350" cy="200" r="1" opacity=".5"/><circle cx="70" cy="260" r="1.2" opacity=".6"/><circle cx="230" cy="130" r="1" opacity=".5"/><circle cx="180" cy="40" r="1.2" opacity=".6"/><circle cx="330" cy="320" r="1.3" opacity=".6"/><circle cx="30" cy="380" r="1" opacity=".4"/></g>'
const BERGEN =
  '<polygon points="0,80 50,46 100,68 160,30 210,60 260,40 320,68 390,46 390,284 0,284" fill="#5f6aa8"/><polygon points="0,130 70,92 140,120 200,88 280,116 340,100 390,112 390,284 0,284" fill="#8e97c4"/><polygon points="150,284 262,30 286,56 300,44 390,170 390,284" fill="#e9f1f5"/><polygon points="262,30 286,56 276,66 268,50" fill="#cfdee8"/><line x1="262" y1="30" x2="262" y2="4" stroke="#fff" stroke-width="2"/><polygon points="262,4 282,9.5 262,15" fill="#c4212f"/><polygon points="0,200 130,182 250,198 390,186 390,284 0,284" fill="#f3f7fa"/>'
const REGEL = 'WISPO · LES DEUX ALPES 2027'
const REGEL_KLEUR = '#9fe3f4'
const REGEL_GROOTTE = 14 // px
const REGEL_SPATIE = 0.22 // em, zoals letter-spacing
const TUSSENRUIMTE = 18 // px tussen woordmerk en regel

// Woordmerk: het bestand zelf, met een eigen plek en maat
const merkBron = readFileSync(new URL('public/img/2slag-wit.svg', root), 'utf8').trim()
const merkKader = merkBron.match(/viewBox="([^"]+)"/)![1].split(/\s+/).map(Number)
const MERK_VERHOUDING = merkKader[3] / merkKader[2]
const merkBinnen = merkBron.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')

// De regel als vormen (iOS-plaatjes hebben geen webfont), in Barlow Condensed 700
const font = fontkit.openSync(fileURLToPath(new URL('src/assets/fonts/barlow-condensed-700.woff2', root)))
const regelVorm = (() => {
  const k = REGEL_GROOTTE / font.unitsPerEm
  const run = font.layout(REGEL)
  let x = 0
  const paden: string[] = []
  run.glyphs.forEach((glyph, i) => {
    const pos = run.positions[i]
    const d = glyph.path.toSVG()
    // Lettervormen staan met y omhoog; spiegelen en op de basislijn zetten
    if (d) paden.push(`<path transform="translate(${(x + pos.xOffset * k).toFixed(3)} 0) scale(${k} ${-k})" d="${d}"/>`)
    x += pos.xAdvance * k + REGEL_SPATIE * REGEL_GROOTTE
  })
  // Zoals CSS: na elke letter komt de spatiëring, ook na de laatste (die telt mee bij het centreren)
  const ascent = (font.ascent * REGEL_GROOTTE) / font.unitsPerEm
  const descent = (-font.descent * REGEL_GROOTTE) / font.unitsPerEm
  // line-height: 1 → de basislijn ligt halverwege de 'halve leading'
  const basislijn = (REGEL_GROOTTE - (ascent + descent)) / 2 + ascent
  return { svg: paden.join(''), breedte: x, basislijn }
})()

/** Eén opstartplaatje als SVG, in CSS-pixels (W×H) met het echte aantal beeldpunten als maat. */
export function splashSvg(breedte: number, hoogte: number, schaal: number): string {
  const W = breedte / schaal
  const H = hoogte / schaal

  // .laden__lucht: viewBox 390×844, 'slice' = vullen en midden houden
  const ls = Math.max(W / 390, H / 844)
  const lucht = `<g transform="translate(${(W - 390 * ls) / 2} ${(H - 844 * ls) / 2}) scale(${ls})">${STERREN}</g>`

  // .laden__bergen: volle breedte, hoogte min(34vh, 92vw), onderaan, vervormd ('none')
  const bh = Math.min(0.34 * H, 0.92 * W)
  const bergen = `<svg x="0" y="${H - bh}" width="${W}" height="${bh}" viewBox="0 0 390 284" preserveAspectRatio="none">${BERGEN}</svg>`

  // .laden__midden: woordmerk min(56vw, 30vh) breed, 18px ruimte, regel; samen in het midden van
  // het scherm min 8vh onderaan (margin-bottom)
  const mb = Math.min(0.56 * W, 0.3 * H)
  const mh = mb * MERK_VERHOUDING
  const totaal = mh + TUSSENRUIMTE + REGEL_GROOTTE
  const boven = (H - 0.08 * H - totaal) / 2
  const merk = `<svg x="${(W - mb) / 2}" y="${boven}" width="${mb}" height="${mh}" viewBox="${merkKader.join(' ')}">${merkBinnen}</svg>`
  const regel = `<g fill="${REGEL_KLEUR}" transform="translate(${(W - regelVorm.breedte) / 2} ${boven + mh + TUSSENRUIMTE + regelVorm.basislijn})">${regelVorm.svg}</g>`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${breedte}" height="${hoogte}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="${NACHT}"/>${lucht}${bergen}${merk}${regel}</svg>`
  )
}

export async function splashPng(breedte: number, hoogte: number, schaal: number): Promise<Buffer> {
  return sharp(Buffer.from(splashSvg(breedte, hoogte, schaal)))
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toBuffer()
}

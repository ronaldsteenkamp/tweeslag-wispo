import { useMemo } from 'react'
import { abonneer, lees, schrijfEnMeld, useOpgeslagen } from './opslag'
import { config } from '../config'
import {
  BERG_NAUWKEURIGHEID_M,
  CASINO_FICHES_NODIG,
  POOL_GRADEN,
  GROUPIE_TIKKEN,
  ONGEDULDIG_TIKKEN,
  isLaatbloeier,
  SPEURNEUS_TIKKEN,
  WISSEL_PAUZE_MS,
  WISSELS_NODIG,
  inGebied,
  isComeback,
  isEersteLift,
  isEigenaar,
  isLiftJojo,
  isMiddernacht,
  isNachtbus,
  isNachtuil,
  klok,
  kouAanBerg,
  mistNu,
  opReis,
  opSkidag,
  sneeuwtNu,
  tik,
  uurNu,
  volgendeEigenaar,
  type BadgeId,
  type Eigenaar,
  type JojoLog,
  type Reis,
} from './badgeregels'
import { isGeinstalleerd } from './installatie'
import { abonneerMeldingen, meldingStatus } from './meldingen'
import { echteNu, nu } from './nu'
import { spelBegint } from './testperiode'
import { lokaalNaarDate } from './tijd'
import type { Weer } from './weer'

/*
 * Badges die alleen deze telefoon kan zien (app op het beginscherm, meldingen aan, casino, en tijdens\n * de reis: op de gletsjer, vroeg of midden in de nacht open, ijskoud op de berg).
 * Ze worden hier bewaard met het moment waarop je ze haalde, zodat ze meteen op je profiel staan,
 * ook zonder bereik. Daarna blijven ze, ook als het niet meer zo is (meldingen weer uit,
 * fiches kwijt). BadgeMelding zet ze in 'badges.telefoon', en dat gaat mee naar de server.
 *
 * Twee bakjes:
 *  - 'badges.lokaal': blijft altijd staan (beginscherm, meldingen, de reis);
 *  - 'badges.spel': hoort bij het spel (casino) en wordt net als de fiches gewist als het echte
 *    spel begint (zie testperiode.ts).
 */

export type Verdiend = Partial<Record<BadgeId, number>>

const LOKAAL = 'badges.lokaal'
export const SPEL_BADGES = 'badges.spel'

/** Badge halen (als je hem nog niet had), met het moment erbij */
export function verdien(id: BadgeId, bakje: 'lokaal' | 'spel' = 'lokaal', moment = Date.now()) {
  const sleutel = bakje === 'spel' ? SPEL_BADGES : LOKAAL
  const nu = lees<Verdiend>(sleutel, {})
  if (nu[id]) return
  schrijfEnMeld<Verdiend>(sleutel, { ...nu, [id]: moment })
}

/** Alles wat deze telefoon zelf verdiend heeft */
export function useVerdiend(): Verdiend {
  const [lokaal] = useOpgeslagen<Verdiend>(LOKAAL, {})
  const [spel] = useOpgeslagen<Verdiend>(SPEL_BADGES, {})
  return useMemo(() => ({ ...lokaal, ...spel }), [lokaal, spel])
}

/** De momenten van de reis (ook voor de vensters in het badge-overzicht) */
export const REIS: Reis = {
  vertrek: lokaalNaarDate(config.vertrek).getTime(),
  thuiskomst: lokaalNaarDate(config.thuiskomst).getTime(),
  spelBegint: spelBegint.getTime(),
  testperiode: config.spelTestperiode,
  tijdzone: config.tijdzone,
  bingoDicht: lokaalNaarDate(config.bingoDicht).getTime(),
}

/** Is het nu (of op dit moment) de reis? Vóór vertrek staat bij deze badges "Te halen tijdens de reis". */
export const isOpReis = (moment = nu().getTime()) => opReis(moment, REIS)
export const voorVertrek = (moment = nu().getTime()) => moment < REIS.vertrek

/** Badges die horen bij het moment waarop de app open is */
function kijkNaarTijd() {
  // Echte tijd: badges gaan naar de server, ook in testmodus met een verzette app-tijd
  const moment = echteNu().getTime()
  // 📆 📅 De dag onthouden (per naam): Aftellen en Trouwe fan tellen die
  const vandaag = klok(moment, config.tijdzone).datum
  const dagen = lees<string[]>(DAGEN, [])
  if (!dagen.includes(vandaag)) schrijfEnMeld(DAGEN, [...dagen, vandaag].slice(-400))
  if (isMiddernacht(moment, config.tijdzone)) verdien('middernachtskind')
  if (!opReis(moment, REIS)) return
  if (isEersteLift(moment, REIS)) verdien('eerste-lift')
  if (isNachtuil(moment, REIS)) verdien('nachtuil')
  if (isNachtbus(moment, REIS)) verdien('nachtbus')
  const weer = lees<Weer | null>('weer.laatste', null)
  const berg = weer?.locaties?.find((l) => l.id === 'gletsjer')
  if (berg && kouAanBerg(berg.uren, moment, config.weer.tijdzone)) verdien('ijskonijn')
  if (!opSkidag(moment, REIS) || !weer?.locaties) return
  // Het weer van nu op elke plek (dorp, halverwege, gletsjer); alleen een bericht met dit uur erin telt
  const nuOp = (id: string) => uurNu(weer.locaties.find((l) => l.id === id)?.uren, moment, config.weer.tijdzone)
  if (sneeuwtNu([nuOp('dorp'), nuOp('midden'), nuOp('gletsjer')])) verdien('sneeuwpop')
  if (mistNu([nuOp('midden'), nuOp('gletsjer')])) verdien('whiteout')
  if (berg && kouAanBerg(berg.uren, moment, config.weer.tijdzone, POOL_GRADEN)) verdien('poolreiziger')
}

/** Dagen waarop de app open was (per naam, zie persoonsdataregels.ts) */
export const DAGEN = 'badges.dagen'
/** 🪀 Lift-jojo: dagen in het dorp en op de gletsjer. Alleen op deze telefoon, gaat nergens heen. */
const JOJO = 'badges.jojo'

/**
 * ⛰️ Bergbeklimmer: de pistekaart geeft door waar je bent, maar alleen als je dat daar zelf
 * hebt aangezet ("Waar ben ik?" of je locatie delen). Hier wordt niet extra om gevraagd.
 */
export function kijkNaarPlek(p: { lat: number; lon: number; nauwkeurigheid?: number | null }) {
  if (!opReis(echteNu().getTime(), REIS) || !eigenaarGekozen()) return
  if ((p.nauwkeurigheid ?? 0) > BERG_NAUWKEURIGHEID_M) return
  const gletsjer = inGebied(p.lat, p.lon, config.badges.gletsjer)
  const dorp = inGebied(p.lat, p.lon, config.badges.dorp)
  if (gletsjer) verdien('bergbeklimmer')
  if (!gletsjer && !dorp) return
  // Alleen de datum en welk van de twee; de positie zelf wordt niet bewaard
  const datum = klok(echteNu().getTime(), config.tijdzone).datum
  const log = lees<JojoLog>(JOJO, { dorp: [], gletsjer: [] })
  const plek = gletsjer ? 'gletsjer' : 'dorp'
  if (!log[plek].includes(datum)) {
    const nieuw = { ...log, [plek]: [...log[plek], datum] }
    schrijfEnMeld(JOJO, nieuw)
    if (isLiftJojo(nieuw)) verdien('lift-jojo')
  }
}

/**
 * 🔍 Speurneus: elke tik op de verborgen plek (zie VakanCie.tsx). Te lang gewacht tussen twee tikken:
 * opnieuw tellen. Alleen voor de eigenaar van de telefoon, net als de andere telefoonbadges.
 */
/** Een teller voor een raadselbadge: snel achter elkaar tikken of wisselen */
function teller(id: BadgeId, nodig: number, pauze?: number) {
  let reeks: number[] = []
  return () => {
    reeks = tik(reeks, Date.now(), pauze)
    if (reeks.length >= nodig && eigenaarGekozen()) {
      reeks = []
      verdien(id)
    }
  }
}

export const speurTik = teller('speurneus', SPEURNEUS_TIKKEN)
/** 🌟 Groupie: tik op de pasfoto (VakanCie.tsx, alleen bij dat ene lid) */
export const groupieTik = teller('groupie', GROUPIE_TIKKEN)
/** 🧹 Sneeuwschuiver en 🦎 Kameleon: elke wissel van de sneeuw of het thema (zie startBadges) */
/** 🗺️ Verdwaald: je eigen plek op Google Maps geopend (de positie zelf blijft hier) */
export const verdwaaldTik = teller('verdwaald', 1)
/** ⏳ Ongeduldig: tik op de klok van het aftellen (Home) */
export const ongeduldTik = teller('ongeduldig', ONGEDULDIG_TIKKEN)

/** 🌸 Laatbloeier: een dagkaart is opengescheurd (Spel.tsx) */
export function dagkaartGeopend(kaartDatum: string) {
  if (isLaatbloeier(kaartDatum, echteNu().getTime(), config.tijdzone) && opReis(echteNu().getTime(), REIS) && eigenaarGekozen()) verdien('laatbloeier')
}

/** 🔄 Draaikont: liggend op een telefoon (aanraakscherm); een computerscherm is altijd liggend */
const LIGGEND = '(orientation: landscape) and (pointer: coarse)'
function kijkNaarStand() {
  if (typeof window.matchMedia === 'function' && window.matchMedia(LIGGEND).matches && document.visibilityState === 'visible' && eigenaarGekozen())
    verdien('draaikont')
}

const sneeuwWissel = teller('sneeuwschuiver', WISSELS_NODIG, WISSEL_PAUZE_MS)
const themaWissel = teller('kameleon', WISSELS_NODIG, WISSEL_PAUZE_MS)

/** 🏁 Startklaar (BadgeMelding weet welke badges je hebt): alleen voor de eigenaar */
export function verdienStartklaar() {
  if (eigenaarGekozen()) verdien('startklaar')
}

/** Zie volgendeEigenaar in badgeregels.ts */
export const EIGENAAR = 'apparaat.eigenaar'

/** Bijwerken wie de eigenaar is; geeft true als de gekozen naam de eigenaar is */
function eigenaarGekozen(): boolean {
  const naam = lees<string | null>('naam', null)
  const oud = lees<Eigenaar | null>(EIGENAAR, null)
  const nieuw = volgendeEigenaar(oud, naam, Date.now())
  if (JSON.stringify(nieuw) !== JSON.stringify(oud)) schrijfEnMeld(EIGENAAR, nieuw)
  return isEigenaar(nieuw, naam)
}

function kijk() {
  // Badges die de telefoon zelf ziet alleen voor de eigenaar, anders krijgt elke naam die je
  // hier even kiest ze ook
  if (!eigenaarGekozen()) return kijkNaarSpel()
  kijkNaarTijd()
  if (isGeinstalleerd()) verdien('vaste-gast')
  if (meldingStatus() === 'aan') verdien('wekker')
  kijkNaarSpel()
}

/** Casino en paklijst horen bij de naam (persoonsdata): die gelden voor elke naam */
function kijkNaarSpel() {
  if (lees('casino.fiches', 0) >= CASINO_FICHES_NODIG) verdien('high-roller', 'spel')
  if (lees('casino.geleend', 0) > 0) verdien('blut', 'spel')
  if (isComeback(lees('casino.fiches', 0), lees('casino.geleend', 0))) verdien('comeback', 'spel')
  // Al ingepakt vóór deze versie van de app: dan is het moment onbekend, nu dus
  if (lees('paklijst.ingepakt', false) && lees<number | null>('paklijst.ingepaktOp', null) === null) {
    schrijfEnMeld('paklijst.ingepaktOp', Date.now())
  }
}

let gestart = false

/** Eén keer bij het starten van de app */
export function startBadges() {
  if (gestart) return
  gestart = true
  kijk()
  abonneerMeldingen(kijk)
  abonneer('casino.fiches', kijk)
  abonneer('casino.geleend', kijk)
  abonneer('naam', kijk)
  abonneer('sneeuw.aan', sneeuwWissel)
  kijkNaarStand()
  window.matchMedia?.(LIGGEND).addEventListener?.('change', kijkNaarStand)
  abonneer('thema', themaWissel)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') kijk()
  })
  window.setInterval(kijk, 60_000)
}

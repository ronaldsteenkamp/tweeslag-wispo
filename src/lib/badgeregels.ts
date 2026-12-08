/*
 * De regels van de badges: welke er zijn, wanneer je ze krijgt en wat je er nog voor moet doen.
 * Dit bestand gebruikt geen React, browser of server, zodat de regels met `npm test` te testen
 * zijn (scripts/badges.test.mjs). Het ophalen en bijhouden staat in badges.ts en badgesTelefoon.ts.
 *
 * Twee dingen staan hier los van elkaar:
 *  - het tonen: elke badge heeft een naam, een zin, de regel (of bij een raadsel een hint) en een
 *    venster (vanaf wanneer hij te halen is). Dat is altijd zichtbaar, ook vóór de reis;
 *  - het verdienen: badgesUit en de functies verderop. Die kijken zelf naar de tijd waar dat moet.
 *
 * Drempels staan hieronder als constanten: aanpassen kan zonder iets anders te veranderen.
 */

// ---------- Drempels ----------

export const CHALLENGES_NODIG = 10
export const FOTOS_NODIG = 3
/** 🎰 High roller: zoveel fiches in het casino (je begint met 1000; een bak geeft er 500) */
export const CASINO_FICHES_NODIG = 5000
/** 🔮 Waarzegger: zo vaak gestemd op wie de stemming won */
export const WAARZEGGER_NODIG = 3
/** 🎡 Lot uit de loterij: zo vaak door het klos-rad gekozen */
export const RAD_NODIG = 3
/** 🌅 Eerste lift: de app open tussen deze tijden (lokale tijd) op een skidag */
export const EERSTE_LIFT_VAN = '05:00'
export const EERSTE_LIFT_TOT = '09:00'
/** 🦉 Nachtuil: de app open tussen deze tijden (tijdens de reis) */
export const NACHTUIL_VAN = '02:00'
export const NACHTUIL_TOT = '05:00'
/** 🥶 IJskonijn: zo koud (of kouder) op de berg volgens het weerbericht */
export const IJSKONIJN_GRADEN = -10
/** ⛰️ Bergbeklimmer: een GPS-positie die onnauwkeuriger is dan dit telt niet */
export const BERG_NAUWKEURIGHEID_M = 500
/** 📆 Aftellen: op zoveel verschillende dagen vóór vertrek de app geopend */
export const AFTELLEN_NODIG = 30
/** 🧳 Overvoorbereid: zoveel dagen vóór vertrek (of eerder) helemaal ingepakt */
export const OVERVOORBEREID_DAGEN = 30
/** 😱 Paniekpakker: pas in de laatste zoveel uur vóór vertrek helemaal ingepakt */
export const PANIEK_UUR = 24
/** 🏅 Badgejager: zoveel badges */
export const BADGEJAGER_NODIG = 15
/** 🚌 Nachtbus: de bus is er de ochtend na vertrek om deze tijd */
export const NACHTBUS_AANKOMST = '09:00'
/** 📅 Trouwe fan: de app open op elke dag van de reis (vertrekdag t/m thuiskomst) */
export const TROUWE_FAN_NODIG = 10
/** 🦅 Comeback: na een bak bij de bank weer boven zoveel fiches (waar je mee begon) */
export const COMEBACK_FICHES = 1000
/** 🐧 Poolreiziger: zo koud (of kouder) op de berg */
export const POOL_GRADEN = -15
/** 🌫️ Whiteout: zicht op de berg minder dan dit (meters), of mist volgens de weercode */
export const WHITEOUT_ZICHT_M = 200
/** 🔍 Speurneus: zo vaak achter elkaar tikken (met hooguit 1,5 seconde ertussen) */
export const SPEURNEUS_TIKKEN = 7
export const SPEURNEUS_PAUZE_MS = 1500
/** 🌟 Groupie: zo vaak achter elkaar op de pasfoto van dit VakanCie-lid tikken */
export const GROUPIE_NAAM = 'Selma'
export const GROUPIE_TIKKEN = 10
/** 🧹 Sneeuwschuiver en 🦎 Kameleon: zo vaak snel achter elkaar wisselen (hooguit 2 s ertussen) */
export const WISSELS_NODIG = 6
export const WISSEL_PAUZE_MS = 2000
/** ⏳ Ongeduldig: zo vaak snel op de klok van het aftellen op Home tikken */
export const ONGEDULDIG_TIKKEN = 10

export type BadgeId =
  | 'open-boek'
  | 'bijnaam'
  | 'vaste-gast'
  | 'wekker'
  | 'ingepakt'
  | 'vroege-vogel'
  | 'overvoorbereid'
  | 'aftellen'
  | 'socialite'
  | 'startklaar'
  | 'challenge-jager'
  | 'dag-uitgespeeld'
  | 'bingo'
  | 'schuin'
  | 'volle-kaart'
  | 'stem-van-de-dag'
  | 'stemvee'
  | 'waarzegger'
  | 'kingmaker'
  | 'fotograaf'
  | 'high-roller'
  | 'comeback'
  | 'lot'
  | 'nachtbus'
  | 'trouwe-fan'
  | 'bergbeklimmer'
  | 'lift-jojo'
  | 'eerste-lift'
  | 'sneeuwpop'
  | 'whiteout'
  | 'ijskonijn'
  | 'poolreiziger'
  | 'koploper'
  | 'kamerkampioen'
  | 'podiumplek'
  | 'badgejager'
  | 'blut'
  | 'nachtuil'
  | 'paniekpakker'
  | 'magneet'
  | 'middernachtskind'
  | 'speurneus'
  | 'groupie'
  | 'sneeuwschuiver'
  | 'kameleon'
  | 'verdwaald'
  | 'laatbloeier'
  | 'tweeslag'
  | 'ongeduldig'
  | 'draaikont'
  | 'lintjesregen'
  | 'gouden-gondel'
  | 'rode-lantaarn'
  | 'smaakmaker'

/** Alles wat er over iemand bekend is, om de badges uit te rekenen */
export interface Feiten {
  profielVol: boolean
  bijnaam: boolean
  vasteGast: boolean
  wekker: boolean
  ingepakt: boolean
  /** Als eerste van de groep ingepakt (zie vroegsteVogels) */
  vroegeVogel: boolean
  challenges: number
  bingoLijnen: number
  volleKaart: boolean
  stemWinst: number
  /** Op elke stemming gestemd die er tot nu toe was (en er was er minstens één) */
  stemvee: boolean
  /** Zoveel stemmingen gemist (alleen van jezelf bekend) */
  stemmingenGemist: number
  /** Zo vaak gestemd op de winnaar */
  waarzegger: number
  fotos: number
  highRoller: boolean
  /** Fiches in het casino nu (alleen van jezelf bekend) */
  casinoFiches: number
  radGekozen: number
  bergbeklimmer: boolean
  eersteLift: boolean
  ijskonijn: boolean
  totaal: number
  /** Je kamer heeft samen de meeste punten (zie kamerKampioenen) */
  kamerkampioen: boolean
  blut: boolean
  nachtuil: boolean
  /** Badges uit stemmingen met een eigen prijs (Gouden Gondel, Rode Lantaarn, Smaakmaker) */
  prijzen?: string[]

  // Nieuwe badges (december 2026). Optioneel, zodat oudere aanroepen gewoon blijven werken.
  /** Dagen vóór vertrek waarop de app open was (van anderen: de drempel als ze de badge hebben) */
  aftellenDagen?: number
  /** Reisdagen waarop de app open was */
  reisdagenOpen?: number
  /** Profielen van anderen bekeken, en hoeveel anderen er zijn */
  profielenGezien?: number
  groepsgrootte?: number
  socialite?: boolean
  overvoorbereid?: boolean
  paniekpakker?: boolean
  startklaar?: boolean
  /** Meeste challenges op één dagkaart, en hoeveel die kaart er had */
  besteDag?: { gedaan: number; van: number }
  schuin?: boolean
  kingmaker?: boolean
  comeback?: boolean
  magneet?: boolean
  nachtbus?: boolean
  liftJojo?: boolean
  sneeuwpop?: boolean
  whiteout?: boolean
  poolreiziger?: boolean
  podium?: boolean
  middernacht?: boolean
  speurneus?: boolean
  groupie?: boolean
  sneeuwschuiver?: boolean
  kameleon?: boolean
  verdwaald?: boolean
  laatbloeier?: boolean
  /** Precies een 2 op de busbingokaart */
  twee?: boolean
  ongeduldig?: boolean
  draaikont?: boolean
}

/** 🎗️ Lintjesregen: zoveel dagstemmingen gewonnen */
export const LINTJES_NODIG = 3
/** De badges die je met een stemming kunt winnen (veld 'badge' in stemmingen.json) */
export const PRIJS_BADGES = ['gouden-gondel', 'rode-lantaarn', 'smaakmaker'] as const

export const geenFeiten: Feiten = {
  profielVol: false,
  bijnaam: false,
  vasteGast: false,
  wekker: false,
  ingepakt: false,
  vroegeVogel: false,
  challenges: 0,
  bingoLijnen: 0,
  volleKaart: false,
  stemWinst: 0,
  stemvee: false,
  stemmingenGemist: 0,
  waarzegger: 0,
  fotos: 0,
  highRoller: false,
  casinoFiches: 0,
  radGekozen: 0,
  bergbeklimmer: false,
  eersteLift: false,
  ijskonijn: false,
  totaal: 0,
  kamerkampioen: false,
  blut: false,
  nachtuil: false,
}

/** Soort badge: bepaalt de kleur van het stickertje (het icoon staat in components/BadgeIcoon.tsx) */
export type BadgeSoort = 'voorbereiding' | 'spel' | 'eer' | 'berg' | 'raadsel'

/**
 * Wanneer een badge te verdienen is. Alleen voor het tonen (label en indeling); het verdienen
 * zelf kijkt in de regels hieronder naar de tijd.
 *  - altijd: nu al, en dat blijft zo
 *  - voor-vertrek: alleen vóór vertrek (of tot sluitDagenVoor dagen ervoor)
 *  - vlak-voor: vanaf PANIEK_UUR uur vóór vertrek
 *  - oefenen: nu al, maar in de testperiode is het oefenen (wordt bij de start gewist)
 *  - bus: als oefenen, en dicht als de busbingo dichtgaat
 *  - reis: vanaf het vertrek, tot thuiskomst
 *  - berg: op de skidagen
 *  - gala: op het eindgala (reis)
 *  - na-reis: vanaf thuiskomst
 */
export type Venster = 'altijd' | 'voor-vertrek' | 'vlak-voor' | 'oefenen' | 'bus' | 'reis' | 'berg' | 'gala' | 'na-reis'

export interface Voortgang {
  nu: number
  doel: number
  /** Wat er geteld wordt, bijv. "dagen" */
  eenheid: string
}

export interface BadgeDef {
  id: BadgeId
  soort: BadgeSoort
  naam: string
  /** Eén zin met een knipoog: wat de badge zegt over wie hem heeft */
  zin: string
  /** De exacte regel. Bij een raadsel de oplossing: die toont de app niet (alleen de hint) */
  uitleg: string
  /** Raadselbadge: deze hint staat in de app in plaats van de regel */
  hint?: string
  /** Wat je nog moet doen (met je eigen voortgang erbij) */
  nogTeDoen: (f: Feiten) => string
  /** Tellende badges: hoe ver je bent (alleen bij jezelf) */
  voortgang?: (f: Feiten) => Voortgang | null
  venster: Venster
  /** Bij voor-vertrek: zoveel dagen vóór vertrek gaat hij dicht */
  sluitDagenVoor?: number
  /** Gaat naar wie voorop staat */
  wisselt?: boolean
  /** Kan alleen met de server (fotomuur, stemmingen, klassement, meldingen) */
  server?: boolean
  /** Lachbadge (staat achteraan) */
  lach?: boolean
}

const meervoud = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`

/** Badges die je vóór vertrek allemaal moet hebben voor 🏁 Startklaar */
export const STARTKLAAR: BadgeId[] = ['open-boek', 'bijnaam', 'vaste-gast', 'wekker', 'ingepakt', 'aftellen', 'socialite']

/**
 * De volgorde hier is de volgorde op het profiel: eerst de voorbereiding, dan het spel, de
 * stemmingen, de berg en de eer. De lachbadges staan achteraan, de raadsels helemaal achteraan.
 * De prijzen van het eindgala staan na de raadsels (die krijgen maar een paar mensen).
 */
export const BADGES: BadgeDef[] = [
  // ---- Voorbereiding ----
  {
    id: 'open-boek',
    soort: 'voorbereiding',
    naam: 'Open boek',
    zin: 'Foto, skiniveau, karaokenummer: niets meer te verbergen.',
    uitleg: 'Profiel helemaal ingevuld, met foto',
    nogTeDoen: () => 'Vul je profiel helemaal in, met een foto',
    venster: 'altijd',
  },
  {
    id: 'bijnaam',
    soort: 'voorbereiding',
    naam: 'Bijnaam',
    zin: 'Je gewone naam was ook prima, maar dit is beter.',
    uitleg: 'Een bijnaam gekozen',
    nogTeDoen: () => 'Kies een bijnaam in Jouw profiel',
    venster: 'altijd',
  },
  {
    id: 'vaste-gast',
    soort: 'voorbereiding',
    naam: 'Vaste gast',
    zin: 'Tussen je bank-app en je wekker, waar hij hoort.',
    uitleg: 'De app staat op het beginscherm',
    nogTeDoen: () => 'Zet de app op je beginscherm en open hem daar',
    venster: 'altijd',
  },
  {
    id: 'wekker',
    soort: 'voorbereiding',
    naam: 'Wekker',
    zin: 'Je mist niets meer. Ook niet als je dat liever wel had gedaan.',
    uitleg: 'Meldingen van de app staan aan',
    nogTeDoen: () => 'Zet meldingen aan op Home',
    venster: 'altijd',
    server: true,
  },
  {
    id: 'ingepakt',
    soort: 'voorbereiding',
    naam: 'Ingepakt',
    zin: 'Skisokken: check. Tweede paar skisokken: check.',
    uitleg: 'De hele paklijst afgevinkt',
    nogTeDoen: () => 'Vink je hele paklijst af',
    venster: 'altijd',
  },
  {
    id: 'vroege-vogel',
    soort: 'voorbereiding',
    naam: 'Vroege vogel',
    zin: 'Koffer dicht terwijl de rest nog moet beginnen.',
    uitleg: 'Als eerste van de groep de hele paklijst afgevinkt',
    nogTeDoen: () => 'Vink als eerste van de groep je hele paklijst af',
    venster: 'altijd',
    server: true,
  },
  {
    id: 'overvoorbereid',
    soort: 'voorbereiding',
    naam: 'Overvoorbereid',
    zin: 'Je koffer staat al weken in de gang.',
    uitleg: `De hele paklijst afgevinkt, minstens ${OVERVOORBEREID_DAGEN} dagen vóór vertrek`,
    nogTeDoen: () => `Vink je hele paklijst af, uiterlijk ${OVERVOORBEREID_DAGEN} dagen vóór vertrek`,
    venster: 'voor-vertrek',
    sluitDagenVoor: OVERVOORBEREID_DAGEN,
  },
  {
    id: 'aftellen',
    soort: 'voorbereiding',
    naam: 'Aftellen',
    zin: 'Elke dag even kijken hoeveel nachtjes het nog is.',
    uitleg: `De app op ${AFTELLEN_NODIG} verschillende dagen vóór vertrek geopend`,
    nogTeDoen: (f) => `Open de app op ${AFTELLEN_NODIG} verschillende dagen vóór vertrek (nu ${f.aftellenDagen ?? 0})`,
    voortgang: (f) => ({ nu: Math.min(f.aftellenDagen ?? 0, AFTELLEN_NODIG), doel: AFTELLEN_NODIG, eenheid: 'dagen' }),
    venster: 'voor-vertrek',
  },
  {
    id: 'socialite',
    soort: 'voorbereiding',
    naam: 'Socialite',
    zin: 'Je hebt iedereen z’n plaatje bekeken. Ook die zonder foto.',
    uitleg: 'Het profiel van iedereen in de groep bekeken',
    nogTeDoen: (f) =>
      f.groepsgrootte
        ? `Bekijk het profiel van iedereen in de groep (nu ${f.profielenGezien ?? 0} van ${f.groepsgrootte})`
        : 'Bekijk het profiel van iedereen in de groep',
    voortgang: (f) =>
      f.groepsgrootte ? { nu: Math.min(f.profielenGezien ?? 0, f.groepsgrootte), doel: f.groepsgrootte, eenheid: 'profielen' } : null,
    venster: 'altijd',
  },
  {
    id: 'startklaar',
    soort: 'voorbereiding',
    naam: 'Startklaar',
    zin: 'Alles gedaan wat je vóór de reis kon doen. Nu alleen nog wachten.',
    uitleg: 'Vóór vertrek alle zeven badges van de voorbereiding: Open boek, Bijnaam, Vaste gast, Wekker, Ingepakt, Aftellen en Socialite',
    nogTeDoen: () => 'Haal vóór vertrek Open boek, Bijnaam, Vaste gast, Wekker, Ingepakt, Aftellen en Socialite',
    venster: 'voor-vertrek',
  },
  // ---- Spel ----
  {
    id: 'challenge-jager',
    soort: 'spel',
    naam: 'Challenge-jager',
    zin: 'Tien challenges. De VakanCie is trots, je knieën iets minder.',
    uitleg: `${CHALLENGES_NODIG} challenges gedaan`,
    nogTeDoen: (f) => `Doe ${CHALLENGES_NODIG} challenges (nu ${f.challenges})`,
    voortgang: (f) => ({ nu: Math.min(f.challenges, CHALLENGES_NODIG), doel: CHALLENGES_NODIG, eenheid: 'challenges' }),
    venster: 'reis',
  },
  {
    id: 'dag-uitgespeeld',
    soort: 'spel',
    naam: 'Dag uitgespeeld',
    zin: 'Een hele dagkaart vol. Geen gaatje over.',
    uitleg: 'Alle challenges van één dagkaart gehaald',
    nogTeDoen: () => 'Haal alle challenges van één dagkaart',
    voortgang: (f) => (f.besteDag && f.besteDag.van ? { nu: f.besteDag.gedaan, doel: f.besteDag.van, eenheid: 'op je beste dag' } : null),
    venster: 'reis',
  },
  {
    id: 'bingo',
    soort: 'spel',
    naam: 'Bingo!',
    zin: 'Vijf op een rij in de nachtbus. Wakker blijven loont.',
    uitleg: 'Een rij op de busbingo',
    nogTeDoen: () => 'Haal een rij op de busbingo',
    venster: 'bus',
  },
  {
    id: 'schuin',
    soort: 'spel',
    naam: 'Schuin door de sneeuw',
    zin: 'Bingo, maar dan schuin. Dat zijn stijlpunten.',
    uitleg: 'Een bingo via een van de twee diagonalen',
    nogTeDoen: () => 'Haal een schuine rij op de busbingo',
    venster: 'bus',
  },
  {
    id: 'volle-kaart',
    soort: 'spel',
    naam: 'Volle kaart',
    zin: 'Alles gezien in de bus. Echt álles.',
    uitleg: 'De hele busbingokaart vol',
    nogTeDoen: () => 'Maak je busbingokaart helemaal vol',
    venster: 'bus',
  },
  // ---- Stemmen ----
  {
    id: 'stem-van-de-dag',
    soort: 'eer',
    naam: 'Stem van de dag',
    zin: 'De groep heeft gesproken, en het ging over jou.',
    uitleg: 'Een dagelijkse stemming gewonnen',
    nogTeDoen: () => 'Win een dagelijkse stemming',
    venster: 'reis',
    server: true,
  },
  {
    id: 'stemvee',
    soort: 'eer',
    naam: 'Stemvee',
    zin: 'Elke stemming, elke dag. Democratie in skischoenen.',
    uitleg: 'Op elke stemming gestemd',
    nogTeDoen: (f) =>
      f.stemmingenGemist > 0
        ? `Stem op elke stemming (nog ${meervoud(f.stemmingenGemist, 'stemming', 'stemmingen')} gemist)`
        : 'Stem op elke dagelijkse stemming',
    venster: 'reis',
    server: true,
  },
  {
    id: 'waarzegger',
    soort: 'eer',
    naam: 'Waarzegger',
    zin: 'Jij wist al wie er ging winnen. Een beetje eng.',
    uitleg: `Minstens ${WAARZEGGER_NODIG} keer gestemd op wie de stemming won`,
    nogTeDoen: (f) => `Stem ${WAARZEGGER_NODIG} keer op de winnaar van een stemming (nu ${f.waarzegger})`,
    voortgang: (f) => ({ nu: Math.min(f.waarzegger, WAARZEGGER_NODIG), doel: WAARZEGGER_NODIG, eenheid: 'keer goed' }),
    venster: 'reis',
    server: true,
  },
  {
    id: 'kingmaker',
    soort: 'eer',
    naam: 'Kingmaker',
    zin: 'Zonder jouw stem was het anders afgelopen.',
    uitleg: 'Op de winnaar van een stemming gestemd, die won met hooguit één stem verschil',
    nogTeDoen: () => 'Stem op de winnaar van een stemming die nipt wordt beslist',
    venster: 'reis',
    server: true,
  },
  {
    id: 'lintjesregen',
    soort: 'eer',
    naam: 'Lintjesregen',
    zin: 'De lintjes passen niet meer op je jas.',
    uitleg: `${LINTJES_NODIG} dagstemmingen gewonnen`,
    nogTeDoen: (f) => `Win ${LINTJES_NODIG} dagstemmingen (nu ${f.stemWinst})`,
    voortgang: (f) => ({ nu: Math.min(f.stemWinst, LINTJES_NODIG), doel: LINTJES_NODIG, eenheid: 'gewonnen' }),
    venster: 'reis',
    server: true,
  },
  {
    id: 'smaakmaker',
    soort: 'eer',
    naam: 'Smaakmaker',
    zin: 'Jullie appartement kookte, ontving of feestte het best.',
    uitleg: 'Je appartement won een stemming',
    nogTeDoen: () => 'Win met je appartement een stemming (koken, gastvrijheid)',
    venster: 'reis',
    server: true,
  },
  {
    id: 'fotograaf',
    soort: 'eer',
    naam: 'Fotograaf',
    zin: 'Niemand kwam vaker in het clubblad. Achter de camera, dan.',
    uitleg: "De meeste foto’s in het clubblad",
    nogTeDoen: (f) => `Krijg de meeste foto’s in het clubblad, minstens ${FOTOS_NODIG} (nu ${f.fotos})`,
    wisselt: true,
    venster: 'altijd',
    server: true,
  },
  // ---- Casino en rad ----
  {
    id: 'high-roller',
    soort: 'spel',
    naam: 'High roller',
    zin: 'Vijfduizend fiches. Nu stoppen is het moeilijkste.',
    uitleg: `${CASINO_FICHES_NODIG.toLocaleString('nl-NL')} fiches gehaald in het casino`,
    nogTeDoen: (f) =>
      `Kom in het casino op ${CASINO_FICHES_NODIG.toLocaleString('nl-NL')} fiches (nu ${f.casinoFiches.toLocaleString('nl-NL')})`,
    voortgang: (f) => ({ nu: Math.min(f.casinoFiches, CASINO_FICHES_NODIG), doel: CASINO_FICHES_NODIG, eenheid: 'fiches' }),
    venster: 'oefenen',
  },
  {
    id: 'comeback',
    soort: 'spel',
    naam: 'Comeback',
    zin: 'Eerst blut, nu weer in de plus. Het casino moet even zitten.',
    uitleg: `Na een bak bij de bank weer boven de ${COMEBACK_FICHES.toLocaleString('nl-NL')} fiches`,
    nogTeDoen: () => `Kom na een bak bij de bank weer boven de ${COMEBACK_FICHES.toLocaleString('nl-NL')} fiches`,
    venster: 'oefenen',
  },
  {
    id: 'lot',
    soort: 'spel',
    naam: 'Lot uit de loterij',
    zin: 'Het rad heeft een voorkeur, en dat ben jij.',
    uitleg: `${RAD_NODIG} keer door het klos-rad gekozen`,
    nogTeDoen: (f) => `Word ${RAD_NODIG} keer door het klos-rad gekozen (nu ${f.radGekozen})`,
    voortgang: (f) => ({ nu: Math.min(f.radGekozen, RAD_NODIG), doel: RAD_NODIG, eenheid: 'keer gekozen' }),
    venster: 'reis',
    server: true,
  },
  // ---- Onderweg en op de berg ----
  {
    id: 'nachtbus',
    soort: 'berg',
    naam: 'Nachtbus',
    zin: 'Ergens tussen thuis en de Alpen nog even de app open.',
    uitleg: `De app geopend in de nachtbus (vanaf vertrek tot ${NACHTBUS_AANKOMST} de ochtend erna)`,
    nogTeDoen: () => `Open de app in de nachtbus, tussen vertrek en ${NACHTBUS_AANKOMST} de ochtend erna`,
    venster: 'reis',
  },
  {
    id: 'trouwe-fan',
    soort: 'berg',
    naam: 'Trouwe fan',
    zin: 'Elke dag van de reis even binnengekeken.',
    uitleg: `De app geopend op elke dag van de reis (${TROUWE_FAN_NODIG} dagen, vertrekdag en thuiskomst meegeteld)`,
    nogTeDoen: (f) => `Open de app op elke dag van de reis (nu ${f.reisdagenOpen ?? 0} van ${TROUWE_FAN_NODIG})`,
    voortgang: (f) => ({ nu: Math.min(f.reisdagenOpen ?? 0, TROUWE_FAN_NODIG), doel: TROUWE_FAN_NODIG, eenheid: 'dagen' }),
    venster: 'reis',
  },
  {
    id: 'bergbeklimmer',
    soort: 'berg',
    naam: 'Bergbeklimmer',
    zin: 'Boven de 3000 meter, en het bewijs staat op de kaart.',
    uitleg: 'Op de gletsjer geweest (boven 3000 m), met je plek op de pistekaart',
    nogTeDoen: () => 'Zet op de gletsjer je plek aan op de pistekaart',
    venster: 'berg',
  },
  {
    id: 'lift-jojo',
    soort: 'berg',
    naam: 'Lift-jojo',
    zin: 'Beneden, boven, beneden. Op één dag.',
    uitleg: 'Op één skidag zowel in het dorp als op de gletsjer geweest, met je plek op de pistekaart',
    nogTeDoen: () => 'Zet op één skidag in het dorp én op de gletsjer je plek aan op de pistekaart',
    venster: 'berg',
  },
  {
    id: 'eerste-lift',
    soort: 'berg',
    naam: 'Eerste lift',
    zin: 'Je was er eerder dan de pisterupsen weg waren.',
    uitleg: `De app geopend vóór ${EERSTE_LIFT_TOT} op een skidag`,
    nogTeDoen: () => `Open de app op een skidag vóór ${EERSTE_LIFT_TOT}`,
    venster: 'berg',
  },
  {
    id: 'sneeuwpop',
    soort: 'berg',
    naam: 'Sneeuwpop',
    zin: 'Het sneeuwde en jij keek naar je scherm.',
    uitleg: 'De app geopend op een skidag terwijl het sneeuwt in Les Deux Alpes (volgens het weerbericht)',
    nogTeDoen: () => 'Open de app op een skidag terwijl het sneeuwt',
    venster: 'berg',
  },
  {
    id: 'whiteout',
    soort: 'berg',
    naam: 'Whiteout',
    zin: 'Je zag geen hand voor ogen, maar de app wel.',
    uitleg: `De app geopend op een skidag bij mist op de berg of minder dan ${WHITEOUT_ZICHT_M} m zicht (volgens het weerbericht)`,
    nogTeDoen: () => 'Open de app op een skidag als het op de berg mistig is',
    venster: 'berg',
  },
  {
    id: 'ijskonijn',
    soort: 'berg',
    naam: 'IJskonijn',
    zin: 'Min tien op de berg en jij haalde je handschoen uit.',
    uitleg: `De app geopend toen het op de berg ${IJSKONIJN_GRADEN}° of kouder was`,
    nogTeDoen: () => `Open de app als het op de berg ${IJSKONIJN_GRADEN}° of kouder is`,
    venster: 'reis',
  },
  {
    id: 'poolreiziger',
    soort: 'berg',
    naam: 'Poolreiziger',
    zin: 'Min vijftien. Je vingers doen het blijkbaar nog.',
    uitleg: `De app geopend op een skidag toen het op de berg ${POOL_GRADEN}° of kouder was`,
    nogTeDoen: () => `Open de app op een skidag als het op de berg ${POOL_GRADEN}° of kouder is`,
    venster: 'berg',
  },
  // ---- Eer ----
  {
    id: 'koploper',
    soort: 'eer',
    naam: 'Koploper',
    zin: 'Bovenaan het klassement. Niet achterom kijken.',
    uitleg: 'Nu de nummer 1 van het klassement',
    nogTeDoen: () => 'Sta bovenaan in het klassement',
    wisselt: true,
    venster: 'oefenen',
    server: true,
  },
  {
    id: 'kamerkampioen',
    soort: 'eer',
    naam: 'Kamerkampioen',
    zin: 'Jullie kamer verdient een extra fles.',
    uitleg: 'Je kamer heeft samen de meeste punten',
    nogTeDoen: () => 'Zorg dat je kamer samen de meeste punten heeft',
    wisselt: true,
    venster: 'oefenen',
    server: true,
  },
  {
    id: 'podiumplek',
    soort: 'eer',
    naam: 'Podiumplek',
    zin: 'Top drie van de week. Zwaaien naar het publiek.',
    uitleg: 'In de top 3 van het eindklassement (vanaf thuiskomst)',
    nogTeDoen: () => 'Eindig in de top 3 van het klassement',
    venster: 'na-reis',
    server: true,
  },
  {
    id: 'badgejager',
    soort: 'eer',
    naam: 'Badgejager',
    zin: 'Je jas wordt er zwaar van.',
    uitleg: `${BADGEJAGER_NODIG} badges gehaald`,
    nogTeDoen: () => `Haal ${BADGEJAGER_NODIG} badges`,
    voortgang: () => null, // wordt in voortgangVan ingevuld (hangt af van je andere badges)
    venster: 'altijd',
  },
  // ---- Lachbadges ----
  {
    id: 'blut',
    soort: 'spel',
    naam: 'Blut',
    zin: 'Alle fiches op. De bank schenkt bij.',
    uitleg: 'Fiches moeten lenen bij de bank van het casino',
    nogTeDoen: () => 'Speel in het casino al je fiches kwijt (of liever niet)',
    venster: 'oefenen',
    lach: true,
  },
  {
    id: 'nachtuil',
    soort: 'berg',
    naam: 'Nachtuil',
    zin: 'Tussen twee en vijf nog wakker. Slaap lekker, straks.',
    uitleg: `De app geopend tussen ${NACHTUIL_VAN} en ${NACHTUIL_TOT} 's nachts`,
    nogTeDoen: () => `Open de app tussen ${NACHTUIL_VAN} en ${NACHTUIL_TOT} 's nachts (en ga daarna slapen)`,
    venster: 'reis',
    lach: true,
  },
  {
    id: 'paniekpakker',
    soort: 'voorbereiding',
    naam: 'Paniekpakker',
    zin: 'De bus staat bijna klaar en nu pas alles afgevinkt.',
    uitleg: `De paklijst pas in de laatste ${PANIEK_UUR} uur vóór vertrek helemaal afgevinkt`,
    nogTeDoen: () => `Vink je paklijst pas in de laatste ${PANIEK_UUR} uur vóór vertrek af (niet doen)`,
    venster: 'vlak-voor',
    lach: true,
  },
  {
    id: 'magneet',
    soort: 'spel',
    naam: 'Magneet',
    zin: 'Twee dagen achter elkaar gekozen. Het rad kan je niet loslaten.',
    uitleg: 'Twee dagen achter elkaar door het klos-rad gekozen',
    nogTeDoen: () => 'Word twee dagen achter elkaar door het klos-rad gekozen',
    venster: 'reis',
    server: true,
    lach: true,
  },
  // ---- Raadsels ----
  {
    id: 'middernachtskind',
    soort: 'raadsel',
    naam: 'Middernachtskind',
    zin: 'Je was erbij toen de dag wisselde.',
    uitleg: 'De app open tussen 0:00 en 0:01',
    hint: 'Als de dag wisselt van jas.',
    nogTeDoen: () => 'Als de dag wisselt van jas.',
    venster: 'altijd',
  },
  {
    id: 'speurneus',
    soort: 'raadsel',
    naam: 'Speurneus',
    zin: 'Je vond iets wat niemand zocht.',
    uitleg: `${SPEURNEUS_TIKKEN} keer snel achter elkaar op het versienummer in het colofon van De VakanCie getikt`,
    hint: 'Wie blijft kloppen op de kleine lettertjes, wordt binnengelaten.',
    nogTeDoen: () => 'Wie blijft kloppen op de kleine lettertjes, wordt binnengelaten.',
    venster: 'altijd',
  },
  {
    id: 'groupie',
    soort: 'raadsel',
    naam: 'Groupie',
    zin: `${GROUPIE_NAAM} heeft nu officieel een fanclub.`,
    uitleg: `${GROUPIE_TIKKEN} keer snel achter elkaar op de pasfoto van ${GROUPIE_NAAM} getikt, bij De VakanCie`,
    hint: 'Tien keer aankloppen bij wie de reclame maakt.',
    nogTeDoen: () => 'Tien keer aankloppen bij wie de reclame maakt.',
    venster: 'altijd',
  },
  {
    id: 'sneeuwschuiver',
    soort: 'raadsel',
    naam: 'Sneeuwschuiver',
    zin: 'Het weer in de app luistert naar jou. Het echte weer niet.',
    uitleg: `De sneeuw in de app ${WISSELS_NODIG} keer snel achter elkaar aan en uit gezet`,
    hint: 'Laat het sneeuwen. Nee, toch niet. Toch wel.',
    nogTeDoen: () => 'Laat het sneeuwen. Nee, toch niet. Toch wel.',
    venster: 'altijd',
  },
  {
    id: 'kameleon',
    soort: 'raadsel',
    naam: 'Kameleon',
    zin: 'Je kunt niet kiezen, en dat is ook een keuze.',
    uitleg: `${WISSELS_NODIG} keer snel achter elkaar gewisseld tussen licht en donker in Instellingen`,
    hint: 'Dag, nacht, dag, nacht. En nog eens.',
    nogTeDoen: () => 'Dag, nacht, dag, nacht. En nog eens.',
    venster: 'altijd',
  },
  {
    id: 'verdwaald',
    soort: 'raadsel',
    naam: 'Verdwaald',
    zin: 'Een tekening is mooi, maar jij wilde het zeker weten.',
    uitleg: 'Op de pistekaart bij je eigen plek op "Precies op Google Maps" getikt',
    hint: 'De kaart is een tekening. Waar sta je nou écht?',
    nogTeDoen: () => 'De kaart is een tekening. Waar sta je nou écht?',
    venster: 'altijd',
  },
  {
    id: 'ongeduldig',
    soort: 'raadsel',
    naam: 'Ongeduldig',
    zin: 'Sneller ging het er niet van. Wel gezelliger.',
    uitleg: `${ONGEDULDIG_TIKKEN} keer snel achter elkaar op de klok van het aftellen op Home getikt`,
    hint: 'Sneller gaat het niet, al tik je nog zo hard.',
    nogTeDoen: () => 'Sneller gaat het niet, al tik je nog zo hard.',
    venster: 'voor-vertrek',
  },
  {
    id: 'draaikont',
    soort: 'raadsel',
    naam: 'Draaikont',
    zin: 'Jij bekijkt de dingen graag van een andere kant.',
    uitleg: 'De app liggend gebruikt op een telefoon',
    hint: 'Alles ziet er gekanteld anders uit.',
    nogTeDoen: () => 'Alles ziet er gekanteld anders uit.',
    venster: 'altijd',
  },
  {
    id: 'laatbloeier',
    soort: 'raadsel',
    naam: 'Laatbloeier',
    zin: 'Gisteren was nog niet voorbij. Voor jou niet, in elk geval.',
    uitleg: 'Een dagkaart pas de dag erna opengescheurd (vóór de nieuwe kaart om 7:00 opengaat)',
    hint: 'Gisteren is pas voorbij als je hem gezien hebt.',
    nogTeDoen: () => 'Gisteren is pas voorbij als je hem gezien hebt.',
    venster: 'reis',
  },
  {
    id: 'tweeslag',
    soort: 'raadsel',
    naam: 'Tweeslag',
    zin: 'Je hebt de club op de kaart gezet. Letterlijk.',
    uitleg: 'Op de busbingokaart precies de 16 vakjes afgevinkt die samen een 2 vormen, zoals in het logo (en verder niets)',
    hint: 'Zet de club op de kaart.',
    nogTeDoen: () => 'Zet de club op de kaart.',
    venster: 'bus',
  },
  // ---- Prijzen van het eindgala ----
  {
    id: 'gouden-gondel',
    soort: 'eer',
    naam: 'De Gouden Gondel',
    zin: 'De hoogste eer van de week. Niet echt van goud.',
    uitleg: 'Reiziger van de week: de hoofdprijs van het eindgala',
    nogTeDoen: () => 'Win de Gouden Gondel op het eindgala',
    venster: 'gala',
    server: true,
  },
  {
    id: 'rode-lantaarn',
    soort: 'eer',
    naam: 'De Rode Lantaarn',
    zin: 'De meeste pech van de week, en het mooist gedragen.',
    uitleg: 'De meeste pech van de week, en het mooist gedragen',
    nogTeDoen: () => 'Wordt op het eindgala gekozen (met applaus)',
    venster: 'gala',
    server: true,
  },
]

export const badgeDef = (id: BadgeId) => BADGES.find((b) => b.id === id)!

/** Wat de app als regel toont: bij een raadsel de hint, anders de exacte regel */
export const regelVan = (d: BadgeDef) => d.hint ?? d.uitleg

export interface Badge {
  id: BadgeId
  /** Aantal keer (bij Stem van de dag en Waarzegger) */
  aantal?: number
}

/** Feiten → badges, in de volgorde van BADGES. leiders: de hoogste stand van iedereen (voor de badges die wisselen). */
export function badgesUit(f: Feiten, leiders: { fotos: number; totaal: number }): Badge[] {
  const heeft: Partial<Record<BadgeId, Badge>> = {}
  const geef = (id: BadgeId, aantal?: number) => (heeft[id] = aantal === undefined ? { id } : { id, aantal })
  if (f.profielVol) geef('open-boek')
  if (f.bijnaam) geef('bijnaam')
  if (f.vasteGast) geef('vaste-gast')
  if (f.wekker) geef('wekker')
  if (f.ingepakt) geef('ingepakt')
  if (f.vroegeVogel) geef('vroege-vogel')
  if (f.overvoorbereid) geef('overvoorbereid')
  if ((f.aftellenDagen ?? 0) >= AFTELLEN_NODIG) geef('aftellen')
  if (f.socialite) geef('socialite')
  if (f.startklaar) geef('startklaar')
  if (f.challenges >= CHALLENGES_NODIG) geef('challenge-jager')
  if (f.besteDag && f.besteDag.van > 0 && f.besteDag.gedaan >= f.besteDag.van) geef('dag-uitgespeeld')
  if (f.bingoLijnen > 0) geef('bingo')
  if (f.schuin) geef('schuin')
  if (f.volleKaart) geef('volle-kaart')
  if (f.stemWinst > 0) geef('stem-van-de-dag', f.stemWinst)
  if (f.stemvee) geef('stemvee')
  if (f.waarzegger >= WAARZEGGER_NODIG) geef('waarzegger', f.waarzegger)
  if (f.kingmaker) geef('kingmaker')
  if (f.stemWinst >= LINTJES_NODIG) geef('lintjesregen', f.stemWinst)
  for (const id of PRIJS_BADGES) if (f.prijzen?.includes(id)) geef(id)
  if (f.fotos >= FOTOS_NODIG && f.fotos === leiders.fotos) geef('fotograaf')
  if (f.highRoller) geef('high-roller')
  if (f.comeback) geef('comeback')
  if (f.radGekozen >= RAD_NODIG) geef('lot')
  if (f.nachtbus) geef('nachtbus')
  if ((f.reisdagenOpen ?? 0) >= TROUWE_FAN_NODIG) geef('trouwe-fan')
  if (f.bergbeklimmer) geef('bergbeklimmer')
  if (f.liftJojo) geef('lift-jojo')
  if (f.eersteLift) geef('eerste-lift')
  if (f.sneeuwpop) geef('sneeuwpop')
  if (f.whiteout) geef('whiteout')
  if (f.ijskonijn) geef('ijskonijn')
  if (f.poolreiziger) geef('poolreiziger')
  if (f.totaal > 0 && f.totaal === leiders.totaal) geef('koploper')
  if (f.kamerkampioen) geef('kamerkampioen')
  if (f.podium) geef('podiumplek')
  if (f.blut) geef('blut')
  if (f.nachtuil) geef('nachtuil')
  if (f.paniekpakker) geef('paniekpakker')
  if (f.magneet) geef('magneet')
  if (f.middernacht) geef('middernachtskind')
  if (f.speurneus) geef('speurneus')
  if (f.groupie) geef('groupie')
  if (f.sneeuwschuiver) geef('sneeuwschuiver')
  if (f.kameleon) geef('kameleon')
  if (f.verdwaald) geef('verdwaald')
  if (f.ongeduldig) geef('ongeduldig')
  if (f.draaikont) geef('draaikont')
  if (f.laatbloeier) geef('laatbloeier')
  if (f.twee) geef('tweeslag')
  // 🏅 Badgejager telt de rest (zichzelf niet)
  if (Object.keys(heeft).length >= BADGEJAGER_NODIG) geef('badgejager')
  return BADGES.flatMap((d) => (heeft[d.id] ? [heeft[d.id]!] : []))
}

/** Voortgang bij een tellende badge (alleen voor jezelf tonen). badges: wat je nu hebt. */
export function voortgangVan(d: BadgeDef, f: Feiten, badges: Badge[]): Voortgang | null {
  if (d.id === 'badgejager') {
    const n = badges.filter((b) => b.id !== 'badgejager').length
    return { nu: Math.min(n, BADGEJAGER_NODIG), doel: BADGEJAGER_NODIG, eenheid: 'badges' }
  }
  if (d.id === 'startklaar') {
    const n = STARTKLAAR.filter((id) => badges.some((b) => b.id === id)).length
    return { nu: n, doel: STARTKLAAR.length, eenheid: 'badges' }
  }
  return d.voortgang?.(f) ?? null
}

/** 🏁 Startklaar: vóór vertrek alle badges van STARTKLAAR */
export const isStartklaar = (ids: readonly string[], moment: number, vertrek: number) =>
  moment < vertrek && STARTKLAAR.every((id) => ids.includes(id))

// ---------- Badges die alleen de telefoon ziet ----------
// Die gaan als { badge: aantal } mee naar de server (voortgang.badges), zodat anderen ze ook zien.

/**
 * Eigenaar van de telefoon: alleen die krijgt de badges die de telefoon zelf ziet (beginscherm,
 * meldingen, vroeg/laat open, op de gletsjer, ijskoud) en die uit de stemmen van dit apparaat.
 * Dat is de eerste naam die op de telefoon gekozen is. Kiest iemand een andere naam, dan wordt die
 * pas eigenaar als die naam een dag lang gekozen blijft (even wisselen om te kijken telt niet).
 */
export interface Eigenaar {
  naam: string
  kandidaat?: { naam: string; sinds: number }
}

export const EIGENAAR_NA_MS = 24 * 60 * 60 * 1000

const zelfdeNaam = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function volgendeEigenaar(e: Eigenaar | null, naam: string | null, nu: number): Eigenaar | null {
  if (!naam) return e
  if (!e) return { naam }
  if (zelfdeNaam(e.naam, naam)) return e.kandidaat ? { naam: e.naam } : e
  if (e.kandidaat && zelfdeNaam(e.kandidaat.naam, naam)) return nu - e.kandidaat.sinds >= EIGENAAR_NA_MS ? { naam } : e
  return { naam: e.naam, kandidaat: { naam, sinds: nu } }
}

export const isEigenaar = (e: Eigenaar | null, naam: string | null) => !!e && !!naam && zelfdeNaam(e.naam, naam)

export type TelefoonBadges = Partial<Record<BadgeId, number>>

/**
 * Badges die alleen de telefoon van iemand zelf kan zien, met het veld in Feiten (aan/uit).
 * Alles hier gaat als { badge: 1 } mee naar de server; Waarzegger met het aantal.
 */
const TELEFOON_VLAGGEN = [
  ['vaste-gast', 'vasteGast'],
  ['wekker', 'wekker'],
  ['high-roller', 'highRoller'],
  ['blut', 'blut'],
  ['stemvee', 'stemvee'],
  ['bergbeklimmer', 'bergbeklimmer'],
  ['eerste-lift', 'eersteLift'],
  ['ijskonijn', 'ijskonijn'],
  ['nachtuil', 'nachtuil'],
  ['socialite', 'socialite'],
  ['startklaar', 'startklaar'],
  ['schuin', 'schuin'],
  ['kingmaker', 'kingmaker'],
  ['comeback', 'comeback'],
  ['nachtbus', 'nachtbus'],
  ['lift-jojo', 'liftJojo'],
  ['sneeuwpop', 'sneeuwpop'],
  ['whiteout', 'whiteout'],
  ['poolreiziger', 'poolreiziger'],
  ['middernachtskind', 'middernacht'],
  ['speurneus', 'speurneus'],
  ['groupie', 'groupie'],
  ['sneeuwschuiver', 'sneeuwschuiver'],
  ['kameleon', 'kameleon'],
  ['verdwaald', 'verdwaald'],
  ['laatbloeier', 'laatbloeier'],
  ['tweeslag', 'twee'],
  ['ongeduldig', 'ongeduldig'],
  ['draaikont', 'draaikont'],
] as const satisfies readonly (readonly [BadgeId, keyof Feiten])[]

/** Wat deze telefoon over zichzelf naar de server stuurt */
export function telefoonUitFeiten(f: Feiten): TelefoonBadges {
  const uit: TelefoonBadges = {}
  for (const [id, veld] of TELEFOON_VLAGGEN) if (f[veld]) uit[id] = 1
  if (f.waarzegger > 0) uit.waarzegger = f.waarzegger
  // Tellende badges: alleen als ze gehaald zijn (de dagen zelf blijven op de telefoon)
  if ((f.aftellenDagen ?? 0) >= AFTELLEN_NODIG) uit.aftellen = 1
  if ((f.reisdagenOpen ?? 0) >= TROUWE_FAN_NODIG) uit['trouwe-fan'] = 1
  return uit
}

type Vlag = (typeof TELEFOON_VLAGGEN)[number][1]

export type TelefoonFeiten = Pick<Feiten, Vlag | 'waarzegger' | 'aftellenDagen' | 'reisdagenOpen'>

/** Wat de server van een ander weet → de feiten die daarbij horen */
export function feitenUitTelefoon(t: TelefoonBadges | null | undefined): TelefoonFeiten {
  const getal = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)
  const uit = {
    waarzegger: getal(t?.waarzegger),
    aftellenDagen: getal(t?.aftellen) > 0 ? AFTELLEN_NODIG : 0,
    reisdagenOpen: getal(t?.['trouwe-fan']) > 0 ? TROUWE_FAN_NODIG : 0,
  } as TelefoonFeiten
  for (const [id, veld] of TELEFOON_VLAGGEN) (uit as Record<string, unknown>)[veld] = getal(t?.[id]) > 0
  return uit
}

// ---------- Tijdens de reis ----------

/** Momenten van de reis in ms (uit config, omgerekend in badgesTelefoon.ts) */
export interface Reis {
  vertrek: number
  thuiskomst: number
  /** Begin van het echte spel; daarvoor is het testperiode (als die aan staat) */
  spelBegint: number
  testperiode: boolean
  tijdzone: string
  /** Busbingo dicht (alleen voor het tonen van het venster) */
  bingoDicht?: number
}

const formaten = new Map<string, Intl.DateTimeFormat>()

/** Datum ('JJJJ-MM-DD') en minuten na middernacht in een tijdzone */
export function klok(moment: number, tijdzone: string): { datum: string; minuten: number } {
  let f = formaten.get(tijdzone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tijdzone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
    formaten.set(tijdzone, f)
  }
  const p: Record<string, string> = {}
  for (const x of f.formatToParts(new Date(moment))) p[x.type] = x.value
  const uur = Number(p.hour) % 24
  return { datum: `${p.year}-${p.month}-${p.day}`, minuten: uur * 60 + Number(p.minute) }
}

const minutenVan = (uumm: string) => {
  const [u, m] = uumm.split(':').map(Number)
  return u * 60 + m
}

/** Tussen vertrek en thuiskomst, en niet in de testperiode */
export const opReis = (moment: number, r: Reis) =>
  moment >= r.vertrek && moment < r.thuiskomst && !(r.testperiode && moment < r.spelBegint)

/** Een skidag: na de dag van vertrek (nachtbus) en vóór de dag van thuiskomst */
export function isSkidag(datum: string, r: Reis) {
  return datum > klok(r.vertrek, r.tijdzone).datum && datum < klok(r.thuiskomst, r.tijdzone).datum
}

export function isEersteLift(moment: number, r: Reis) {
  if (!opReis(moment, r)) return false
  const { datum, minuten } = klok(moment, r.tijdzone)
  return isSkidag(datum, r) && minuten >= minutenVan(EERSTE_LIFT_VAN) && minuten < minutenVan(EERSTE_LIFT_TOT)
}

export function isNachtuil(moment: number, r: Reis) {
  if (!opReis(moment, r)) return false
  const { minuten } = klok(moment, r.tijdzone)
  return minuten >= minutenVan(NACHTUIL_VAN) && minuten < minutenVan(NACHTUIL_TOT)
}

/**
 * 🥶 IJskonijn: de temperatuur van dit uur in het weerbericht van de berg. uren: zoals in
 * weer.ts ('JJJJ-MM-DDTUU:MM' in de tijdzone van het weerbericht).
 */
export function kouAanBerg(uren: { tijd: string; temp: number }[], moment: number, tijdzone: string, grens = IJSKONIJN_GRADEN) {
  const { datum, minuten } = klok(moment, tijdzone)
  const uur = `${datum}T${String(Math.floor(minuten / 60)).padStart(2, '0')}:00`
  const nu = uren.find((u) => u.tijd === uur)
  return !!nu && typeof nu.temp === 'number' && nu.temp <= grens
}

/** Een cirkel op de kaart */
export interface Gebied {
  lat: number
  lon: number
  straalMeter: number
}

/** Ligt dit punt in het gebied? (Vlakke benadering; prima voor een paar kilometer) */
export function inGebied(lat: number, lon: number, g: Gebied) {
  const m = 111_320
  const dy = (lat - g.lat) * m
  const dx = (lon - g.lon) * m * Math.cos((g.lat * Math.PI) / 180)
  return Math.hypot(dx, dy) <= g.straalMeter
}

// ---------- Kamers ----------

/**
 * 🛌 Kamerkampioen: de kamer(s) met samen de meeste punten (bij gelijke stand allemaal).
 * totaalVan: de punten van iemand in het klassement (gewone naam).
 */
export function kamerKampioenen(kamers: { nummer: string; bewoners: string[] }[], totaalVan: (naam: string) => number): Set<string> {
  const stand = kamers
    .filter((k) => k.bewoners.some(Boolean))
    .map((k) => ({ nummer: k.nummer, punten: k.bewoners.filter(Boolean).reduce((s, n) => s + totaalVan(n), 0) }))
  const max = Math.max(0, ...stand.map((k) => k.punten))
  return new Set(max > 0 ? stand.filter((k) => k.punten === max).map((k) => k.nummer) : [])
}

// ---------- Stemmingen ----------

export const isTestStemmingId = (id: string) => id.startsWith('test-')

/** Winnaar(s) van een uitslag (meeste stemmen eerst): iedereen met het hoogste aantal */
export function winnaarsVan(uitslag: { kandidaat: string; stemmen: number }[] | undefined): string[] {
  if (!uitslag?.length) return []
  const max = Math.max(...uitslag.map((u) => u.stemmen))
  return max > 0 ? uitslag.filter((u) => u.stemmen === max).map((u) => u.kandidaat) : []
}

/**
 * 🗳️ Stemvee, 🔮 Waarzegger en 👑 Kingmaker uit je eigen stemmen. Alleen echte stemmingen (geen teststemmingen)
 * die al gesloten zijn tellen. mijn: op wie jij stemde, per stemming.
 */
export function eigenStemmen(
  stemmingen: { id: string; sluit: number }[],
  mijn: Record<string, string>,
  uitslagen: Record<string, { kandidaat: string; stemmen: number }[]>,
  moment: number,
): { geweest: number; gemist: number; stemvee: boolean; waarzegger: number; kingmaker: number } {
  const geweest = stemmingen.filter((s) => !isTestStemmingId(s.id) && s.sluit <= moment)
  const gemist = geweest.filter((s) => !mijn[s.id]).length
  const sleutel = (n: string) => n.trim().toLowerCase()
  const waarzegger = geweest.filter((s) => {
    const keus = mijn[s.id]
    return !!keus && winnaarsVan(uitslagen[s.id]).some((w) => sleutel(w) === sleutel(keus))
  }).length
  // 👑 Kingmaker: jouw keus won, met hooguit één stem meer dan de beste van de rest
  const kingmaker = geweest.filter((s) => {
    const keus = mijn[s.id]
    const uitslag = uitslagen[s.id]
    if (!keus || !uitslag?.length) return false
    const van = (u: { kandidaat: string }) => sleutel(u.kandidaat) === sleutel(keus)
    const eigen = uitslag.find(van)?.stemmen ?? 0
    const rest = Math.max(0, ...uitslag.filter((u) => !van(u)).map((u) => u.stemmen))
    return eigen > 0 && eigen >= rest && eigen - rest <= 1
  }).length
  return { geweest: geweest.length, gemist, stemvee: geweest.length > 0 && gemist === 0, waarzegger, kingmaker }
}

// ---------- Paklijst ----------

/**
 * Wat de telefoon voor 🎒 Ingepakt en 🐦 Vroege vogel naar de server stuurt. Altijd allebei, ook
 * als je (nog) niet ingepakt hebt: de rij op de server hoort bij het apparaat, en na het wisselen
 * van naam mag de stand van de vorige naam er niet blijven staan. Nooit een moment in de toekomst.
 */
export function paklijstVoorServer(ingepakt: boolean, op: number | null, nu: number): { ingepakt: boolean; ingepakt_op: string | null } {
  return {
    ingepakt,
    ingepakt_op: ingepakt && typeof op === 'number' && Number.isFinite(op) ? new Date(Math.min(op, nu)).toISOString() : null,
  }
}

/**
 * 🐦 Vroege vogel: wie als eerste helemaal ingepakt had (ingepakt_op). Bij precies hetzelfde
 * moment allebei. Geeft de sleutels (naam in kleine letters) terug.
 */
export function vroegsteVogels(lijst: { naam: string; op: number | null | undefined }[]): Set<string> {
  const met = lijst.filter((x): x is { naam: string; op: number } => typeof x.op === 'number' && Number.isFinite(x.op))
  if (!met.length) return new Set()
  const eerste = Math.min(...met.map((x) => x.op))
  return new Set(met.filter((x) => x.op === eerste).map((x) => x.naam.trim().toLowerCase()))
}

// ---------- Klos-rad ----------

/** Hoe vaak iedereen door het klos-rad gekozen is (sleutel: naam in kleine letters), zonder de testperiode */
export function radTelling(uitslagen: { naam: string; gedraaid: number }[], vanaf: number): Map<string, number> {
  const uit = new Map<string, number>()
  for (const u of uitslagen) {
    if (!(u.gedraaid >= vanaf)) continue
    const s = u.naam.trim().toLowerCase()
    uit.set(s, (uit.get(s) ?? 0) + 1)
  }
  return uit
}

/** 🧲 Magneet: de dagen ('JJJJ-MM-DD') waarop iemand gekozen is → twee dagen achter elkaar? */
export function isMagneet(dagen: Iterable<string>): boolean {
  const lijst = [...new Set(dagen)].sort()
  for (let i = 1; i < lijst.length; i++) if (dagVerschil(lijst[i - 1], lijst[i]) === 1) return true
  return false
}

/** Dagen per naam (kleine letters) waarop iemand door het rad gekozen is, zonder de testperiode */
export function radDagen(uitslagen: { naam: string; gedraaid: number }[], vanaf: number, tijdzone: string): Map<string, string[]> {
  const uit = new Map<string, Set<string>>()
  for (const u of uitslagen) {
    if (!(u.gedraaid >= vanaf)) continue
    const s = u.naam.trim().toLowerCase()
    if (!uit.has(s)) uit.set(s, new Set())
    uit.get(s)!.add(klok(u.gedraaid, tijdzone).datum)
  }
  return new Map([...uit].map(([n, d]) => [n, [...d].sort()]))
}

// ---------- Kalender ----------

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']

/** Aantal dagen tussen twee datums 'JJJJ-MM-DD' (b − a) */
export function dagVerschil(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5)
}

/** Datum 'JJJJ-MM-DD' + n dagen */
export function plusDagen(datum: string, n: number) {
  return new Date(Date.parse(`${datum}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
}

/** '2027-03-05' → '5 maart' */
export function datumTekst(datum: string) {
  const [, m, d] = datum.split('-').map(Number)
  return `${d} ${MAANDEN[m - 1]}`
}

/** Moment → '5 maart, 19:30' (in de tijdzone van de reis) */
export function momentTekst(moment: number, tijdzone: string, metTijd = false) {
  const { datum, minuten } = klok(moment, tijdzone)
  const tijd = `${Math.floor(minuten / 60)}:${String(minuten % 60).padStart(2, '0')}`
  return metTijd ? `${datumTekst(datum)}, ${tijd}` : datumTekst(datum)
}

// ---------- Vensters (alleen voor het tonen) ----------

export type VensterStand = 'straks' | 'open' | 'voorbij'

/** Begin en einde (ms) van het venster van een badge; null = geen grens */
function vensterGrenzen(d: BadgeDef, r: Reis): { van: number | null; tot: number | null } {
  const begin = Math.max(r.vertrek, r.testperiode ? r.spelBegint : 0)
  const eersteSkidag = middernacht(plusDagen(klok(r.vertrek, r.tijdzone).datum, 1), r)
  const laatsteSkidagEinde = middernacht(klok(r.thuiskomst, r.tijdzone).datum, r)
  switch (d.venster) {
    case 'altijd':
    case 'oefenen':
      return { van: null, tot: null }
    case 'bus':
      return { van: null, tot: r.bingoDicht ?? null }
    case 'voor-vertrek':
      return { van: null, tot: r.vertrek - (d.sluitDagenVoor ?? 0) * 864e5 }
    case 'vlak-voor':
      return { van: r.vertrek - PANIEK_UUR * 36e5, tot: r.thuiskomst }
    case 'reis':
    case 'gala':
      return { van: begin, tot: r.thuiskomst }
    case 'berg':
      return { van: eersteSkidag, tot: laatsteSkidagEinde }
    case 'na-reis':
      return { van: r.thuiskomst, tot: null }
  }
}

/** Middernacht van een datum in de tijdzone van de reis (ms). Zoekt het uur rond UTC-middernacht. */
function middernacht(datum: string, r: Reis) {
  const utc = Date.parse(`${datum}T00:00:00Z`)
  for (let u = -14; u <= 14; u++) {
    const m = utc - u * 36e5
    const k = klok(m, r.tijdzone)
    if (k.datum === datum && k.minuten === 0) return m
  }
  return utc
}

/** Staat het venster van deze badge nog dicht, open of is het voorbij? */
export function vensterStand(d: BadgeDef, moment: number, r: Reis): VensterStand {
  const { van, tot } = vensterGrenzen(d, r)
  if (van !== null && moment < van) return 'straks'
  if (tot !== null && moment >= tot) return 'voorbij'
  return 'open'
}

/**
 * Korte regel bij een badge die je (nog) niet hebt: vanaf wanneer, tot wanneer, of dat het in de
 * testperiode oefenen is. null als er niets bijzonders te melden is.
 */
export function vensterLabel(d: BadgeDef, moment: number, r: Reis): string | null {
  const stand = vensterStand(d, moment, r)
  const { van, tot } = vensterGrenzen(d, r)
  if (stand === 'voorbij') return 'Niet meer te halen'
  if (stand === 'straks') {
    if (d.venster === 'berg') {
      const a = klok(van!, r.tijdzone).datum
      const b = plusDagen(klok(tot!, r.tijdzone).datum, -1)
      return `Alleen op de berg · ${Number(a.slice(8))} t/m ${datumTekst(b)}`
    }
    if (d.venster === 'gala') return 'Op het eindgala'
    if (d.venster === 'na-reis') return `Na de reis · vanaf ${momentTekst(van!, r.tijdzone)}`
    if (d.venster === 'vlak-voor') return `Te verdienen vanaf ${momentTekst(van!, r.tijdzone, true)}`
    return `Te verdienen vanaf ${momentTekst(van!, r.tijdzone)}`
  }
  // Open
  const oefen = r.testperiode && moment < r.spelBegint
  if (oefen && (d.venster === 'oefenen' || d.venster === 'bus')) return `Nu al te oefenen · telt opnieuw vanaf ${momentTekst(r.spelBegint, r.tijdzone)}`
  if (d.venster === 'voor-vertrek' && tot !== null) return `Te halen tot ${momentTekst(tot, r.tijdzone)}`
  if (d.venster === 'berg') return 'Alleen op de berg'
  return null
}

// ---------- Nieuwe regels (december 2026) ----------

/** 🚌 Nachtbus: na vertrek, tot NACHTBUS_AANKOMST de ochtend erna */
export function isNachtbus(moment: number, r: Reis) {
  if (!opReis(moment, r)) return false
  const vertrekdag = klok(r.vertrek, r.tijdzone).datum
  const { datum, minuten } = klok(moment, r.tijdzone)
  return datum === vertrekdag || (datum === plusDagen(vertrekdag, 1) && minuten < minutenVan(NACHTBUS_AANKOMST))
}

/** 🌙 Middernachtskind: de eerste minuut van de dag */
export const isMiddernacht = (moment: number, tijdzone: string) => klok(moment, tijdzone).minuten === 0

/** Op reis en op een skidag */
export const opSkidag = (moment: number, r: Reis) => opReis(moment, r) && isSkidag(klok(moment, r.tijdzone).datum, r)

/** Het weer van dit uur uit een weerbericht (uren als in weer.ts) */
export function uurNu<T extends { tijd: string }>(uren: T[] | undefined, moment: number, tijdzone: string): T | undefined {
  if (!uren) return undefined
  const { datum, minuten } = klok(moment, tijdzone)
  const uur = `${datum}T${String(Math.floor(minuten / 60)).padStart(2, '0')}:00`
  return uren.find((u) => u.tijd === uur)
}

/** WMO-weercodes: sneeuw(buien) en mist */
export const SNEEUW_CODES = [71, 73, 75, 77, 85, 86]
export const MIST_CODES = [45, 48]

/** ❄️ Sneeuwpop: sneeuwt het nu op een van de plekken? */
export const sneeuwtNu = (uren: ({ tijd: string; code: number } | undefined)[]) => uren.some((u) => !!u && SNEEUW_CODES.includes(u.code))

/** 🌫️ Whiteout: mist of weinig zicht op een van de plekken */
export const mistNu = (uren: ({ tijd: string; code: number; zicht?: number } | undefined)[]) =>
  uren.some((u) => !!u && (MIST_CODES.includes(u.code) || (typeof u.zicht === 'number' && u.zicht < WHITEOUT_ZICHT_M)))

/** 🪀 Lift-jojo: op dezelfde dag in het dorp en op de gletsjer */
export interface JojoLog {
  dorp: string[]
  gletsjer: string[]
}
export const isLiftJojo = (log: JojoLog | null | undefined) => !!log && log.dorp.some((d) => log.gletsjer.includes(d))

/** 📆 Aftellen: verschillende dagen vóór de vertrekdag waarop de app open was */
export function afteldagen(dagen: readonly string[], r: Reis) {
  const vertrekdag = klok(r.vertrek, r.tijdzone).datum
  return new Set(dagen.filter((d) => d < vertrekdag)).size
}

/** 📅 Trouwe fan: dagen van de reis (vertrekdag t/m thuiskomst) waarop de app open was */
export function reisdagenOpen(dagen: readonly string[], r: Reis) {
  const a = klok(r.vertrek, r.tijdzone).datum
  const b = klok(r.thuiskomst, r.tijdzone).datum
  return new Set(dagen.filter((d) => d >= a && d <= b)).size
}

/** 🗓️ Dag uitgespeeld: de dagkaart met de meeste gedane challenges */
export function besteDag(gedaan: readonly string[], dagen: { items: { id: string }[] }[]): { gedaan: number; van: number } {
  const set = new Set(gedaan)
  const per = dagen.filter((d) => d.items.length).map((d) => ({ gedaan: d.items.filter((c) => set.has(c.id)).length, van: d.items.length }))
  // Een volle dag gaat voor; anders de dag met de meeste (bij gelijk: de kaart met de minste challenges)
  const vol = per.find((d) => d.gedaan === d.van)
  if (vol) return vol
  return per.reduce((a, d) => (d.gedaan > a.gedaan || (d.gedaan === a.gedaan && d.van < a.van) ? d : a), per[0] ?? { gedaan: 0, van: 0 })
}

/** 🧳 Overvoorbereid en 😱 Paniekpakker: wanneer de paklijst af was */
export function pakmoment(ingepakt: boolean, op: number | null | undefined, vertrek: number) {
  const bekend = ingepakt && typeof op === 'number' && Number.isFinite(op)
  return {
    overvoorbereid: bekend && op! <= vertrek - OVERVOORBEREID_DAGEN * 864e5,
    paniekpakker: bekend && op! >= vertrek - PANIEK_UUR * 36e5,
  }
}

/** 🦅 Comeback: na lenen weer boven het begin */
export const isComeback = (fiches: number, geleend: number) => geleend > 0 && fiches > COMEBACK_FICHES

/** 🥉 Podiumplek: plek in het klassement (gedeelde plekken: 1, 1, 3) */
export const plekIn = (totaal: number, alle: readonly number[]) => 1 + alle.filter((t) => t > totaal).length
export const isPodium = (totaal: number, alle: readonly number[], moment: number, thuiskomst: number) =>
  moment >= thuiskomst && totaal > 0 && plekIn(totaal, alle) <= 3

/**
 * 🔍 Speurneus: de tikmomenten tot nu toe + een nieuwe tik → de nieuwe reeks. Te lang gewacht:
 * opnieuw beginnen. Klaar als de reeks SPEURNEUS_TIKKEN lang is.
 */
export function tik(reeks: readonly number[], moment: number, pauze = SPEURNEUS_PAUZE_MS): number[] {
  const laatste = reeks[reeks.length - 1]
  return laatste !== undefined && moment - laatste <= pauze ? [...reeks, moment] : [moment]
}

/** 🌸 Laatbloeier: een dagkaart opengescheurd op een latere dag dan de dag van de kaart */
export const isLaatbloeier = (kaartDatum: string, moment: number, tijdzone: string) => klok(moment, tijdzone).datum > kaartDatum

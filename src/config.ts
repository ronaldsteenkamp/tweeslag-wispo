// Vaste gegevens van de reis. Tijden zijn Nederlandse tijd (Europe/Amsterdam),
// genoteerd als 'JJJJ-MM-DDTUU:MM'.
export const config = {
  appNaam: 'Tweeslag Wispo',
  /** Met vaste spaties (zoals overal in de teksten), zodat de naam nooit over twee regels breekt */
  bestemming: 'Les Deux Alpes',
  tijdzone: 'Europe/Amsterdam',

  /** Vertrek van de bus: hierheen telt de aftelklok op het beginscherm */
  vertrek: '2027-03-05T19:30',
  /** Verwachte thuiskomst: daarna toont Home "Welkom thuis" */
  thuiskomst: '2027-03-14T08:00',
  /** Vanaf dit moment is het spel open (en begint het echte spel) */
  spelOpen: '2027-03-05T18:00',
  /**
   * Vanaf dit moment is de stand geheim tot thuiskomst: de verrassing is voor de prijsuitreiking in
   * de terugbus. Klassement, je plek en de top 3 op het clubblad zijn dan afgeplakt; je eigen punten
   * blijven zichtbaar. Beheerders zien de stand wel (voor bonuspunten en correcties).
   */
  klassementDicht: '2027-03-12T00:00',
  /** Busbingo gaat dicht: na aankomst (09:00) met wat speling voor een late bus. Daarna telt de kaart nog wel mee */
  bingoDicht: '2027-03-06T12:00',
  /**
   * true: het spel staat al open vóór spelOpen, als testperiode om uit te proberen (busbingo, stemmen,
   * klassement). Een dagkaart met challenges gaat ook dan pas op zijn eigen dag open; beheerders zien alle dagen.
   * Wat iemand in de testperiode doet, wordt op spelOpen op de telefoon gewist (zie lib/testperiode.ts).
   * false: het spel zit tot spelOpen op slot.
   */
  spelTestperiode: true,
  /**
   * Dagelijkse teststemming in de testperiode. Pas aanzetten als de Edge Function 'meldingen'
   * met het filter op 'test-' live staat, anders krijgt iedereen elke nacht een uitslagmelding.
   */
  testStemmingen: false,
  /**
   * Nieuwe schermkoppen (donkerblauwe kop met bergen op elk scherm, zie components/SchermKop.tsx).
   * 'uit': de oude koppen, alles zoals het was.
   * 'test': alleen wie de app één keer opent met #nieuwekop achter het adres (met #oudekop weer terug).
   * 'aan': iedereen ziet de nieuwe koppen.
   */
  nieuweKoppen: 'aan' as 'uit' | 'test' | 'aan',
  /**
   * Nieuwe prijsuitreiking: podium dat van laag naar hoog onthult, met spanning, foto's en een
   * eindbeeld met het hele klassement (zie components/PodiumShow.tsx).
   * 'uit': de oude prijsuitreiking, alles zoals het was.
   * 'test': alleen wie de app één keer opent met #nieuwpodium achter het adres (met #oudpodium weer terug).
   * 'aan': iedereen ziet de nieuwe prijsuitreiking.
   */
  nieuwePrijsuitreiking: 'aan' as 'uit' | 'test' | 'aan',
  /**
   * Avondceremonie voor de nieuwe prijsuitreiking: het podium 's avonds op de piste, met sneeuwblokken,
   * schijnwerpers, de bergen in nachtkleuren en een feestbui bij nummer 1 (styles/podium-avond.css).
   * Alleen als nieuwePrijsuitreiking aan staat.
   * 'uit': het gewone podium. 'test': alleen na #avondpodium achter het adres (met #gewoonpodium weer terug).
   * 'aan': iedereen.
   */
  avondPrijsuitreiking: 'aan' as 'uit' | 'test' | 'aan',
  /**
   * Namen die beheerder mogen zijn: alles (berichten aan iedereen, stemmingen, punten corrigeren,
   * deelnemers, kamers, bijnamen wissen, foto's op de VakanCie-pagina). Beheerfuncties staan alleen
   * aan als je op deze telefoon bent ingelogd met een e-mailadres uit de tabel beheerders ÉN een van
   * deze namen gekozen hebt.
   */
  beheerNamen: ['Ronald', 'Sten'],
  /**
   * De redactie (de VakanCie): beoordeelt de kiekjes en stukjes aan de redactietafel en zet de
   * jurystempel. Ingelogd met een e-mailadres uit de tabel redactie (of beheerders) ÉN een van deze
   * namen gekozen. Beheerders horen er altijd bij.
   */
  redactieNamen: ['Ronald', 'Sten', 'Iepie Leah', 'Tom', 'Selma', 'Josje'],
  /** Standaardtijd waarop de challenges van een dag opengaan (als 'openOm' ontbreekt in spel.json) */
  challengesOpenOm: '07:00',

  /** Officiële app van Les 2 Alpes (Office du Tourisme des Deux Alpes) */
  les2alpesApp: {
    ios: 'https://apps.apple.com/nl/app/les-2-alpes/id344912914',
    android: 'https://play.google.com/store/apps/details?id=com.lumiplan.montagne.LesDeuxAlpes',
  },

  /**
   * Weerbericht via Open-Meteo (gratis, geen key). De hoogte (elevation) zorgt dat
   * de temperatuur klopt voor die plek. Gecontroleerd met OpenStreetMap en de
   * hoogtekaart van Open-Meteo: dorp ≈ 1663 m, Dôme de Puy Salié ≈ 3408 m.
   * Halverwege: op de helling tussen dorp en gletsjer (rond Toura/Jandri), gerekend op 2600 m.
   * Volgorde: van laag naar hoog (Planning gebruikt locaties[0] = dorp).
   */
  weer: {
    locaties: [
      { id: 'dorp', naam: 'Dorp', latitude: 45.01, longitude: 6.1238, hoogte: 1650 },
      { id: 'midden', naam: 'Halverwege', latitude: 45.0035, longitude: 6.172, hoogte: 2600 },
      { id: 'gletsjer', naam: 'Gletsjer', latitude: 44.9972, longitude: 6.2226, hoogte: 3400 },
    ],
    tijdzone: 'Europe/Paris',
    /** Hooguit zo vaak opnieuw ophalen */
    verversMinuten: 60,
    /** Officieel lawinebulletin (BERA) van Météo-France; Les Deux Alpes valt onder het massief Oisans */
    lawineUrl: 'https://meteofrance.com/meteo-montagne/alpes-du-nord/risques-avalanche',
  },

  /** Badges (de drempels staan in src/lib/badgeregels.ts) */
  badges: {
    /**
     * ⛰️ Bergbeklimmer: de gletsjer van Les 2 Alpes, boven ca. 3000 m, als cirkel op de kaart
     * (GPS-hoogte is te onbetrouwbaar). Het midden ligt tussen Jandri 3200 en Puy Salié 3400.
     */
    gletsjer: { lat: 44.9975, lon: 6.215, straalMeter: 1300 },
    /**
     * 🪀 Lift-jojo: het dorp (ca. 1650 m), als cirkel rond de dalstations van Jandri, Diable en
     * Belle Étoile. Klein genoeg om niet tot ver op de pistes te reiken.
     */
    dorp: { lat: 45.0095, lon: 6.1255, straalMeter: 900 },
  },

  /** Alleen deze namen zien de knop 'Kamerverdeling maken'. Let op: geen echte beveiliging, iedereen kan in de app elke naam kiezen. */
  reisleiding: ['Ronald', 'Sten'] as readonly string[],

  /** Hier plak je een nieuwe kamers.json uit de kamerverdeling (bewerken op GitHub) */
  kamersBewerkenOpGithub: 'https://github.com/ronaldsteenkamp/tweeslag-wispo/edit/main/public/data/kamers.json',
} as const

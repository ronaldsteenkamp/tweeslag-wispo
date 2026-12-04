/*
 * Alle meldingen bovenaan de Paklijst (onder het hoogteprofiel). Hier mag je vrij teksten bijschrijven.
 * De melding wisselt alleen als je iets afvinkt of uitvinkt, niet zomaar (zie lib/paklijstMelding.ts).
 *
 * VOORTGANG is vast: wie evenveel spullen van de standaardlijst heeft ingepakt, ziet dezelfde tekst.
 * Binnen een kleur gaat het op volgorde: het eerste aantal van dat niveau krijgt de eerste tekst, het
 * volgende aantal de tweede, enz. De volgorde hieronder telt dus! Wil je een tekst op een vast moment,
 * zet hem dan op die plek. (Leeg, één ding en de top wisselen per dag, voor iedereen gelijk.)
 * Bij 46 spullen: groen = 2–9, blauw = 10–20, rood = 21–34, zwart = 35–45.
 * Een compleet onderwerp is ook voor iedereen gelijk: per onderwerp één tekst per dag, de volgende dag
 * de volgende uit zijn rijtje. Alleen uitvinken is willekeurig (nooit twee keer achter elkaar dezelfde).
 *
 * Invullen (placeholders):
 *   {n}         aantal ingepakt
 *   {totaal}    aantal op de lijst
 *   {rest}      nog te gaan
 *   {pct}       procent ingepakt (afgerond, zonder %-teken: schrijf zelf '{pct}%')
 *   {nachtjes}  '12 nachtjes' / '1 nachtje' tot de bus (alleen zinnig vóór vertrek)
 *   {categorie} naam van het onderwerp (alleen bij een compleet onderwerp)
 *
 * Een tekst hoeft het getal niet te noemen: de stand zie je aan de skiër en de hoogtemeter in de kop.
 * Houd teksten kort (±12 woorden): op een telefoon passen er twee regels.
 * Liever geen emoji: die tekent elke telefoon anders en ze vloeken met de eigen stempels. Een afgerond onderwerp krijgt vanzelf al een streep in zijn pistekleur.
 * Zet na {rest} geen zelfstandig naamwoord ('nog {rest} dingen'), anders staat er straks 'nog 1 dingen'.
 *
 * Niveaus volgen de pistekleuren, net als de route in de kop:
 *   groen  0–20%   net begonnen, nog in het dal
 *   blauw  20–45%  lekker op weg
 *   rood   45–75%  serieus bezig
 *   zwart  75–99%  bijna op de top
 *   top    100%    alles ingepakt
 * plus aparte teksten voor 0 en precies 1 ding.
 */

export type Niveau = 'leeg' | 'een' | 'groen' | 'blauw' | 'rood' | 'zwart' | 'top'

export const VOORTGANG: Record<Niveau, string[]> = {
  leeg: [
    'Lege tas. Ben je wel ingeschreven?',
    'Nog {nachtjes} tot de bus, en de tas is nog leeg.',
    'Tas staat klaar. Alleen de inhoud nog.',
    'Nog niks erin. Zelfs geen zonnebrand. Spannend.',
    'Je staat nog met je voeten in het zand. Tijd voor sneeuw.',
  ],
  een: [
    'Eén ding erin. Een klein stapje voor jou, een grote stap voor Tweeslag.',
    'De eerste is binnen. Het ijs is gebroken, letterlijk.',
    'Eén erin, de rest volgt. Zo begint elke afdaling.',
    'Eerste punt gescoord. Nog even serveren.',
  ],
  groen: [
    '{n} van {totaal}. Je staat nog bij het kassahokje.',
    'Rustig aan, het is nog een eind naar boven.',
    '{n} ingepakt. De sleeplift is ook nog maar net begonnen.',
    'Skipas gekocht, ski’s nog niet aan. Maar je bent er.',
    'Nog in het dal. Je ruikt de croissants van de bakker al.',
    'Pizza-stand, knieën licht gebogen. Goed bezig, beginner.',
    'Je eerste bochtjes. De skileraar knikt goedkeurend.',
    '{pct}% erin. Op de oefenweide heet dit vooruitgang.',
    'Nog {rest} te gaan. De Jandri Express is pas net vertrokken.',
    'Warming-up gedaan. Net als bij beachvolleybal: eerst losjes.',
    'Je zit nog in het skiverhuurhok schoenen te passen.',
    'Kleine stapjes. Ook La Meije is niet in één dag beklommen.',
    'Nog in Venosc. De gondel naar boven staat al te wachten.',
  ],
  blauw: [
    '{n} van {totaal}. Je zit in de gondel, uitzicht wordt al beter.',
    'Lekker bezig! Nog {rest} en je bent halverwege de berg… ongeveer.',
    'Dit is geen zandtas, maar je doet het prima.',
    'Blauwe piste: geen paniek, wel tempo.',
    '{pct}% ingepakt. Je durft al parallel te skiën.',
    'Op weg naar boven. De stoeltjeslift wiebelt een beetje.',
    'Lekker ritme. Pak, vink, pak, vink. Net een rally.',
    'Je hebt de sleeplift overleefd. Nu wordt het leuk.',
    '{n} erin. De eerste vin chaud is verdiend. Bijna.',
    'Bochtje links, bochtje rechts, item erin. Lekker zo.',
    'Halverwege de gondel. Niet naar beneden kijken, gewoon doorpakken.',
    'Goed op weg. De snowboarders kijken jaloers vanaf de kant.',
    'Nog {rest} te gaan. De sneeuw is hier al een stuk mooier.',
  ],
  rood: [
    '{pct}% ingepakt. Dit is geen oefenpiste meer.',
    'Rode piste: hier valt de skileraar ook wel eens.',
    '{n} van {totaal}. Je benen branden, je tas ook.',
    'Over de helft! Tijd voor een vin chaud-pauze? Nee. Doorpakken.',
    'Lekker steil hier. Knieën gebogen, tas open.',
    'Nog {rest}. Je skiet nu al beter dan je pakt.',
    'Serieus bezig. Dit is set, nu nog de smash.',
    'Ruim over de helft. De tartiflette komt in zicht.',
    '{n} ingepakt. De berghut ziet je al aankomen.',
    'Je zit voorbij Toura. Vanaf hier geen weg terug.',
    'Hijgen mag, stoppen niet. Nog {rest} te gaan.',
    'Je tas zakt al aardig door. Precies goed.',
    'De gletsjer wenkt. De tas nog net niet dicht.',
    'Rode piste, rode wangen. Gewoon doorgaan.',
  ],
  zwart: [
    'Zwarte piste. Niet omkijken, gewoon pakken.',
    '{n} van {totaal}. Alleen de diehards komen hier.',
    'Op de gletsjer. Lucht is dun, tas is dik.',
    'Hier skiën alleen de beste. En nu jij dus ook.',
    'Nog {rest} te gaan. Het uitzicht is nu al geweldig.',
    'Bijna op 3600 meter. Hou je skistokken vast.',
    'Bijna boven, niet nu gaan liggen in de sneeuw.',
    'Nog maar {rest}! De Jandri-gletsjer is in zicht.',
    '{pct}%! De wedstrijdbal: nog even scherp blijven.',
    'Matchpoint in zicht. Nog {rest} en de set is binnen.',
    'De top ligt voor je. Alleen deze bult nog.',
    'Nog heel even. De après-ski weet al dat je komt.',
    'Bijna ingepakt. Dôme Express, laatste halte.',
  ],
  top: [
    '{totaal} van {totaal}! 3600 meter, tas dicht, après-ski open.',
    'Alles erin. Ace! Les Deux Alpes, here we come.',
    'Op de top. Tas dicht, paspoort bovenop. Tot in de bus!',
    'Klaar! Nu alleen nog de bus en tien dagen sneeuw.',
    'Alles ingepakt. Officieel de best voorbereide skiër van Tweeslag.',
    'Set, game, match. Tijd voor een génépi.',
    'Top bereikt. Vlag erop, ritssluiting dicht.',
  ],
}

/** Bij uitvinken: iets gaat terug uit de tas */
export const UITVINKEN = [
  'Eentje terug uit de tas? Afdaling ingezet.',
  'Oeps, {rest} te gaan. Toch twijfels over die derde trui?',
  'Terug naar beneden. Ook goed, de sleeplift wacht.',
  'Eruit gehaald. Uitpakken is ook een sport.',
  'Even een stukje terug. Gebeurt de beste skiër.',
  'Weer {n} van {totaal}. Net een bal in het net, volgende.',
  'Toch niet? Geen probleem, de berg loopt niet weg.',
]

/** Als het laatste open ding van een onderwerp is afgevinkt; {categorie} = naam van het onderwerp */
export const CATEGORIE_ALGEMEEN = [
  '{categorie}: afgevinkt. Volgende piste!',
  '{categorie} zit erin. Daar mag een tartiflette op.',
  '{categorie}: compleet. Stempel erop, door naar de volgende.',
  '{categorie} klaar. Weer een bordje gehaald.',
  '{categorie}: alles erin. Dat ging lekker soepel.',
  'Piste uit! {categorie} is helemaal ingepakt.',
  '{categorie} gedaan. Een kleine vin chaud is verdiend.',
  '{categorie}: punt voor jou. Volgende rally.',
  '{categorie}: compleet. Even uithijgen bij het liftstation.',
  'Ook {categorie} zit erin. Je tas wordt al zwaar.',
  '{categorie}: afgevinkt. De skileraar steekt een duim op.',
]

/**
 * Speciaal per onderwerp, op de exacte naam uit public/data/paklijst.json (plus 'Eigen spullen').
 * Heet een onderwerp later anders, dan valt het terug op CATEGORIE_ALGEMEEN.
 */
export const CATEGORIE_SPECIAAL: Record<string, string[]> = {
  'Papieren en geld': [
    'Papieren en geld compleet. De douane heeft geen kans.',
    'Paspoort, pas en poen: alles erin. De bus mag komen.',
    'Papierwerk klaar. Het saaiste deel van de berg is gehad.',
  ],
  Skikleding: [
    'Skikleding compleet! Je ziet er nu al uit als een skileraar.',
    'Alle laagjes erin. Lasagne, maar dan warm.',
    'Skikleding klaar. De gletsjer mag het proberen.',
  ],
  Bescherming: [
    'Bescherming compleet. Helm, bril, factor 50: kreeft blijft thuis.',
    'Alles voor je hoofd en huid erin. Veilig de berg op.',
    'Bescherming klaar. Geen wasbeerkop dit jaar. Hopelijk.',
  ],
  "Kleding voor 's avonds": [
    'Avondkleding compleet. De après-ski is er klaar voor.',
    'Alles voor de avond erin. Ook die jaren 80-outfit? Mooi.',
    'Uitgaanskleding klaar. Dansen in snowboots mag ook.',
  ],
  Toilettas: [
    'Toilettas compleet. Je kamergenoten zijn je dankbaar.',
    'Toilettas dicht. Tien dagen fondue, maar wel fris.',
    'Toilettas klaar. Slippers voor de douche? Erin.',
  ],
  'Voor de busreis': [
    'Busreis compleet. Nekkussen op, oordopjes in, slapen maar.',
    'Klaar voor de nachtbus. Snacks delen maakt vrienden.',
    'Bustas klaar. Nu nog een plekje achterin claimen.',
  ],
  Handig: [
    'Handige spullen compleet. MacGyver zou trots zijn.',
    'Alles wat handig is erin. Wasknijpers incluis.',
    'Handig: afgevinkt. Jij bent de geregelde van de groep.',
  ],
  'Eigen spullen': [
    'Je eigen lijstje compleet. Zelf bedacht, zelf ingepakt.',
    'Ook je eigen spullen erin. Niks vergeten, knap.',
  ],
}

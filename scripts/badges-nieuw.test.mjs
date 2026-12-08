// Tests voor de nieuwe badges (december 2026) en het tonen los van het verdienen: `npm test`
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AFTELLEN_NODIG,
  BADGES,
  BADGEJAGER_NODIG,
  STARTKLAAR,
  SPEURNEUS_TIKKEN,
  TROUWE_FAN_NODIG,
  afteldagen,
  badgeDef,
  badgesUit,
  besteDag,
  eigenStemmen,
  feitenUitTelefoon,
  geenFeiten,
  isComeback,
  isLaatbloeier,
  isLiftJojo,
  isMagneet,
  isMiddernacht,
  isNachtbus,
  isPodium,
  isStartklaar,
  mistNu,
  opSkidag,
  pakmoment,
  plekIn,
  radDagen,
  regelVan,
  reisdagenOpen,
  sneeuwtNu,
  telefoonUitFeiten,
  tik,
  uurNu,
  vensterLabel,
  vensterStand,
  voortgangVan,
} from '../src/lib/badgeregels.ts'
import { LIJNEN, MIDDEN as VRIJ_VAKJE, TWEE, isTwee } from '../src/lib/bingo.ts'

// In maart en december is het in Amsterdam UTC+1
const ams = (j, m, d, u, min = 0) => Date.UTC(j, m - 1, d, u - 1, min)
const TZ = 'Europe/Amsterdam'

/** Zoals in config.ts: vertrek 5 maart 19:30, thuis 14 maart 08:00, spel open 5 maart 18:00, bingo dicht 6 maart 12:00 */
const REIS = {
  vertrek: ams(2027, 3, 5, 19, 30),
  thuiskomst: ams(2027, 3, 14, 8),
  spelBegint: ams(2027, 3, 5, 18),
  testperiode: true,
  tijdzone: TZ,
  bingoDicht: ams(2027, 3, 6, 12),
}

/** De gesimuleerde datums: vandaag (december), 5 maart (na het spel open, vóór de bus), midden in de reis, na thuiskomst */
const DECEMBER = ams(2026, 12, 9, 12)
const VIJF_MAART = ams(2027, 3, 5, 18, 30)
const MIDDEN = ams(2027, 3, 9, 11)
const NA = ams(2027, 3, 15, 12)

const ids = (f, leiders = { fotos: 0, totaal: 0 }) => badgesUit({ ...geenFeiten, ...f }, leiders).map((b) => b.id)

// ---------- Zichtbaar los van verdienen ----------

test('elke badge heeft altijd een tekst om te tonen, op elk moment', () => {
  for (const moment of [DECEMBER, VIJF_MAART, MIDDEN, NA]) {
    for (const d of BADGES) {
      assert.ok(regelVan(d).length > 5, d.id)
      assert.ok(d.zin.length > 5, d.id)
      const stand = vensterStand(d, moment, REIS)
      assert.ok(['straks', 'open', 'voorbij'].includes(stand), d.id)
      const label = vensterLabel(d, moment, REIS)
      assert.ok(label === null || typeof label === 'string', d.id)
    }
  }
})

test('raadsels tonen de hint, nooit de oplossing', () => {
  for (const d of BADGES.filter((b) => b.soort === 'raadsel')) {
    assert.equal(regelVan(d), d.hint)
    assert.notEqual(regelVan(d), d.uitleg)
    assert.equal(d.nogTeDoen(geenFeiten), d.hint)
  }
})

test('het venster verandert het verdienen niet: badgesUit kijkt niet naar de datum', () => {
  // Een reisbadge die (via de telefoon van iemand anders) al bekend is, blijft gewoon staan
  assert.ok(ids({ nachtbus: true }).includes('nachtbus'))
  assert.ok(ids({ podium: true }).includes('podiumplek'))
  // En een badge die je nog niet hebt, krijg je niet doordat het venster open is
  assert.ok(!ids({}).includes('aftellen'))
})

test('tijdvensters in december: voorbereiding open, reis en berg straks', () => {
  const stand = (id) => vensterStand(badgeDef(id), DECEMBER, REIS)
  assert.equal(stand('open-boek'), 'open')
  assert.equal(stand('aftellen'), 'open')
  assert.equal(stand('overvoorbereid'), 'open')
  assert.equal(stand('bingo'), 'open') // oefenen
  assert.equal(stand('middernachtskind'), 'open')
  assert.equal(stand('challenge-jager'), 'straks')
  assert.equal(stand('nachtbus'), 'straks')
  assert.equal(stand('sneeuwpop'), 'straks')
  assert.equal(stand('paniekpakker'), 'straks')
  assert.equal(stand('podiumplek'), 'straks')
  assert.equal(vensterLabel(badgeDef('nachtbus'), DECEMBER, REIS), 'Te verdienen vanaf 5 maart')
  assert.equal(vensterLabel(badgeDef('sneeuwpop'), DECEMBER, REIS), 'Alleen op de berg · 6 t/m 13 maart')
  assert.equal(vensterLabel(badgeDef('podiumplek'), DECEMBER, REIS), 'Na de reis · vanaf 14 maart')
  assert.equal(vensterLabel(badgeDef('paniekpakker'), DECEMBER, REIS), 'Te verdienen vanaf 4 maart, 19:30')
  assert.equal(vensterLabel(badgeDef('overvoorbereid'), DECEMBER, REIS), 'Te halen tot 3 februari')
  assert.match(vensterLabel(badgeDef('bingo'), DECEMBER, REIS), /^Nu al te oefenen/)
  assert.equal(vensterLabel(badgeDef('open-boek'), DECEMBER, REIS), null)
})

test('tijdvensters op 5 maart (spel open, bus nog niet weg)', () => {
  const stand = (id) => vensterStand(badgeDef(id), VIJF_MAART, REIS)
  assert.equal(stand('overvoorbereid'), 'voorbij')
  assert.equal(stand('aftellen'), 'open') // tot het vertrek om 19:30
  assert.equal(stand('paniekpakker'), 'open')
  assert.equal(stand('nachtbus'), 'straks') // de bus vertrekt om 19:30
  assert.equal(stand('bingo'), 'open')
  assert.equal(vensterLabel(badgeDef('bingo'), VIJF_MAART, REIS), null) // geen oefenen meer
})

test('tijdvensters midden in de reis', () => {
  const stand = (id) => vensterStand(badgeDef(id), MIDDEN, REIS)
  assert.equal(stand('aftellen'), 'voorbij')
  assert.equal(stand('startklaar'), 'voorbij')
  assert.equal(stand('bingo'), 'voorbij') // busbingo dicht
  assert.equal(stand('nachtbus'), 'open')
  assert.equal(stand('sneeuwpop'), 'open')
  assert.equal(stand('podiumplek'), 'straks')
  assert.equal(stand('speurneus'), 'open')
})

test('tijdvensters na thuiskomst', () => {
  const stand = (id) => vensterStand(badgeDef(id), NA, REIS)
  assert.equal(stand('nachtbus'), 'voorbij')
  assert.equal(stand('sneeuwpop'), 'voorbij')
  assert.equal(stand('podiumplek'), 'open')
  assert.equal(stand('open-boek'), 'open')
  assert.equal(vensterLabel(badgeDef('sneeuwpop'), NA, REIS), 'Niet meer te halen')
})

// ---------- Regels ----------

test('Nachtbus: na vertrek tot 09:00 de ochtend erna', () => {
  assert.ok(!isNachtbus(ams(2027, 3, 5, 19), REIS))
  assert.ok(isNachtbus(ams(2027, 3, 5, 21), REIS))
  assert.ok(isNachtbus(ams(2027, 3, 6, 8, 59), REIS))
  assert.ok(!isNachtbus(ams(2027, 3, 6, 9), REIS))
  assert.ok(!isNachtbus(DECEMBER, REIS))
})

test('Middernachtskind: alleen de eerste minuut van de dag', () => {
  assert.ok(isMiddernacht(ams(2026, 12, 10, 0, 0), TZ))
  assert.ok(!isMiddernacht(ams(2026, 12, 10, 0, 1), TZ))
  assert.ok(!isMiddernacht(ams(2026, 12, 9, 23, 59), TZ))
})

test('weerbadges: alleen op een skidag, sneeuw en mist uit de weercode', () => {
  assert.ok(!opSkidag(ams(2027, 3, 5, 21), REIS)) // vertrekdag
  assert.ok(opSkidag(ams(2027, 3, 6, 14), REIS))
  assert.ok(!opSkidag(ams(2027, 3, 14, 7), REIS)) // dag van thuiskomst
  const uren = [{ tijd: '2027-03-09T11:00', code: 73, zicht: 5000 }]
  assert.equal(uurNu(uren, MIDDEN, TZ)?.code, 73)
  assert.equal(uurNu(uren, ams(2027, 3, 9, 12), TZ), undefined) // oud bericht: telt niet
  assert.ok(sneeuwtNu([uurNu(uren, MIDDEN, TZ)]))
  assert.ok(!sneeuwtNu([{ tijd: 'x', code: 3 }, undefined]))
  assert.ok(mistNu([{ tijd: 'x', code: 45 }]))
  assert.ok(mistNu([{ tijd: 'x', code: 3, zicht: 150 }]))
  assert.ok(!mistNu([{ tijd: 'x', code: 3, zicht: 800 }]))
})

test('Lift-jojo: dorp en gletsjer op dezelfde dag', () => {
  assert.ok(!isLiftJojo({ dorp: ['2027-03-07'], gletsjer: ['2027-03-08'] }))
  assert.ok(isLiftJojo({ dorp: ['2027-03-07', '2027-03-08'], gletsjer: ['2027-03-08'] }))
  assert.ok(!isLiftJojo(null))
})

test('Aftellen en Trouwe fan tellen verschillende dagen in hun eigen periode', () => {
  const dagen = ['2026-12-09', '2026-12-09', '2026-12-10', '2027-03-04', '2027-03-05', '2027-03-06', '2027-03-15']
  assert.equal(afteldagen(dagen, REIS), 3)
  assert.equal(reisdagenOpen(dagen, REIS), 2)
  const alleReisdagen = Array.from({ length: 10 }, (_, i) => `2027-03-${String(5 + i).padStart(2, '0')}`)
  assert.equal(reisdagenOpen(alleReisdagen, REIS), TROUWE_FAN_NODIG)
  assert.ok(ids({ reisdagenOpen: TROUWE_FAN_NODIG }).includes('trouwe-fan'))
  assert.ok(!ids({ aftellenDagen: AFTELLEN_NODIG - 1 }).includes('aftellen'))
  assert.ok(ids({ aftellenDagen: AFTELLEN_NODIG }).includes('aftellen'))
})

test('Dag uitgespeeld: een hele dagkaart vol', () => {
  const dagen = [{ items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }, { items: [{ id: 'd' }, { id: 'e' }, { id: 'f' }] }]
  assert.deepEqual(besteDag(['a', 'd', 'e'], dagen), { gedaan: 2, van: 3 })
  assert.deepEqual(besteDag(['a', 'd', 'e', 'f'], dagen), { gedaan: 3, van: 3 })
  assert.deepEqual(besteDag([], []), { gedaan: 0, van: 0 })
  assert.ok(ids({ besteDag: { gedaan: 3, van: 3 } }).includes('dag-uitgespeeld'))
  assert.ok(!ids({ besteDag: { gedaan: 2, van: 3 } }).includes('dag-uitgespeeld'))
  assert.ok(!ids({ besteDag: { gedaan: 0, van: 0 } }).includes('dag-uitgespeeld'))
})

test('Schuin door de sneeuw: de laatste twee bingolijnen zijn de diagonalen', () => {
  assert.deepEqual(LIJNEN.slice(-2), [
    [0, 6, 12, 18, 24],
    [4, 8, 12, 16, 20],
  ])
})

test('Overvoorbereid en Paniekpakker: het moment van inpakken', () => {
  const dag = 864e5
  assert.deepEqual(pakmoment(true, REIS.vertrek - 31 * dag, REIS.vertrek), { overvoorbereid: true, paniekpakker: false })
  assert.deepEqual(pakmoment(true, REIS.vertrek - 10 * dag, REIS.vertrek), { overvoorbereid: false, paniekpakker: false })
  assert.deepEqual(pakmoment(true, REIS.vertrek - 3 * 36e5, REIS.vertrek), { overvoorbereid: false, paniekpakker: true })
  assert.deepEqual(pakmoment(false, REIS.vertrek - 31 * dag, REIS.vertrek), { overvoorbereid: false, paniekpakker: false })
  assert.deepEqual(pakmoment(true, null, REIS.vertrek), { overvoorbereid: false, paniekpakker: false })
})

test('Comeback: pas na een lening en boven de 1000 fiches', () => {
  assert.ok(!isComeback(1500, 0))
  assert.ok(!isComeback(1000, 1))
  assert.ok(isComeback(1001, 2))
})

test('Podiumplek: top 3 (gedeelde plekken) en pas na thuiskomst', () => {
  const alle = [50, 40, 40, 30, 10]
  assert.equal(plekIn(40, alle), 2)
  assert.equal(plekIn(30, alle), 4)
  assert.ok(isPodium(40, alle, NA, REIS.thuiskomst))
  assert.ok(!isPodium(30, alle, NA, REIS.thuiskomst))
  assert.ok(!isPodium(50, alle, MIDDEN, REIS.thuiskomst))
  assert.ok(!isPodium(0, [0, 0], NA, REIS.thuiskomst))
})

test('Magneet: twee dagen achter elkaar door het rad gekozen, zonder de testperiode', () => {
  const u = [
    { naam: 'Anna', gedraaid: ams(2027, 3, 1, 20) }, // testperiode
    { naam: 'Anna', gedraaid: ams(2027, 3, 7, 20) },
    { naam: 'anna ', gedraaid: ams(2027, 3, 8, 21) },
    { naam: 'Bas', gedraaid: ams(2027, 3, 7, 20) },
    { naam: 'Bas', gedraaid: ams(2027, 3, 9, 20) },
  ]
  const d = radDagen(u, REIS.spelBegint, TZ)
  assert.deepEqual(d.get('anna'), ['2027-03-07', '2027-03-08'])
  assert.ok(isMagneet(d.get('anna')))
  assert.ok(!isMagneet(d.get('bas')))
  assert.ok(isMagneet(['2027-02-28', '2027-03-01'])) // over de maandgrens
})

test('Kingmaker: jouw keus won met hooguit één stem verschil', () => {
  const st = [
    { id: 'a', sluit: 1 },
    { id: 'b', sluit: 1 },
  ]
  const uitslagen = {
    a: [
      { kandidaat: 'Anna', stemmen: 5 },
      { kandidaat: 'Bas', stemmen: 4 },
    ],
    b: [
      { kandidaat: 'Cas', stemmen: 6 },
      { kandidaat: 'Daan', stemmen: 2 },
    ],
  }
  assert.equal(eigenStemmen(st, { a: 'anna', b: 'Cas' }, uitslagen, 10).kingmaker, 1)
  assert.equal(eigenStemmen(st, { a: 'Bas', b: 'Cas' }, uitslagen, 10).kingmaker, 0)
})

test('Speurneus: snel achter elkaar tikken, te lang wachten begint opnieuw', () => {
  let r = []
  for (let i = 0; i < SPEURNEUS_TIKKEN; i++) r = tik(r, 1000 + i * 500)
  assert.equal(r.length, SPEURNEUS_TIKKEN)
  assert.deepEqual(tik(r, 1000 + SPEURNEUS_TIKKEN * 500 + 5000), [1000 + SPEURNEUS_TIKKEN * 500 + 5000])
  assert.equal(tik([0], 1900, 2000).length, 2) // eigen pauze
})

test('Laatbloeier: een dagkaart opengescheurd op een latere dag', () => {
  assert.ok(isLaatbloeier('2027-03-08', ams(2027, 3, 9, 6, 30), TZ))
  assert.ok(!isLaatbloeier('2027-03-08', ams(2027, 3, 8, 23, 59), TZ))
})

test('Startklaar: alle zeven vóór vertrek', () => {
  assert.ok(isStartklaar(STARTKLAAR, DECEMBER, REIS.vertrek))
  assert.ok(!isStartklaar(STARTKLAAR.slice(1), DECEMBER, REIS.vertrek))
  assert.ok(!isStartklaar(STARTKLAAR, MIDDEN, REIS.vertrek))
})

test('Badgejager: telt de andere badges', () => {
  const veel = {
    profielVol: true,
    bijnaam: true,
    vasteGast: true,
    wekker: true,
    ingepakt: true,
    socialite: true,
    middernacht: true,
    speurneus: true,
    groupie: true,
    kameleon: true,
    sneeuwschuiver: true,
    verdwaald: true,
    draaikont: true,
    blut: true,
  }
  assert.equal(ids(veel).length, BADGEJAGER_NODIG - 1)
  assert.ok(!ids(veel).includes('badgejager'))
  assert.ok(ids({ ...veel, highRoller: true }).includes('badgejager'))
})

// ---------- Voortgang ----------

test('voortgang bij tellende badges', () => {
  const f = { ...geenFeiten, aftellenDagen: 12, challenges: 3, profielenGezien: 9, groepsgrootte: 40, casinoFiches: 9000 }
  assert.deepEqual(voortgangVan(badgeDef('aftellen'), f, []), { nu: 12, doel: AFTELLEN_NODIG, eenheid: 'dagen' })
  assert.deepEqual(voortgangVan(badgeDef('challenge-jager'), f, []), { nu: 3, doel: 10, eenheid: 'challenges' })
  assert.deepEqual(voortgangVan(badgeDef('socialite'), f, []), { nu: 9, doel: 40, eenheid: 'profielen' })
  // Nooit meer dan het doel
  assert.equal(voortgangVan(badgeDef('high-roller'), f, []).nu, 5000)
  // Zonder groep (kamers nog niet geladen) geen balkje
  assert.equal(voortgangVan(badgeDef('socialite'), geenFeiten, []), null)
  // Badgejager en Startklaar tellen je badges
  const badges = [{ id: 'open-boek' }, { id: 'bijnaam' }, { id: 'blut' }]
  assert.deepEqual(voortgangVan(badgeDef('badgejager'), f, badges), { nu: 3, doel: BADGEJAGER_NODIG, eenheid: 'badges' })
  assert.deepEqual(voortgangVan(badgeDef('startklaar'), f, badges), { nu: 2, doel: STARTKLAAR.length, eenheid: 'badges' })
  // Niet-tellende badges hebben geen voortgang
  assert.equal(voortgangVan(badgeDef('nachtbus'), f, []), null)
})

// ---------- Telefoon ↔ server ----------

test('alle nieuwe telefoonbadges komen bij een ander weer terug', () => {
  const f = {
    ...geenFeiten,
    socialite: true,
    startklaar: true,
    schuin: true,
    kingmaker: true,
    comeback: true,
    nachtbus: true,
    liftJojo: true,
    sneeuwpop: true,
    whiteout: true,
    poolreiziger: true,
    middernacht: true,
    speurneus: true,
    groupie: true,
    sneeuwschuiver: true,
    kameleon: true,
    verdwaald: true,
    ongeduldig: true,
    draaikont: true,
    laatbloeier: true,
    twee: true,
    aftellenDagen: AFTELLEN_NODIG + 4,
    reisdagenOpen: TROUWE_FAN_NODIG,
  }
  const t = telefoonUitFeiten(f)
  const terug = { ...geenFeiten, ...feitenUitTelefoon(JSON.parse(JSON.stringify(t))) }
  assert.deepEqual(ids(terug), ids(f))
  // De dagen zelf gaan niet mee, alleen "gehaald"
  assert.equal(t.aftellen, 1)
  // Past ruim in voortgang.badges (hooguit 2000 bytes, zie migratie 0012)
  assert.ok(JSON.stringify({ ...t, waarzegger: 12, 'vaste-gast': 1, wekker: 1, 'high-roller': 1, blut: 1, stemvee: 1, bergbeklimmer: 1, 'eerste-lift': 1, ijskonijn: 1, nachtuil: 1 }).length < 1000)
})

test('tellende badges die nog niet gehaald zijn gaan niet naar de server', () => {
  const t = telefoonUitFeiten({ ...geenFeiten, aftellenDagen: AFTELLEN_NODIG - 1, reisdagenOpen: 3 })
  assert.deepEqual(t, {})
})

test('Tweeslag: precies een 2 op de busbingokaart, niet per ongeluk', () => {
  assert.equal(TWEE.length, 17) // 16 vakjes en het vrije midden
  assert.ok(TWEE.includes(VRIJ_VAKJE))
  assert.ok(isTwee((i) => TWEE.includes(i)))
  assert.ok(!isTwee(() => true)) // volle kaart telt niet
  assert.ok(!isTwee((i) => TWEE.includes(i) && i !== 0)) // een vakje mist
  assert.ok(!isTwee((i) => TWEE.includes(i) || i === 5)) // een vakje te veel
  assert.ok(ids({ twee: true }).includes('tweeslag'))
})

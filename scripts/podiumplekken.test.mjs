// Tests voor de indeling van het podium (nieuwe prijsuitreiking): `npm test`
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deelIn } from '../src/lib/podiumplekken.ts'

const d = (naam, punten) => ({ sleutel: naam, naam, punten })
const namen = (p) => (p ? p.wie.map((w) => w.naam) : null)

test('gewone stand: 1, 2, 3 op het podium, 4 en 5 eervol (eerst 5)', () => {
  const r = deelIn([d('A', 90), d('B', 80), d('C', 70), d('D', 60), d('E', 50), d('F', 40)])
  assert.deepEqual(r.podium.map(namen), [['A'], ['B'], ['C']])
  assert.deepEqual(r.eervol.map((p) => [p.plek, namen(p)]), [[5, ['E']], [4, ['D']]])
  assert.equal(r.iemand, true)
})

test('gedeelde eerste plek: samen op blok 1, blok 2 blijft leeg', () => {
  const r = deelIn([d('Bo', 50), d('Al', 50), d('Cas', 40)])
  assert.deepEqual(r.podium.map(namen), [['Al', 'Bo'], null, ['Cas']])
  assert.equal(r.podium[0].punten, 50)
})

test('gedeelde derde plek: allebei op blok 3, plek 4 bestaat dan niet', () => {
  const r = deelIn([d('A', 90), d('B', 80), d('C', 70), d('D', 70), d('E', 60)])
  assert.deepEqual(r.podium.map(namen), [['A'], ['B'], ['C', 'D']])
  assert.deepEqual(r.eervol.map((p) => p.plek), [5])
})

test('wie 0 punten heeft, staat nergens; minder dan drie mag', () => {
  const r = deelIn([d('A', 10), d('B', 0), d('C', 0)])
  assert.deepEqual(r.podium.map(namen), [['A'], null, null])
  assert.deepEqual(r.eervol, [])
})

test('nog niemand punten of een lege lijst', () => {
  assert.equal(deelIn([d('A', 0)]).iemand, false)
  const leeg = deelIn([])
  assert.equal(leeg.iemand, false)
  assert.deepEqual(leeg.podium, [null, null, null])
})

test('ongesorteerde invoer geeft dezelfde indeling', () => {
  const r = deelIn([d('C', 70), d('A', 90), d('B', 80)])
  assert.deepEqual(r.podium.map(namen), [['A'], ['B'], ['C']])
})

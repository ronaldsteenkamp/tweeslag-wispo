// Regels voor public/data/stemmingen.json: `npm test`
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const { stemmingen } = JSON.parse(readFileSync(new URL('../public/data/stemmingen.json', import.meta.url), 'utf8'))

/** Skidagen: één stemming per dag. Busreisdagen (vr 5, za 6, za 13, zo 14) en het eindgala (vr 12) mogen meer. */
const SKIDAGEN = ['2027-03-07', '2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11']

test('één stemming per skidag', () => {
  for (const dag of SKIDAGEN) {
    const op = stemmingen.filter((s) => s.datum === dag && !s.gala)
    assert.ok(op.length <= 1, `${dag}: ${op.map((s) => s.vraag).join(', ')}`)
  }
})

test('unieke ids, geen emoji, opties kort genoeg', () => {
  const ids = stemmingen.map((s) => s.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const s of stemmingen) {
    assert.ok(!/\p{Extended_Pictographic}/u.test(s.vraag), `emoji in ${s.id}`)
    for (const o of s.opties ?? []) assert.ok(o.length <= 40, `${s.id}: optie te lang`)
    if (s.soort === 'keuze') assert.ok(s.opties?.length >= 2, `${s.id}: keuze zonder opties`)
  }
})

import { useEffect, useState } from 'react'
import { backendIngesteld, backendStand, supabase, useBackend } from './backend'
import { config } from '../config'
import { heeftBeoordeling, linkVoor, type Foto } from './fotos'
import { testDataAan, testFotos } from './testdata'
import { useTestVersie } from './nu'

/*
 * De foto's voor de terugblik op de ALV (screens/Alv.tsx): alle jurykeuzes, aangevuld met één
 * foto per reisdag (liefst een met onderschrift), samen hooguit MAX, op volgorde van de reis.
 * Elke foto krijgt een link naar de middelgrote versie (1280 px, scherp genoeg voor een beamer).
 */

const MAX = 18

export interface AlvFoto {
  id: string
  url: string
  naam: string
  challenge: string
  onderschrift: string | null
  datum: string
  liggend: boolean
}

const dagVan = (f: Foto) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: config.tijdzone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(f.genomen ?? f.gemaakt))

/** Vast getal per id, zodat dezelfde foto's gekozen blijven (geen toeval bij elke keer openen) */
const vast = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export function kiesFotos(fotos: Foto[]): Foto[] {
  const jury = fotos.filter((f) => f.jury)
  const gekozen = new Map(jury.slice(0, MAX).map((f) => [f.id, f]))
  const perDag = new Map<string, Foto[]>()
  for (const f of fotos) if (!gekozen.has(f.id)) perDag.set(dagVan(f), [...(perDag.get(dagVan(f)) ?? []), f])
  // Ronde voor ronde één foto per dag erbij, tot het vol is
  const dagen = [...perDag.keys()].sort()
  for (let ronde = 0; gekozen.size < MAX && dagen.some((d) => perDag.get(d)!.length > ronde); ronde++) {
    for (const d of dagen) {
      if (gekozen.size >= MAX) break
      const lijst = [...perDag.get(d)!].sort((a, b) => Number(!!b.onderschrift) - Number(!!a.onderschrift) || vast(a.id) - vast(b.id))
      const f = lijst[ronde]
      if (f) gekozen.set(f.id, f)
    }
  }
  return [...gekozen.values()].sort((a, b) => Date.parse(a.genomen ?? a.gemaakt) - Date.parse(b.genomen ?? b.gemaakt))
}

async function haal(): Promise<Foto[]> {
  if (testDataAan()) return testFotos()
  const cb = supabase()
  if (!cb) return []
  const c = await cb
  let q = c.from('fotos').select('id, user_id, naam, kamer, challenge_id, challenge_titel, pad, breedte, hoogte, gemaakt, genomen, jury, onderschrift')
  if (await heeftBeoordeling()) q = q.eq('status', 'goed').eq('zichtbaar', 'iedereen')
  const { data, error } = await q.order('genomen', { ascending: true }).limit(1000)
  if (error) throw error
  return (data ?? []) as Foto[]
}

export function useAlvFotos() {
  const backend = useBackend()
  const [fotos, setFotos] = useState<AlvFoto[] | null>(null)
  const [fout, setFout] = useState(false)
  useTestVersie()
  const test = testDataAan()

  useEffect(() => {
    if (!test && (!backendIngesteld || backendStand().status !== 'verbonden')) return
    let weg = false
    void (async () => {
      try {
        const lijst = kiesFotos(await haal())
        const met = await Promise.all(
          lijst.map(async (f) => {
            const url = test ? f.klein ?? null : await linkVoor(f, 'midden')
            if (!url) return null
            return {
              id: f.id,
              url,
              naam: f.naam,
              challenge: f.challenge_titel,
              onderschrift: f.onderschrift ?? null,
              datum: f.genomen ?? f.gemaakt,
              liggend: (f.breedte ?? 4) >= (f.hoogte ?? 3),
            }
          }),
        )
        if (!weg) setFotos(met.filter((f): f is AlvFoto => !!f))
      } catch {
        if (!weg) setFout(true)
      }
    })()
    return () => {
      weg = true
    }
  }, [backend.status, test])

  return { fotos, fout }
}

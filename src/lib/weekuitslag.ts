import { useMemo } from 'react'
import { useBackend } from './backend'
import { BADGES, useBadges, type BadgeId } from './badges'
import { isTestStemmingId } from './badgeregels'
import { useToonNaam } from './bijnamen'
import { alleDeelnemers, useData } from './data'
import { useOpgeslagen } from './opslag'
import { useKlassement } from './scorebord'
import { useStemmingen, winnaars } from './stemming'
import { useKamerLabel } from '../screens/Fotomuur'

/*
 * De uitslag van de week, voor de prijsuitreiking in de terugbus (screens/Uitreiking.tsx) en de
 * terugblik voor de ALV (screens/Alv.tsx): cijfers, winnaars van de stemmingen, zeldzame badges en
 * de top 3 van spelers en appartementen.
 */

/** Zelfde vorm als badges.stand in lib/badges.ts (alleen wat hier nodig is) */
interface BadgeStand {
  personen: { naam: string; challenges: number; bingoVakjes: number }[]
  fotos: Record<string, number>
  rad: Record<string, number>
}

export interface Plek {
  naam: string
  /** Onder de naam: de punten (bij een appartement ook het nummer) */
  onder: string
}

export interface Cijfer {
  getal: number
  wat: string
}

export interface StemUitslag {
  id: string
  vraag: string
  wie: string
}

export interface Zeldzaam {
  id: BadgeId
  namen: string[]
}

export function useWeekUitslag() {
  const backend = useBackend()
  const aan = backend.status !== 'uit'
  const toon = useToonNaam()
  const kamerLabel = useKamerLabel()
  const { klassement } = useKlassement(aan)
  const { stemmingen, stand: stemstand } = useStemmingen(aan)
  const badges = useBadges(aan)
  const { data: kamers } = useData('kamers')
  const [badgeStand] = useOpgeslagen<BadgeStand | null>('badges.stand', null)

  const personen: Plek[] = (klassement?.personen ?? []).slice(0, 3).map((p) => ({ naam: toon(p.naam), onder: `${p.totaal} punten` }))
  const appartementen: Plek[] = (klassement?.kamers ?? []).slice(0, 3).map((k) => {
    // "103 · Lawine": groot de naam, klein het nummer bij de punten
    const naam = kamerLabel(k.kamer).split(' · ')[1] ?? k.kamer
    return { naam, onder: `${k.kamer} · ${k.totaal} punten` }
  })

  const cijfers: Cijfer[] = useMemo(() => {
    const som = (o: Record<string, number> | undefined) => Object.values(o ?? {}).reduce((s, n) => s + n, 0)
    const p = badgeStand?.personen ?? []
    const stemmenTotaal = Object.entries(stemstand?.totalen ?? {})
      .filter(([id]) => !isTestStemmingId(id))
      .reduce((s, [, n]) => s + n, 0)
    return [
      { getal: som(badgeStand?.fotos), wat: 'kiekjes in het clubblad' },
      { getal: p.reduce((s, x) => s + x.challenges, 0), wat: 'challenges gestempeld' },
      { getal: p.filter((x) => x.bingoVakjes >= 24).length, wat: 'volle busbingokaarten' },
      { getal: stemmenTotaal, wat: 'stemmen uitgebracht' },
      { getal: som(badgeStand?.rad), wat: 'keer de klos' },
    ].filter((c) => c.getal > 0)
  }, [badgeStand, stemstand])

  const uitslagen: StemUitslag[] = useMemo(
    () =>
      stemmingen
        .filter((s) => !isTestStemmingId(s.id))
        .flatMap((s) => {
          const top = winnaars(stemstand?.uitslagen?.[s.id])
          if (!top.length) return []
          const wie = top.map((w) =>
            s.soort === 'persoon' ? toon(w.kandidaat) : s.soort === 'appartement' ? kamerLabel(w.kandidaat) : s.soort === 'foto' ? 'de winnende foto' : w.kandidaat,
          )
          return [{ id: s.id, vraag: s.vraag, wie: [...new Set(wie)].join(' en ') }]
        }),
    [stemmingen, stemstand, toon, kamerLabel],
  )

  // Badges die bijna niemand heeft (1 tot 3 mensen), de zeldzaamste eerst; geen voorbereidingsbadges
  const zeldzaam: Zeldzaam[] = useMemo(() => {
    const houders = new Map<BadgeId, string[]>()
    for (const n of alleDeelnemers(kamers)) for (const b of badges.van(n)) houders.set(b.id, [...(houders.get(b.id) ?? []), n])
    return BADGES.filter((d) => d.soort !== 'voorbereiding')
      .map((d) => ({ id: d.id, namen: (houders.get(d.id) ?? []).map(toon) }))
      .filter((b) => b.namen.length >= 1 && b.namen.length <= 3)
      .sort((a, b) => a.namen.length - b.namen.length)
      .slice(0, 6)
  }, [badges, kamers, toon])

  return { personen, appartementen, cijfers, uitslagen, zeldzaam, klassement, toon, kamerLabel }
}

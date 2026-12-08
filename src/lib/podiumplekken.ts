/*
 * Van klassement naar podium (nieuwe prijsuitreiking): wie staat op welke plek, met gedeelde
 * plekken zoals in het klassement (50, 50, 40 punten geeft plek 1, 1, 3). Niemand wordt
 * voorgetrokken: bij een gelijke stand delen ze het blok. Wie 0 punten heeft, komt niet op het
 * podium en niet bij de eervolle vermeldingen.
 *
 * Los van React en de rest van de app, zodat `npm test` het kan controleren (scripts/podiumplekken.test.mjs).
 */

export interface Deelnemer {
  /** Vaste sleutel (naam of kamernummer) */
  sleutel: string
  /** Zoals hij in beeld komt */
  naam: string
  punten: number
}

export interface PodiumPlek<T extends Deelnemer = Deelnemer> {
  /** 1, 2, 3 (podium) of 4, 5 (eervolle vermelding) */
  plek: number
  /** Iedereen die deze plek deelt (meestal één) */
  wie: T[]
  punten: number
}

export interface PodiumIndeling<T extends Deelnemer = Deelnemer> {
  /** Blok 1, 2 en 3; null als niemand die plek heeft (bijv. 1, 1, 3: blok 2 blijft leeg) */
  podium: [PodiumPlek<T> | null, PodiumPlek<T> | null, PodiumPlek<T> | null]
  /** Plek 4 en 5, van laag naar hoog (eerst 5, dan 4), alleen wie er is */
  eervol: PodiumPlek<T>[]
  /** Heeft er iemand punten? */
  iemand: boolean
}

/** Deel een (gesorteerde of ongesorteerde) lijst in op plek, met gedeelde plekken */
export function deelIn<T extends Deelnemer>(lijst: T[]): PodiumIndeling<T> {
  const metPunten = lijst.filter((d) => d.punten > 0)
  // Hoogste eerst; bij gelijke punten op naam (alleen voor een vaste volgorde op het blok)
  const gesorteerd = [...metPunten].sort((a, b) => b.punten - a.punten || a.naam.localeCompare(b.naam, 'nl'))
  const plekken = new Map<number, PodiumPlek<T>>()
  gesorteerd.forEach((d) => {
    const plek = 1 + gesorteerd.filter((x) => x.punten > d.punten).length
    const p = plekken.get(plek) ?? { plek, wie: [], punten: d.punten }
    p.wie.push(d)
    plekken.set(plek, p)
  })
  const op = (n: number) => plekken.get(n) ?? null
  return {
    podium: [op(1), op(2), op(3)],
    eervol: [op(5), op(4)].filter((p): p is PodiumPlek<T> => p !== null),
    iemand: gesorteerd.length > 0,
  }
}

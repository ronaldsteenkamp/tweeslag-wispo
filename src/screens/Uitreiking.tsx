import { useEffect, useMemo, useRef } from 'react'
import { SchermKop } from '../components/SchermKop'
import { BadgeIcoon } from '../components/BadgeIcoon'
import { useBackend } from '../lib/backend'
import { BADGES, badgeDef, useBadges, type BadgeId } from '../lib/badges'
import { isTestStemmingId } from '../lib/badgeregels'
import { useToonNaam } from '../lib/bijnamen'
import { alleDeelnemers, useData } from '../lib/data'
import { useOpgeslagen } from '../lib/opslag'
import { useKlassement } from '../lib/scorebord'
import { klank, useSpelGeluid } from '../lib/spelgeluid'
import { useStemmingen, winnaars } from '../lib/stemming'
import { useUitreiking } from '../lib/uitreiking'
import { useKamerLabel } from './Fotomuur'
import '../styles/uitreiking.css'

/*
 * De prijsuitreiking in de terugbus. De VakanCie klikt door (lib/uitreiking.ts), iedereen ziet
 * tegelijk hetzelfde: eerst de cijfers van de week, dan de stemmingen en de bijzondere badges, en
 * tot slot de podia: de top 3 van de spelers en de top 3 van de appartementen, elk van 3 naar 1.
 */

type Dia =
  | { soort: 'intro' }
  | { soort: 'cijfers' }
  | { soort: 'stemmen' }
  | { soort: 'badges' }
  | { soort: 'podium'; wat: 'personen' | 'kamers'; open: number }
  | { soort: 'slot' }

const DIAS: Dia[] = [
  { soort: 'intro' },
  { soort: 'cijfers' },
  { soort: 'stemmen' },
  { soort: 'badges' },
  { soort: 'podium', wat: 'personen', open: 0 },
  { soort: 'podium', wat: 'personen', open: 1 },
  { soort: 'podium', wat: 'personen', open: 2 },
  { soort: 'podium', wat: 'personen', open: 3 },
  { soort: 'podium', wat: 'kamers', open: 0 },
  { soort: 'podium', wat: 'kamers', open: 1 },
  { soort: 'podium', wat: 'kamers', open: 2 },
  { soort: 'podium', wat: 'kamers', open: 3 },
  { soort: 'slot' },
]

/** Zelfde vorm als badges.stand in lib/badges.ts (alleen wat hier nodig is) */
interface BadgeStand {
  personen: { naam: string; challenges: number; bingoVakjes: number }[]
  fotos: Record<string, number>
  rad: Record<string, number>
}

interface Plek {
  naam: string
  /** Onder de naam: de punten (bij een appartement ook het nummer) */
  onder: string
}

export default function Uitreiking({ terug }: { terug: () => void }) {
  const backend = useBackend()
  const aan = backend.status !== 'uit'
  const { stap, samen, bediener, naar, fout } = useUitreiking(DIAS.length)
  const dia = DIAS[stap]
  const [geluid] = useSpelGeluid()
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

  const cijfers = useMemo(() => {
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

  const uitslagen = useMemo(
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
  const zeldzaam = useMemo(() => {
    const houders = new Map<BadgeId, string[]>()
    for (const n of alleDeelnemers(kamers)) for (const b of badges.van(n)) houders.set(b.id, [...(houders.get(b.id) ?? []), n])
    return BADGES.filter((d) => d.soort !== 'voorbereiding')
      .map((d) => ({ id: d.id, namen: houders.get(d.id) ?? [] }))
      .filter((b) => b.namen.length >= 1 && b.namen.length <= 3)
      .sort((a, b) => a.namen.length - b.namen.length)
      .slice(0, 6)
  }, [badges, kamers])

  // Een bel bij elke onthulling op het podium
  const vorige = useRef(stap)
  useEffect(() => {
    if (stap > vorige.current && dia.soort === 'podium' && dia.open > 0) klank('bel', geluid)
    vorige.current = stap
  }, [stap, dia, geluid])

  const kanKlikken = bediener || !samen

  return (
    <div className="scherm uitreiking">
      <SchermKop titel="Prijsuitreiking" boven="Terugbus · De VakanCie" terug={{ label: 'Terug', onClick: terug }} />

      <section className="podiumdia" aria-live="polite" key={stap}>
        {dia.soort === 'intro' && (
          <div className="podiumdia__midden">
            <p className="podiumdia__boven">Wispo 2027 · Les Deux Alpes</p>
            <h2 className="podiumdia__groot">De prijs&shy;uitreiking</h2>
            <p className="podiumdia__tekst">
              {samen ? (bediener ? 'Jij klikt door. Iedereen met dit scherm open ziet hetzelfde.' : 'Laat dit scherm open. De VakanCie klikt door.') : 'Geen verbinding met De VakanCie: klik zelf door.'}
            </p>
          </div>
        )}

        {dia.soort === 'cijfers' && (
          <>
            <h2 className="podiumdia__kop">De week in cijfers</h2>
            {cijfers.length ? (
              <ul className="cijfers">
                {cijfers.map((c, i) => (
                  <li key={c.wat} style={{ '--i': i } as React.CSSProperties}>
                    <b>{c.getal.toLocaleString('nl-NL')}</b>
                    <span>{c.wat}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="podiumdia__tekst">De cijfers komen binnen zodra er bereik is.</p>
            )}
          </>
        )}

        {dia.soort === 'stemmen' && (
          <>
            <h2 className="podiumdia__kop">De stemmingen</h2>
            {uitslagen.length ? (
              <ul className="uitslagen">
                {uitslagen.map((u, i) => (
                  <li key={u.id} style={{ '--i': i } as React.CSSProperties}>
                    <span>{u.vraag}</span>
                    <b>{u.wie}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="podiumdia__tekst">Nog geen uitslagen op deze telefoon.</p>
            )}
          </>
        )}

        {dia.soort === 'badges' && (
          <>
            <h2 className="podiumdia__kop">Zeldzame badges</h2>
            {zeldzaam.length ? (
              <ul className="zeldzaam">
                {zeldzaam.map((b, i) => {
                  const d = badgeDef(b.id)
                  return (
                    <li key={b.id} style={{ '--i': i } as React.CSSProperties}>
                      <span className={`badge badge--${d.soort}`} aria-hidden="true">
                        <BadgeIcoon id={b.id} />
                      </span>
                      <span className="zeldzaam__tekst">
                        <b>{d.naam}</b>
                        <small>{d.uitleg}</small>
                        <em>{b.namen.map(toon).join(', ')}</em>
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="podiumdia__tekst">Nog geen badges op deze telefoon.</p>
            )}
          </>
        )}

        {dia.soort === 'podium' && (
          <Podium
            titel={dia.wat === 'personen' ? 'Beste spelers' : 'Beste appartement'}
            plekken={dia.wat === 'personen' ? personen : appartementen}
            open={dia.open}
          />
        )}

        {dia.soort === 'slot' && (
          <div className="podiumdia__midden">
            <h2 className="podiumdia__groot">Proost!</h2>
            <p className="podiumdia__tekst">Bedankt voor een geweldige week. Nu slapen, het is nog een eind.</p>
          </div>
        )}
      </section>

      <div className="podiumknoppen">
        {kanKlikken ? (
          <>
            <button type="button" className="knop knop--secundair" disabled={stap === 0} onClick={() => naar(stap - 1)}>
              Vorige
            </button>
            <span className="podiumknoppen__teller">
              {stap + 1} / {DIAS.length}
            </span>
            <button type="button" className="knop knop--primair" disabled={stap === DIAS.length - 1} onClick={() => naar(stap + 1)}>
              {dia.soort === 'podium' && dia.open < 3 ? 'Onthul' : 'Volgende'}
            </button>
          </>
        ) : (
          <p className="podiumknoppen__wacht">De VakanCie klikt door · {stap + 1} / {DIAS.length}</p>
        )}
      </div>
      {fout && <p className="melding">{fout}</p>}
    </div>
  )
}

/** Podium met drie treden; open = hoeveel plekken al onthuld zijn (eerst de derde, dan de tweede, dan de eerste) */
function Podium({ titel, plekken, open }: { titel: string; plekken: Plek[]; open: number }) {
  // Links de tweede, midden de eerste, rechts de derde
  const volgorde = [1, 0, 2]
  return (
    <>
      <h2 className="podiumdia__kop">{titel}</h2>
      <div className="podium">
        {volgorde.map((plek) => {
          const p = plekken[plek]
          const zichtbaar = open >= 3 - plek && !!p
          return (
            <div key={plek} className={`podium__trede podium__trede--${plek + 1}${zichtbaar ? ' is-open' : ''}`}>
              <div className="podium__naam">
                {zichtbaar ? (
                  <>
                    <b>{p.naam}</b>
                    <span>{p.onder}</span>
                  </>
                ) : (
                  <b aria-label="nog geheim">?</b>
                )}
              </div>
              <div className="podium__blok">{plek + 1}</div>
            </div>
          )
        })}
      </div>
    </>
  )
}

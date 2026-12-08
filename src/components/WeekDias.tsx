import type { CSSProperties } from 'react'
import { BadgeIcoon } from './BadgeIcoon'
import { badgeDef } from '../lib/badges'
import type { Cijfer, Plek, StemUitslag, Zeldzaam } from '../lib/weekuitslag'
import '../styles/uitreiking.css'

/*
 * Dia's met de uitslag van de week: gedeeld door de prijsuitreiking in de terugbus en de terugblik
 * voor de ALV. De stijl staat in styles/uitreiking.css (op de donkere ondergrond van .podiumdia).
 */

const i = (n: number) => ({ '--i': n }) as CSSProperties

export function CijferDia({ cijfers }: { cijfers: Cijfer[] }) {
  return (
    <>
      <h2 className="podiumdia__kop">De week in cijfers</h2>
      {cijfers.length ? (
        <ul className="cijfers">
          {cijfers.map((c, n) => (
            <li key={c.wat} style={i(n)}>
              <b>{c.getal.toLocaleString('nl-NL')}</b>
              <span>{c.wat}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="podiumdia__tekst">De cijfers komen binnen zodra er bereik is.</p>
      )}
    </>
  )
}

export function StemmenDia({ uitslagen }: { uitslagen: StemUitslag[] }) {
  return (
    <>
      <h2 className="podiumdia__kop">De stemmingen</h2>
      {uitslagen.length ? (
        <ul className="uitslagen">
          {uitslagen.map((u, n) => (
            <li key={u.id} style={i(n)}>
              <span>{u.vraag}</span>
              <b>{u.wie}</b>
            </li>
          ))}
        </ul>
      ) : (
        <p className="podiumdia__tekst">Nog geen uitslagen op deze telefoon.</p>
      )}
    </>
  )
}

export function BadgeDia({ zeldzaam }: { zeldzaam: Zeldzaam[] }) {
  return (
    <>
      <h2 className="podiumdia__kop">Zeldzame badges</h2>
      {zeldzaam.length ? (
        <ul className="zeldzaam">
          {zeldzaam.map((b, n) => {
            const d = badgeDef(b.id)
            return (
              <li key={b.id} style={i(n)}>
                <span className={`badge badge--${d.soort}`} aria-hidden="true">
                  <BadgeIcoon id={b.id} />
                </span>
                <span className="zeldzaam__tekst">
                  <b>{d.naam}</b>
                  <small>{d.uitleg}</small>
                  <em>{b.namen.join(', ')}</em>
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="podiumdia__tekst">Nog geen badges op deze telefoon.</p>
      )}
    </>
  )
}

/** Podium met drie treden; open = hoeveel plekken al onthuld zijn (eerst de derde, dan de tweede, dan de eerste) */
export function PodiumDia({ titel, plekken, open }: { titel: string; plekken: Plek[]; open: number }) {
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

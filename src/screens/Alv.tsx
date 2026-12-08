import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BadgeDia, CijferDia, PodiumDia, StemmenDia } from '../components/WeekDias'
import { Icoon } from '../components/Icoon'
import { useAlvFotos, type AlvFoto } from '../lib/alvfotos'
import { useGroepsfoto } from '../lib/groepsfoto'
import { useToonNaam } from '../lib/bijnamen'
import { datumLabel } from '../lib/tijd'
import { useWeekUitslag } from '../lib/weekuitslag'
import '../styles/alv.css'

/*
 * Terugblik voor de ALV: een presentatie voor een beamer of groot scherm. Alles staat op een
 * vast podium van 960 × 540 dat meeschaalt met het scherm, dus het ziet er op een laptop, een
 * beamer en een telefoon (liggend) hetzelfde uit.
 *
 * Bediening: pijltjes, spatie of tikken (links = terug, rechts = verder), F = schermvullend,
 * P = vanzelf doorlopen, Esc = sluiten.
 */

type Dia =
  | { soort: 'titel' }
  | { soort: 'cijfers' }
  | { soort: 'kop'; tekst: string; onder: string }
  | { soort: 'foto'; foto: AlvFoto }
  | { soort: 'stemmen' }
  | { soort: 'badges' }
  | { soort: 'podium'; wat: 'personen' | 'kamers'; open: number }
  | { soort: 'slot' }

const BREED = 960
const HOOG = 540

export default function Alv({ terug }: { terug: () => void }) {
  const { personen, appartementen, cijfers, uitslagen, zeldzaam } = useWeekUitslag()
  const { fotos } = useAlvFotos()
  const { url: groepsfoto } = useGroepsfoto()
  const toon = useToonNaam()
  const [stap, setStap] = useState(0)
  const [vanzelf, setVanzelf] = useState(false)
  const [schaal, setSchaal] = useState(1)
  const buiten = useRef<HTMLDivElement>(null)

  const dias: Dia[] = useMemo(
    () => [
      { soort: 'titel' },
      { soort: 'cijfers' },
      ...(fotos?.length ? [{ soort: 'kop', tekst: 'Uit het clubblad', onder: `${fotos.length} kiekjes van de week` } as Dia] : []),
      ...(fotos ?? []).map((foto) => ({ soort: 'foto', foto }) as Dia),
      { soort: 'stemmen' },
      { soort: 'badges' },
      ...[0, 1, 2, 3].map((open) => ({ soort: 'podium', wat: 'personen', open }) as Dia),
      ...[0, 1, 2, 3].map((open) => ({ soort: 'podium', wat: 'kamers', open }) as Dia),
      { soort: 'slot' },
    ],
    [fotos],
  )
  const dia = dias[Math.min(stap, dias.length - 1)]

  const naar = useCallback((n: number) => setStap(Math.max(0, Math.min(dias.length - 1, n))), [dias.length])

  // Meeschalen: het podium van 960 × 540 zo groot mogelijk in het scherm
  useLayoutEffect(() => {
    const meet = () => setSchaal(Math.min(window.innerWidth / BREED, window.innerHeight / HOOG))
    meet()
    window.addEventListener('resize', meet)
    return () => window.removeEventListener('resize', meet)
  }, [])

  const schermvullend = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void buiten.current?.requestFullscreen?.().catch(() => undefined)
  }, [])

  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) naar(stap + 1)
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) naar(stap - 1)
      else if (e.key === 'Home') naar(0)
      else if (e.key === 'End') naar(dias.length - 1)
      else if (e.key === 'f' || e.key === 'F') schermvullend()
      else if (e.key === 'p' || e.key === 'P') setVanzelf((v) => !v)
      else if (e.key === 'Escape' && !document.fullscreenElement) terug()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', toets)
    return () => window.removeEventListener('keydown', toets)
  }, [stap, naar, dias.length, schermvullend, terug])

  // Vanzelf doorlopen: foto's 6 seconden, de rest 10; stopt op de laatste dia
  useEffect(() => {
    if (!vanzelf || stap >= dias.length - 1) return
    const id = window.setTimeout(() => naar(stap + 1), dia.soort === 'foto' ? 6000 : dia.soort === 'podium' ? 3500 : 10_000)
    return () => window.clearTimeout(id)
  }, [vanzelf, stap, dia, dias.length, naar])

  // De volgende foto alvast laden
  useEffect(() => {
    const volgende = dias[stap + 1]
    if (volgende?.soort === 'foto') new Image().src = volgende.foto.url
  }, [stap, dias])

  return (
    <div className="alv" ref={buiten}>
      <div className="alv__podium" style={{ width: BREED, height: HOOG, transform: `translate(-50%, -50%) scale(${schaal})` }}>
        <section className={`alv__dia alv__dia--${dia.soort}`} key={stap} aria-live="polite">
          {dia.soort === 'titel' && (
            <>
              {groepsfoto && <img className="alv__achter" src={groepsfoto} alt="" />}
              <div className="podiumdia__midden alv__titel">
                <p className="podiumdia__boven">Terugblik · ALV Tweeslag</p>
                <h1 className="podiumdia__groot">Wispo 2027</h1>
                <p className="podiumdia__tekst">Les Deux Alpes · 5 – 14 maart</p>
              </div>
            </>
          )}
          {dia.soort === 'cijfers' && <CijferDia cijfers={cijfers} />}
          {dia.soort === 'kop' && (
            <div className="podiumdia__midden">
              <h2 className="podiumdia__groot">{dia.tekst}</h2>
              <p className="podiumdia__tekst">{dia.onder}</p>
            </div>
          )}
          {dia.soort === 'foto' && (
            <figure className={`alv__foto${dia.foto.liggend ? ' is-liggend' : ''}`}>
              <img src={dia.foto.url} alt={dia.foto.onderschrift ?? dia.foto.challenge} />
              <figcaption>
                <b>{toon(dia.foto.naam)}</b>
                <span>
                  {dia.foto.challenge ? `${dia.foto.challenge} · ` : ''}
                  {datumLabel(dia.foto.datum.slice(0, 10), 'kort')}
                </span>
                {dia.foto.onderschrift && <q>{dia.foto.onderschrift}</q>}
              </figcaption>
            </figure>
          )}
          {dia.soort === 'stemmen' && <StemmenDia uitslagen={uitslagen} />}
          {dia.soort === 'badges' && <BadgeDia zeldzaam={zeldzaam} />}
          {dia.soort === 'podium' && (
            <PodiumDia titel={dia.wat === 'personen' ? 'Beste spelers' : 'Beste appartement'} plekken={dia.wat === 'personen' ? personen : appartementen} open={dia.open} />
          )}
          {dia.soort === 'slot' && (
            <div className="podiumdia__midden">
              <h2 className="podiumdia__groot">Tot volgend jaar!</h2>
              <p className="podiumdia__tekst">Bedankt, De VakanCie</p>
            </div>
          )}
        </section>
      </div>

      {/* Tikken: linkerkant terug, rechterkant verder */}
      <button type="button" className="alv__tik alv__tik--terug" aria-label="Vorige" onClick={() => naar(stap - 1)} />
      <button type="button" className="alv__tik alv__tik--verder" aria-label="Volgende" onClick={() => naar(stap + 1)} />

      <div className="alv__balk">
        <button type="button" onClick={terug} aria-label="Sluiten">
          <Icoon naam="kruis" grootte={18} />
        </button>
        <span>
          {stap + 1} / {dias.length}
        </span>
        <button type="button" onClick={() => setVanzelf((v) => !v)} aria-pressed={vanzelf}>
          {vanzelf ? 'Pauze' : 'Vanzelf'}
        </button>
        <button type="button" onClick={schermvullend}>
          Schermvullend
        </button>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useData } from '../lib/data'
import { useDialoogFocus } from '../lib/dialoogFocus'
import { draaitAlsApp } from '../lib/installatie'
import { vraagMeldingenBijWelkom } from '../lib/meldingen'
import { useOpgeslagen } from '../lib/opslag'
import { leegProfiel, profielBestaatVoor, useMijnProfiel } from '../lib/profiel'
import { NaamKiezer, useAlleNamen } from './NaamKiezer'
import { BijnaamVeld, ProfielFormulier } from './Profiel'
import '../styles/welkom.css'

/**
 * De eerste keer in de app (vanaf het beginscherm, of na 'Eerst rondkijken in de browser'): een blad
 * over Home. Eerst je naam kiezen (je skipas pakken; de gekozen pas krijgt een stempel), dan je
 * plaatje (mag later). Vroeger was dit het welkomstscherm in de browser; op een iPhone moest je het
 * dan in de app nog een keer doen. Zie components/Welkom.tsx.
 *
 * Om meldingen vragen gebeurt bij de eerste tik op een skipas (iPhone wil dat in de tik), en alleen
 * in de app op het beginscherm: in een browsertabblad heeft het geen zin of komt het onverwacht.
 *
 * `proef` (testmodus): niets bewaren of versturen, niet om meldingen vragen.
 */
export function SkipasBlad({ onKlaar, proef = false }: { onKlaar: () => void; proef?: boolean }) {
  const { data, fout } = useData('kamers')
  const namen = useAlleNamen(data)
  const [, setEchteNaam] = useOpgeslagen<string | null>('naam', null)
  const [proefNaam, setProefNaam] = useState<string | null>(null)
  const setNaam = proef ? setProefNaam : setEchteNaam
  const [stap, setStap] = useState<'naam' | 'profiel'>('naam')
  const mijnProfiel = useMijnProfiel()
  const profiel = proef ? (proefNaam ? leegProfiel(proefNaam) : null) : mijnProfiel
  const venster = useDialoogFocus<HTMLDivElement>(true)
  const vraagMeldingen = proef || !draaitAlsApp() ? () => {} : vraagMeldingenBijWelkom

  useEffect(() => {
    // De pagina eronder ligt stil zolang het blad open is
    document.documentElement.classList.add('venster-open')
    return () => document.documentElement.classList.remove('venster-open')
  }, [])

  useEffect(() => {
    venster.current?.scrollTo(0, 0)
  }, [stap, venster])

  // Naar body, zodat het vegen tussen tabs (transform op de inhoud) het blad niet meeneemt
  return createPortal(
    <div className="dialoog-achtergrond">
      <div
        ref={venster}
        className="dialoog dialoog--hoog skipasblad"
        role="dialog"
        aria-modal="true"
        aria-labelledby="skipasblad-titel"
      >
        {stap === 'naam' ? (
          <>
            <h2 id="skipasblad-titel">Pak je skipas</h2>
            <p>Er hangt er een met jouw naam. Daarmee weet Wispo welke kamer en score bij jou horen.</p>
            {data ? (
              <NaamKiezer
                skipas
                namen={namen}
                // Meteen om meldingen vragen, nog in de tik (na de stempel weigert een iPhone de vraag)
                onTik={vraagMeldingen}
                onKies={(n) => {
                  setNaam(n)
                  // Heeft deze naam al een profiel (bijv. van een andere telefoon), dan meteen klaar
                  if (!proef && profielBestaatVoor(n)) onKlaar()
                  else setStap('profiel')
                }}
              />
            ) : (
              <p className="laadtekst">
                {fout ? 'De namenlijst kon niet geladen worden. Je kunt je naam later kiezen bij Kamers.' : 'Even laden…'}
              </p>
            )}
            <button
              type="button"
              className="tekstknop welkom__later"
              onClick={() => {
                vraagMeldingen()
                onKlaar()
              }}
            >
              Sla over, ik kies later
            </button>
          </>
        ) : profiel ? (
          <>
            <h2 id="skipasblad-titel">Maak je plaatje</h2>
            <p>
              Iedereen krijgt een plaatje in het Tweeslag-album. Vul in wat je wilt; de rest kan later, of nooit. Bij
              Kamers zie je de plaatjes van de anderen.
            </p>
            <BijnaamVeld namen={namen} proefNaam={proef ? (proefNaam ?? undefined) : undefined} />
            <ProfielFormulier profiel={profiel} onKlaar={onKlaar} proef={proef} />
          </>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}

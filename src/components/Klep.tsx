import { useRef } from 'react'

/**
 * Een getal dat bij elke nieuwe waarde omklapt als een bordje op een vertrekbord (zelfde gebaar
 * als het liftbord bij het Rad). Bij de eerste weergave staat het er gewoon; bij minder beweging
 * maakt app.css het meteen klaar. Bedoeld voor dagen, uren en minuten, niet voor seconden:
 * anders beweegt er elke seconde iets.
 *
 * Elke nieuwe waarde is een nieuw element (key), dus de animatie speelt precies één keer per
 * waarde, ook als het scherm tussendoor opnieuw tekent.
 */
export function Klep({ children }: { children: string | number }) {
  const waarde = String(children)
  const begin = useRef(waarde)
  const veranderd = useRef(false)
  if (waarde !== begin.current) veranderd.current = true
  return (
    <span key={waarde} className={veranderd.current ? 'klep is-om' : 'klep'}>
      {waarde}
    </span>
  )
}

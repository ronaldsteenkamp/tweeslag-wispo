import { useEffect, useRef, useState } from 'react'
import { duur as tokenDuur } from '../lib/beweging'
import { minderBeweging } from '../lib/zuinig'

/** Benadering van --gemak (cubic-bezier(0.2, 0.8, 0.2, 1)): snel weg, zacht neerzetten */
function gemak(t: number) {
  let a = 0
  let b = 1
  for (let i = 0; i < 16; i++) {
    const m = (a + b) / 2
    const x = 3 * m * (1 - m) ** 2 * 0.2 + 3 * m * m * (1 - m) * 0.2 + m ** 3
    if (x < t) a = m
    else b = m
  }
  const m = (a + b) / 2
  return 3 * m * (1 - m) ** 2 * 0.8 + 3 * m * m * (1 - m) + m ** 3
}

/**
 * Een getal dat naar zijn nieuwe waarde oploopt, zoals een hoogtemeter (Paklijst). Duur = --duur-feest.
 * De eerste keer en bij minder beweging staat het getal er meteen. Alleen deze tekst rendert opnieuw.
 */
export function OplopendGetal({ waarde, opmaak = String }: { waarde: number; opmaak?: (n: number) => string }) {
  const [getoond, setGetoond] = useState(waarde)
  const vanaf = useRef(waarde)

  useEffect(() => {
    const van = vanaf.current
    if (van === waarde) return
    if (minderBeweging()) {
      vanaf.current = waarde
      setGetoond(waarde)
      return
    }
    const duur = tokenDuur('--duur-feest', 600)
    const begin = performance.now()
    let frame = 0
    const stap = (nu: number) => {
      const t = Math.min(1, (nu - begin) / duur)
      const n = van + (waarde - van) * gemak(t)
      vanaf.current = n
      setGetoond(t < 1 ? Math.round(n / 10) * 10 : waarde)
      if (t < 1) frame = requestAnimationFrame(stap)
    }
    frame = requestAnimationFrame(stap)
    return () => cancelAnimationFrame(frame)
  }, [waarde])

  return <>{opmaak(getoond)}</>
}

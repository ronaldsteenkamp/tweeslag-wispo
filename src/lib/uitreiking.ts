import type { RealtimeChannel } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { abonneerBackend, backendIngesteld, backendStand, supabase, useBackend } from './backend'
import { schrijfEnMeld, useOpgeslagen } from './opslag'

/*
 * Prijsuitreiking in de terugbus (migratie 0027). De VakanCie klikt door; de stap staat op de server
 * en alle telefoons met het scherm open volgen (Realtime, met elke 10 seconden een vangnet).
 *
 * Zonder verbinding (of als de server de uitreiking nog niet kent) klikt iedereen zelf door: dan
 * geldt de eigen stap op deze telefoon. Komt de verbinding terug, dan volgt de telefoon weer De VakanCie.
 */

const EIGEN = 'uitreiking.eigenStap'

export interface UitreikingStand {
  /** De stap die nu in beeld is */
  stap: number
  /** Volgt deze telefoon De VakanCie (true), of klikt iedereen zelf door (false)? */
  samen: boolean
  /** Mag deze telefoon de stap voor iedereen zetten? */
  bediener: boolean
  /** Naar een andere stap (voor iedereen als bediener en samen, anders alleen hier) */
  naar: (stap: number) => void
  /** Laatste fout bij het doorzetten, of null */
  fout: string | null
}

export function useUitreiking(aantal: number): UitreikingStand {
  const backend = useBackend()
  const [server, setServer] = useState<number | null>(null)
  const [eigen] = useOpgeslagen<number>(EIGEN, 0)
  const [fout, setFout] = useState<string | null>(null)
  const verbonden = backendIngesteld && backend.status === 'verbonden'

  useEffect(() => {
    if (!backendIngesteld) return
    let weg = false
    let kanaal: RealtimeChannel | null = null
    const haal = async () => {
      const cb = supabase()
      if (!cb || backendStand().status !== 'verbonden') return
      const c = await cb
      const { data, error } = await c.from('uitreiking').select('stap').eq('id', 1).maybeSingle()
      if (weg) return
      // Kent de server de uitreiking niet (migratie nog niet gedraaid): iedereen klikt zelf door
      if (error || !data) setServer(null)
      else setServer(Number((data as { stap: number }).stap) || 0)
    }
    void haal()
    const id = window.setInterval(() => void haal(), 10_000)
    const stop = abonneerBackend(() => void haal())
    void supabase()?.then((c) => {
      if (weg) return
      kanaal = c
        .channel('uitreiking')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'uitreiking' }, (p) => {
          const stap = (p.new as { stap?: number } | null)?.stap
          if (typeof stap === 'number') setServer(stap)
        })
        .subscribe()
    })
    return () => {
      weg = true
      window.clearInterval(id)
      stop()
      if (kanaal) void supabase()?.then((c) => c.removeChannel(kanaal!))
    }
  }, [])

  const samen = verbonden && server !== null
  const bediener = backend.beheerder || backend.redactie
  const grens = (n: number) => Math.max(0, Math.min(aantal - 1, n))
  const stap = grens(samen ? server! : eigen)

  const naar = useCallback(
    (n: number) => {
      const doel = grens(n)
      setFout(null)
      if (!samen) {
        schrijfEnMeld(EIGEN, doel)
        return
      }
      if (!bediener) return
      setServer(doel)
      void (async () => {
        const c = await supabase()!
        const { error } = await c.rpc('uitreiking_zet', { p_stap: doel })
        if (error) setFout(error.message === 'geen_beheerder' ? 'Alleen De VakanCie kan doorklikken.' : `Doorklikken lukte niet: ${error.message}`)
      })()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [samen, bediener, aantal],
  )

  return { stap, samen, bediener, naar, fout }
}

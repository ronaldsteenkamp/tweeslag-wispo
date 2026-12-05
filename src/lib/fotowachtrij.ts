import { useEffect, useState } from 'react'
import { abonneerBackend, backendIngesteld, backendStand } from './backend'
import { uploadFoto, uploadGroot, zetGrootLater, type BewijsInfo, type Verkleind } from './fotos'

/*
 * Foto's die zonder bereik als bewijs zijn gemaakt. Ze staan (verkleind) in IndexedDB op deze
 * telefoon en gaan vanzelf naar de fotomuur zodra er verbinding is en de naam gekoppeld is.
 * De challenge telt meteen als gedaan; alleen de foto komt later.
 *
 * Elke foto houdt zijn eigen id; dat wordt ook het pad op de server. Gaat een poging halverwege mis
 * (of sluit de app net na het versturen), dan zet een nieuwe poging hem er nooit twee keer op.
 * Een foto wordt nooit stilletjes weggegooid: na een paar mislukte pogingen blijft hij staan
 * ("Niet gelukt") tot je zelf op Opnieuw of Weggooien tikt.
 *
 * Daarnaast de grote versies (2560 px) van foto's die al op de muur staan: die gaan na midden en
 * klein, op de achtergrond. Ze staan als eigen rij in dezelfde winkel (soort 'groot') en tellen
 * niet mee in "Ter perse": de foto is al geplaatst.
 */

interface Wachtend {
  id: string
  foto: Verkleind
  challenge: BewijsInfo
  pogingen: number
  /** Te vaak mislukt: niet meer vanzelf proberen, wachten op de gebruiker */
  vast?: boolean
  /** Laatste foutmelding van de server */
  fout?: string
}

/** De grote versie van een foto die al op de muur staat */
interface WachtendGroot {
  id: string
  soort: 'groot'
  pad: string
  groot: Blob
  pogingen: number
}
type Rij = Wachtend | WachtendGroot
const isGroot = (r: Rij): r is WachtendGroot => (r as WachtendGroot).soort === 'groot'

/** Na zoveel mislukte pogingen (met verbinding) stoppen we met vanzelf proberen */
const MAX_POGINGEN = 5
/**
 * Een grote versie die zo vaak mislukt (met verbinding), laten we gaan: de foto staat al op de
 * muur in 1280 px. Ruim, zodat hij ook een tijdje zonder de bucket-migratie (0024) kan wachten.
 */
const MAX_POGINGEN_GROOT = 30

const DB = 'tweeslag-wispo'
const WINKEL = 'fotowachtrij'

function open(): Promise<IDBDatabase> {
  return new Promise((ok, mis) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(WINKEL, { keyPath: 'id' })
    r.onsuccess = () => ok(r.result)
    r.onerror = () => mis(r.error)
  })
}

async function metWinkel<T>(modus: IDBTransactionMode, f: (w: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((ok, mis) => {
      const r = f(db.transaction(WINKEL, modus).objectStore(WINKEL))
      r.onsuccess = () => ok(r.result)
      r.onerror = () => mis(r.error)
    })
  } finally {
    db.close()
  }
}

const alleRijen = () => metWinkel<Rij[]>('readonly', (w) => w.getAll() as IDBRequest<Rij[]>)

/** Wat de Fotomuur van een wachtende foto laat zien ("Ter perse") */
export interface WachtendeFoto {
  id: string
  /** Bij welke challenge */
  challengeId: string
  titel: string
  pogingen: number
  /** Wordt nu verstuurd */
  bezig: boolean
  /** Te vaak mislukt; de gebruiker kiest Opnieuw of Weggooien */
  vast: boolean
  fout: string | null
  /** Tijdelijke link naar de kleine versie op deze telefoon */
  klein: string
}

let aantal = 0
let aantalGroot = 0
let lijst: Wachtend[] = []
let bezigMet: string | null = null
const voorbeelden = new Map<string, string>()
const luisteraars = new Set<() => void>()
const meld = () => luisteraars.forEach((f) => f())
async function telOpnieuw() {
  let rijen: Rij[] = []
  try {
    rijen = await alleRijen()
  } catch {
    rijen = []
  }
  lijst = rijen.filter((r): r is Wachtend => !isGroot(r))
  aantal = lijst.length
  aantalGroot = rijen.length - lijst.length
  // Voorbeeldjes opruimen van foto's die er niet meer zijn
  for (const [id, url] of voorbeelden) {
    if (!lijst.some((r) => r.id === id)) {
      URL.revokeObjectURL(url)
      voorbeelden.delete(id)
    }
  }
  meld()
}

function alsLijst(): WachtendeFoto[] {
  return lijst.map((r) => {
    if (!voorbeelden.has(r.id)) voorbeelden.set(r.id, URL.createObjectURL(r.foto.klein))
    return {
      id: r.id,
      challengeId: r.challenge.id,
      titel: r.challenge.titel,
      pogingen: r.pogingen,
      bezig: r.id === bezigMet,
      vast: !!r.vast,
      fout: r.fout ?? null,
      klein: voorbeelden.get(r.id)!,
    }
  })
}

/**
 * Bewaart een foto om later te versturen. Geeft een foutmelding, of null als het gelukt is.
 * Geef het `id` mee van een poging die net mislukte, dan kan die foto er nooit dubbel op komen.
 */
export async function bewaarVoorLater(
  foto: Verkleind,
  challenge: BewijsInfo,
  id: string = crypto.randomUUID(),
): Promise<string | null> {
  try {
    const rij: Wachtend = { id, foto, challenge, pogingen: 0 }
    await metWinkel('readwrite', (w) => w.put(rij))
    void telOpnieuw()
    return null
  } catch {
    return 'Bewaren op deze telefoon lukte niet (opslag vol of privémodus).'
  }
}

let bezig = false
/** Tijdens het versturen kwam er iets bij (bijv. een grote versie): daarna nog een ronde */
let nogEens = false

/** Bewaart de grote versie van een net geplaatste foto en verstuurt hem zodra het kan */
async function grootLater(pad: string, groot: Blob) {
  try {
    const rij: WachtendGroot = { id: `groot:${pad}`, soort: 'groot', pad, groot, pogingen: 0 }
    await metWinkel('readwrite', (w) => w.put(rij))
  } catch {
    // Opslag vol of privémodus: dan meteen één poging
    void uploadGroot(pad, groot)
    return
  }
  nogEens = true
  void telOpnieuw()
  void verstuurWachtrij()
}

/** Fout door wegvallend bereik (en dus niet door de foto zelf)? */
export const lijktBereik = (fout: string) => /geen verbinding|failed to fetch|load failed|network|netwerk|timed? ?out|time-out|abort/i.test(fout)

/** Verstuurt wat er klaarstaat, als het kan */
export async function verstuurWachtrij() {
  const b = backendStand()
  if (bezig || b.status !== 'verbonden' || !b.gekoppeld) return
  bezig = true
  nogEens = false
  try {
    // Eerst de foto's zelf, daarna de grote versies (die staan al op de muur)
    const rijen = await alleRijen()
    for (const rij of [...rijen.filter((r) => !isGroot(r)), ...rijen.filter(isGroot)]) {
      if (backendStand().status !== 'verbonden') break
      if (isGroot(rij)) {
        const fout = await uploadGroot(rij.pad, rij.groot)
        if (!fout) await metWinkel('readwrite', (w) => w.delete(rij.id))
        else if (lijktBereik(fout)) break
        else if (rij.pogingen + 1 >= MAX_POGINGEN_GROOT) await metWinkel('readwrite', (w) => w.delete(rij.id))
        else await metWinkel('readwrite', (w) => w.put({ ...rij, pogingen: rij.pogingen + 1 }))
        continue
      }
      if (rij.vast) continue
      if (backendStand().status !== 'verbonden') break
      bezigMet = rij.id
      meld()
      const fout = await uploadFoto(rij.foto, rij.challenge, rij.id)
      if (!fout) await metWinkel('readwrite', (w) => w.delete(rij.id))
      else if (lijktBereik(fout)) break // haperend bereik telt niet als poging: straks gewoon verder
      else {
        const pogingen = rij.pogingen + 1
        await metWinkel('readwrite', (w) => w.put({ ...rij, pogingen, fout, vast: pogingen >= MAX_POGINGEN }))
      }
    }
  } catch {
    // Volgende keer opnieuw
  } finally {
    bezig = false
    bezigMet = null
    void telOpnieuw()
    if (nogEens) void verstuurWachtrij()
  }
}

/** Een vastgelopen foto nog een keer proberen (opnieuw vijf pogingen) */
export async function probeerOpnieuw(id: string) {
  const rij = lijst.find((r) => r.id === id)
  if (!rij) return
  await metWinkel('readwrite', (w) => w.put({ ...rij, pogingen: 0, vast: false, fout: undefined }))
  await telOpnieuw()
  void verstuurWachtrij()
}

/** Een wachtende foto weggooien (alleen op verzoek van de gebruiker) */
export async function gooiWeg(id: string) {
  await metWinkel('readwrite', (w) => w.delete(id))
  await telOpnieuw()
}

/** De foto's die nog op verbinding wachten, voor het blok "Ter perse" op de Fotomuur */
export function useFotoWachtrijLijst(): WachtendeFoto[] {
  const [, ververs] = useState(0)
  useEffect(() => {
    const f = () => ververs((n) => n + 1)
    luisteraars.add(f)
    return () => {
      luisteraars.delete(f)
    }
  }, [])
  return alsLijst()
}

/** Aantal grote versies dat nog van deze telefoon moet (de foto's staan al op de muur) */
export function useGrootWachtrij() {
  const [, ververs] = useState(0)
  useEffect(() => {
    const f = () => ververs((n) => n + 1)
    luisteraars.add(f)
    return () => {
      luisteraars.delete(f)
    }
  }, [])
  return aantalGroot
}

/** Aantal foto's dat nog op verbinding wacht */
export function useFotoWachtrij() {
  const [, ververs] = useState(0)
  useEffect(() => {
    const f = () => ververs((n) => n + 1)
    luisteraars.add(f)
    return () => {
      luisteraars.delete(f)
    }
  }, [])
  return aantal
}

let gestart = false

/** Eén keer bij het starten van de app */
export function startFotoWachtrij() {
  if (gestart || !backendIngesteld || !('indexedDB' in window)) return
  gestart = true
  zetGrootLater(grootLater)
  void telOpnieuw()
  abonneerBackend(() => void verstuurWachtrij())
  window.addEventListener('online', () => window.setTimeout(() => void verstuurWachtrij(), 2000))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void verstuurWachtrij()
  })
}

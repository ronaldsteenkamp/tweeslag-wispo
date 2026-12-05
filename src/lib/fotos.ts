import type { RealtimeChannel } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { abonneerBackend, backendIngesteld, backendStand, supabase } from './backend'
import { leesExifDatum } from './exifdatum'
import { lees, schrijf } from './opslag'
import { lokaalNaarDate } from './tijd'
import { useTestVersie } from './nu'
import { isTestId, testDataAan, testFotos } from './testdata'

/*
 * Fotomuur. Elke foto wordt in de browser verkleind tot drie JPEG's, zonder EXIF-gegevens (dus
 * ook zonder locatie):
 * - groot  (<id>.jpg):        2560 px lange zijde (panorama 4000), kwaliteit 0,88: inzoomen en de zip
 * - midden (<id>-midden.jpg): 1280 px (panorama 2048), 0,85: Foto van de dag en de grote weergave
 * - klein  (<id>-klein.jpg):  640 px, 0,8: de muur, Home en de kiekjes
 * Kwaliteit nooit onder 0,8 (daaronder komt banding in luchten en sneeuw); past een versie dan nog
 * niet, dan wordt hij iets kleiner. Midden en klein gaan eerst omhoog (dan staat de foto op de
 * muur), groot daarna op de achtergrond (zie fotowachtrij.ts). Oudere foto's hebben geen midden:
 * dan wordt groot gebruikt (1600 px). Alleen het opnamemoment wordt vooraf uitgelezen en apart
 * meegestuurd ('genomen'), zodat een foto die later verstuurd wordt toch op de goede dag staat.
 * Ze staan in de privé-bucket 'fotos' en zijn alleen te zien via tijdelijke links (signed URLs).
 * Foto's met een Display-P3-profiel (iPhone) blijven in P3; HEIC wordt omgezet als de browser
 * het zelf niet kan lezen (laadHeic). MozJPEG is gemeten en afgewezen: bij gelijke kwaliteit niet
 * kleiner dan de JPEG van de browser, en 1 tot 3 s trager per foto.
 * Meer in design-review/fotomuur/evaluatie.md (niet in de repo).
 */

export const BUCKET = 'fotos'
export const LINK_GELDIG = 3600 // seconden

export interface Foto {
  id: string
  user_id: string
  naam: string
  kamer: string | null
  challenge_id: string
  challenge_titel: string
  pad: string
  breedte: number | null
  hoogte: number | null
  /** Moment van uploaden */
  gemaakt: string
  /** Moment dat de foto genomen is (sinds migratie 0016; anders gelijk aan gemaakt) */
  genomen?: string | null
  /** Stempel van de jury (sinds migratie 0017) */
  jury?: boolean
  /** Beoordeling door de redactie (sinds migratie 0018): ter perse, geplaatst of briefje terug */
  status?: 'ingestuurd' | 'goed' | 'af'
  /** Waarom de redactie hem terugstuurde */
  reden?: string | null
  /** 'redactie': alleen de maker en de redactie zien hem */
  zichtbaar?: 'iedereen' | 'redactie'
  punten?: number
  bron?: 'camera' | 'galerij'
  beoordeeld_op?: string | null
  /** Kort onderschrift van de maker (sinds migratie 0019) */
  onderschrift?: string | null
  /** Tijdelijke link naar de kleine versie */
  klein?: string
}

/** Wanneer de foto genomen is: daarop staat hij op de muur */
export const momentVan = (f: Foto) => new Date(f.genomen ?? f.gemaakt)

export const kleinPad = (pad: string) => pad.replace(/\.jpg$/, '-klein.jpg')
export const middenPad = (pad: string) => pad.replace(/\.jpg$/, '-midden.jpg')

// ---------- Verkleinen ----------

export async function laadBeeld(bestand: Blob) {
  if ('createImageBitmap' in window) {
    try {
      const bm = await createImageBitmap(bestand, { imageOrientation: 'from-image' } as ImageBitmapOptions)
      return { bron: bm as CanvasImageSource, b: bm.width, h: bm.height, sluit: () => bm.close() }
    } catch {
      // Valt terug op <img> hieronder
    }
  }
  const url = URL.createObjectURL(bestand)
  const img = new Image()
  img.src = url
  try {
    await img.decode()
  } catch {
    URL.revokeObjectURL(url)
    // HEIC/HEIF (iPhone, sommige Android-camera's): Safari leest het zelf, Chrome niet. Dan omzetten.
    if (await isHeicBestand(bestand)) return laadHeic(bestand)
    throw new Error('Dit bestand kan de app niet lezen. Kies een foto (JPEG of PNG).')
  }
  return {
    bron: img as CanvasImageSource,
    b: img.naturalWidth,
    h: img.naturalHeight,
    sluit: () => URL.revokeObjectURL(url),
  }
}

/** Is dit een HEIC/HEIF-bestand? Op het type, of op de kop van het bestand ('ftyp' + merk). */
export async function isHeicBestand(bestand: Blob): Promise<boolean> {
  if (/hei[cf]/i.test(bestand.type)) return true
  const kop = new Uint8Array(await bestand.slice(0, 32).arrayBuffer())
  const tekst = String.fromCharCode(...kop)
  return tekst.slice(4, 8) === 'ftyp' && /heic|heix|hevc|hevx|heim|heis|mif1|msf1/.test(tekst.slice(8))
}

/**
 * HEIC omzetten met libheif (pakket heic-to, ~2,5 MB). Alleen geladen als het nodig is, en niet
 * vooraf bewaard (dan zou iedereen hem bij het installeren binnenhalen): de eerste keer is bereik nodig.
 */
async function laadHeic(bestand: Blob) {
  let heicTo: typeof import('heic-to').heicTo
  try {
    ;({ heicTo } = await import('heic-to'))
  } catch {
    throw new Error(
      'Dit is een HEIC-foto. Om die om te zetten heeft de app één keer bereik nodig: probeer het zo opnieuw. Of zet je camera op JPEG (‘Meest compatibel’).',
    )
  }
  try {
    const bm = await heicTo({ blob: bestand, type: 'bitmap' })
    return { bron: bm as CanvasImageSource, b: bm.width, h: bm.height, sluit: () => bm.close() }
  } catch {
    throw new Error('Deze HEIC-foto kan de app niet lezen. Zet je camera op JPEG (‘Meest compatibel’) of kies een andere foto.')
  }
}

/**
 * Display P3 (de rijkere kleuren van iPhones en nieuwere Android-telefoons): kan deze browser een
 * canvas in P3 (Chrome 111+, Safari 15.2+)? Dan blijven felle kleuren (rood jack, blauwe lucht) zo
 * fel, en krijgt de JPEG een P3-profiel. Anders zet het canvas alles om naar sRGB.
 */
const kanP3 = (() => {
  try {
    const ctx = document.createElement('canvas').getContext('2d', { colorSpace: 'display-p3' })
    return ctx?.getContextAttributes?.().colorSpace === 'display-p3'
  } catch {
    return false
  }
})()

/** Heeft de foto een Display-P3-profiel? (iPhone; de naam staat in het profiel, gewoon of in UTF-16) */
async function heeftP3(bestand: Blob): Promise<boolean> {
  const kop = new Uint8Array(await bestand.slice(0, 256 * 1024).arrayBuffer())
  const zoek = (naald: number[]) => {
    outer: for (let i = 0; i <= kop.length - naald.length; i++) {
      for (let j = 0; j < naald.length; j++) if (kop[i + j] !== naald[j]) continue outer
      return true
    }
    return false
  }
  const ascii = [...'Display P3'].map((c) => c.charCodeAt(0))
  const utf16 = ascii.flatMap((c) => [0, c])
  return zoek(ascii) || zoek(utf16)
}

/** Lange zijde en JPEG-kwaliteit per versie; een panorama (langer dan 2 : 1) mag breder */
export const VERSIES = {
  groot: { lang: 2560, pano: 4000, kwaliteit: 0.88, maxBytes: 2_800_000 },
  midden: { lang: 1280, pano: 2048, kwaliteit: 0.85, maxBytes: 900_000 },
  klein: { lang: 640, pano: 640, kwaliteit: 0.8, maxBytes: 250_000 },
} as const
/** Lager niet: daaronder komen blokjes en banding in luchten en sneeuw */
const MIN_KWALITEIT = 0.8

const naarBlob = (canvas: HTMLCanvasElement, kwaliteit: number) =>
  new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', kwaliteit))

/**
 * Eén versie als JPEG: in stappen verkleind (scherp), met de gewenste kwaliteit. Te groot? Dan in
 * kleine stapjes minder kwaliteit, maar nooit onder 0,8; daarna 15 % kleiner. Geeft ook het canvas
 * terug, zodat de volgende (kleinere) versie daaruit gemaakt kan worden.
 */
async function maakVersie(
  bron: CanvasImageSource,
  b: number,
  h: number,
  v: (typeof VERSIES)[keyof typeof VERSIES],
  kleur?: PredefinedColorSpace,
) {
  const pano = Math.max(b, h) / Math.min(b, h) > 2
  let lang = Math.min(Math.max(b, h), pano ? v.pano : v.lang)
  for (let poging = 0; poging < 6; poging++) {
    const s = lang / Math.max(b, h)
    const w = Math.max(1, Math.round(b * s))
    const hh = Math.max(1, Math.round(h * s))
    const canvas = verkleinScherp(bron, 0, 0, b, h, w, hh, kleur)
    for (let q = v.kwaliteit; q >= MIN_KWALITEIT - 0.001; q -= 0.04) {
      const blob = await naarBlob(canvas, q)
      if (blob && blob.size <= v.maxBytes) return { blob, canvas, breedte: w, hoogte: hh }
    }
    lang = Math.round(lang * 0.85)
  }
  throw new Error('De foto kon niet klein genoeg gemaakt worden')
}

export interface Verkleind {
  groot: Blob
  /** Sinds de drie versies (december 2026); wachtende foto's van daarvoor hebben hem niet */
  midden?: Blob
  klein: Blob
  /** Maat van de grote versie */
  breedte: number
  hoogte: number
  /** Wanneer de foto genomen is (ISO), zie opnamemoment(). Ontbreekt bij oudere wachtende foto's. */
  genomen?: string
}

/**
 * Wanneer is de foto genomen? Eerst uit de EXIF van de foto zelf, anders de datum van het bestand,
 * anders nu (bij een foto die je net maakt klopt dat). Nooit in de toekomst.
 */
export async function opnamemoment(bestand: Blob, nu = Date.now()): Promise<Date> {
  let t: number | null = null
  try {
    const exif = leesExifDatum(await bestand.slice(0, 256 * 1024).arrayBuffer())
    if (exif) {
      // Met tijdzone als de telefoon die meeschreef, anders als tijd in Nederland/Frankrijk
      t = exif.offset ? new Date(`${exif.lokaal}${exif.offset}`).getTime() : lokaalNaarDate(exif.lokaal).getTime()
    }
  } catch {
    // Geen leesbare EXIF: dan de terugval hieronder
  }
  if ((t === null || Number.isNaN(t)) && bestand instanceof File && bestand.lastModified > 0) t = bestand.lastModified
  if (t === null || Number.isNaN(t) || t > nu) t = nu
  return new Date(t)
}

/** Verkleint een gekozen foto tot drie versies (groot, midden, klein); zie VERSIES */
export async function verklein(bestand: Blob): Promise<Verkleind> {
  const genomen = (await opnamemoment(bestand)).toISOString()
  const beeld = await laadBeeld(bestand)
  // Een foto met P3-profiel blijft in P3 (als de browser dat kan); de rest gewoon sRGB
  const kleur: PredefinedColorSpace | undefined = kanP3 && (await heeftP3(bestand)) ? 'display-p3' : undefined
  try {
    const groot = await maakVersie(beeld.bron, beeld.b, beeld.h, VERSIES.groot, kleur)
    // Elke kleinere versie uit de vorige: sneller, en net zo scherp
    const midden = await maakVersie(groot.canvas, groot.breedte, groot.hoogte, VERSIES.midden, kleur)
    const klein = await maakVersie(midden.canvas, midden.breedte, midden.hoogte, VERSIES.klein, kleur)
    return { groot: groot.blob, midden: midden.blob, klein: klein.blob, breedte: groot.breedte, hoogte: groot.hoogte, genomen }
  } finally {
    beeld.sluit()
  }
}

/** Verkleint in stappen van hooguit de helft: veel scherper dan in één keer van 4000 naar 960 px */
function verkleinScherp(
  bron: CanvasImageSource,
  x: number,
  y: number,
  b: number,
  h: number,
  doelB: number,
  doelH: number,
  kleur?: PredefinedColorSpace,
) {
  const instellingen: CanvasRenderingContext2DSettings = kleur ? { colorSpace: kleur } : {}
  let canvas = document.createElement('canvas')
  let ctx = canvas.getContext('2d', instellingen)
  if (!ctx) throw new Error('Verkleinen lukt niet in deze browser')
  let w = b
  let hh = h
  // Eerst de uitsnede zelf (op ware grootte, maar nooit groter dan 4× het doel)
  const start = Math.min(1, (doelB * 4) / b)
  w = Math.round(b * start)
  hh = Math.round(h * start)
  canvas.width = w
  canvas.height = hh
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bron, x, y, b, h, 0, 0, w, hh)
  while (w / 2 >= doelB) {
    const volgende = document.createElement('canvas')
    volgende.width = Math.round(w / 2)
    volgende.height = Math.round(hh / 2)
    const c2 = volgende.getContext('2d', instellingen)
    if (!c2) break
    c2.imageSmoothingEnabled = true
    c2.imageSmoothingQuality = 'high'
    c2.drawImage(canvas, 0, 0, volgende.width, volgende.height)
    canvas = volgende
    ctx = c2
    w = volgende.width
    hh = volgende.height
  }
  if (w === doelB && hh === doelH) return canvas
  const eind = document.createElement('canvas')
  eind.width = doelB
  eind.height = doelH
  const ce = eind.getContext('2d', instellingen)
  if (!ce) throw new Error('Verkleinen lukt niet in deze browser')
  ce.imageSmoothingEnabled = true
  ce.imageSmoothingQuality = 'high'
  ce.drawImage(canvas, 0, 0, doelB, doelH)
  return eind
}

/**
 * Snijdt een rechthoek uit de foto (in pixels van de foto, na draaien volgens EXIF) en maakt er
 * een JPEG van, max. `uitBreedte` px breed (de profielfoto: staand 4:5, zoals het spelerskaartje).
 * Door de canvas gaan alle EXIF-gegevens (ook de locatie) eraf.
 */
export async function snijUit(
  bestand: Blob,
  uitsnede: { x: number; y: number; b: number; h: number },
  uitBreedte = 960,
  maxBytes = 350_000,
): Promise<Blob> {
  const beeld = await laadBeeld(bestand)
  try {
    let doelB = Math.max(1, Math.round(Math.min(uitBreedte, uitsnede.b)))
    for (let poging = 0; poging < 5; poging++) {
      const doelH = Math.max(1, Math.round((doelB * uitsnede.h) / uitsnede.b))
      const canvas = verkleinScherp(beeld.bron, uitsnede.x, uitsnede.y, uitsnede.b, uitsnede.h, doelB, doelH)
      for (const kwaliteit of [0.88, 0.82, 0.76]) {
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', kwaliteit))
        if (blob && blob.size <= maxBytes) return blob
      }
      doelB = Math.round(doelB * 0.85)
    }
    throw new Error('De foto kon niet klein genoeg gemaakt worden')
  } finally {
    beeld.sluit()
  }
}

// ---------- Uploaden en verwijderen ----------

const FOUTEN: Record<string, string> = {
  geen_naam: 'Je naam is nog niet doorgegeven aan de server. Kies je naam op Home en probeer het zo opnieuw.',
}

const foutTekst = (e: unknown) => {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)
  return FOUTEN[m] ?? m
}

/** Bestaat dit bestand of deze foto al? (een eerdere poging die toch gelukt was) */
const bestaatAl = (e: unknown) => {
  const f = e as { message?: string; statusCode?: string | number; code?: string; error?: string }
  return (
    String(f?.statusCode) === '409' ||
    f?.code === '23505' ||
    /already exists|duplicate/i.test(`${f?.message ?? ''} ${f?.error ?? ''}`)
  )
}

/**
 * Uploadt beide versies en legt de foto vast. Geeft een foutmelding terug, of null als het gelukt is.
 * `id` hoort vast bij deze ene foto: een nieuwe poging met hetzelfde id (na een time-out of als de
 * app halverwege dichtging) zet hem er nooit twee keer op.
 */
/** Wat er bij het insturen over de challenge meegaat (punten, zichtbaar en bron sinds migratie 0018) */
export interface BewijsInfo {
  id: string
  titel: string
  punten?: number
  zichtbaar?: 'iedereen' | 'redactie'
  bron?: 'camera' | 'galerij'
  /** Kort onderschrift (migratie 0019) */
  onderschrift?: string
}

/** De server kent een kolom nog niet (migratie nog niet gedraaid) */
export const onbekendeKolom = (e: { code?: string; message?: string } | null | undefined) =>
  !!e && (e.code === '42703' || e.code === 'PGRST204' || /column/i.test(e.message ?? ''))

export async function uploadFoto(
  foto: Verkleind,
  challenge: BewijsInfo,
  id: string = crypto.randomUUID(),
): Promise<string | null> {
  const cb = supabase()
  const b = backendStand()
  if (!cb || b.status !== 'verbonden' || !b.userId) return 'Geen verbinding. Uploaden kan alleen met internet.'
  if (!b.gekoppeld) return FOUTEN.geen_naam
  const c = await cb
  const pad = `${b.userId}/${id}.jpg`
  const opslag = c.storage.from(BUCKET)
  try {
    // Eerst midden + klein (samen zo groot als vroeger groot + klein): dan staat de foto op de
    // muur. Een wachtende foto van vóór de drie versies heeft geen midden: dan groot + klein.
    const versies: [string, Blob][] = foto.midden
      ? [[middenPad(pad), foto.midden], [kleinPad(pad), foto.klein]]
      : [[pad, foto.groot], [kleinPad(pad), foto.klein]]
    const uit = await Promise.all(versies.map(([p, blob]) => opslag.upload(p, blob, { contentType: 'image/jpeg', upsert: false })))
    for (const u of uit) if (u.error && !bestaatAl(u.error)) throw u.error
    const rij: Record<string, unknown> = {
      pad,
      challenge_id: challenge.id,
      challenge_titel: challenge.titel.slice(0, 120),
      breedte: foto.breedte,
      hoogte: foto.hoogte,
      // naam en kamer vult de server zelf in
    }
    const extra: Record<string, unknown> = {}
    if (challenge.punten !== undefined) extra.punten = Math.max(0, Math.min(100, Math.round(challenge.punten)))
    if (challenge.zichtbaar) extra.zichtbaar = challenge.zichtbaar
    if (challenge.bron) extra.bron = challenge.bron
    const onderschrift = challenge.onderschrift?.trim().slice(0, 140)
    // 'genomen' neemt de server alleen over als het geloofwaardig is (zie migratie 0016)
    if (foto.genomen) rij.genomen = foto.genomen
    // Eerst alles; kent de server een kolom nog niet (migratie 0019 of 0018 niet gedraaid), dan met minder
    const pogingen = [...(onderschrift ? [{ ...rij, ...extra, onderschrift }] : []), { ...rij, ...extra }, rij]
    let error: { code?: string; message?: string } | null = null
    for (const p of pogingen) {
      ;({ error } = await c.from('fotos').insert(p))
      if (!error || !onbekendeKolom(error)) break
    }
    // Migratie 0016 nog niet gedraaid: dan ook zonder opnamemoment
    if (error && rij.genomen && /genomen/.test(error.message ?? '')) {
      delete rij.genomen
      ;({ error } = await c.from('fotos').insert(rij))
    }
    // Staat er al: een eerdere poging is toch aangekomen
    if (error && !bestaatAl(error)) throw error
    meldWijziging()
    // De grote versie daarna, op de achtergrond (bewaard op deze telefoon tot hij aankomt)
    if (foto.midden) await grootLater(pad, foto.groot)
    return null
  } catch (e) {
    // Bestanden van een foto die al op de muur staat, laat de server hier niet weghalen (0009)
    await opslag.remove([pad, middenPad(pad), kleinPad(pad)]).catch(() => {})
    return `Uploaden lukte niet: ${foutTekst(e)}`
  }
}

/**
 * Hoe de grote versie later verstuurd wordt. fotowachtrij.ts meldt zich hier aan (bewaart hem in
 * IndexedDB en probeert tot hij aankomt); zonder wachtrij gaat hij meteen, één poging.
 */
let grootLater: (pad: string, groot: Blob) => Promise<void> = async (pad, groot) => {
  void uploadGroot(pad, groot)
}
export const zetGrootLater = (f: (pad: string, groot: Blob) => Promise<void>) => void (grootLater = f)

/** Uploadt de grote versie van een foto die al op de muur staat. Geeft een foutmelding, of null. */
export async function uploadGroot(pad: string, groot: Blob): Promise<string | null> {
  const cb = supabase()
  const b = backendStand()
  if (!cb || b.status !== 'verbonden') return 'Geen verbinding.'
  const { error } = await (await cb).storage.from(BUCKET).upload(pad, groot, { contentType: 'image/jpeg', upsert: false })
  return error && !bestaatAl(error) ? `Uploaden lukte niet: ${foutTekst(error)}` : null
}

/**
 * Haalt een foto weg: eerst de rij (dan staat hij nergens meer), daarna de bestanden. Je eigen
 * bestanden mag je pas opruimen als er geen foto meer naar verwijst (migratie 0009); vanaf een
 * ander apparaat lukt dat niet, dan blijven de bestanden onzichtbaar achter.
 */
export async function verwijderFoto(f: Foto): Promise<string | null> {
  const cb = supabase()
  if (!cb || backendStand().status !== 'verbonden') return 'Geen verbinding. Weghalen kan alleen met internet.'
  const c = await cb
  const { data, error: e1 } = await c.from('fotos').delete().eq('id', f.id).select('id')
  if (e1) return `Weghalen lukte niet: ${e1.message}`
  if (!data?.length) return 'Weghalen lukte niet: deze foto is niet (meer) van jou.'
  await c.storage.from(BUCKET).remove([f.pad, middenPad(f.pad), kleinPad(f.pad)]).catch(() => {})
  meldWijziging()
  return null
}

/**
 * Jurykeuze aan of uit (alleen beheerders; de server geeft de maker er 10 punten voor, zie
 * migratie 0017). Geeft een foutmelding terug, of null als het gelukt is.
 */
export async function zetJury(f: Foto, aan: boolean): Promise<string | null> {
  const cb = supabase()
  if (!cb || backendStand().status !== 'verbonden') return 'Geen verbinding.'
  const { data, error } = await (await cb).from('fotos').update({ jury: aan }).eq('id', f.id).select('id')
  if (error) return `Lukte niet: ${error.message}`
  if (!data?.length) return 'Alleen de redactie (de jury) kan dit.'
  f.jury = aan
  meldWijziging()
  return null
}

// ---------- Downloaden (jaarboek) ----------

/** Alle foto's (zonder links), oudste eerst; optioneel alleen tussen twee momenten */
export async function alleFotos(van?: Date, tot?: Date): Promise<Foto[]> {
  // Testmodus met testdata: oud naar nieuw, net als hieronder
  if (testDataAan()) return testFotos(van, tot).reverse()
  const cb = supabase()
  if (!cb) throw new Error('Geen verbinding.')
  const c = await cb
  const uit: Foto[] = []
  // Per 1000 (zoveel geeft de server maximaal in één keer)
  for (let begin = 0; ; begin += 1000) {
    let q = c.from('fotos').select('id, user_id, naam, kamer, challenge_id, challenge_titel, pad, breedte, hoogte, gemaakt, genomen')
    // Alleen wat in het clubblad staat (migratie 0018); zonder die migratie staat alles erin
    if (await heeftBeoordeling()) q = q.eq('status', 'goed').eq('zichtbaar', 'iedereen')
    if (van) q = q.gte('genomen', van.toISOString())
    if (tot) q = q.lt('genomen', tot.toISOString())
    const { data, error } = await q.order('genomen', { ascending: true }).order('id').range(begin, begin + 999)
    if (error) throw error
    uit.push(...((data ?? []) as Foto[]))
    if (!data || data.length < 1000) return uit
  }
}

/**
 * Pakt de grote versies van deze foto's in één zip en biedt die aan als download. `naamVan` geeft
 * per foto de naam in de zip (met map). Haalt er een paar tegelijk op (niet via de service worker,
 * die is voor de kleine versies). `opVoortgang(klaar, totaal)` tijdens het ophalen.
 */
export async function downloadZip(
  fotos: Foto[],
  zipNaam: string,
  naamVan: (f: Foto) => string,
  opVoortgang?: (klaar: number, totaal: number) => void,
): Promise<{ mislukt: number }> {
  const cb = supabase()
  if (!cb) throw new Error('Geen verbinding.')
  const opslag = (await cb).storage.from(BUCKET)
  const { ZipMaker } = await import('./zip')
  const zip = new ZipMaker()
  let klaar = 0
  let mislukt = 0
  let volgende = 0
  // Op volgorde in de zip, ook al komen ze in willekeurige volgorde binnen
  const binnen = new Map<number, Uint8Array | null>()
  let teSchrijven = 0
  const schrijf = () => {
    while (binnen.has(teSchrijven)) {
      const data = binnen.get(teSchrijven)
      const f = fotos[teSchrijven]
      binnen.delete(teSchrijven)
      if (data) zip.voegToe(naamVan(f), data, momentVan(f))
      teSchrijven++
    }
  }
  const werker = async () => {
    while (volgende < fotos.length) {
      const i = volgende++
      let data: Uint8Array | null = null
      for (let poging = 0; poging < 4 && !data; poging++) {
        // De laatste poging: de middenversie (de grote kan nog onderweg zijn van de telefoon van de maker)
        const { data: blob } = await opslag.download(poging < 3 ? fotos[i].pad : middenPad(fotos[i].pad))
        if (blob) data = new Uint8Array(await blob.arrayBuffer())
      }
      if (!data) mislukt++
      binnen.set(i, data)
      schrijf()
      opVoortgang?.(++klaar, fotos.length)
    }
  }
  await Promise.all([werker(), werker(), werker(), werker()])
  if (!zip.aantalBestanden) throw new Error("Geen enkele foto kon worden opgehaald.")
  const url = URL.createObjectURL(zip.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = zipNaam
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Even laten staan, anders breekt een trage download af
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return { mislukt }
}

/** Welke versies een foto (nog) niet heeft: dan direct de andere vragen */
const ontbreekt = new Set<string>()

/**
 * Tijdelijke link naar de middenversie of de grote versie. Ontbreekt die (een foto van vóór de drie
 * versies heeft geen midden; de grote kan nog onderweg zijn), dan de andere.
 */
export async function linkVoor(f: Foto, versie: 'midden' | 'groot'): Promise<string | null> {
  if (isTestId(f.id)) return f.klein ?? null
  const cb = supabase()
  if (!cb) return null
  const opslag = (await cb).storage.from(BUCKET)
  const paden = versie === 'midden' ? [middenPad(f.pad), f.pad] : [f.pad, middenPad(f.pad)]
  for (const p of paden) {
    if (ontbreekt.has(p)) continue
    const { data, error } = await opslag.createSignedUrl(p, LINK_GELDIG)
    if (data?.signedUrl) return data.signedUrl
    // Niet gevonden: onthouden (een ontbrekende grote versie kan later nog komen, dus die niet)
    if (error && p !== f.pad && /not.?found|404|object/i.test(`${error.message} ${(error as { statusCode?: string }).statusCode ?? ''}`)) ontbreekt.add(p)
  }
  return null
}

// ---------- Ophalen ----------

const wijzigingLuisteraars = new Set<() => void>()
export const meldWijziging = () => wijzigingLuisteraars.forEach((f) => f())
/** Luister naar fotowijzigingen van deze telefoon (insturen, weghalen, beoordelen) */
export function opFotoWijziging(f: () => void) {
  wijzigingLuisteraars.add(f)
  return () => void wijzigingLuisteraars.delete(f)
}

/** Kent de server de beoordeling al (migratie 0018)? Eén keer per app-start nagevraagd. */
let beoordelingBekend: Promise<boolean> | null = null
export function heeftBeoordeling(): Promise<boolean> {
  const cb = supabase()
  if (!cb) return Promise.resolve(false)
  beoordelingBekend ??= cb.then(async (c) => {
    const { error } = await c.from('fotos').select('status').limit(1)
    // Een andere fout (bijv. geen bereik): straks opnieuw vragen
    if (error && error.code !== '42703') beoordelingBekend = null
    return !error
  })
  return beoordelingBekend
}

/*
 * Onthouden, zodat foto's er direct staan als je terugkomt op een scherm (Home wordt bij elke
 * tabwissel opnieuw opgebouwd) en bij het openen van de app:
 * - de laatst opgehaalde lijst per aantal;
 * - de tijdelijke links per foto. Een nieuwe link is voor de browser een nieuwe afbeelding (die
 *   dan opnieuw laadt), dus een link wordt pas vervangen als hij bijna verloopt.
 */
type Lijst = { fotos: Foto[]; meer: boolean }
type Link = { url: string; tot: number }

/*
 * Ook bewaard op het apparaat, zodat de foto's er bij het openen van de app meteen staan. De
 * afbeeldingen zelf bewaart de service worker (op pad, los van de link; zie vite.config.ts), dus
 * ook een verlopen link toont de foto nog uit de cache tot de nieuwe lijst binnen is.
 */
const BEWAAR_SLEUTEL = 'fotocache'
const BEWAAR_MAX = 60

const bewaard = lees<{ lijsten?: [number, Lijst][]; links?: [string, Link][] }>(BEWAAR_SLEUTEL, {})
const lijstCache = new Map<number, Lijst>(Array.isArray(bewaard?.lijsten) ? bewaard.lijsten : [])
const linkCache = new Map<string, Link>(Array.isArray(bewaard?.links) ? bewaard.links : [])
/** Een link die korter dan dit nog geldig is, wordt vernieuwd (ruim binnen het verversen elke 45 min) */
const LINK_MARGE = 20 * 60_000

function bewaarCache() {
  const lijsten = [...lijstCache].filter(([n]) => n <= BEWAAR_MAX)
  const nodig = new Set(lijsten.flatMap(([, l]) => l.fotos.map((f) => kleinPad(f.pad))))
  for (const p of linkCache.keys()) if (!nodig.has(p)) linkCache.delete(p)
  schrijf(BEWAAR_SLEUTEL, { lijsten, links: [...linkCache] })
}

/** De nieuwste foto's, met tijdelijke links naar de kleine versies. Ververst live. */
export function useFotos(aantal: number, actief = true) {
  const [fotos, setFotos] = useState<Foto[] | null>(() => lijstCache.get(aantal)?.fotos ?? null)
  const [mislukt, setMislukt] = useState(false)
  const [limiet, setLimiet] = useState(aantal)
  const [meer, setMeer] = useState(() => lijstCache.get(aantal)?.meer ?? false)
  const weg = useRef(false)
  /** Tijdstip van het laatste gelukte ophalen */
  const opgehaald = useRef(0)
  // Testmodus met testdata (lib/testdata.ts): niets ophalen, niets bewaren
  useTestVersie()
  const test = testDataAan()

  const ververs = useCallback(async () => {
    const cb = supabase()
    const status = backendStand().status
    if (!cb || status === 'offline' || status === 'uit') {
      setMislukt(true)
      return
    }
    try {
      const c = await cb
      /*
       * Nog aan het verbinden (bij het openen van de app): niet wachten op de hele controle, maar
       * meteen ophalen als dit apparaat al een sessie heeft. Supabase ververst een verlopen sessie
       * zelf eerst. Zonder sessie (eerste keer) wachten tot er verbinding is.
       */
      if (status === 'verbinden' && !(await c.auth.getSession()).data.session) return
      const velden = 'id, user_id, naam, kamer, challenge_id, challenge_titel, pad, breedte, hoogte, gemaakt, genomen'
      // Op volgorde van het moment dat de foto genomen is
      // Op de muur alleen wat de redactie plaatste en voor iedereen is (migratie 0018)
      const haal = (v: string, alleenGeplaatst = false) => {
        let q = c.from('fotos').select(v)
        if (alleenGeplaatst) q = q.eq('status', 'goed').eq('zichtbaar', 'iedereen')
        return q.order('genomen', { ascending: false }).order('gemaakt', { ascending: false }).limit(limiet + 1)
      }
      // Met onderschrift (0019); kent de server dat (of de redactie, 0018) nog niet, dan met minder
      let { data, error } = await haal(`${velden}, jury, status, onderschrift`, true)
      if (error?.code === '42703') ({ data, error } = await haal(`${velden}, jury, status`, true))
      if (error?.code === '42703') ({ data, error } = await haal(`${velden}, jury`))
      // Migratie 0017 nog niet gedraaid (kolom 'jury' bestaat niet): zonder jurykeuze
      if (error?.code === '42703') ({ data, error } = await haal(velden))
      if (error) throw error
      const rijen = (data ?? []) as unknown as Foto[]
      const zichtbaar = rijen.slice(0, limiet)
      // Alleen nieuwe links vragen voor foto's zonder (nog lang genoeg) geldige link
      const t = Date.now()
      const nodig = zichtbaar.map((f) => kleinPad(f.pad)).filter((p) => (linkCache.get(p)?.tot ?? 0) - t < LINK_MARGE)
      if (nodig.length) {
        const { data: links, error: e2 } = await c.storage.from(BUCKET).createSignedUrls(nodig, LINK_GELDIG)
        if (e2) throw e2
        for (const l of links ?? []) {
          if (l.path && l.signedUrl) linkCache.set(l.path, { url: l.signedUrl, tot: t + LINK_GELDIG * 1000 })
        }
      }
      for (const f of zichtbaar) f.klein = linkCache.get(kleinPad(f.pad))?.url
      const heeftMeer = rijen.length > limiet
      lijstCache.set(limiet, { fotos: zichtbaar, meer: heeftMeer })
      bewaarCache()
      opgehaald.current = Date.now()
      if (weg.current) return
      setFotos(zichtbaar)
      setMeer(heeftMeer)
      setMislukt(false)
    } catch {
      // Tijdens het verbinden nog geen melding: zodra er verbinding is, volgt een nieuwe poging
      if (!weg.current && backendStand().status !== 'verbinden') setMislukt(true)
    }
  }, [limiet])

  useEffect(() => {
    weg.current = false
    if (!actief || !backendIngesteld || test) return
    let wacht: number | undefined
    let kanaal: RealtimeChannel | null = null
    const straks = () => {
      window.clearTimeout(wacht)
      wacht = window.setTimeout(() => void ververs(), 800)
    }
    void ververs()
    // Links verlopen na een uur: ruim daarvoor verversen
    const id = window.setInterval(() => void ververs(), 45 * 60_000)
    let vorige = backendStand().status
    const stop = abonneerBackend(() => {
      const nu = backendStand().status
      // Net verbonden: meteen ophalen, tenzij dat tijdens het verbinden al gelukt is
      if (nu === 'verbonden' && vorige !== 'verbonden' && Date.now() - opgehaald.current > 10_000) void ververs()
      if (nu === 'offline') setMislukt(true)
      vorige = nu
    })
    wijzigingLuisteraars.add(straks)
    const cb = supabase()
    void cb?.then((c) => {
      if (weg.current) return
      kanaal = c.channel(`fotos-${aantal}-${Math.random().toString(36).slice(2, 7)}`)
      kanaal.on('postgres_changes', { event: '*', schema: 'public', table: 'fotos' }, straks).subscribe()
    })
    return () => {
      weg.current = true
      window.clearTimeout(wacht)
      window.clearInterval(id)
      stop()
      wijzigingLuisteraars.delete(straks)
      if (kanaal) void cb?.then((c) => c.removeChannel(kanaal!))
    }
  }, [actief, ververs, aantal, test])

  if (test) {
    const alle = testFotos()
    return { fotos: alle.slice(0, limiet), mislukt: false, meer: alle.length > limiet, laadMeer: () => setLimiet((l) => l + aantal) }
  }
  return { fotos, mislukt, meer, laadMeer: () => setLimiet((l) => l + aantal) }
}

import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let uitgesteld: BeforeInstallPromptEvent | null = null
let netGeinstalleerd = false
const luisteraars = new Set<() => void>()
const meld = () => luisteraars.forEach((f) => f())

export function vangInstallatieMelding() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    uitgesteld = e as BeforeInstallPromptEvent
    meld()
  })
  window.addEventListener('appinstalled', () => {
    uitgesteld = null
    netGeinstalleerd = true
    meld()
  })
}

export type Platform = 'ios' | 'android' | 'anders'

export function platform(): Platform {
  const ua = navigator.userAgent
  const iPadAlsMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1
  if (/iPhone|iPad|iPod/i.test(ua) || iPadAlsMac) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'anders'
}

/*
 * Waar wordt de app geopend? Bepaalt welke uitleg je krijgt om hem op je beginscherm te zetten
 * (components/InstallatieBanner.tsx). Ontwerp en onderbouwing: design-review/welkom/evaluatie.md.
 */
export type Browser = 'safari' | 'chrome' | 'samsung' | 'firefox' | 'edge' | 'ander'

/** iOS-uitleg: de plek van 'Zet op beginscherm' verschilt per Safari-versie en browser */
export type IosUitleg = 'safari-18' | 'safari-26' | 'safari-27' | 'chrome' | 'ander'

export interface Omgeving {
  os: 'ios' | 'android' | 'computer'
  browser: Browser
  /** In de ingebouwde browser van een andere app (chat-app, Instagram, scanner): daar kan installeren niet */
  inApp: boolean
  /** Naam van die app als we hem herkennen (voor de tekst), anders null */
  app: string | null
  /** Alleen bij Safari op iOS: de Safari-versie (Safari 26+ zet in de UA een bevroren iOS 18_6, dus die niet gebruiken) */
  safariVersie: number | null
  /** iPad (ook als hij zich als Mac voordoet): andere plek van de knoppen in Safari */
  ipad: boolean
}

const APPS: [RegExp, string][] = [
  [/Instagram/, 'Instagram'],
  [/FBAN|FBAV|FB_IAB|FBIOS/, 'Facebook'],
  [/WhatsApp/i, 'WhatsApp'],
  [/LinkedInApp/, 'LinkedIn'],
  [/Snapchat/, 'Snapchat'],
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'],
  [/Line\//, 'LINE'],
  [/\bGSA\//, 'de Google-app'],
]

export function omgeving(ua = navigator.userAgent): Omgeving {
  const os = platform() === 'ios' ? 'ios' : platform() === 'android' ? 'android' : 'computer'
  const app = APPS.find(([re]) => re.test(ua))?.[1] ?? null
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  if (os === 'ios') {
    const browser: Browser = /CriOS/.test(ua) ? 'chrome' : /FxiOS/.test(ua) ? 'firefox' : /EdgiOS/.test(ua) ? 'edge' : /Safari\//.test(ua) ? 'safari' : 'ander'
    // Een ingebouwde browser (WKWebView) heeft geen 'Safari/' in de UA; een losse browser-app wel een eigen naam
    const inApp = app !== null || (browser === 'ander' && !/OPiOS|DuckDuckGo|Brave/.test(ua))
    const v = /Version\/(\d+)/.exec(ua)
    return { os, browser: inApp ? 'ander' : browser, inApp, app, safariVersie: browser === 'safari' && v ? Number(v[1]) : null, ipad }
  }
  if (os === 'android') {
    const browser: Browser = /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox\//.test(ua) ? 'firefox' : /EdgA\//.test(ua) ? 'edge' : /Chrome\//.test(ua) ? 'chrome' : 'ander'
    // Android WebView zet '; wv)' in de UA
    const inApp = app !== null || /; wv\)/.test(ua)
    return { os, browser: inApp ? 'ander' : browser, inApp, app, safariVersie: null, ipad: false }
  }
  return { os, browser: /Edg\//.test(ua) ? 'edge' : /Firefox\//.test(ua) ? 'firefox' : /Chrome\//.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'ander', inApp: false, app, safariVersie: null, ipad: false }
}

export function iosUitleg(o: Omgeving): IosUitleg {
  if (o.browser === 'chrome') return 'chrome'
  if (o.browser !== 'safari') return 'ander'
  const v = o.safariVersie ?? 26
  return v >= 27 ? 'safari-27' : v >= 26 ? 'safari-26' : 'safari-18'
}

/** Draait de app nu zelf als app (vanaf het beginscherm), dus niet in een browsertabblad */
export function draaitAlsApp(): boolean {
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches
  )
}

/** Staat de app op het beginscherm: draait als app, of is net vanuit dit tabblad geïnstalleerd (Android) */
export function isGeinstalleerd(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return (
    netGeinstalleerd ||
    iosStandalone ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches
  )
}

export function useInstallatie() {
  const [, ververs] = useState(0)
  useEffect(() => {
    const f = () => ververs((n) => n + 1)
    luisteraars.add(f)
    return () => {
      luisteraars.delete(f)
    }
  }, [])
  return {
    platform: platform(),
    omgeving: omgeving(),
    geinstalleerd: isGeinstalleerd(),
    alsApp: draaitAlsApp(),
    /** Vanuit dit tabblad geïnstalleerd (appinstalled), terwijl we nog in de browser staan */
    netGeinstalleerd: netGeinstalleerd && !draaitAlsApp(),
    kanDirectInstalleren: uitgesteld !== null,
    async installeer() {
      if (!uitgesteld) return
      const e = uitgesteld
      uitgesteld = null
      await e.prompt()
      await e.userChoice.catch(() => null)
      meld()
    },
  }
}

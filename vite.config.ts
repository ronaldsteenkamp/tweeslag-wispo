import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { splashLijst, splashPng } from './scripts/splash/opstartplaatjes'

// GitHub Pages zet de site op https://<gebruiker>.github.io/<repo-naam>/.
// De workflow geeft de repo-naam mee via BASE_PATH; lokaal valt hij terug op '/tweeslag-wispo/'.
const base = process.env.BASE_PATH ?? '/tweeslag-wispo/'

// Ophogen bij elke wijziging van het app-icoon (zie manifest.icons hieronder). ICOON in
// src/lib/icoonversie.ts alleen ophogen als iPhone-gebruikers Wispo opnieuw moeten toevoegen.
const ICOON_VERSIE = 'c3b'

export default defineConfig({
  base,
  // Versie in Instellingen: de dag van de build
  define: { __BOUWDATUM__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  plugins: [
    react(),
    {
      // Het woordmerk rechtstreeks in het laadscherm van index.html (geen apart verzoek, dus geen leeg moment)
      name: 'logo-in-laadscherm',
      transformIndexHtml: (html) =>
        html.replace(
          '<!--logo-->',
          readFileSync(new URL('./public/img/2slag-wit.svg', import.meta.url), 'utf8')
            .trim()
            .replace(' role="img" aria-label="2slag"', ' class="laden__merk"'),
        ),
    },
    {
      // De lettertypes meteen meeladen met de pagina. Anders vraagt de browser ze pas aan als de
      // JavaScript draait (main.tsx wacht erop), en dat kost de eerste keer openen bijna een seconde.
      name: 'lettertypes-vooraf',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler: (_html, ctx) =>
          Object.keys(ctx.bundle ?? {})
            .filter((f) => /barlow.*\.woff2$/.test(f))
            .map((f) => ({
              tag: 'link',
              attrs: { rel: 'preload', href: `${base}${f}`, as: 'font', type: 'font/woff2', crossorigin: '' },
              injectTo: 'head' as const,
            })),
      },
    },
    {
      // iOS-opstartplaatjes in de opbouw van het laadscherm (zie scripts/splash/opstartplaatjes.ts):
      // links in index.html, en bij de build de plaatjes zelf in dist/
      name: 'ios-opstartplaatjes',
      transformIndexHtml: () =>
        splashLijst().map(({ bestand, media }) => ({
          tag: 'link',
          attrs: { rel: 'apple-touch-startup-image', media, href: `${base}${bestand}` },
          injectTo: 'head' as const,
        })),
      async generateBundle() {
        for (const { bestand, breedte, hoogte, schaal } of splashLijst()) {
          this.emitFile({ type: 'asset', fileName: bestand, source: await splashPng(breedte, hoogte, schaal) })
        }
      },
    },
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      // Iconen worden gemaakt uit public/logo.svg (zie pwa-assets.config.ts); iOS-opstartplaatjes hierboven
      pwaAssets: { config: true, overrideManifestIcons: false },
      manifest: {
        // Vaste identiteit van de app (gelijk aan de oude start_url, dus geïnstalleerde apps blijven dezelfde)
        id: base,
        name: 'Tweeslag Wispo – Les Deux Alpes',
        short_name: 'Tweeslag Wispo',
        description: 'Planning, paklijst, kamers, pistekaart en het spel van de Tweeslag-wintersport.',
        lang: 'nl',
        dir: 'ltr',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        // Tik je later nog eens op de link, dan opent de app die al openstaat (geen tweede venster)
        launch_handler: { client_mode: ['navigate-existing', 'auto'] },
        background_color: '#0d0058',
        theme_color: '#0d0058',
        // Icoon: 2slag in een sterrennacht met La Meije (public/logo.svg en maskable-wispo-*.png,
        // gemaakt met scripts/icoon/maak-icoon.mjs).
        // ICOON_VERSIE ophogen bij een nieuw icoon: Android (Chrome) ziet dan andere icoon-adressen in het
        // manifest en werkt het icoon op het beginscherm van een al geïnstalleerde app zelf bij (binnen
        // een paar dagen, bij het openen; Chrome kan eerst om bevestiging vragen). iOS doet dat nooit.
        icons: ['pwa-64x64', 'pwa-192x192', 'pwa-512x512', 'maskable-wispo-192x192', 'maskable-wispo-512x512'].map(
          (naam) => ({
            src: `${naam}.png?v=${ICOON_VERSIE}`,
            sizes: naam.slice(naam.lastIndexOf('-') + 1),
            type: 'image/png',
            ...(naam.startsWith('maskable') ? { purpose: 'maskable' } : {}),
          }),
        ),
        // Met screenshots toont Chrome op Android een groot installatieblad met beelden i.p.v. een klein
        // dialoogje. Maken: node scripts/installatie-screenshots.mjs (zonder namen in beeld).
        screenshots: [
          ['home', 'Aftellen naar de bus en alles voor vertrek'],
          ['planning', 'De planning van vandaag'],
          ['kaart', 'De pistekaart van Les 2 Alpes, ook zonder bereik'],
        ].map(([naam, label]) => ({
          src: `screenshots/${naam}.jpg`,
          sizes: '1080x2340',
          type: 'image/jpeg',
          form_factor: 'narrow' as const,
          label,
        })),
      },
      workbox: {
        // Cache-first voor de app zelf en de iconen (precache). De pistekaart (1,1 MB) niet: die zou
        // anders meteen bij het eerste bezoek via de QR-code binnenkomen. Zie de runtimeCaching hieronder.
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,ico,woff2}'],
        // Splashscreens haalt iOS zelf op bij het installeren; data gaat via network-first hieronder.
        // Screenshots haalt alleen Chrome op, bij het installeren.
        // heic-to (HEIC omzetten, ~3 MB): alleen ophalen als iemand een HEIC-foto kiest
        globIgnores: ['**/apple-splash-*', 'data/**', 'screenshots/**', 'img/pistekaart.webp', 'assets/heic-to-*.js'],
        // Ruim genoeg voor een grote, officiële pistekaart
        maximumFileSizeToCacheInBytes: 25 * 1024 * 1024,
        clientsClaim: true,
        // Pushmeldingen tonen en openen (public/push-sw.js)
        importScripts: ['push-sw.js'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // De HEIC-omzetter: na de eerste keer bewaard, zodat hij daarna ook zonder bereik werkt
            urlPattern: /\/assets\/heic-to-[^/]+\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'tweeslag-heic',
              expiration: { maxEntries: 2 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // De pistekaart: bewaard zodra hij één keer geladen is (Kaart openen, of vanzelf op de achtergrond
            // in de app op het beginscherm: lib/pistekaartBewaren.ts). Daarna meteen uit de cache, ook zonder
            // bereik; met bereik wordt op de achtergrond een nieuwe kaart opgehaald (zelfde bestandsnaam).
            urlPattern: /\/img\/pistekaart\.webp$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'tweeslag-kaart',
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Network-first voor de JSON-data: nieuwe versie als er bereik is, anders de bewaarde.
            // Op de berg is het bereik vaak traag: na 2 seconden wachten de bewaarde versie (de nieuwe
            // komt dan bij een volgende keer openen). Stale-while-revalidate zou altijd eerst de oude
            // tonen, ook bij goed bereik, en dan zie je een nieuwe planning of kamerverdeling pas later.
            urlPattern: /\/data\/[^/]+\.json$/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'tweeslag-data',
              networkTimeoutSeconds: 2,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // De grote versie van een fotomuurfoto (<user_id>/<id>.jpg, 2560 px, alleen bij inzoomen):
            // een eigen cache met minder plekken, zodat hij de lichte versies er niet uit duwt.
            urlPattern: ({ url }) => /^\/storage\/v1\/object\/sign\/fotos\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'tweeslag-fotos-groot',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 24 * 3600, purgeOnQuotaError: true },
              plugins: [
                {
                  // Een <img> vraagt 'no-cors' en krijgt dan een ondoorzichtig antwoord (status 0, ook
                  // bij een fout). Supabase staat CORS toe, dus zo zien we de echte status.
                  requestWillFetch: async ({ request }) =>
                    new Request(request.url, { mode: 'cors', credentials: 'omit' }),
                  // Alleen echte foto's bewaren, nooit een foutmelding (bijv. een verlopen link)
                  cacheWillUpdate: async ({ response }) =>
                    response.status === 200 && (response.headers.get('content-type') ?? '').startsWith('image/')
                      ? response
                      : null,
                },
                {
                  cacheKeyWillBeUsed: async ({ request }) => {
                    const u = new URL(request.url)
                    u.search = ''
                    return u.href
                  },
                },
              ],
            },
          },
          {
            // Foto's van de fotomuur (privé-bucket, tijdelijke links). Een foto verandert nooit (elk
            // pad is uniek), dus cache-first op het pad zonder de token: ook met een nieuwe of
            // verlopen link staat de foto er meteen, ook bij het openen van de app en zonder bereik.
            // Een functie en geen regex: Workbox laat een regex op een ander domein (Supabase) alleen
            // gelden als hij vanaf het begin van de url past, dus /\/storage\/.../ werd nooit gebruikt.
            // Alles behalve de grote versies van de fotomuur (klein, midden, profielfoto's, de
            // groepsfoto): veel, want licht. De grote versie (2560 px, alleen bij inzoomen) staat in
            // een eigen, kleinere cache (de regel hierboven).
            urlPattern: ({ url }) => url.pathname.startsWith('/storage/v1/object/sign/fotos/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'tweeslag-fotos',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 24 * 3600, purgeOnQuotaError: true },
              plugins: [
                {
                  // Een <img> vraagt 'no-cors' en krijgt dan een ondoorzichtig antwoord (status 0, ook
                  // bij een fout). Supabase staat CORS toe, dus zo zien we de echte status.
                  requestWillFetch: async ({ request }) =>
                    new Request(request.url, { mode: 'cors', credentials: 'omit' }),
                  // Alleen echte foto's bewaren, nooit een foutmelding (bijv. een verlopen link)
                  cacheWillUpdate: async ({ response }) =>
                    response.status === 200 && (response.headers.get('content-type') ?? '').startsWith('image/')
                      ? response
                      : null,
                },
                {
                  cacheKeyWillBeUsed: async ({ request }) => {
                    const u = new URL(request.url)
                    u.search = ''
                    return u.href
                  },
                },
              ],
            },
          },
        ],
      },
    }),
  ],
})

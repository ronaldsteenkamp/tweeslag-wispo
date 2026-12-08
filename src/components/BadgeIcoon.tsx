import type { BadgeId } from '../lib/badges'

/*
 * Eigen lijn-iconen voor de badges (24×24, ronde uiteinden), in dezelfde stijl als Icoon.tsx.
 * De badge zelf is een rond stickertje in de kleur van zijn soort (zie .badge--<soort> in profiel.css).
 */
const PADEN: Record<BadgeId, string> = {
  // Voorbereiding
  'open-boek': 'M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6.5v13',
  bijnaam: 'M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.5 1.5 0 0 1 0 2.1l-6.4 6.4a1.5 1.5 0 0 1-2.1 0zM8 8.2a.2.2 0 1 0 0-.01',
  'vaste-gast': 'M7 2.5h10a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1zM9 12.5l3-2.5 3 2.5V16H9zM11 19h2',
  wekker: 'M12 20.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 10v3.5l2 1.5M4 6.5l3-3M20 6.5l-3-3',
  ingepakt: 'M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M4 7h16v13H4zM4 12h16M10 12v2h4v-2M9.5 16.5l1.8 1.8 3.2-3.3',
  'vroege-vogel': 'M3.5 13c2.5 4 7.5 5.5 11.5 2.5l5.5-4-3.5-.5A4.5 4.5 0 0 0 9 8.5C7.5 10.5 5.5 12.3 3.5 13zM14.2 9.3h.01M9.5 20.5l1.5-3M13 20.5l.8-3.3',
  // Spel
  'challenge-jager': 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12l7-7M16 5h3v3',
  bingo: 'M5.5 4h13v13h-13zM5.5 11.5h13M8 20v-3M16 20v-3M8.5 14.25h.01M15.5 14.25h.01M5.5 7.5h13',
  'volle-kaart': 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16',
  'high-roller':
    'M12 9.5c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3zM4 6.5v4c0 1.7 3.6 3 8 3s8-1.3 8-3v-4M4 10.5v4c0 1.7 3.6 3 8 3s8-1.3 8-3v-4M4 14.5v3c0 1.7 3.6 3 8 3s8-1.3 8-3v-3',
  lot: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 10.5V3.5M13.3 12.75l6.06 3.5M10.7 12.75l-6.06 3.5M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  blut: 'M3.5 8h15a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-15zM3.5 8l11-4.5L16 8M16.5 14.25h.01M8 3.5 6.5 2M5 5.5 3 5',
  // Eer: stemmingen, klassement, fotomuur
  'stem-van-de-dag': 'M4 17.5 3 8l5 4 4-6.5 4 6.5 5-4-1 9.5zM4 20.5h16',
  stemvee: 'M4 12h16v8.5H4zM8 12V4.5h8V12M10 8.5l1.5 1.5L14 7',
  waarzegger: 'M12 15.5a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM6.5 20.5h11l-2-5h-7zM9.5 8a2.8 2.8 0 0 1 2.5-1.8',
  fotograaf: 'M4 8h3.5l2-2.5h5L16.5 8H20v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  // Stemmen: lintjes (dagwinsten) en de prijzen van het eindgala
  lintjesregen: 'M5 3.5h4l-1.5 9H4zM10 3.5h4l-.5 9h-3zM15 3.5h4l1 9h-3.5zM6 15.5a2.5 2.5 0 1 0 0 .01M12 16.5a2.5 2.5 0 1 0 0 .01M18 15.5a2.5 2.5 0 1 0 0 .01',
  'gouden-gondel': 'M2.5 4.5l19 4M12 6.5v3.5M6.5 10h11l1.5 7.5H5zM8.5 12.5h2.5v3H8.5zM13 12.5h2.5v3H13zM9 20.5h6',
  'rode-lantaarn': 'M10 2.5h4M12 2.5v2.5M8.5 5h7l1 3v9l-1 2.5h-7l-1-2.5V8zM7.5 8h9M7.5 17h9M12 10.5v4',
  smaakmaker: 'M4 11h16a8 8 0 0 1-16 0zM2.5 11h19M9 20.5h6M9 4.5c0 1.5 1.5 1.5 1.5 3M13.5 4.5c0 1.5 1.5 1.5 1.5 3',
  koploper: 'M8 3.5l2.5 5M16 3.5l-2.5 5M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM11 13.5l1.5-1v5',
  kamerkampioen: 'M3 20V9M3 16h18v4M21 16v-3a3 3 0 0 0-3-3h-7v6M7 13.5a1.8 1.8 0 1 0 0-.01M16 2.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z',
  // Op de berg
  bergbeklimmer: 'M2.5 20.5 9 9l3.5 5.5L15 11l6.5 9.5zM15 11V3.5l4 1.5-4 1.5',
  'eerste-lift': 'M3 17.5h18M7 17.5a5 5 0 0 1 10 0M12 4.5v3M4.9 8.9 7 11M19.1 8.9 17 11M6 21h12',
  ijskonijn: 'M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0zM12 9v8M17 6h3M17 9.5h2',
  nachtuil: 'M5 9 4 4l4.5 2.5h7L20 4l-1 5v6a7 7 0 0 1-14 0zM9.5 11.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM14.5 11.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM11 17.5h2',

  // ---- Nieuw (december 2026) ----
  // Voorbereiding
  overvoorbereid: 'M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M4 7h16v13H4zM8.5 7v13M15.5 7v13M2.5 20.5h19',
  aftellen: 'M4 5.5h16v15H4zM4 10h16M8 3v4M16 3v4M8.5 14.5l1.5 1.5 2.5-2.5M14.5 17.5h1.5',
  socialite: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20.5a6.5 6.5 0 0 1 13 0M15.5 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6.5',
  startklaar: 'M5 21V3.5M5 4h14v8.5H5M9.7 4v8.5M14.3 4v8.5M5 8.2h14',
  paniekpakker: 'M4 9h16v11.5H4zM8.5 9V7A1.5 1.5 0 0 1 10 5.5h4A1.5 1.5 0 0 1 15.5 7v2M12.8 11.5l-2.3 3.5h3l-2.3 3.5M3 4.5l1.5 1.5M21 4.5 19.5 6',
  // Spel
  'dag-uitgespeeld': 'M5 3.5h14v17H5zM8 8l1 1 2-2M8 12.5l1 1 2-2M8 17l1 1 2-2M13.5 8h2.5M13.5 12.5h2.5M13.5 17h2.5',
  schuin: 'M4 4h16v16H4zM4 12h16M12 4v16M4 4l16 16',
  comeback: 'M3 6.5l6 8 4-4 8 8M15.5 18.5H21V13',
  magneet: 'M6 3.5v9a6 6 0 0 0 12 0v-9h-4v9a2 2 0 0 1-4 0v-9zM6 7.5h4M14 7.5h4',
  // Eer
  kingmaker: 'M12 3.5v17M7.5 20.5h9M4 7.5h16M6 7.5l-3 6a3 3 0 0 0 6 0zM18 7.5l-3 6a3 3 0 0 0 6 0z',
  podiumplek: 'M2.5 20.5h19M3.5 20.5V14h5.5v6.5M9 20.5v-10h6v10M15 20.5V16h5.5v4.5M12 3l.9 1.8 2 .3-1.45 1.4.35 2L12 7.55l-1.8.95.35-2L9.1 5.1l2-.3z',
  badgejager: 'M12 14.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 13.5l-1.5 7 5-2.5 5 2.5-1.5-7',
  // Onderweg en op de berg
  nachtbus: 'M4 5h11a2 2 0 0 1 2 2v10.5H2V7a2 2 0 0 1 2-2zM2 11.5h15M5.5 17.5V20M13.5 17.5V20M5 14.5h.01M14 14.5h.01M21.5 3.5a2.6 2.6 0 1 0 0 4.6 3.2 3.2 0 0 1 0-4.6z',
  'trouwe-fan': 'M12 20.5S3.5 15.5 3.5 9.5A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 8.5 2.3c0 6-8.5 11-8.5 11zM9.5 12.5l1.8 1.8 3.2-3.3',
  'lift-jojo': 'M2.5 5.5l19-3.5M12 3.8V7M8 7h8l1 6H7zM6 21v-4.5M4.2 18.2 6 16.4l1.8 1.8M18 16.5V21M16.2 19.2 18 21l1.8-1.8',
  sneeuwpop: 'M12 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM7.2 13.2 3.5 11M16.8 13.2l3.7-2.2M12 14h.01M12 17h.01',
  whiteout: 'M7 4h10M3 8h18M5 12h14M3 16h18M7 20h10',
  poolreiziger: 'M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5M9.5 4 12 6l2.5-2M9.5 20l2.5-2 2.5 2',
  // Raadsels
  middernachtskind: 'M12 21a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 12.5V7.5M12 2.5v1.5M19 5l-1 1M5 5l1 1',
  speurneus: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.2 15.2l5.3 5.3M8 10.5A2.5 2.5 0 0 1 10.5 8',
  groupie: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8L3.5 9.2l5.9-.9zM19.5 2.5v2.5M18.2 3.7h2.6',
  sneeuwschuiver: 'M14 3.5l6.5 6.5M17.25 6.75 9.5 14.5M6 12l6 6-2.5 2.5H3.5v-6zM5 20h.01M3 17.5h.01',
  verdwaald: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM10 8.5a2 2 0 1 1 2.5 1.9c-.4.2-.5.5-.5.9v.4M12 14h.01',
  ongeduldig: 'M6.5 3.5h11M6.5 20.5h11M7.5 3.5c0 5 9 5 9 8.5s-9 3.5-9 8.5M16.5 3.5c0 5-9 5-9 8.5s9 3.5 9 8.5M10 18h4',
  draaikont: 'M7 3.5h10a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1zM21 12a6 6 0 0 0-3-5.2M3 12a6 6 0 0 0 3 5.2M11 18h2',
  laatbloeier: 'M12 21v-9M12 12c-3 0-5-2-5-5 3 0 5 2 5 5zM12 12c3 0 5-2 5-5-3 0-5 2-5 5zM12 7.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 21h8',
  tweeslag: 'M5 4.5h14v7.5H5v7.5h14',
  kameleon: 'M12 20.5a8.5 8.5 0 1 1 0-17 8.5 8.5 0 0 1 0 17zM12 3.5v17M14.5 7.5h3M14.5 12h4.5M14.5 16.5h3',
}

export function BadgeIcoon({ id, grootte = 22 }: { id: BadgeId; grootte?: number }) {
  return (
    <svg
      width={grootte}
      height={grootte}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PADEN[id]} />
    </svg>
  )
}

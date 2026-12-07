import { defineConfig, type Preset } from '@vite-pwa/assets-generator/config'

// Achtergrondkleur rond het logo (app-icoon op iPhone/Android)
const ACHTERGROND = '#0d0058'

const preset: Preset = {
  // padding: 0 = logo vult het hele icoon. Gebruik je een logo met transparante
  // achtergrond, zet dan bijvoorbeeld padding: 0.1.
  transparent: { sizes: [64, 192, 512], favicons: [[48, 'favicon.ico']], padding: 0 },
  // Maskable staat als eigen bestand in public/ (maskable-wispo-*.png): het woordmerk moet binnen de
  // veilige cirkel blijven en de sneeuw moet tot de rand doorlopen, en dat kan de generator niet
  maskable: { sizes: [], padding: 0 },
  // iOS rondt de hoeken zelf af: het icoon vult het hele vlak
  apple: { sizes: [180], padding: 0, resizeOptions: { background: ACHTERGROND } },
  // iOS-opstartplaatjes maken we zelf, in de opbouw van het laadscherm: scripts/splash/opstartplaatjes.ts
}

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset,
  images: ['public/logo.svg'],
})

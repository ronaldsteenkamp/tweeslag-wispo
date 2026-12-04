// Maakt de screenshots voor het installatieblad van Chrome op Android (manifest.screenshots in
// vite.config.ts): 1080 × 2340, zonder namen van deelnemers in beeld.
//
// Gebruik (dev-server moet draaien):  node scripts/installatie-screenshots.mjs http://localhost:5173/tweeslag-wispo/
// Chrome: standaard het Windows-pad hieronder, anders CHROME=/pad/naar/chrome
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const basis = process.argv[2] ?? 'http://localhost:5173/tweeslag-wispo/'
const uit = new URL('../public/screenshots/', import.meta.url)
mkdirSync(uit, { recursive: true })
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const poort = 9361
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${poort}`, `--user-data-dir=${join(tmpdir(), 'wispo-shots-' + Date.now())}`, '--hide-scrollbars', '--no-first-run', 'about:blank'])
const wacht = (ms) => new Promise((r) => setTimeout(r, ms))

let doel
for (let i = 0; i < 60 && !doel; i++) {
  try { doel = (await (await fetch(`http://127.0.0.1:${poort}/json`)).json()).find((t) => t.type === 'page') } catch {}
  if (!doel) await wacht(200)
}
const ws = new WebSocket(doel.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r))
let id = 0
const wachtend = new Map()
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.id && wachtend.has(m.id)) { wachtend.get(m.id)(m); wachtend.delete(m.id) }
})
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; wachtend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })

await cdp('Page.enable')
await cdp('Emulation.setDeviceMetricsOverride', { width: 360, height: 780, deviceScaleFactor: 3, mobile: true })
await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })
// Welkomstscherm al gehad, geen naam gekozen (dan staan er geen kamergenoten in beeld)
await cdp('Page.navigate', { url: basis }); await wacht(2500)
await cdp('Runtime.evaluate', { expression: `localStorage.clear(); localStorage.setItem('tweeslag-wispo.welkom.gehad', 'true'); localStorage.setItem('tweeslag-wispo.thema', '"licht"')` })

const SCHERMEN = [
  ['home', '?nu=2027-02-20T20:00#home'],
  ['planning', '?nu=2027-03-08T10:15#planning'],
  ['kaart', '?nu=2027-03-08T10:15#kaart'],
]
for (const [naam, pad] of SCHERMEN) {
  await cdp('Page.navigate', { url: 'about:blank' }); await wacht(200)
  await cdp('Page.navigate', { url: basis + pad }); await wacht(4500)
  const r = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 82 })
  writeFileSync(new URL(`${naam}.jpg`, uit), Buffer.from(r.result.data, 'base64'))
  console.log('✓', naam)
}
ws.close()
proc.kill()
process.exit(0)

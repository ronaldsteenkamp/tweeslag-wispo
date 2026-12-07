// Alleen wat opstartplaatjes.ts van fontkit gebruikt (het pakket heeft geen eigen typen)
declare module 'fontkit' {
  interface Glyph {
    path: { toSVG(): string }
  }
  interface GlyphPosition {
    xAdvance: number
    xOffset: number
  }
  interface Font {
    unitsPerEm: number
    ascent: number
    descent: number
    layout(tekst: string): { glyphs: Glyph[]; positions: GlyphPosition[] }
  }
  export function openSync(pad: string): Font
}

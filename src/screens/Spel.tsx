import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Aftelklok } from '../components/Aftelklok'
import { DataStatus } from '../components/DataStatus'
import { Icoon } from '../components/Icoon'
import { BewijsInsturen, Geplaatst, InzendingBlad, Paperclip, StukjeSchrijven, type ChallengeInfo } from '../components/Bewijs'
import { Redactietafel } from '../components/Redactietafel'
import { bestePerChallenge, GEVIERD, useMijnBewijs, useOpTafel, type Inzending } from '../lib/bewijs'
import { useFotoWachtrijLijst, type WachtendeFoto } from '../lib/fotowachtrij'
import { useStukjesWachtrij, type StukjeIn } from '../lib/stukjes'
import { Klassement } from '../components/Klassement'
import { Stemmen } from '../components/Stemmen'
import { Sneeuw } from '../components/Sneeuw'
import { Bergstrook } from '../components/Bergen'
import { GeluidKnop } from '../components/rad/basis'
import { InktFilter, Stempel } from '../components/Stempelkaart'
import { config } from '../config'
import { backendIngesteld, useBackend } from '../lib/backend'
import { useToonNaam } from '../lib/bijnamen'
import { bingoScore, LIJNEN, maakKaart, MIDDEN, vakjeTekst } from '../lib/bingo'
import { useData, type ChallengeDag, type Spel as SpelData, puntenLabel } from '../lib/data'
import { testOntgrendeld, useNu } from '../lib/nu'
import { dagkaartGeopend } from '../lib/badgesTelefoon'
import { lees, useOpgeslagen } from '../lib/opslag'
import { useNieuweKoppen } from '../lib/nieuweKoppen'
import { KLASSEMENT_CACHE, type Klassement as KlassementData } from '../lib/scorebord'
import { RadOnderdeel } from '../components/Rad'
import { SchermKop } from '../components/SchermKop'
import { Segmenten } from '../components/Segmenten'
import { klank, minderBeweging, trilSpel, useSpelGeluid } from '../lib/spelgeluid'
import { datumISO, datumLabel, lokaalNaarDate } from '../lib/tijd'
import '../styles/barlow.css'
import '../styles/spel.css'
import '../styles/bewijs.css'

const spelOpen = lokaalNaarDate(config.spelOpen)
const bingoDicht = lokaalNaarDate(config.bingoDicht)
const ONDERDELEN = [
  ['challenges', 'Challenges'],
  ['bingo', 'Busbingo'],
  ['rad', 'Rad'],
  ['stemmen', 'Stemmen'],
  ['stand', 'Klassement'],
] as const
type Onderdeel = (typeof ONDERDELEN)[number][0]
/** Oude bewaarde keuzes ('klassement' heet intern 'stand'; op het scherm heet hij Klassement) */
const naarOnderdeel = (w: string): Onderdeel => (w === 'klassement' ? 'stand' : ONDERDELEN.some(([o]) => o === w) ? (w as Onderdeel) : 'challenges')
const openMoment = (d: ChallengeDag) => lokaalNaarDate(`${d.datum}T${d.openOm ?? config.challengesOpenOm}`)
/** Emoji vooraan een tekst (uit spel.json) weglaten: het Spel praat in drukwerk, niet in emoji */
const zonderEmoji = (t: string) => t.replace(/^[\p{Extended_Pictographic}\p{Regional_Indicator}][\p{Extended_Pictographic}️‍\p{Regional_Indicator}]*\s*/u, '')

export default function Spel() {
  // Challenges gaan op hele minuten open; de aftelklok tikt zelf elke seconde
  const nu = useNu(10_000)
  const { data, fout } = useData('spel')
  const nieuweKop = useNieuweKoppen()

  if (!testOntgrendeld && !config.spelTestperiode && nu < spelOpen) {
    return (
      <div className="scherm">
        <section className="slot golf">
          <Sneeuw />
          <Bergstrook />
          <div className="slot__icoon">
            <Icoon naam="slot" grootte={56} />
          </div>
          <h1>Het spel is nog op slot</h1>
          <p>
            Het gaat open op {datumLabel(config.spelOpen.slice(0, 10))} om {config.spelOpen.slice(11)}, als de bus
            bijna vertrekt.
          </p>
          <Aftelklok doel={spelOpen} />
          <p className="klein">Wat er gaat gebeuren? Dat lees je dan op de eerste dagkaart.</p>
        </section>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="scherm">
        {nieuweKop ? <SchermKop titel="Spel" /> : <h1>Spel</h1>}
        <DataStatus fout={fout} />
      </div>
    )
  }

  return <SpelOpen data={data} nu={nu} />
}

function SpelOpen({ data, nu }: { data: SpelData; nu: Date }) {
  const [bewaard, setOnderdeel] = useOpgeslagen<string>('spel.onderdeel', 'challenges')
  const onderdeel = naarOnderdeel(bewaard)
  const [gedaan, setGedaan] = useOpgeslagen<string[]>('spel.challenges', [])
  const [gemarkeerd, setGemarkeerd] = useOpgeslagen<string[]>('spel.bingo.vinkjes', [])
  const [naam] = useOpgeslagen<string | null>('naam', null)
  // Bij Rad staat de keuze van het rad in de kop, op de plek van de notitie (zie RadOnderdeel)
  const toon = useToonNaam()
  const [geluid, setGeluid] = useSpelGeluid()
  // Bewijs insturen (fotoVoor) of je eigen kiekje bekijken (blad), per challenge-id
  const [fotoVoor, setFotoVoor] = useState<string | null>(null)
  const [blad, setBlad] = useState<string | null>(null)
  // Een stukje schrijven bij een challenge (id)
  const [stukjeVoor, setStukjeVoor] = useState<string | null>(null)
  const [tafelOpen, setTafelOpen] = useState(false)
  const [fotoGelukt, setFotoGelukt] = useState<string | null>(null)
  const { redactie } = useBackend()

  // Per challenge: de info voor het insturen (met het moment dat de dagkaart openging)
  const challengeInfo = useMemo(() => {
    const m = new Map<string, ChallengeInfo>()
    for (const d of data.challenges) {
      for (const c of d.items) m.set(c.id, { id: c.id, titel: c.titel, omschrijving: c.omschrijving, punten: c.punten, bewijs: c.bewijs ?? 'foto', open: openMoment(d) })
    }
    return m
  }, [data])

  // De redactie (migratie 0018): je eigen kiekjes van de server en wat nog op de post wacht.
  // Zonder die migratie (beschikbaar = false) telt insturen meteen, zoals vroeger.
  const bewijs = useMijnBewijs(backendIngesteld ? naam : null)
  const metRedactie = backendIngesteld && bewijs.beschikbaar
  const wachtend = useFotoWachtrijLijst()
  const wachtendeStukjes = useStukjesWachtrij()
  const beste = useMemo(() => bestePerChallenge(bewijs.lijst), [bewijs.lijst])
  const geplaatst = useMemo(
    () => [...beste.values()].filter((f) => f.status === 'goed' && challengeInfo.has(f.challenge_id)),
    [beste, challengeInfo],
  )
  const geplaatstIds = useMemo(() => geplaatst.map((f) => f.challenge_id).sort(), [geplaatst])
  // Wat geplaatst is, telt als gedaan (ook voor de badges en de stand op de telefoon)
  useEffect(() => {
    if (!metRedactie || !bewijs.geladen) return
    if (JSON.stringify([...gedaan].sort()) !== JSON.stringify(geplaatstIds)) setGedaan(geplaatstIds)
  }, [metRedactie, bewijs.geladen, geplaatstIds, gedaan, setGedaan])

  // De beloning: één keer per geplaatst kiekje. De eerste keer worden oude stempels niet nog eens gevierd.
  const [gevierd, setGevierd] = useOpgeslagen<string[] | null>(GEVIERD, null)
  useEffect(() => {
    if (metRedactie && bewijs.geladen && !Array.isArray(gevierd)) setGevierd(geplaatst.map((f) => f.id))
  }, [metRedactie, bewijs.geladen, gevierd, geplaatst, setGevierd])
  const teVieren = metRedactie && Array.isArray(gevierd) && !fotoVoor && !blad && !tafelOpen && !stukjeVoor ? geplaatst.find((f) => !gevierd.includes(f.id)) : undefined
  // De challenge die net een stempel kreeg (voor de bonk en het geluid)
  const [netGedaan, setNetGedaan] = useState<string | null>(null)
  useEffect(() => {
    if (!fotoGelukt) return
    const id = window.setTimeout(() => setFotoGelukt(null), 4000)
    return () => window.clearTimeout(id)
  }, [fotoGelukt])

  // De bingokaart wordt één keer per telefoon geschud en daarna bewaard. Wist het begin van het
  // echte spel hem (ook terwijl dit scherm openstaat), dan komt er meteen een nieuwe.
  const [bewaardeKaart, setBewaardeKaart] = useOpgeslagen<unknown>('spel.bingo.kaart', null)
  const kaart = useMemo(() => maakKaart(data.bingo.vakjes, bewaardeKaart), [data, bewaardeKaart])
  useEffect(() => {
    if (JSON.stringify(kaart) !== JSON.stringify(bewaardeKaart)) setBewaardeKaart(kaart)
  }, [kaart, bewaardeKaart, setBewaardeKaart])
  // Vinkjes van vakjes die niet (meer) op de kaart staan weg, bijv. van de oude pistebingo
  useEffect(() => {
    const opKaart = new Set(kaart)
    if (gemarkeerd.some((t) => !opKaart.has(t))) setGemarkeerd(gemarkeerd.filter((t) => opKaart.has(t)))
  }, [kaart, gemarkeerd, setGemarkeerd])

  const gedaanSet = useMemo(() => new Set(gedaan), [gedaan])
  const gemarkeerdSet = useMemo(() => new Set(gemarkeerd), [gemarkeerd])

  const challengePunten = metRedactie
    ? geplaatst.reduce((som, f) => som + (f.punten || challengeInfo.get(f.challenge_id)?.punten || 0), 0)
    : data.challenges.flatMap((d) => d.items).reduce((som, c) => som + (gedaanSet.has(c.id) ? c.punten : 0), 0)
  const bingo = bingoScore(kaart, gemarkeerdSet, data.punten)

  // Je stand in het klassement, zoals het laatst is opgehaald (als dat er is): voor de correcties
  const nieuweKop = useNieuweKoppen()
  const mijnPlek = useMemo(() => {
    // Zonder backend is er geen klassement (een oude bewaarde stand niet tonen)
    if (!nieuweKop || !naam || !backendIngesteld) return null
    const personen = lees<KlassementData | null>(KLASSEMENT_CACHE, null)?.personen ?? []
    const ik = personen.find((p) => p.naam === naam)
    if (!ik) return null
    return { plek: 1 + personen.filter((p) => p.totaal > ik.totaal).length, van: personen.length, punten: ik.totaal, correcties: ik.correcties ?? 0 }
    // nu: af en toe opnieuw lezen, want het klassement wordt op de achtergrond bijgewerkt
  }, [nieuweKop, naam, nu])

  // Zelfde totaal als bij Klassement: wat je hier deed plus de bonuspunten en correcties van de beheerders
  // (die staan alleen op de server, in het klassement)
  const correcties = mijnPlek?.correcties ?? 0
  const totaal = challengePunten + bingo.totaal + correcties

  const stempelen = (id: string) => {
    setNetGedaan(id)
    klank('stempel', geluid)
    trilSpel('stempel', geluid)
  }

  return (
    <div className="scherm spel">
      <InktFilter />
      {nieuweKop ? (
        // Met de nieuwe kop staat de score in de kop (geen tweede donkerblauw blok eronder)
        <SchermKop
          titel="Spel"
          boven={naam ? `Score van ${toon(naam)}` : 'Jouw score'}
          ondertitel={`Challenges ${challengePunten} · Busbingo ${bingo.totaal}${correcties ? ` · ${correcties > 0 ? 'Bonus' : 'Correctie'} ${correcties > 0 ? '+' : ''}${correcties}` : ''}`}
          rechts={
            // Tik op je punten: naar het klassement
            <button
              type="button"
              className="schermkop__knop"
              onClick={() => {
                if (onderdeel !== 'stand') klank('tik', geluid)
                setOnderdeel('stand')
              }}
            >
              <span className="schermkop__groot" aria-live="polite">
                {totaal}
              </span>
              <span className="schermkop__klein">punten</span>
              <span className="verborgen">. Naar het klassement</span>
            </button>
          }
        >
          <Segmenten
            label="Onderdeel"
            opties={ONDERDELEN}
            waarde={onderdeel}
            kies={setOnderdeel}
          />
          {/* Eén regel van vaste hoogte: de notitie, of bij Rad de keuze van het rad. Zo is de kop
              bij elk onderdeel even hoog en staan de bergen overal op dezelfde plek. */}
          <div className="spel__kopregel">
            {
              <p className="schermkop__notitie">
                {/* Geen plek in het klassement hier: die staat bij Klassement. Bij Rad staat de keuze
                    van het rad op het rad zelf (Rad.tsx), niet als tweede rij in de kop. */}
                {onderdeel === 'rad'
                  ? 'Geen punten, wel eer. Werkt ook zonder bereik.'
                  : onderdeel === 'stemmen'
                  ? 'Eén stem per vraag. Geheim, ook voor De VakanCie.'
                  : backendIngesteld
                  ? 'Je score telt mee in het klassement.'
                  : 'Je score staat alleen op deze telefoon. Laat hem zien bij de prijsuitreiking!'}
              </p>
            }
          </div>
        </SchermKop>
      ) : (
        <h1>Spel</h1>
      )}
      {testOntgrendeld && <p className="melding melding--test">Testmodus: alles is open (?unlock=1)</p>}

      {onderdeel === 'challenges' && (
        <div className="spel__balk">
          {backendIngesteld && (
            <button type="button" className="spelknop spelknop--licht" onClick={() => (window.location.hash = '#fotos')}>
              <Icoon naam="clubblad" grootte={22} /> Clubblad
            </button>
          )}
          <GeluidKnop aan={geluid} zet={setGeluid} className="spel__geluid" />
        </div>
      )}

      {onderdeel === 'stand' ? (
        <Klassement />
      ) : onderdeel === 'stemmen' ? (
        <Stemmen geluid={geluid} />
      ) : onderdeel === 'rad' ? (
        <RadOnderdeel />
      ) : onderdeel === 'challenges' ? (
        <Challenges
          dagen={data.challenges}
          nu={nu}
          gedaan={gedaanSet}
          netGedaan={netGedaan}
          geluid={geluid}
          naam={naam ? toon(naam) : null}
          onWissel={(id) => {
            const was = gedaanSet.has(id)
            setGedaan((oud) => (oud.includes(id) ? oud.filter((x) => x !== id) : [...oud, id]))
            if (!was) stempelen(id)
            else klank('papier', geluid)
          }}
          onFoto={
            backendIngesteld
              ? (c) => {
                  if (!metRedactie) return setFotoVoor(c.id)
                  const heeft = beste.has(c.id) || wachtend.some((w) => w.challengeId === c.id) || wachtendeStukjes.some((s) => s.challenge?.id === c.id)
                  if (heeft) setBlad(c.id)
                  // Een stukje-challenge opent meteen het stukjesscherm (een foto kan daar alsnog)
                  else if (challengeInfo.get(c.id)?.bewijs === 'stukje') setStukjeVoor(c.id)
                  else setFotoVoor(c.id)
                }
              : undefined
          }
          redactie={metRedactie ? { beste, wachtend, stukjes: wachtendeStukjes } : undefined}
          opTafel={redactie && metRedactie ? () => setTafelOpen(true) : undefined}
        />
      ) : (
        <Bingo
          kaart={kaart}
          score={bingo}
          punten={data.punten}
          tekort={data.bingo.vakjes.length < 24}
          dicht={nu >= bingoDicht}
          geluid={geluid}
          onWissel={(t) => setGemarkeerd((oud) => (oud.includes(t) ? oud.filter((x) => x !== t) : [...oud, t]))}
        />
      )}

      {fotoVoor && challengeInfo.has(fotoVoor) && (
        <BewijsInsturen
          challenge={challengeInfo.get(fotoVoor)!}
          geluid={geluid}
          onSluit={() => setFotoVoor(null)}
          onTekst={
            metRedactie
              ? () => {
                  setStukjeVoor(fotoVoor)
                  setFotoVoor(null)
                }
              : undefined
          }
          onKlaar={(later) => {
            const c = challengeInfo.get(fotoVoor)!
            if (metRedactie) {
              setFotoGelukt(
                later
                  ? `Je kiekje voor "${c.titel}" ligt klaar voor de post en gaat vanzelf zodra er bereik is.`
                  : `Ter perse. De redactie kijkt vanavond naar "${c.titel}".`,
              )
            } else {
              // Server zonder redactie (migratie 0018 nog niet gedraaid): insturen telt meteen, zoals vroeger
              const extra = gedaanSet.has(c.id)
              setGedaan((oud) => (oud.includes(c.id) ? oud : [...oud, c.id]))
              if (!extra) stempelen(c.id)
              setFotoGelukt(later ? 'Foto bewaard. Hij gaat naar het clubblad zodra er bereik is.' : `Stempel erop voor "${c.titel}".`)
            }
            setFotoVoor(null)
          }}
        />
      )}
      {blad && challengeInfo.has(blad) && (
        <InzendingBlad
          challenge={challengeInfo.get(blad)!}
          inzending={beste.get(blad)}
          wachtend={beste.get(blad)?.status === 'goed' ? undefined : wachtend.find((w) => w.challengeId === blad)}
          wachtendStukje={beste.get(blad)?.status === 'goed' || wachtend.some((w) => w.challengeId === blad) ? undefined : wachtendeStukjes.find((s) => s.challenge?.id === blad)}
          onSluit={() => setBlad(null)}
          onNogEens={() => {
            const id = blad
            setBlad(null)
            setFotoVoor(id)
          }}
        />
      )}
      {stukjeVoor && challengeInfo.has(stukjeVoor) && (
        <StukjeSchrijven
          challenge={challengeInfo.get(stukjeVoor)!}
          geluid={geluid}
          onSluit={() => setStukjeVoor(null)}
          onFoto={() => {
            setFotoVoor(stukjeVoor)
            setStukjeVoor(null)
          }}
          onKlaar={(later) => {
            const c = challengeInfo.get(stukjeVoor)!
            setFotoGelukt(
              later
                ? `Je stukje voor "${c.titel}" ligt klaar voor de post en gaat vanzelf zodra er bereik is.`
                : `Ter perse. De redactie leest vanavond je stukje voor "${c.titel}".`,
            )
            setStukjeVoor(null)
          }}
        />
      )}
      {tafelOpen && (
        <Redactietafel
          openVan={(id) => challengeInfo.get(id)?.open ?? null}
          omschrijving={(id) => challengeInfo.get(id)?.omschrijving}
          geluid={geluid}
          onSluit={() => setTafelOpen(false)}
        />
      )}
      {teVieren && challengeInfo.has(teVieren.challenge_id) && (
        <Geplaatst
          challenge={challengeInfo.get(teVieren.challenge_id)!}
          inzending={teVieren}
          totaal={totaal}
          geluid={geluid}
          onSluit={() => {
            setGevierd([...(gevierd ?? []), teVieren.id])
            setNetGedaan(teVieren.challenge_id)
          }}
        />
      )}
      {fotoGelukt && (
        <div className="spel__toast" role="status" onClick={() => setFotoGelukt(null)}>
          <Icoon naam="camera" grootte={22} /> {fotoGelukt}
        </div>
      )}
    </div>
  )
}

function Challenges({
  dagen,
  nu,
  gedaan,
  netGedaan,
  geluid,
  naam,
  onWissel,
  onFoto,
  redactie,
  opTafel,
}: {
  dagen: ChallengeDag[]
  nu: Date
  gedaan: Set<string>
  netGedaan: string | null
  geluid: boolean
  naam: string | null
  onWissel: (id: string) => void
  /** Foto als bewijs uploaden of je kiekje bekijken (alleen met backend) */
  onFoto?: (c: { id: string; titel: string }) => void
  /** Met de redactie (migratie 0018): je kiekjes per challenge en wat nog op de post wacht */
  redactie?: { beste: Map<string, Inzending>; wachtend: WachtendeFoto[]; stukjes: StukjeIn[] }
  /** Alleen voor de redactie (en beheerders): de redactietafel openen */
  opTafel?: () => void
}) {
  const aantalOpTafel = useOpTafel(!!opTafel)
  const vandaag = datumISO(nu)
  const gesorteerd = [...dagen].sort((a, b) => a.datum.localeCompare(b.datum))
  const nummer = (d: ChallengeDag) => gesorteerd.indexOf(d) + 1
  // Een dagkaart gaat pas op zijn eigen dag open (ook in de testperiode). Beheerders zien alle
  // dagen alvast, om ze te kunnen controleren; met ?unlock=1 kan dat ook om te testen.
  const { beheerder } = useBackend()
  const alleOpen = testOntgrendeld || beheerder
  const isOpen = (d: ChallengeDag) => nu >= openMoment(d)
  const open = gesorteerd.filter((d) => alleOpen || isOpen(d)).reverse()
  const volgende = alleOpen ? undefined : gesorteerd.find((d) => !isOpen(d))
  // Openscheuren alleen bij de nieuwste dag die echt voor iedereen open is
  const nieuwsteOpen = [...gesorteerd].reverse().find(isOpen)
  // Een nieuwe dagkaart moet je eerst openscheuren (één keer per dag per telefoon)
  const [gezien, setGezien] = useOpgeslagen<string[]>('spel.dagkaarten', [])
  const [scheurt, setScheurt] = useState<string | null>(null)
  const [netOpen, setNetOpen] = useState<string | null>(null)

  const scheurOpen = (d: ChallengeDag) => {
    if (scheurt) return
    klank('scheur', geluid)
    trilSpel('tik', geluid)
    setScheurt(d.datum)
    dagkaartGeopend(d.datum)
    window.setTimeout(
      () => {
        setGezien((oud) => (oud.includes(d.datum) ? oud : [...oud, d.datum]))
        setScheurt(null)
        setNetOpen(d.datum)
        // De regels worden één voor één "gedrukt"
        if (!minderBeweging()) d.items.forEach((_, i) => window.setTimeout(() => klank('papier', geluid), 150 + i * 220))
      },
      minderBeweging() ? 0 : 480,
    )
  }

  return (
    <>
      {opTafel && (
        <button type="button" className="redactieknop" onClick={opTafel}>
          <span>
            <b>Redactietafel</b>
            <small>{aantalOpTafel === null ? 'Kiekjes en stukjes beoordelen' : aantalOpTafel === 0 ? 'Niets op tafel' : `${aantalOpTafel} op tafel`}</small>
          </span>
          <Icoon naam="stempel" grootte={28} />
        </button>
      )}
      {open.length === 0 && <p className="laadtekst">Nog geen challenges open.</p>}
      {open.map((d) => {
        const nieuw = d === nieuwsteOpen && !gezien.includes(d.datum)
        const vooruit = !isOpen(d)
        const klaar = d.items.filter((c) => gedaan.has(c.id)).length
        const te = d.items.reduce((s, c) => s + c.punten, 0)
        return (
          <section
            key={d.datum}
            className={`dagkaart${vooruit ? ' dagkaart--vooruit' : ''}${nieuw ? ' is-dicht' : ''}${scheurt === d.datum ? ' scheurt' : ''}${netOpen === d.datum ? ' net-open' : ''}`}
          >
            <div className="dagkaart__kop">
              {vooruit && (
                <span className="dagkaart__beheer">
                  Alleen voor beheerders · voor iedereen open op {datumLabel(d.datum, 'kort')} om {d.openOm ?? config.challengesOpenOm}
                </span>
              )}
              <span className="spel__caps">{d.datum === vandaag ? `Vandaag · ${datumLabel(d.datum)}` : datumLabel(d.datum)}</span>
              <h2 className="dagkaart__titel">Dagkaart nr. {nummer(d)}</h2>
            </div>
            {nieuw ? (
              <>
                <div className="dagkaart__perforatie" aria-hidden="true">
                  <span>Scheur hier</span>
                </div>
                <button type="button" className="dagkaart__stub" onClick={() => scheurOpen(d)}>
                  <span>
                    <b>Scheur open</b>
                    <small>
                      {d.items.length} challenge{d.items.length === 1 ? '' : 's'} · {te > 0 ? `samen ${te} punten` : 'voor de saus'}
                    </small>
                  </span>
                  <Icoon naam="pijl" grootte={30} />
                </button>
                <p className="dagkaart__dicht">Nog dicht. Geen spieken.</p>
              </>
            ) : (
              <>
                <p className="dagkaart__stand spel__caps">
                  {klaar} van {d.items.length} {redactie ? 'geplaatst' : 'gestempeld'}
                </p>
                <ol className="stempelkaart">
                  {d.items.map((c, j) => {
                    const isKlaar = gedaan.has(c.id)
                    const stukje = c.bewijs === 'stukje'
                    if (redactie && onFoto) {
                      const r = redactieStatus(c.id, redactie, c.bewijs === 'stukje')
                      return (
                        <li key={c.id} style={{ '--i': j } as React.CSSProperties}>
                          <button
                            type="button"
                            className={`ch ch--${r.soort}${r.soort === 'goed' ? ' is-klaar' : ''}${netGedaan === c.id ? ' net-gedaan' : ''}`}
                            aria-label={`${c.titel}, ${c.punten} punten: ${r.soort === 'open' && stukje ? `schrijf een stukje voor ${c.punten} punten, of stuur een foto in` : r.label}${r.reden ? `. Van de redactie: ${r.reden}` : ''}`}
                            onClick={() => onFoto({ id: c.id, titel: c.titel })}
                          >
                            <span className="ch__tekst">
                              <b>{c.titel}</b>
                              {c.omschrijving && <span>{c.omschrijving}</span>}
                              {r.reden && <span className="ch__briefje">Van de redactie: {r.reden}</span>}
                              <em className={`ch__status ch__status--${r.soort}`}>
                                <Icoon naam={r.icoon} grootte={18} /> {r.label}
                              </em>
                            </span>
                            <span className="ch__vak" aria-hidden="true">
                              {r.klein !== undefined || r.tekst !== undefined ? (
                                <>
                                  {r.tekst !== undefined ? (
                                    <span className="ch__briefkaart">{r.tekst}</span>
                                  ) : (
                                    <span className="ch__kiekje">
                                      {r.klein && <img src={r.klein} alt="" loading="lazy" />}
                                      <Paperclip />
                                    </span>
                                  )}
                                  {r.soort === 'goed' && (
                                    <Stempel nieuw={netGedaan === c.id}>
                                      Geplaatst
                                      <b>{puntenLabel(r.punten || c.punten)}</b>
                                    </Stempel>
                                  )}
                                  {r.soort === 'af' && <span className="ch__memo">Briefje</span>}
                                </>
                              ) : (
                                puntenLabel(c.punten)
                              )}
                            </span>
                          </button>
                        </li>
                      )
                    }
                    const inhoud = (
                      <>
                        <span className="ch__tekst">
                          <b>{c.titel}</b>
                          {c.omschrijving && <span>{c.omschrijving}</span>}
                          {onFoto && (
                            <em>
                              <Icoon naam={stukje ? 'potlood' : 'camera'} grootte={18} /> {isKlaar ? 'Betere inzending?' : stukje ? 'Stukje als bewijs' : 'Foto als bewijs'}
                            </em>
                          )}
                        </span>
                        <span className="ch__vak" aria-hidden="true">
                          {isKlaar ? (
                            <Stempel nieuw={netGedaan === c.id}>
                              Gedaan
                              <b>{puntenLabel(c.punten)}</b>
                            </Stempel>
                          ) : (
                            puntenLabel(c.punten)
                          )}
                        </span>
                      </>
                    )
                    return (
                      <li key={c.id} style={{ '--i': j } as React.CSSProperties}>
                        {onFoto ? (
                          // Met fotomuur: punten krijg je alleen door een foto in te sturen, niet zelf aan te vinken
                          <button
                            type="button"
                            className={`ch${isKlaar ? ' is-klaar' : ''}${netGedaan === c.id ? ' net-gedaan' : ''}`}
                            aria-label={`${c.titel}: ${isKlaar ? `gestempeld, ${c.punten} punten. Nog een foto insturen` : stukje ? `schrijf een stukje voor ${c.punten} punten` : `stuur een foto in voor ${c.punten} punten`}`}
                            onClick={() => onFoto({ id: c.id, titel: c.titel })}
                          >
                            {inhoud}
                          </button>
                        ) : (
                          // Zonder backend (geen fotomuur) blijft zelf afstempelen de enige manier
                          <button
                            type="button"
                            className={`ch${isKlaar ? ' is-klaar' : ''}${netGedaan === c.id ? ' net-gedaan' : ''}`}
                            aria-pressed={isKlaar}
                            aria-label={`${c.titel}: ${isKlaar ? 'gestempeld' : `nog niet gedaan, ${c.punten} punten`}`}
                            onClick={() => onWissel(c.id)}
                          >
                            {inhoud}
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ol>
                {klaar === d.items.length && d.items.length > 0 && (
                  <p className="dagkaart__vol">Kaart vol.{naam ? ` Netjes, ${naam}.` : ' Netjes.'}</p>
                )}
              </>
            )}
          </section>
        )
      })}
      {volgende && (
        <div className="dagkaart dagkaart--teaser">
          <Icoon naam="slot" />
          <p>
            <strong>Dagkaart nr. {nummer(volgende)}</strong> ligt klaar op {datumLabel(volgende.datum)} om{' '}
            {volgende.openOm ?? config.challengesOpenOm}.
          </p>
        </div>
      )}
    </>
  )
}

/**
 * Hoe een challenge er met de redactie voor staat. Volgorde: geplaatst gaat voor een kiekje dat nog
 * op de post wacht, dat gaat voor ter perse, dat gaat voor een briefje terug.
 */
function redactieStatus(id: string, r: { beste: Map<string, Inzending>; wachtend: WachtendeFoto[]; stukjes: StukjeIn[] }, stukje = false) {
  const f = r.beste.get(id)
  const w = r.wachtend.find((x) => x.challengeId === id)
  const ws = r.stukjes.find((x) => x.challenge?.id === id)
  type Uit = { soort: 'open' | 'wacht' | 'ingestuurd' | 'goed' | 'af'; label: string; icoon: 'camera' | 'slot' | 'stempel' | 'potlood' | 'herstel'; klein?: string; tekst?: string; reden?: string; punten?: number }
  let uit: Uit
  // Een stukje heeft geen foto: dan staat de tekst (in het mini-briefkaartje) in plaats van het kiekje
  const beeld = (x: Inzending) => (x.soort === 'stukje' ? { tekst: x.tekst ?? '' } : { klein: x.klein ?? '' })
  if (f?.status === 'goed') uit = { soort: 'goed', label: f.jury ? 'Geplaatst · jurykeuze' : 'Geplaatst', icoon: 'stempel', ...beeld(f), punten: f.punten }
  else if (w)
    uit = {
      soort: 'wacht',
      label: w.vast ? 'Komt niet aan: tik om opnieuw te proberen' : w.bezig ? 'Onderweg naar de redactie' : 'Ligt klaar voor de post',
      icoon: w.vast ? 'herstel' : 'slot',
      klein: w.klein,
    }
  else if (ws) uit = { soort: 'wacht', label: 'Ligt klaar voor de post', icoon: 'slot', tekst: ws.tekst }
  else if (f?.status === 'ingestuurd') uit = { soort: 'ingestuurd', label: 'Ter perse', icoon: 'potlood', ...beeld(f) }
  else if (f?.status === 'af') uit = { soort: 'af', label: 'Briefje van de redactie: nog een keer?', icoon: 'herstel', ...beeld(f), reden: f.reden ?? undefined }
  else uit = stukje ? { soort: 'open', label: 'Stukje of foto als bewijs', icoon: 'potlood' } : { soort: 'open', label: 'Foto of stukje als bewijs', icoon: 'camera' }
  return uit
}

function Bingo({
  kaart,
  score,
  punten,
  tekort,
  dicht,
  geluid,
  onWissel,
}: {
  kaart: string[]
  /** Na aankomst: de kaart staat vast, de punten tellen nog mee */
  dicht: boolean
  score: ReturnType<typeof bingoScore>
  punten: SpelData['punten']
  tekort: boolean
  geluid: boolean
  onWissel: (tekst: string) => void
}) {
  const raster = useRef<HTMLDivElement>(null)
  const volle = LIJNEN.filter((l) => l.every(score.aan))
  // Welke rijen er al gevierd zijn: een rij uit- en weer aanzetten geeft geen tweede feest
  const [gevierdOpslag, setGevierd] = useOpgeslagen<string[]>('spel.bingo.gevierd', [])
  const gevierd = Array.isArray(gevierdOpslag) ? gevierdOpslag : []
  const [melding, setMelding] = useState<{ tekst: string; sub: string; n: number } | null>(null)
  const [nieuweLijn, setNieuweLijn] = useState<string | null>(null)
  const [netAan, setNetAan] = useState<number | null>(null)
  const [centra, setCentra] = useState<[number, number][]>([])

  // Middelpunten van de vakjes, voor de rode strepen door volle rijen
  useLayoutEffect(() => {
    const meet = () => {
      const el = raster.current
      if (!el) return
      setCentra([...el.children].filter((c) => c.classList.contains('lotto__vak')).map((c) => {
        const v = c as HTMLElement
        return [v.offsetLeft + v.offsetWidth / 2, v.offsetTop + v.offsetHeight / 2]
      }))
    }
    meet()
    const ro = new ResizeObserver(meet)
    if (raster.current) ro.observe(raster.current)
    return () => ro.disconnect()
  }, [])

  const sleutels = volle.map((l) => l.join('-'))
  const nieuw = sleutels.filter((s) => !gevierd.includes(s))
  useEffect(() => {
    if (!nieuw.length) return
    setNieuweLijn(nieuw[nieuw.length - 1])
    setMelding(
      score.vol
        ? { tekst: 'Volle kaart!', sub: `+${punten.bingoVolleKaart}`, n: Date.now() }
        : { tekst: 'Bingo!', sub: `+${punten.bingoRij}`, n: Date.now() },
    )
    klank('bel', geluid)
    trilSpel('bingo', geluid)
    setGevierd([...gevierd, ...nieuw])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nieuw.join('|')])

  useEffect(() => {
    if (!melding) return
    const id = window.setTimeout(() => setMelding(null), 1900)
    return () => window.clearTimeout(id)
  }, [melding])

  return (
    <>
      {dicht ? (
        <p className="spel__uitleg">
          De bus is aangekomen, de busbingo zit erop. Je kaart staat vast en telt mee met {score.totaal} punten.
        </p>
      ) : (
        <p className="spel__uitleg">
          Busbingo voor in de nachtbus. Zie je het, omcirkel het. {punten.bingoVakje} punten per vakje, {punten.bingoRij} per rij
          (ook kolommen en diagonalen) en {punten.bingoVolleKaart} voor een volle kaart.
        </p>
      )}
      {tekort && <p className="melding">Let op: spel.json heeft minder dan 24 busbingovakjes.</p>}
      <div className="lotto" role="grid" aria-label="Busbingo" ref={raster}>
        {Array.from({ length: 25 }, (_, i) => {
          const tekst = vakjeTekst(kaart, i)
          const aan = score.aan(i)
          if (i === MIDDEN) {
            return (
              <div key={i} className="lotto__vak lotto__vak--vrij" role="gridcell" aria-label="Vrij vakje">
                2SLAG
                <br />
                vrij
              </div>
            )
          }
          return (
            <button
              key={i}
              type="button"
              role="gridcell"
              className={`lotto__vak${aan ? ' is-aan' : ''}${netAan === i ? ' net-aan' : ''}`}
              aria-pressed={aan}
              disabled={!tekst || dicht}
              onClick={() => {
                if (!tekst || dicht) return
                setNetAan(aan ? null : i)
                klank(aan ? 'papier' : 'pen', geluid)
                if (!aan) trilSpel('tik', geluid)
                onWissel(tekst)
              }}
            >
              <span>{tekst ? zonderEmoji(tekst) : '—'}</span>
              <svg className="lotto__cirkel" viewBox="0 0 100 100" aria-hidden="true">
                <path d="M52 9C80 8 93 30 91 53 89 79 66 93 45 91 19 89 7 67 9 45 11 23 29 10 58 11" />
              </svg>
            </button>
          )
        })}
        {centra.length === 25 && (
          <svg className="lotto__strepen" aria-hidden="true">
            {volle.map((l) => {
              const [a, b] = [centra[l[0]], centra[l[4]]]
              return <line key={l.join('-')} className={nieuweLijn === l.join('-') ? 'is-nieuw' : ''} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
            })}
          </svg>
        )}
      </div>
      <p className="lotto__stand">
        {score.vakjes} van 24 vakjes · {score.lijnen} {score.lijnen === 1 ? 'rij' : 'rijen'} · {score.totaal} punten
      </p>
      {melding && (
        <div key={melding.n} className="spel__meld" role="status">
          {melding.tekst}
          <small>{melding.sub}</small>
        </div>
      )}
    </>
  )
}

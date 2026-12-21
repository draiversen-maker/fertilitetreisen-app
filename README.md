# Den indre reisen – webapp

Støtteapp for ro, pust og egenomsorg gjennom et fertilitetsforløp. Appen er en webapp (PWA) som kan legges på hjemskjermen, og som virker uten nett etter første besøk.

Appen er et verktøy for egenomsorg og stressmestring. Den er ikke medisinsk utstyr og er ikke koblet til noen journal.

## Struktur
| Fil | Hva |
|---|---|
| `public/` | Nettsiden som publiseres: `index.html` (bygges, ikke rediger direkte), manifest, service worker og ikoner |
| `src/app.html` | Kildekoden til appen |
| `src/okter.md` | Tekst og manus til alle øktene (22). Lett å redigere |
| `scripts/build.py` | Bygger `public/index.html` fra `src/` |
| `netlify/functions/` | Serverfunksjoner for Vipps (innlogging, abonnement, stopp, daglige trekk) |
| `netlify/lib/` | Felles kode for Vipps-kall, innlogget økt og lagring |
| `tests/` | Tester av Vipps-flyten mot en falsk Vipps |

## Endre og bygge
```
python3 scripts/build.py
```
Mappen kan legges rett på et statisk nettsted med HTTPS (oppsettet for Netlify ligger i `netlify.toml`). Lokalt uten server: `cd public && python3 -m http.server`. Da kjører appen med simulert Vipps.

Tester: `npm install && npm test`.

## Innstillinger i `src/app.html`
- `PRICE` – månedspris (590 kr, første måned gratis)
- `BOOK` – bookinglenker til behandler og coach (tomme ennå)
- `STORE_BUILD` – `true` i versjonen som pakkes for App Store og Google Play. Da selges ikke abonnement i appen, og brukeren logger bare inn med Vipps
- `SIGNUP_URL` – nettsiden der abonnementet selges

## Vipps

Appen bruker ekte Vipps når serverfunksjonene er satt opp, og simulert Vipps ellers.

**Flyt:** Logg inn med Vipps (Login API) → velg spor og fase → godkjenn fast betaling i Vipps (Recurring API v3) med 590 kr per måned og første måned gratis (periodekampanje, én gang per person) → en daglig jobb oppretter trekket 2–3 dager før hvert forfall → brukeren kan stoppe i appen eller i Vipps og beholder tilgang ut perioden.

**Miljøvariabler i Netlify** (Site configuration → Environment variables):

| Navn | Verdi |
|---|---|
| `VIPPS_ENV` | `test` (testmiljøet) eller `prod` |
| `VIPPS_CLIENT_ID` | Fra Vipps-portalen, under salgsstedet |
| `VIPPS_CLIENT_SECRET` | Fra Vipps-portalen |
| `VIPPS_SUBSCRIPTION_KEY` | Ocp-Apim-Subscription-Key fra Vipps-portalen |
| `VIPPS_MSN` | Merchant Serial Number (salgsstedsnummer) |
| `SESSION_SECRET` | En lang, tilfeldig tekst (minst 32 tegn) |
| `PRICE_ORE` | Valgfri. Pris i øre, standard `59000` |
| `APP_URL` | Valgfri. Adressen til appen. Standard er Netlify-adressen |

**I Vipps-portalen:** Salgsstedet må ha både Login og Recurring slått på. Legg inn `https://<adressen-til-appen>/api/callback` som redirect URI for Login.

**Lagring:** Serveren lagrer bare det som trengs for betaling (Vipps-ID, navn, telefon, e-post, avtale-ID, status og datoer) i Netlify Blobs. Ingen helsedata. Lagringen ligger i én fil (`netlify/lib/store.mjs`) og kan byttes til en database i Norge senere.

## Gjenstår før lansering
- Teste Vipps-flyten i Vipps sitt testmiljø med testnøkler og testappen
- Webhooks fra Vipps for raskere beskjed om stoppede avtaler og mislykkede trekk (i dag fanges dette opp av den daglige jobben)
- Avtale mellom AS-et og Vipps MobilePay
- Personvernerklæring og abonnementsvilkår
- Faglig gjennomlesing av innholdet
- Innspilte lydspor (i dag leses øktene med en midlertidig stemme i prototypen)
- Varsler (web push). På iPhone virker de bare når appen ligger på hjemskjermen

# Den indre reisen – webapp

Støtteapp for ro, pust og egenomsorg gjennom et fertilitetsforløp. Appen er en webapp (PWA) som kan legges på hjemskjermen, og som virker uten nett etter første besøk.

Appen er et verktøy for egenomsorg og stressmestring. Den er ikke medisinsk utstyr og er ikke koblet til noen journal.

## Struktur
| Fil | Hva |
|---|---|
| `index.html` | Den ferdige appen (bygges, ikke rediger direkte) |
| `src/app.html` | Kildekoden til appen |
| `src/mods.json` | Tekst og manus til de 12 øktene |
| `scripts/build.py` | Bygger `index.html` fra `src/` |
| `manifest.webmanifest` | Navn, farger og ikoner for installasjon |
| `sw.js` | Service worker for offline-bruk. Innlogging, betaling og `/api/` caches aldri |
| `icons/` | App-ikoner |

## Endre og bygge
```
python3 scripts/build.py
```
Mappen kan legges rett på et statisk nettsted med HTTPS (for eksempel Netlify, Vercel eller Cloudflare Pages). Lokalt: `python3 -m http.server` og åpne http://localhost:8000.

## Innstillinger i `src/app.html`
- `PRICE` – månedspris (590 kr, første måned gratis)
- `BOOK` – bookinglenker til behandler og coach (tomme ennå)
- `STORE_BUILD` – `true` i versjonen som pakkes for App Store og Google Play. Da selges ikke abonnement i appen, og brukeren logger bare inn med Vipps
- `SIGNUP_URL` – nettsiden der abonnementet selges

## Gjenstår før lansering
- Server for Vipps Login og Vipps faste betalinger (Recurring API, gratis første måned som kampanje). Nøkler fra Vipps skal bare ligge på serveren
- Avtale mellom AS-et og Vipps MobilePay
- Personvernerklæring og abonnementsvilkår
- Faglig gjennomlesing av innholdet
- Innspilte lydspor (i dag leses øktene med en midlertidig stemme i prototypen)
- Varsler (web push). På iPhone virker de bare når appen ligger på hjemskjermen

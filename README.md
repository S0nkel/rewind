# Rewind

Nederlandstalig muziekkaartspel voor privégebruik. Alleen statische bestanden, geen server.

- `index.html`: het spel, met `app.js` (scannen, afspelen), `ploegen.js` (Tijdlijn, Raad & zing, Flying Mic), `muziek.js` (eigen muziek en familiekluis) en `sw.js` (offline)
- `beheer.html`: kaarten maken, afdrukken en online zetten (`beheer.js`, `github.js`)
- `kaart.js`: het kaartontwerp. Niet aanpassen.
- `songs.json`: de liedjes. De QR-code bevat `rewind:yt:<videoId>:<startseconde>`; oude kaarten met `rewind:0001` blijven werken.
- `muziek-<videoId>.bin`: eigen muziek, versleuteld met het familiewachtwoord (AES-256-GCM, sleutel via PBKDF2)
- `uitleg.mp4`, `uitleg.jpg`: de instructievideo, met zelfgemaakte achtergrondmuziek

Lokaal testen: `python3 -m http.server 8000` en open http://localhost:8000
(de camera werkt alleen via localhost of https).

Bibliotheken: jsQR (Apache-2.0), qrcode-generator (MIT). Lettertypes: Poppins en Bricolage Grotesque (SIL OFL 1.1, zie `LICENSE-lettertypes.txt`).
Stem in de video: ElevenLabs (Sarah, eleven_v3).

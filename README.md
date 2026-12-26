# Rewind

Nederlandstalig muziekkaartspel voor privégebruik. Alleen statische bestanden, geen server.

- `index.html`: het spel
- `beheer.html`: liedjes toevoegen, `songs.json` QR-codes downloaden en kaarten afdrukken
- `app.js` (scannen en afspelen), `muziek.js` (eigen muziek, blijft op het toestel), `ploegen.js` (spel met ploegen), `sw.js` (offline)
- `songs.json`: de liedjes. Een kaart bevat `rewind:<id>`.

Lokaal testen: `python3 -m http.server 8000` en open http://localhost:8000
(de camera werkt alleen via localhost of https).

Er staan geen muziekbestanden in dit project; liedjes spelen via de officiële YouTube-speler of vanaf bestanden die je zelf op je toestel toevoegt.
Bibliotheken: jsQR (Apache-2.0), qrcode-generator (MIT). Lettertypes: Poppins en Bricolage Grotesque (OFL).

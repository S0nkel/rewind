# Rewind

Nederlandstalig muziekkaartspel voor privégebruik. Alleen statische bestanden, geen server.

- `index.html`: het spel
- `beheer.html`: liedjes toevoegen, `songs.json` en QR-codes downloaden
- `songs.json`: de liedjes. Een kaart bevat `rewind:<id>`.

Lokaal testen: `python3 -m http.server 8000` en open http://localhost:8000
(de camera werkt alleen via localhost of https).

Er staan geen muziekbestanden in dit project; alles speelt via de officiële YouTube-speler.
Bibliotheken: jsQR (Apache-2.0), qrcode-generator (MIT). Lettertypes: Poppins en Bricolage Grotesque (OFL).

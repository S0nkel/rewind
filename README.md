# Rewind

Nederlandstalig muziekkaartspel voor privégebruik. Alleen statische bestanden, geen server. Rewind speelt muziekbestanden die je zelf aan de kaarten koppelt.

- `index.html`: het spel, met `app.js` (scannen, afspelen), `ploegen.js` (Tijdlijn, Raad & zing, Flying Mic), `muziek.js` (eigen muziek en familiekluis) en `sw.js` (offline)
- `online.html`: samen spelen met een code (`online.js`, `kamer.js` voor de verbinding en spelregels, `speler.js` voor de muziek)
- `mascotte.js`: Cas de cassette, mascotte en presentator
- `stijl.css`: kleuren, knoppen en menu; `show.js` en `show.css`: animaties en tv-scherm; `themas.js`: raadt het thema van een liedje
- `themas.json`: het startpakket met 105 liedjes; `pakket.json` zegt of het aan staat, welke liedjes eruit gehaald zijn en welke eigen muziek hebben (via de kaartenpagina)
- `beheer.html`: kaarten en thema's bekijken, afdrukken, aanpassen en online zetten (`beheer.js`, `github.js`)
- `slot.js`: wachtwoord voor het aanpassen. Bekijken en afdrukken is vrij. Dit houdt enkel nieuwsgierigen tegen; online zetten kan alleen met een GitHub-sleutel.
- `beginscherm.js`: tip en uitleg om Rewind op het beginscherm te zetten
- `kaart.js`: het kaartontwerp. Niet aanpassen.
- `ontwerp.js`: wie er kaarten maakt en het tweede kaartontwerp (kleurverloop). Elke maker heeft een eigen lijst, zoals `songs-lille.json`, en een eigen plek op de kaartenpagina (`beheer.html?plek=lille`). Het wachtwoord van de beheerder opent elke plek.
- `songs.json`: de kaarten. Elke kaart heeft een vaste sleutel van 11 tekens (veld `youtubeId`, een naam uit een vorige versie). De QR-code bevat `rewind:k:<sleutel>`; de oudere codes `rewind:yt:<sleutel>:0` en `rewind:0001` blijven werken.
- `muziek-<sleutel>.bin`: de muziek bij een kaart, versleuteld met het familiewachtwoord (AES-256-GCM, sleutel via PBKDF2)
- `klein.js` met `mp3-encoder.js` en `mp3-encoder.wasm`: maakt muziek op je eigen toestel kleiner voor ze online gaat (GitHub Pages laat 1 GB toe)
- `luister.js`: door je liedjes vegen, 30 seconden horen en vergrendelen wat klopt (`juist: true` op de kaart)
- `uitleg.mp4` (Tijdlijn), `raad.mp4`, `tv.mp4` en `promo.mp4`, elk met een `.jpg` als voorbeeld: de video's met Cas, met zelfgemaakte achtergrondmuziek

Samen spelen loopt via drie gratis openbare MQTT-servers tegelijk (EMQX, HiveMQ, Mosquitto). Alles is versleuteld met een sleutel uit de spelcode. Het toestel dat het spel maakt, is de spelleider en moet open blijven. Voor de servers is er geen garantie; de adressen staan bovenaan in `kamer.js`.

Lokaal testen: `python3 -m http.server 8000` en open http://localhost:8000
(de camera werkt alleen via localhost of https).

Bibliotheken: jsQR (Apache-2.0), qrcode-generator (MIT). Lettertypes: Poppins, Bricolage Grotesque en Open Sans (SIL OFL 1.1, zie `LICENSE-lettertypes.txt`).
Stem in de video's: ElevenLabs (Eric, eleven_v3). Muziekklanken: GeneralUser GS van S. Christian Collins.

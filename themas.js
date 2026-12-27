'use strict';
/* Thema's: Rewind raadt ze zelf (titel, artiest, jaar). Vaste thema's uit de lijst (l.themas) gaan altijd voor. */
const Themas = (() => {
  const VAST = {
    kerst: ['Kerst', '#E5383B'], film: ['Film', '#FFB02E'], pop: ['Pop', '#FF4F8B'], rock: ['Rock', '#FF7A45'], dance: ['Dance', '#16C7C0'],
    hiphop: ['Hiphop & r&b', '#9D85FF'], soul: ['Disco & soul', '#FFD93D'], nl: ['Nederlandstalig', '#4C93FF'],
  };
  const kaal = s => ' ' + String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  const rijtje = s => s.split('|').map(kaal);
  const ARTIEST = {
    nl: rijtje('Clouseau|K3|Guus Meeuwis|Gers Pardoel|Suzan & Freek|Doe Maar|Marco Borsato|Boudewijn de Groot|Bart Peeters|Will Tura|Raymond van het Groenewoud|Gorki|De Mens|Laura Lynn|Willy Sommers|Christoff|Niels Destadsbader|Metejoor|Pommelien Thijs|Camille|Bazart|Yevgueni|Het Goede Doel|Frank Boeijen|Bløf|Acda en De Munnik|Nick & Simon|Jan Smit|Andre Hazes|Snollebollekes|De Jeugd van Tegenwoordig|Flemming|Maan|Roxeanne Hazes|Racoon|Samson & Gert|Eddy Wally|Urbanus|Paul van Vliet|Rob de Nijs|Wim Sonneveld|Louis Neefs|Ann Christy|Isabelle A|Get Ready|Sam Gooris|Stan Van Samang|Regi|Froukje|S10|Goldband|Kris Kross Amsterdam|Zangeres Zonder Naam|Drukwerk|Klein Orkest|Spinvis|Bouke|Davina Michelle|Miss Montreal|Kinderen voor Kinderen|Emma Heesters|Tino Martin|Mama\'s Jasje|Johan Verminnen|Jo Vally|Dana Winner|Noordkaap|Monza'),
    rock: rijtje('Queen|AC/DC|Nirvana|Guns N\' Roses|Bon Jovi|Metallica|U2|Oasis|Blur|Radiohead|The Beatles|The Rolling Stones|Led Zeppelin|Pink Floyd|Deep Purple|The Doors|The Who|Bruce Springsteen|Bryan Adams|Aerosmith|Kiss|Europe|Toto|Journey|Survivor|Foreigner|Green Day|Blink 182|Linkin Park|Foo Fighters|Red Hot Chili Peppers|Pearl Jam|The Killers|Muse|Arctic Monkeys|The Strokes|Franz Ferdinand|Kings of Leon|Coldplay|Snow Patrol|Imagine Dragons|dEUS|K\'s Choice|Hooverphonic|Triggerfinger|Channel Zero|Iron Maiden|Black Sabbath|Ozzy Osbourne|Scorpions|Status Quo|Dire Straits|The Police|Simple Minds|The Cure|The Cranberries|R.E.M.|Evanescence|Nickelback|My Chemical Romance|System of a Down|Rage Against the Machine|Fleetwood Mac|Eagles|Lynyrd Skynyrd|Creedence Clearwater Revival|The Beach Boys|The Kinks|David Bowie|T. Rex|ZZ Top|Van Halen|Def Leppard|Meat Loaf|Billy Idol|Goldfinger|Maneskin|Greta Van Fleet|Elvis Presley|Chuck Berry|Jerry Lee Lewis'),
    dance: rijtje('Avicii|Daft Punk|Darude|Eiffel 65|Vengaboys|Haddaway|Snap|SNAP!|Whigfield|2 Unlimited|Technotronic|Dr. Alban|Corona|Robin S|La Bouche|Culture Beat|DJ Snake|Major Lazer|Martin Garrix|David Guetta|Tiësto|Armin van Buuren|Calvin Harris|Alan Walker|Zedd|Swedish House Mafia|Regi|Milk Inc|Lasgo|Ian Van Dahl|Sylver|Dimitri Vegas & Like Mike|Lost Frequencies|Faithless|The Prodigy|Fatboy Slim|The Chemical Brothers|Basement Jaxx|Scooter|Gigi D\'Agostino|ATB|Robert Miles|Crazy Frog|Marshmello|The Chainsmokers|Kygo|Robin Schulz|Purple Disco Machine|Fisher|Netsky|Stromae|Kernkraft 400|Zombie Nation|Alice Deejay|Mr. President|Aqua|Bob Sinclar|Modjo|Stardust|Pakito|Basshunter|Cascada|DJ Sammy|Benny Benassi|Felix Jaehn|Joel Corry|Meduza|Topic'),
    hiphop: rijtje('Eminem|50 Cent|Kanye West|Kendrick Lamar|Drake|Jay-Z|Dr. Dre|Snoop Dogg|2Pac|The Notorious B.I.G.|Nas|Coolio|MC Hammer|Vanilla Ice|Run-DMC|Beastie Boys|Cypress Hill|OutKast|Missy Elliott|Nicki Minaj|Cardi B|Travis Scott|Post Malone|Lil Nas X|Wiz Khalifa|Macklemore|Pitbull|Flo Rida|Black Eyed Peas|The Black Eyed Peas|Fugees|Lauryn Hill|TLC|Destiny\'s Child|Usher|R. Kelly|Ne-Yo|Chris Brown|Alicia Keys|Mary J. Blige|Ashanti|Salt-N-Pepa|Will Smith|DJ Jazzy Jeff|House of Pain|Kris Kross|SZA|Frank Ocean|Tyler, the Creator|Doja Cat|Megan Thee Stallion|Nelly|Akon|Sean Paul|Shaggy|Zwangere Guy|\'t Hof van Commerce|Boyz II Men|Warren G|Montell Jordan'),
    soul: rijtje('ABBA|Bee Gees|Earth, Wind & Fire|Gloria Gaynor|Donna Summer|Chic|Kool & The Gang|Boney M.|Village People|KC & The Sunshine Band|Diana Ross|The Supremes|Stevie Wonder|Marvin Gaye|Aretha Franklin|James Brown|Otis Redding|Al Green|The Jackson 5|Jackson 5|The Temptations|Four Tops|Sister Sledge|The Weather Girls|Barry White|Bill Withers|Ray Charles|Sam Cooke|Ben E. King|Percy Sledge|Tina Turner|Lionel Richie|The Trammps|Patrick Hernandez|Lipps Inc.|Cheryl Lynn|Rose Royce|Wilson Pickett|Dusty Springfield|Amy Winehouse|Baccara|Imagination|Shalamar|George Benson'),
  };
  const KERST = /\b(christmas|christmastime|xmas|kerst\w*|santa|noel|navidad|snowman|jingle|mistletoe|let it snow|rudolph|sleigh|wonderland|silent night|stille nacht|holy night|underneath the tree|rocking around|frosty|drummer boy|deck the halls|gloria in excelsis|sneeuw\w*|kerstman|midwinter|last christmas)\b/;
  const FILM = rijtje('My Heart Will Go On|Let It Go|Eye of the Tiger|Shallow|Skyfall|Danger Zone|Take My Breath Away|Ghostbusters|Footloose|I Will Always Love You|The Time of My Life|Stayin Alive|You\'re the One That I Want|Summer Nights|Grease|Circle of Life|Hakuna Matata|Can You Feel the Love Tonight|How Far I\'ll Go|Remember Me|A Whole New World|Beauty and the Beast|Under the Sea|Goldfinger|Live and Let Die|GoldenEye|No Time to Die|Writing\'s on the Wall|Lose Yourself|See You Again|Kiss from a Rose|I Don\'t Want to Miss a Thing|Don\'t You Forget About Me|The Power of Love|Mrs Robinson|Falling Slowly|City of Stars|This Is Me|The Greatest Show|A Million Dreams|Flashdance|Maniac|What a Feeling|Gangsta\'s Paradise|Men in Black|Streets of Philadelphia|Everything I Do|Unchained Melody|Over the Rainbow|Can\'t Stop the Feeling|You\'ve Got a Friend in Me|Speechless|We Don\'t Talk About Bruno|I\'m Just Ken|Moon River|Singin\' in the Rain|Mamma Mia Here We Go Again|Old Town Road Movie|Sunflower|Happy|Golden|How Deep Is Your Love|Axel F|The Bare Necessities|I Just Can\'t Wait to Be King|Into the Unknown');
  const NLWOORD = new Set('ik je jij jou jouw het een de van niet mijn met dat wat als ze zij wij ons naar daar hier waar voor nooit altijd liefde nacht avond dromen mooi leven maar zonder jaar dag meisje jongen alles niets wil kan ben zijn gaat neem mee thuis hart zon weer nog'.split(' '));

  // decennium: '80s', '90s', '00s'; voor 1960 is het 'Oldies'
  const decennium = jaar => (!jaar ? null : jaar < 1960 ? 'oldies' : String(Math.floor(jaar / 10) % 10) + '0s');
  let zelfRaden = true; // op de plek van een andere maker kiest die zelf alle thema's
  function raad(l) {
    if (l.maker || !zelfRaden) return [];
    const t = kaal(l.titel), a = kaal(l.artiest), uit = [];
    const heeft = lijst => lijst.some(x => a.includes(x));
    if (KERST.test(t.trim())) uit.push('kerst');
    if (FILM.some(x => (x.trim().split(' ').length > 1 ? t.includes(x) : t === x))) uit.push('film');
    for (const g of ['nl', 'rock', 'dance', 'hiphop', 'soul']) if (heeft(ARTIEST[g])) uit.push(g);
    if (!uit.includes('nl')) {
      const w = t.trim().split(' '), n = w.filter(x => NLWOORD.has(x)).length;
      if (n >= 2 && n / w.length >= .5) uit.push('nl');
    }
    if (!uit.length || (uit.length === 1 && uit[0] === 'film')) uit.push('pop');
    return uit;
  }
  const van = l => [...new Set([...(Array.isArray(l.themas) ? l.themas : raad(l)), decennium(Number(l.jaar))].filter(Boolean))];
  const naam = t => VAST[t]?.[0] || (t === 'oldies' ? 'Oldies' : /^\d0s$/.test(t) ? (t === '00s' || t === '10s' || t === '20s' ? '20' + t : t) : t);
  function kleur(t) {
    if (VAST[t]) return VAST[t][1];
    let h = 7;
    for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return `hsl(${h % 360} 85% 68%)`;
  }
  const RIJ = [...Object.keys(VAST), 'oldies', '60s', '70s', '80s', '90s', '00s', '10s', '20s'];
  const eigen = t => !RIJ.includes(t);
  // alle thema's die voorkomen, eigen thema's eerst (na kerst)
  function alle(liedjes) {
    const tel = new Map();
    for (const l of liedjes) for (const t of van(l)) tel.set(t, (tel.get(t) || 0) + 1);
    const rang = t => (t === 'kerst' ? -2 : eigen(t) ? -1 : RIJ.indexOf(t));
    return [...tel].map(([id, aantal]) => ({ id, aantal, naam: naam(id), kleur: kleur(id) })).sort((x, y) => rang(x.id) - rang(y.id) || x.naam.localeCompare(y.naam));
  }
  const past = (l, gekozen) => !gekozen?.length || van(l).some(t => gekozen.includes(t));

  // aantikbare thema's; niets gekozen = alles
  function kiezer(vak, liedjes, gekozen, wijzig) {
    const lijst = alle(liedjes);
    gekozen = gekozen.filter(t => lijst.some(x => x.id === t));
    const teken = () => {
      vak.replaceChildren(...[{ id: '', naam: 'Alles', aantal: liedjes.length, kleur: '#fff' }, ...lijst].map(t => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'thema';
        b.setAttribute('aria-pressed', String(t.id ? gekozen.includes(t.id) : !gekozen.length));
        const n = document.createElement('small');
        n.textContent = t.aantal;
        b.append(t.naam, n);
        b.onclick = () => {
          gekozen = !t.id ? [] : gekozen.includes(t.id) ? gekozen.filter(x => x !== t.id) : [...gekozen, t.id];
          wijzig(gekozen);
          teken();
        };
        return b;
      }));
    };
    vak.classList.add('themas');
    teken();
  }

  // pakket met bekende liedjes; een eigen kaart met dezelfde sleutel gaat voor
  const json = async (naam, anders) => { try { const r = await fetch(naam, { cache: 'no-cache' }); return r.ok ? await r.json() : anders; } catch { return anders; } };
  // startpakket: aan of uit, en welke liedjes eruit gehaald zijn (weg). De keuze op dit toestel gaat voor tot ze online staat.
  const netjes = p => ({ aan: p?.aan !== false, weg: Array.isArray(p?.weg) ? p.weg : [], muziek: p?.muziek && typeof p.muziek === 'object' && !Array.isArray(p.muziek) ? p.muziek : {} }); // muziek: liedjes in de familiekluis
  const pakketOnline = async () => netjes(await json('pakket.json', { aan: true }));
  async function pakketStand(daar) {
    let hier = null;
    daar ||= await pakketOnline();
    try { hier = localStorage.getItem('rewind.pakket'); } catch {}
    if (hier === 'aan' || hier === 'uit') return { ...daar, aan: hier === 'aan' }; // zo bewaarde een vorige versie het
    try { if (hier) return { ...netjes(JSON.parse(hier)), muziek: daar.muziek }; } catch {}
    return daar;
  }
  const heelPakket = async () => (await json('themas.json', [])).map(l => ({ ...l, pakket: true }));
  async function pakket() {
    const { aan, weg, muziek } = await pakketStand();
    return aan ? (await heelPakket()).filter(l => !weg.includes(l.youtubeId)).map(l => (muziek[l.youtubeId] ? { ...l, muziek: muziek[l.youtubeId] } : l)) : [];
  }
  return { nietRaden: () => { zelfRaden = false; }, raad, van, alle, past, naam, kleur, kiezer, eigen, pakket, heelPakket, pakketStand, pakketOnline, netjes, decennium };
})();

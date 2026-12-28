'use strict';
/* Online zetten: schrijft songs.json en versleutelde muziek in één keer naar je eigen GitHub-repository. */
const GitHub = (() => {
  const m = /^([\w-]+)\.github\.io$/.exec(location.hostname);
  const repo = m ? `${m[1]}/${location.pathname.split('/')[1] || m[1] + '.github.io'}` : 'S0nkel/rewind';
  const TAK = 'main', SLEUTEL = 'rewind.github';
  let token = '';
  try { token = localStorage.getItem(SLEUTEL) || ''; } catch {}

  async function api(pad, body, method = body ? 'POST' : 'GET', ruw = false) {
    let r;
    try {
      r = await fetch(`https://api.github.com/repos/${repo}/${pad}`, {
        method, cache: 'no-store', body: body && JSON.stringify(body),
        headers: { Authorization: 'Bearer ' + token, Accept: `application/vnd.github${ruw ? '.raw' : ''}+json` },
      });
    } catch { throw new Error('GitHub is niet bereikbaar. Controleer je internet.'); }
    if (r.status === 401) throw new Error('Je GitHub-sleutel klopt niet of is verlopen.');
    if (r.status === 403 || r.status === 404) throw new Error(`Je GitHub-sleutel heeft geen toegang tot ${repo}. Geef hem "Contents: Read and write".`);
    if (r.status === 409 || r.status === 422) throw Object.assign(new Error('GitHub aanvaardde dit even niet (' + r.status + '). Probeer het opnieuw.'), { status: r.status });
    if (!r.ok) throw new Error('GitHub gaf een fout (' + r.status + '). Probeer het later opnieuw.');
    return ruw ? new Uint8Array(await r.arrayBuffer()) : r.json();
  }
  const wacht = ms => new Promise(r => setTimeout(r, ms));
  const b64 = bytes => new Promise((ok, nee) => {
    const f = new FileReader();
    f.onload = () => ok(f.result.slice(f.result.indexOf(',') + 1));
    f.onerror = nee;
    f.readAsDataURL(new Blob([bytes]));
  });
  const vanB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

  return {
    repo,
    heeftSleutel: () => !!token,
    zetSleutel(t) {
      token = t.trim();
      try { token ? localStorage.setItem(SLEUTEL, token) : localStorage.removeItem(SLEUTEL); } catch {}
    },
    async leesLijst(pad = 'songs.json', stand = TAK) {
      return JSON.parse(vanB64((await api(`contents/${pad}?ref=${stand}`)).content));
    },
    // wat staat er online, en hoe groot is het? [{ path, size, sha }]
    lijstOnline: async () => (await api('git/trees/' + TAK)).tree.filter(b => b.type === 'blob'),
    leesBlob: sha => api('git/blobs/' + sha, undefined, 'GET', true),
    /* bestanden: [{ pad, bytes, sha?, klaar? }], bytes mag een functie zijn (dan zit er maar één liedje tegelijk in het geheugen).
       lijsten(kop) geeft de kaartenlijsten, gemaakt op wat op dat moment online staat. Alles komt in één commit, of helemaal niet.
       Zette een ander toestel intussen iets online, dan worden enkel de lijsten opnieuw gemaakt: de muziek staat er al. */
    async zetOnline(bestanden, lijsten, bericht, voortgang = () => {}) {
      const stuur = async b => {
        const inhoud = { content: await b64(typeof b.bytes === 'function' ? await b.bytes() : b.bytes), encoding: 'base64' };
        for (let keer = 1; ; keer++) { // het internet op een gsm valt al eens weg
          try { return (await api('git/blobs', inhoud)).sha; } catch (x) { if (keer === 3) throw x; await wacht(keer * 3000); }
        }
      };
      const rij = (b, sha) => ({ path: b.pad, mode: '100644', type: 'blob', sha });
      for (const [i, b] of bestanden.entries()) {
        voortgang(i + 1, bestanden.length);
        if (!b.sha) { b.sha = await stuur(b); b.klaar?.(b.sha); }
      }
      for (let keer = 1; ; keer++) {
        const kop = (await api(`git/ref/heads/${TAK}`)).object.sha;
        const basis = (await api('git/commits/' + kop)).tree.sha;
        const tree = [];
        for (const b of await lijsten(kop)) tree.push(rij(b, await stuur(b)));
        tree.push(...bestanden.filter(b => !b.overslaan).map(b => rij(b, b.sha)));
        const boom = await api('git/trees', { base_tree: basis, tree });
        const commit = await api('git/commits', { message: bericht, tree: boom.sha, parents: [kop] });
        try { return await api('git/refs/heads/' + TAK, { sha: commit.sha, force: false }, 'PATCH'); }
        catch (x) {
          if (!x.status) throw x;
          if (keer === 8) throw new Error('Er wordt net veel tegelijk bewaard. Je kaarten en muziek staan veilig op dit toestel. Probeer het zo opnieuw.');
          await wacht(500 * keer + Math.random() * 1000);
        }
      }
    },
  };
})();

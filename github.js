'use strict';
/* Online zetten: schrijft songs.json en versleutelde muziek in één keer naar je eigen GitHub-repository. */
const GitHub = (() => {
  const m = /^([\w-]+)\.github\.io$/.exec(location.hostname);
  const repo = m ? `${m[1]}/${location.pathname.split('/')[1] || m[1] + '.github.io'}` : 'S0nkel/rewind';
  const TAK = 'main', SLEUTEL = 'rewind.github';
  let token = '';
  try { token = localStorage.getItem(SLEUTEL) || ''; } catch {}

  async function api(pad, body, method = body ? 'POST' : 'GET') {
    let r;
    try {
      r = await fetch(`https://api.github.com/repos/${repo}/${pad}`, {
        method, cache: 'no-store', body: body && JSON.stringify(body),
        headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
      });
    } catch { throw new Error('GitHub is niet bereikbaar. Controleer je internet.'); }
    if (r.status === 401) throw new Error('Je GitHub-sleutel klopt niet of is verlopen.');
    if (r.status === 403 || r.status === 404) throw new Error(`Je GitHub-sleutel heeft geen toegang tot ${repo}. Geef hem "Contents: Read and write".`);
    if (r.status === 409 || r.status === 422) throw new Error('Er is intussen iets anders online gezet. Herlaad de pagina en probeer opnieuw.');
    if (!r.ok) throw new Error('GitHub gaf een fout (' + r.status + '). Probeer het later opnieuw.');
    return r.json();
  }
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
    async leesLijst(pad = 'songs.json') {
      return JSON.parse(vanB64((await api(`contents/${pad}?ref=${TAK}`)).content));
    },
    // bestanden: [{ pad, bytes }], bytes mag een functie zijn (dan zit er maar één liedje tegelijk in het geheugen) ; alles komt in één commit, of helemaal niet
    async zetOnline(bestanden, bericht, voortgang = () => {}) {
      const kop = (await api(`git/ref/heads/${TAK}`)).object.sha;
      const basis = (await api('git/commits/' + kop)).tree.sha;
      const tree = [];
      for (const [i, b] of bestanden.entries()) {
        voortgang(i + 1, bestanden.length);
        const inhoud = { content: await b64(typeof b.bytes === 'function' ? await b.bytes() : b.bytes), encoding: 'base64' };
        let blob;
        for (let keer = 1; !blob; keer++) { // het internet op een gsm valt al eens weg
          try { blob = await api('git/blobs', inhoud); } catch (x) { if (keer === 3) throw x; await new Promise(r => setTimeout(r, keer * 3000)); }
        }
        tree.push({ path: b.pad, mode: '100644', type: 'blob', sha: blob.sha });
      }
      const boom = await api('git/trees', { base_tree: basis, tree });
      const commit = await api('git/commits', { message: bericht, tree: boom.sha, parents: [kop] });
      await api('git/refs/heads/' + TAK, { sha: commit.sha, force: false }, 'PATCH');
    },
  };
})();

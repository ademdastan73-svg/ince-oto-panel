// Panelin veri katmanı: Supabase ile konuşur. Anahtar herkese açık türdendir, veriyi veritabanı kuralları korur.
const Veri = (() => {
  const { url, anahtar } = window.AYAR;
  const EPOSTA = '@ince-oto.invalid'; // kullanıcı adı -> Supabase hesabı
  const SEC = 'select=*,fiyatlar:fiyat(*),fotolar:foto(id,kaynak,link,ornek)';
  const oku = () => { try { return JSON.parse(localStorage.getItem('oturum')); } catch { return null; } };
  let yenileme = null;

  function sakla(v) {
    localStorage.setItem('oturum', JSON.stringify({ erisim: v.access_token, yenile: v.refresh_token, bitis: Date.now() + v.expires_in * 1000 }));
  }
  async function cagir(yol, method, body, ek = {}) {
    let r;
    try {
      r = await fetch(url + yol, { method, headers: { apikey: anahtar, ...(body ? { 'Content-Type': 'application/json' } : {}), ...ek }, body: body && JSON.stringify(body), keepalive: !!body && JSON.stringify(body).length < 30000 });
    } catch { throw new Error('İnternet bağlantısı yok veya panele ulaşılamadı.'); }
    const v = await r.json().catch(() => null);
    if (!r.ok) throw Object.assign(new Error('Bir hata oldu'), { kod: r.status, ayrinti: v });
    return v;
  }
  async function jeton() {
    const o = oku();
    if (!o) throw Object.assign(new Error('Giriş yap'), { kod: 401 });
    if (o.bitis > Date.now() + 60000) return o.erisim;
    yenileme ||= cagir('/auth/v1/token?grant_type=refresh_token', 'POST', { refresh_token: o.yenile })
      .then(v => { sakla(v); return v.access_token; })
      .catch(e => { if (e.kod >= 400 && e.kod < 500 && e.kod !== 429) { localStorage.removeItem('oturum'); e.kod = 401; } throw e; })
      .finally(() => { yenileme = null; });
    return yenileme;
  }
  async function db(yol, method = 'GET', body, tercih = 'return=representation') {
    const v = await cagir('/rest/v1/' + yol, method, body, { Authorization: 'Bearer ' + await jeton(), Prefer: tercih });
    return v;
  }
  function duzelt(t) {
    t.fiyatlar.sort((a, b) => a.tutar - b.tutar); t.fotolar.sort((a, b) => a.id - b.id);
    return t;
  }
  async function tek(id) {
    const [t] = await db(`talep?id=eq.${id}&${SEC}`);
    if (!t) throw new Error('Kayıt bulunamadı');
    return duzelt(t);
  }
  function telefon(t) {
    let r = String(t || '').replace(/\D/g, '').replace(/^00/, '');
    if (r.length === 10) r = '90' + r; else if (r.length === 11 && r[0] === '0') r = '9' + r;
    if (r.length < 11 || r.length > 15) throw new Error('Telefon numarası hatalı');
    return r;
  }
  async function hepsi() {
    const [talepler, ayar] = await Promise.all([db(`talep?${SEC}&order=guncelleme.desc,id.desc`), db('ayar?select=kar')]);
    if (!ayar.length) throw new Error('Bu hesabın panele yetkisi yok.');
    return { talepler: talepler.map(duzelt), kar: Number(ayar[0].kar) };
  }
  async function dokun(id) { await db('talep?id=eq.' + id, 'PATCH', { guncelleme: new Date().toISOString() }); return tek(id); }

  async function api(yol, method = 'GET', b) {
    let e;
    if (yol === 'giris') {
      try { sakla(await cagir('/auth/v1/token?grant_type=password', 'POST', { email: b.kullanici.trim().toLowerCase() + EPOSTA, password: b.sifre })); }
      catch (x) { throw x.kod === 429 ? new Error('Çok fazla deneme. Biraz sonra tekrar dene.') : x.kod ? new Error('Kullanıcı adı veya şifre yanlış') : x; }
      return {};
    }
    if (yol === 'cikis') {
      try { await cagir('/auth/v1/logout?scope=local', 'POST', null, { Authorization: 'Bearer ' + await jeton() }); } catch {}
      localStorage.removeItem('oturum');
      return {};
    }
    if (yol === 'talepler') return method === 'GET' ? hepsi() : tek((await db('talep', 'POST', { ...b, telefon: telefon(b.telefon) }))[0].id);
    if (yol === 'ayar') return (await db('ayar?id=eq.1', 'PATCH', { kar: Number(b.kar) }))[0];
    if ((e = /^talepler\/(\d+)$/.exec(yol))) { await db('talep?id=eq.' + e[1], 'PATCH', b); return tek(e[1]); }
    if ((e = /^talepler\/(\d+)\/(fiyat|foto)$/.exec(yol))) {
      // select=id: yüklenen resmin tamamı geri inmesin
      await db(e[2] + '?select=id', 'POST', { ...b, ...(b.tutar ? { tutar: Number(b.tutar) } : {}), talep_id: +e[1] });
      return dokun(e[1]);
    }
    if ((e = /^talepler\/(\d+)\/(fiyat|foto)\/(\d+)$/.exec(yol))) { await db(`${e[2]}?id=eq.${e[3]}&select=id`, 'DELETE'); return dokun(e[1]); }
    throw new Error('Bulunamadı');
  }

  const resimler = new Map();
  function resim(id) {
    if (!resimler.has(id)) resimler.set(id, db(`foto?id=eq.${id}&select=veri`).then(([f]) => {
      const s = atob(f.veri), a = Uint8Array.from(s, c => c.charCodeAt(0));
      const blob = new Blob([a], { type: 'image/jpeg' });
      return { blob, url: URL.createObjectURL(blob) };
    }).catch(x => { resimler.delete(id); throw x; }));
    return resimler.get(id);
  }
  async function yedekAl() {
    const { talepler, kar } = await hepsi();
    for (const t of talepler) t.fotolar = await db('foto?select=veri,kaynak,link,ornek&order=id&talep_id=eq.' + t.id);
    return { kar, talepler };
  }
  async function yedekYukle(y) {
    if ((await db('talep?select=id&limit=1')).length) throw new Error('Yedek yalnız boş panele yüklenir.');
    const at = (o, ...k) => Object.fromEntries(Object.entries(o).filter(([a, d]) => !k.includes(a) && d !== null));
    for (const t of y.talepler) {
      const [{ id }] = await db('talep?select=id', 'POST', at(t, 'id', 'fiyatlar', 'fotolar'));
      for (const f of t.fiyatlar) await db('fiyat?select=id', 'POST', { ...at(f, 'id'), talep_id: id });
      for (const f of t.fotolar) await db('foto?select=id', 'POST', { ...at(f, 'id'), talep_id: id });
    }
    if (y.kar) await api('ayar', 'PATCH', { kar: y.kar });
  }
  const rpc = (ad, b) => db('rpc/' + ad, 'POST', b);
  const parcaAra = q => rpc('parca_ara', { q });
  const listeler = () => db('liste?select=*&order=tarih.desc');
  async function listeSil(id) { while (await rpc('liste_temizle', { l: id }) > 0); }
  async function listeYukle({ ad, tur }, satirlar, ilerle) {
    const [{ id }] = await db('liste', 'POST', { ad, tur });
    const PARCA = 1000;
    let sira = 0, biten = 0, dur = false;
    const isci = async () => {
      while (!dur && sira < satirlar.length) {
        const dilim = satirlar.slice(sira, sira += PARCA).map(s => ({ ...s, liste_id: id }));
        for (let d = 0; ; d++) {
          try { await db('parca', 'POST', dilim, 'return=minimal'); break; }
          // Yalnız sunucunun açıkça reddettiği istek tekrarlanır; kopan bağlantıda çift kayıt olmasın diye durulur
          catch (e) { if (d >= 3 || ![429, 503].includes(e.kod)) { dur = true; throw e; } await new Promise(r => setTimeout(r, 1500 * (d + 1))); }
        }
        ilerle(biten += dilim.length);
      }
    };
    await Promise.all([isci(), isci(), isci(), isci()]);
    const eski = await rpc('liste_bitir', { l: id });
    for (const e of eski) await listeSil(e);
  }
  return { parcaAra, listeler, listeSil, listeYukle, api, resim, yedekAl, yedekYukle, girisli: () => !!oku() };
})();

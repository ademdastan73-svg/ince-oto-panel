const DURUM = { yeni: 'Yeni', bilgi: 'Bilgi bekliyor', arastir: 'Araştırılıyor', hazir: 'Fiyat hazır', verildi: 'Fiyat verildi', satildi: 'Satıldı', olmadi: 'Olmadı' };
const TUR = { orijinal: 'Orijinal', yan: 'Yan sanayi', cikma: 'Çıkma' };
const kok = document.getElementById('kok');
let veri = [], kar = 0, filtre = 'acik', ara = '', acik = null, parcaSorgu = '', listeKonum = 0;

// Müşteri metni her zaman düz yazı olarak basılır (textContent), HTML çalışmaz.
function h(ad, oz = {}, ...cocuk) {
  const e = document.createElement(ad);
  for (const [k, v] of Object.entries(oz)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...cocuk.flat(Infinity).filter(c => c != null && c !== false && c !== ''));
  return e;
}
async function api(...a) {
  try { return await Veri.api(...a); }
  catch (e) { if (e.kod === 401) basla(); throw e; }
}
function resim(id, oz) {
  const i = h('img', oz);
  Veri.resim(id).then(r => { i.src = r.url; }).catch(() => { i.alt = 'Resim açılamadı'; });
  return i;
}
const tl = n => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' TL';
const tel = t => t.startsWith('90') && t.length === 12 ? `0${t.slice(2, 5)} ${t.slice(5, 8)} ${t.slice(8, 10)} ${t.slice(10)}` : '+' + t;
const sayi = s => { const n = Liste.para(s); return n > 0 ? n : null; };
const kutuYaz = n => n ? String(n).replace('.', ',') : '';
const karli = n => kar ? Math.ceil(n * (1 + kar / 100) / 10) * 10 : null;
const uyari = () => h('p', { className: 'hata', role: 'alert' });
const ne = t => [t.arac, t.parca].filter(Boolean).join(' ');

function ekran({ baslik, geri, sag, sekme }, ...ic) {
  kok.className = geri ? 'alt-cubuklu' : 'menulu';
  kok.replaceChildren(
    h('header', {}, geri && h('button', { className: 'geri', 'aria-label': 'Geri', onclick: geri }, '‹'), h('h1', {}, baslik), sag),
    h('div', { className: 'ic' }, ...ic),
    !geri ? h('nav', {}, [['Müşteriler', liste], ['Parçalar', parcalar], ['Ayarlar', ayarlar]].map(([a, f]) =>
      h('button', { className: a === sekme ? 'secili' : '', 'aria-current': a === sekme ? 'page' : 'false', onclick: () => { listeKonum = 0; f(); scrollTo(0, 0); } }, a))) : '');
}

function giris() {
  const hata = uyari();
  const k = h('input', { autocomplete: 'username', autocapitalize: 'none', required: true });
  const s = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  const b = h('button', { className: 'ana' }, 'Giriş yap');
  kok.className = '';
  kok.replaceChildren(h('form', { className: 'giris', onsubmit: async e => {
    e.preventDefault(); hata.textContent = ''; b.disabled = true;
    try { await api('giris', 'POST', { kullanici: k.value, sifre: s.value }); await yukle(); }
    catch (x) { hata.textContent = x.message; } finally { b.disabled = false; }
  } }, h('h1', {}, 'İnce Oto Panel'), h('label', {}, 'Kullanıcı adı', k), h('label', {}, 'Şifre', s), hata, b));
}
async function yukle() {
  const v = await api('talepler');
  veri = v.talepler; kar = v.kar;
  acik ? detay(acik) : liste();
}

const gruplar = {
  acik: ['Açık', t => !['satildi', 'olmadi'].includes(t.durum)], hazir: ['Fiyat hazır', t => t.durum === 'hazir'],
  bilgi: ['Bilgi bekliyor', t => t.durum === 'bilgi'], verildi: ['Fiyat verildi', t => t.durum === 'verildi'],
  satildi: ['Satıldı', t => t.durum === 'satildi'], hepsi: ['Hepsi', () => true],
};
function liste() {
  acik = null;
  const ul = h('ul', { className: 'liste' });
  const ciz = () => {
    const q = ara.toLocaleLowerCase('tr'), rakam = q.replace(/\D/g, '').replace(/^0/, '');
    const l = veri.filter(gruplar[filtre][1]).filter(t => !q
      || [t.ad, t.arac, t.parca, t.kod, t.mesaj].join(' ').toLocaleLowerCase('tr').includes(q)
      || (rakam.length > 2 && t.telefon.includes(rakam)));
    ul.replaceChildren(...l.map(t => h('li', {}, h('button', { onclick: () => { listeKonum = scrollY; detay(t.id); scrollTo(0, 0); } },
      t.fotolar[0] && resim(t.fotolar[0].id, { className: 'kucuk', alt: '' }),
      h('span', { className: 'orta' }, h('b', {}, t.parca || t.mesaj || 'Parça belli değil'),
        h('span', { className: 'soluk' }, [t.arac, t.ad || tel(t.telefon)].filter(Boolean).join(' · ')),
        h('span', { className: 'durum ' + t.durum }, DURUM[t.durum]))))));
    if (!l.length) ul.replaceChildren(h('li', { className: 'bos' }, q ? 'Aramana uyan müşteri yok.' : 'Bu bölümde müşteri yok.'));
  };
  ekran({ baslik: 'Müşteriler', sekme: 'Müşteriler', sag: h('button', { onclick: yeni }, 'Ekle') },
    h('input', { type: 'search', placeholder: 'Telefon, araç veya parça ara', 'aria-label': 'Ara', value: ara, oninput: e => { ara = e.target.value; ciz(); } }),
    h('div', { className: 'sekme' }, Object.entries(gruplar).map(([k, [ad, f]]) =>
      h('button', { className: k === filtre ? 'secili' : '', 'aria-pressed': k === filtre, onclick: () => { filtre = k; liste(); } }, `${ad} ${veri.filter(f).length}`))), ul);
  ciz();
  scrollTo(0, listeKonum);
}

function mesajMetni(t, satis) {
  const l = Object.entries(TUR).filter(([k]) => satis[k]).map(([k, a]) => `${a}: ${tl(satis[k])}`);
  if (!l.length) return `Merhaba, ${ne(t) || 'sorduğunuz parça'} için doğru parçayı bulabilmemiz adına şase numaranızı ve parçanın fotoğrafını gönderir misiniz? İnce Oto Yedek Parça`;
  return `Merhaba, ${ne(t) || 'sorduğunuz parça'} fiyatımız:\n${l.join('\n')}\nSipariş vermek ister misiniz?\nİnce Oto Yedek Parça`;
}
// Telefon fotoğrafı büyük olur: en uzun kenarı 1200 piksele indirip JPEG yapar.
async function kucult(f) {
  const b = await createImageBitmap(f), o = Math.min(1, 1200 / Math.max(b.width, b.height));
  const c = h('canvas', { width: Math.round(b.width * o), height: Math.round(b.height * o) }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82).split(',')[1];
}
function detay(id) {
  const t = veri.find(x => x.id === id);
  if (!t) return liste();
  acik = id;
  const hata = uyari();
  const yap = async (yol, m, b) => {
    hata.textContent = '';
    try { const y = await api(`talepler/${id}${yol}`, m, b); veri = veri.map(x => x.id === id ? y : x); return y; }
    catch (e) { hata.textContent = e.message; hata.scrollIntoView({ block: 'center' }); }
  };
  const kaydet = async (yol, m, b) => { if (await yap(yol, m, b) && acik === id) detay(id); };

  // Satış fiyatı: önce senin kaydettiğin, yoksa en ucuz fiyat + kâr oranı
  const satis = {}, metin = h('textarea', { rows: 6 });
  const wa = h('a', { className: 'ana', target: '_blank', rel: 'noopener' });
  const linkle = () => {
    wa.href = `https://wa.me/${t.telefon}?text=${encodeURIComponent(metin.value)}`;
    wa.textContent = Object.values(satis).some(Boolean) ? "Fiyatı WhatsApp'tan gönder" : "WhatsApp'tan bilgi iste";
  };
  const yenile = () => { metin.value = mesajMetni(t, satis); linkle(); };
  const satirlar = Object.entries(TUR).map(([k, a]) => {
    const f = t.fiyatlar.find(x => x.tur === k), kayitli = Number(t['satis_' + k]) || null;
    satis[k] = kayitli || (f ? karli(f.tutar) : null);
    if (!f && !kayitli) return null;
    return h('div', { className: 'satis' }, h('div', {}, h('b', {}, a), f && h('span', { className: 'soluk' }, 'Alış ' + tl(f.tutar))),
      h('input', { inputMode: 'decimal', placeholder: 'Satış TL', 'aria-label': a + ' satış fiyatı', value: kutuYaz(satis[k]),
        oninput: e => { satis[k] = sayi(e.target.value); yenile(); },
        onchange: () => yap('', 'PATCH', { ['satis_' + k]: satis[k] }) }));
  });
  metin.addEventListener('input', linkle);
  yenile();
  const gonderildi = () => yap('', 'PATCH', Object.values(satis).some(Boolean)
    ? { ...Object.fromEntries(Object.keys(TUR).map(k => ['satis_' + k, satis[k]])), durum: 'verildi' } : { durum: 'bilgi' });
  wa.addEventListener('click', gonderildi);
  // Resim önceden hazırlanır ki tuşa basınca beklemesin (yalnız paylaşmayı destekleyen telefonda görünür)
  const resimli = h('button', { hidden: true }, 'Resimli');
  if (t.fotolar[0] && navigator.canShare) Veri.resim(t.fotolar[0].id).then(({ blob }) => {
    const d = new File([blob], 'urun.jpg', { type: 'image/jpeg' });
    if (!navigator.canShare({ files: [d] })) return;
    resimli.hidden = false;
    resimli.onclick = () => navigator.share({ files: [d], text: metin.value + (t.fotolar[0].ornek ? '\n(Resim örnektir)' : '') }).then(gonderildi).catch(() => {});
  }).catch(() => {});

  const alan = (ad, k, uzun) => { const i = h(uzun ? 'textarea' : 'input', { value: t[k] || '' }); i.dataset.k = k; return h('label', {}, ad, i); };
  const bilgi = h('form', { onsubmit: e => { e.preventDefault(); kaydet('', 'PATCH', Object.fromEntries([...bilgi.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value]))); } },
    alan('Parça', 'parca'), alan('Araç', 'arac'), alan('Şase no', 'sase'), alan('Parça kodu', 'kod'), alan('Müşteri adı', 'ad'), alan('Not', 'notlar', true), h('button', {}, 'Bilgileri kaydet'));
  const ft = h('select', {}, Object.entries(TUR).map(([k, a]) => h('option', { value: k }, a)));
  const fp = h('input', { inputMode: 'decimal', required: true }), fs = h('input'), fl = h('input', { type: 'url', placeholder: 'https://' });
  const dosya = h('input', { type: 'file', accept: 'image/*', className: 'gizli', onchange: async () => {
    if (!dosya.files[0]) return;
    let v; try { v = await kucult(dosya.files[0]); } catch { hata.textContent = 'Bu resim açılamadı. Başka bir resim seç.'; return; }
    kaydet('/foto', 'POST', { veri: v });
  } });

  const eski = bulunanlar(t.kod || ne(t), t.id).length;
  ekran({ baslik: t.ad || tel(t.telefon), geri: () => { acik = null; liste(); }, sag: h('a', { className: 'tus', href: 'tel:+' + t.telefon }, 'Ara') }, hata,
    h('section', {}, h('h2', {}, t.parca || 'Parça belli değil'), h('p', { className: 'soluk' }, [t.arac, t.kod].filter(Boolean).join(' · ') || 'Araç bilgisi yok'),
      t.mesaj && h('p', { className: 'mesaj' }, t.mesaj), t.notlar && h('p', { className: 'soluk satirli' }, t.notlar),
      h('select', { 'aria-label': 'Durum', onchange: e => kaydet('', 'PATCH', { durum: e.target.value }) }, Object.entries(DURUM).map(([k, a]) => h('option', { value: k, selected: k === t.durum }, a)))),
    h('section', {}, h('h2', {}, 'Fiyat'),
      satirlar.some(Boolean) ? satirlar : h('p', { className: 'soluk' }, 'Henüz fiyat yok.'),
      satirlar.some(Boolean) && !kar && h('p', { className: 'soluk' }, "Ayarlar'a kâr oranını yaz, satış fiyatı kendiliğinden dolsun."),
      (t.kod || ne(t)) && [h('p', { className: 'soluk' }, 'İnternette ara:'), magazalar(t.kod || ne(t))],
      h('button', { className: 'genis', onclick: () => parcalar(t) }, eski ? `Daha önce bulunan (${eski})` : 'Başka kelimeyle ara'),
      t.fiyatlar.length > 0 && h('details', {}, h('summary', {}, `Satıcılar (${t.fiyatlar.length})`), t.fiyatlar.map(f => h('div', { className: 'fiyat' },
        h('div', {}, h('b', {}, tl(f.tutar)), ' ', TUR[f.tur], h('br'), f.link ? h('a', { href: f.link, target: '_blank', rel: 'noopener noreferrer' }, f.satici || 'Satıcı') : f.satici, f.aciklama && h('div', { className: 'soluk' }, f.aciklama)),
        h('button', { 'aria-label': `${f.satici || TUR[f.tur]} fiyatını sil`, onclick: () => confirm('Bu fiyat silinsin mi?') && kaydet('/fiyat/' + f.id, 'DELETE') }, 'Sil')))),
      h('details', { open: !t.fiyatlar.length }, h('summary', {}, 'Bulduğun fiyatı ekle'), h('form', { onsubmit: e => {
        e.preventDefault(); const n = sayi(fp.value);
        n ? kaydet('/fiyat', 'POST', { tur: ft.value, tutar: n, satici: fs.value.trim() || siteAdi(fl.value), link: fl.value.trim() }) : hata.textContent = 'Fiyatı TL olarak yaz.';
      } }, h('div', { className: 'iki' }, h('label', {}, 'Tür', ft), h('label', {}, 'Alış (TL)', fp)), h('label', {}, 'Ürün linki', fl), h('label', {}, 'Satıcı (boşsa linkten yazılır)', fs), h('button', {}, 'Fiyatı ekle')))),
    h('section', {}, h('h2', {}, 'Resim'), h('div', { className: 'fotolar' }, t.fotolar.map(f => h('figure', {}, resim(f.id, { alt: t.parca || 'Ürün resmi' }),
      h('figcaption', { className: 'soluk' }, f.ornek && 'Örnek resim. ', f.link ? h('a', { href: f.link, target: '_blank', rel: 'noopener noreferrer' }, f.kaynak || 'Kaynak') : f.kaynak),
      h('button', { onclick: () => confirm('Bu resim silinsin mi?') && kaydet('/foto/' + f.id, 'DELETE') }, 'Sil'))),
      h('label', { className: 'ekle' }, 'Resim ekle', dosya))),
    h('section', {}, h('details', {}, h('summary', {}, 'Gidecek mesaj'), metin), h('details', {}, h('summary', {}, 'Müşteri bilgileri'), bilgi)));
  kok.append(h('div', { className: 'alt' }, wa, resimli));
}

// İnternet mağazalarında tek tuşla arama. Bulunan fiyat elle eklenir ve sonraki müşteriler için aranabilir olur.
const MAGAZA = [
  ['Google', q => 'https://www.google.com/search?q=' + q], ['Akakçe', q => 'https://www.akakce.com/arama/?q=' + q],
  ['Trendyol', q => 'https://www.trendyol.com/sr?q=' + q], ['Hepsiburada', q => 'https://www.hepsiburada.com/ara?q=' + q],
  ['N11', q => 'https://www.n11.com/arama?q=' + q],
];
const magazalar = sorgu => h('div', { className: 'magaza' }, MAGAZA.map(([a, f]) =>
  h('a', { className: 'tus', href: f(encodeURIComponent(sorgu.trim())), target: '_blank', rel: 'noopener noreferrer' }, a)));
const siteAdi = l => { try { return new URL(l).hostname.replace(/^(www|m|ty)\./, ''); } catch { return ''; } };
const duz = s => String(s || '').replace(/[İIı]/g, 'i').toLocaleLowerCase('tr').replace(/[şğüöç]/g, c => ({ ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c' })[c]);
function bulunanlar(q, haric) {
  const kelime = duz(q).split(/\s+/).filter(Boolean), kod = duz(q).replace(/[^a-z0-9]/g, '');
  if (kod.length < 2) return [];
  return veri.filter(t => t.id !== haric).flatMap(t => t.fiyatlar.map(f => ({ t, f, m: duz([t.arac, t.parca, t.kod, f.satici, f.aciklama].join(' ')) })))
    .filter(({ m, t }) => kelime.every(k => m.includes(k)) || (kod.length >= 6 && /\d{4}/.test(kod) && duz(t.kod).replace(/[^a-z0-9]/g, '').includes(kod)))
    .map(({ t, f }) => ({ ad: ne(t), marka: '', kod: t.kod, arac: f.aciklama, oem: '', fiyat: f.tutar, tur: f.tur, liste: f.satici || 'Satıcı yazılmamış', tarih: f.tarih, link: f.link }));
}

// Parça listesinde arama. Müşteriden gelindiyse seçilen parça o müşteriye eklenir.
function parcalar(t) {
  t = t?.telefon ? t : null;
  if (t) parcaSorgu = t.kod || ne(t);
  acik = null;
  const hata = uyari(), sonuc = h('ul', { className: 'liste' });
  let sira = 0, bekle;
  const bul = async () => {
    const no = ++sira;
    hata.textContent = '';
    net.replaceChildren(...(parcaSorgu.trim().length < 2 ? [] : [magazalar(parcaSorgu)]));
    if (parcaSorgu.trim().length < 2) return sonuc.replaceChildren();
    try {
      const l = [...bulunanlar(parcaSorgu, t?.id), ...await Veri.parcaAra(parcaSorgu)].sort((a, b) => a.fiyat - b.fiyat);
      if (no !== sira) return;
      sonuc.replaceChildren(...l.map(p => h('li', { className: 'parca' }, h('span', { className: 'orta' }, h('b', {}, p.ad || p.kod),
        h('span', { className: 'soluk' }, [p.marka, p.kod, p.arac].filter(Boolean).join(' · ')), p.oem && h('span', { className: 'soluk' }, 'OEM ' + p.oem),
        h('span', { className: 'soluk' }, `${TUR[p.tur]} · ${new Date(p.tarih).toLocaleDateString('tr-TR')} · `, p.link ? h('a', { href: p.link, target: '_blank', rel: 'noopener noreferrer' }, p.liste) : p.liste)),
        h('span', { className: 'tutar' }, h('b', {}, tl(p.fiyat)), kar > 0 && h('span', { className: 'soluk' }, 'Satış ' + tl(karli(p.fiyat))),
          t && h('button', { className: 'ana', onclick: async e => {
            e.target.disabled = true;
            try {
              const y = await api(`talepler/${t.id}/fiyat`, 'POST', { tur: p.tur, tutar: p.fiyat, satici: p.liste, link: p.link || '', aciklama: (p.link !== undefined ? p.arac : [p.marka, p.ad, p.kod].filter(Boolean).join(' ')).slice(0, 300) });
              veri = veri.map(x => x.id === t.id ? y : x); detay(t.id); scrollTo(0, 0);
            } catch (x) { hata.textContent = x.message; e.target.disabled = false; }
          } }, 'Seç')))));
      if (!l.length) sonuc.replaceChildren(h('li', { className: 'bos' }, 'Daha önce bulunmamış. Yukarıdan internette ara.'));
    } catch (x) { if (no === sira) hata.textContent = x.kod === 401 ? (basla(), '') : 'Arama yapılamadı. Tekrar dene.'; }
  };
  const kutu = h('input', { type: 'search', placeholder: 'Parça adı, araç veya kod', 'aria-label': 'Parça ara', value: parcaSorgu, oninput: () => { parcaSorgu = kutu.value; clearTimeout(bekle); bekle = setTimeout(bul, 350); } });
  const listeler = h('div', {}), net = h('div', {});
  ekran(t ? { baslik: 'Parça seç', geri: () => detay(t.id) } : { baslik: 'Parçalar', sekme: 'Parçalar', sag: h('button', { onclick: listeEkle }, 'Liste yükle') },
    kutu, net, hata, sonuc, listeler);
  if (parcaSorgu) bul();
  if (!t) Veri.listeler().then(l => listeler.replaceChildren(h('section', {}, h('h2', {}, 'Yüklü listeler'),
    !l.length && h('p', { className: 'soluk' }, 'Excel listesi yok. Müşterilere eklediğin fiyatlar burada kendiliğinden aranır.'),
    l.map(x => h('div', { className: 'fiyat' }, h('div', {}, h('b', {}, x.ad), h('div', { className: 'soluk' }, x.hazir ? `${TUR[x.tur]} · ${x.adet.toLocaleString('tr-TR')} parça · ${new Date(x.tarih).toLocaleDateString('tr-TR')}` : 'Yarım kaldı, sil ve yeniden yükle')),
      h('button', { 'aria-label': x.ad + ' listesini sil', onclick: async e => {
        if (!confirm(`${x.ad} listesi silinsin mi?`)) return;
        e.target.disabled = true;
        try { await Veri.listeSil(x.id); parcalar(); } catch { hata.textContent = 'Liste silinemedi. Tekrar dene.'; e.target.disabled = false; }
      } }, 'Sil')))))).catch(() => { hata.textContent = 'Listeler açılamadı.'; });
}
let excel;
const excelAc = () => excel ||= new Promise((ok, no) => document.head.append(h('script', { src: 'xlsx.js', onload: () => ok(window.XLSX), onerror: () => { excel = null; no(new Error('Excel okuyucu açılamadı.')); } })));
function listeEkle() {
  const hata = uyari(), alt = h('div', {});
  const dosya = h('input', { type: 'file', accept: '.xlsx,.xls,.csv', onchange: async () => {
    const f = dosya.files[0]; if (!f) return;
    alt.replaceChildren(); hata.textContent = 'Dosya okunuyor...';
    try {
      const X = await excelAc(), T = Liste.tablo(X, new Uint8Array(await f.arrayBuffer()), /\.csv$/i.test(f.name));
      hata.textContent = ''; esle(T, f.name.replace(/\.\w+$/, ''));
    } catch { hata.textContent = 'Dosya okunamadı. Excel veya CSV seç.'; }
  } });
  const esle = (T, adi) => {
    const sec = {}, ad = h('input', { value: adi.slice(0, 100), required: true, maxLength: 100 });
    const tur = h('select', {}, Object.entries(TUR).map(([k, a]) => h('option', { value: k, selected: k === 'yan' }, a)));
    const kdv = h('input', { type: 'checkbox' }), ozet = h('div', { className: 'ozet' }), dugme = h('button', { className: 'ana genis' }, 'Listeyi yükle');
    let C;
    const hesapla = () => {
      const e = Object.fromEntries(Object.entries(sec).filter(([, s]) => s.value !== '').map(([k, s]) => [k, +s.value]));
      const tamam = 'fiyat' in e && ('ad' in e || 'kod' in e);
      C = tamam ? Liste.cevir(T.satirlar, e, kdv.checked) : { iyi: [], atlanan: 0 };
      dugme.disabled = !C.iyi.length;
      ozet.replaceChildren(h('p', {}, tamam ? `${C.iyi.length.toLocaleString('tr-TR')} parça yüklenecek. ${C.atlanan.toLocaleString('tr-TR')} satır atlanacak (fiyatsız veya dövizli).` : 'Fiyat ile parça adı veya kodu sütununu seç.'),
        ...C.iyi.slice(0, 3).map(p => h('p', { className: 'soluk' }, `${[p.marka, p.ad, p.kod].filter(Boolean).join(' · ')}: ${tl(p.fiyat)}`)));
    };
    alt.replaceChildren(h('form', { onsubmit: async e => {
      e.preventDefault(); dugme.disabled = true; hata.textContent = '';
      try {
        await Veri.listeYukle({ ad: ad.value.trim(), tur: tur.value }, C.iyi, n => { dugme.textContent = `${n.toLocaleString('tr-TR')} / ${C.iyi.length.toLocaleString('tr-TR')} yüklendi`; });
        parcaSorgu = ''; parcalar();
      } catch (x) { hata.textContent = 'Yükleme yarım kaldı. Eski listen duruyor. Yarım kalanı silip yeniden yükle.'; dugme.textContent = 'Listeyi yükle'; dugme.disabled = false; }
    } }, h('label', {}, 'Toptancı adı (aynı adla yüklersen eskisi yenilenir)', ad), h('label', {}, 'Parça türü', tur),
      Object.entries(Liste.ALAN).map(([k, a]) => h('label', {}, a, sec[k] = h('select', { onchange: hesapla }, h('option', { value: '' }, 'Yok'), T.baslik.map((b, i) => h('option', { value: i, selected: T.esle[k] === i }, b))))),
      h('label', { className: 'onay' }, kdv, 'Fiyatlar KDV hariç, %20 KDV ekle'), ozet, dugme));
    kdv.onchange = hesapla; hesapla();
  };
  ekran({ baslik: 'Liste yükle', geri: () => parcalar() }, h('section', {}, h('p', {}, 'Toptancının Excel veya CSV dosyasını seç. Fiyatlar TL olmalı.'), dosya, hata, alt));
}

function yeni() {
  const hata = uyari();
  const a = { telefon: h('input', { type: 'tel', required: true }), arac: h('input'), parca: h('input') };
  ekran({ baslik: 'Yeni müşteri', geri: liste }, h('form', { onsubmit: async e => {
    e.preventDefault();
    try { acik = (await api('talepler', 'POST', Object.fromEntries(Object.entries(a).map(([k, i]) => [k, i.value])))).id; await yukle(); }
    catch (x) { hata.textContent = x.message; }
  } }, h('label', {}, 'Telefon', a.telefon), h('label', {}, 'Araç', a.arac), h('label', {}, 'Parça', a.parca), hata, h('button', { className: 'ana genis' }, 'Müşteriyi ekle')));
}
function ayarlar() {
  acik = null;
  const hata = uyari();
  const k = h('input', { inputMode: 'decimal', value: kutuYaz(kar), placeholder: 'Örnek: 30' });
  ekran({ baslik: 'Ayarlar', sekme: 'Ayarlar' }, hata, h('section', {}, h('form', { onsubmit: async e => {
    e.preventDefault(); const n = k.value.trim() ? Liste.para(k.value) : 0;
    if (!(n >= 0 && n <= 500)) return void (hata.textContent = 'Kâr oranı 0-500 arası olmalı.');
    try { await api('ayar', 'PATCH', { kar: n }); await yukle(); } catch (x) { hata.textContent = x.message; }
  } }, h('label', {}, 'Kâr oranı (%)', k), h('button', { className: 'ana genis' }, 'Kaydet'))),
    h('section', {}, h('h2', {}, 'Yedek'), h('button', { className: 'genis', onclick: async () => {
      try {
        const u = URL.createObjectURL(new Blob([JSON.stringify(await Veri.yedekAl())], { type: 'application/json' }));
        h('a', { href: u, download: 'ince-oto-yedek.json' }).click();
      } catch (x) { hata.textContent = x.message; }
    } }, 'Müşteri yedeği indir'),
    !veri.length && h('label', {}, 'Yedek yükle', h('input', { type: 'file', accept: '.json', onchange: async e => {
      hata.textContent = 'Yükleniyor...';
      try { await Veri.yedekYukle(JSON.parse(await e.target.files[0].text())); await yukle(); } catch (x) { hata.textContent = x.message; }
    } }))),
    h('button', { className: 'genis', onclick: async () => { await api('cikis', 'POST', {}); basla(); } }, 'Çıkış yap'));
}
async function basla() {
  acik = null;
  if (!Veri.girisli()) return giris();
  try { await yukle(); }
  catch (e) { if (e.kod !== 401) { kok.className = ''; kok.replaceChildren(h('div', { className: 'bos' }, h('p', {}, e.message), h('button', { onclick: basla }, 'Tekrar dene'), ' ', h('button', { onclick: async () => { await api('cikis'); giris(); } }, 'Çıkış yap'))); } }
}
// Müşteri listesi açıkken yeniler kendiliğinden gelsin; yazı yazarken ekran yenilenmez.
setInterval(() => {
  if (!acik && !document.hidden && kok.querySelector('nav .secili')?.textContent === 'Müşteriler' && document.activeElement?.type !== 'search') { listeKonum = scrollY; yukle().catch(() => {}); }
}, 30000);
basla();

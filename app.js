const DURUM = { yeni: 'Yeni', bilgi: 'Bilgi bekliyor', arastir: 'Araştırılıyor', hazir: 'Fiyat hazır', verildi: 'Fiyat verildi', satildi: 'Satıldı', olmadi: 'Olmadı' };
const TUR = { orijinal: 'Orijinal', yan: 'Yan sanayi', cikma: 'Çıkma' };
const kok = document.getElementById('kok');
let veri = [], kar = 0, filtre = 'acik', ara = '', acik = null;

// Müşteri metni her zaman düz yazı olarak basılır (textContent), HTML çalışmaz.
function h(ad, oz = {}, ...cocuk) {
  const e = document.createElement(ad);
  for (const [k, v] of Object.entries(oz)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...cocuk.flat(Infinity).filter(c => c != null && c !== false));
  return e;
}
async function api(...a) {
  try { return await Veri.api(...a); }
  catch (e) { if (e.kod === 401) basla(); throw e; }
}
// Resimler şifreli alandan gelir, hazır olunca yerine konur
function resim(id, oz) {
  const i = h('img', oz);
  Veri.resim(id).then(r => { i.src = r.url; }).catch(() => { i.alt = 'Resim açılamadı'; });
  return i;
}
const tl = n => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' TL';
const tel = t => t.startsWith('90') && t.length === 12 ? `0${t.slice(2, 5)} ${t.slice(5, 8)} ${t.slice(8, 10)} ${t.slice(10)}` : '+' + t;
// "12.492,50" ve "12492.5" ikisini de anlar
function para(s) {
  s = String(s).replace(/[^\d.,]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return s;
}
function giris() {
  const hata = h('p', { className: 'hata', role: 'alert' });
  const k = h('input', { autocomplete: 'username', autocapitalize: 'none', required: true });
  const s = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  kok.replaceChildren(h('form', { className: 'giris', onsubmit: async e => {
    e.preventDefault(); hata.textContent = '';
    try { await api('giris', 'POST', { kullanici: k.value, sifre: s.value }); await yukle(); }
    catch (x) { hata.textContent = x.message; }
  } }, h('h1', {}, 'İnce Oto Panel'), h('p', { className: 'soluk' }, 'Kullanıcı adın ve şifrenle gir.'),
    h('label', {}, 'Kullanıcı adı', k), h('label', {}, 'Şifre', s), hata, h('button', { className: 'ana' }, 'Giriş yap')));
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
    ul.replaceChildren(...l.map(t => h('li', {}, h('button', { onclick: () => { detay(t.id); scrollTo(0, 0); } },
      t.fotolar[0] && resim(t.fotolar[0].id, { className: 'kucuk', alt: '' }),
      h('div', { className: 'ust' }, h('b', {}, t.ad || tel(t.telefon)),
        h('span', { className: 'durum' + (['hazir', 'yeni'].includes(t.durum) ? ' dikkat' : '') }, DURUM[t.durum])),
      h('div', { className: 'ozet' }, [t.arac, t.parca].filter(Boolean).join(', ') || t.mesaj || 'Bilgi yok')))));
    if (!l.length) ul.replaceChildren(h('li', { className: 'bos' }, q ? 'Aramana uyan müşteri yok.' : 'Bu bölümde müşteri yok.'));
  };
  kok.replaceChildren(
    h('header', {}, h('h1', {}, 'İnce Oto'), h('button', { onclick: yeni }, 'Ekle'), h('button', { onclick: ayarlar }, 'Ayarlar')),
    h('div', { className: 'sekme' }, Object.entries(gruplar).map(([k, [ad, f]]) =>
      h('button', { className: k === filtre ? 'secili' : '', 'aria-pressed': k === filtre, onclick: () => { filtre = k; liste(); } }, `${ad} ${veri.filter(f).length}`))),
    h('div', { className: 'ic' }, h('input', { type: 'search', placeholder: 'Telefon, araç veya parça ara', 'aria-label': 'Ara', value: ara, oninput: e => { ara = e.target.value; ciz(); } })), ul);
  ciz();
}
function sayfa(baslik, ...ic) {
  kok.replaceChildren(h('header', {}, h('button', { onclick: () => { acik = null; yukle().catch(e => alert(e.message)); } }, 'Geri'), h('h1', {}, baslik)), h('div', { className: 'ic' }, ...ic));
}
function mesajMetni(t, satis) {
  const ne = [t.arac, t.parca].filter(Boolean).join(' ') || 'sorduğunuz parça';
  const l = Object.entries(TUR).filter(([k]) => satis[k]).map(([k, a]) => `${a}: ${tl(satis[k])}`);
  if (!l.length) return `Merhaba, ${ne} için doğru parçayı bulabilmemiz adına şase numaranızı ve parçanın fotoğrafını gönderir misiniz? İnce Oto Yedek Parça`;
  return `Merhaba, ${ne} fiyatımız:\n${l.join('\n')}\nSipariş vermek ister misiniz?\nİnce Oto Yedek Parça`;
}
function detay(id) {
  const t = veri.find(x => x.id === id);
  if (!t) return liste();
  acik = id;
  const hata = h('p', { className: 'hata', role: 'alert' });
  const yap = async (yol, m, b) => {
    hata.textContent = '';
    try { const y = await api(`talepler/${id}${yol}`, m, b); veri = veri.map(x => x.id === id ? y : x); return y; }
    catch (e) { hata.textContent = e.message; hata.scrollIntoView({ block: 'center' }); }
  };
  const kaydet = async (yol, m, b) => { if (await yap(yol, m, b)) detay(id); };

  // Satış fiyatı: önce senin kaydettiğin, yoksa en ucuz fiyat + kâr oranı
  const satis = {}, kutu = {};
  for (const [k, a] of Object.entries(TUR)) {
    const f = t.fiyatlar.find(x => x.tur === k), kayitli = t['satis_' + k];
    satis[k] = kayitli || (f && kar ? Math.ceil(f.tutar * (1 + kar / 100) / 10) * 10 : null);
    if (!f && !kayitli && t.fiyatlar.length) continue;
    const i = h('input', { inputMode: 'decimal', value: satis[k] ? String(satis[k]).replace('.', ',') : '', oninput: () => { satis[k] = Number(para(i.value)) || null; metin.value = mesajMetni(t, satis); linkle(); } });
    kutu[k] = h('label', {}, `${a} satış fiyatı (TL)`, i);
  }
  const satisVeri = () => Object.fromEntries(Object.keys(TUR).map(k => ['satis_' + k, satis[k]]));
  const gonderildi = () => { yap('', 'PATCH', Object.values(satis).some(Boolean) ? { ...satisVeri(), durum: 'verildi' } : { durum: 'bilgi' }); };
  const metin = h('textarea', { rows: 6, value: mesajMetni(t, satis) });
  const wa = h('a', { className: 'ana', target: '_blank', rel: 'noopener', onclick: gonderildi }, "WhatsApp'tan gönder");
  const linkle = () => { wa.href = `https://wa.me/${t.telefon}?text=${encodeURIComponent(metin.value)}`; };
  metin.addEventListener('input', linkle); linkle();
  // Resim önceden hazırlanır ki tuşa basınca beklemesin (yalnız paylaşmayı destekleyen telefonda görünür)
  const resimli = h('button', { hidden: true }, 'Resimle paylaş');
  if (t.fotolar[0] && navigator.canShare) Veri.resim(t.fotolar[0].id).then(({ blob: b }) => {
    const d = new File([b], 'urun.jpg', { type: 'image/jpeg' });
    if (!navigator.canShare({ files: [d] })) return;
    resimli.hidden = false;
    resimli.onclick = () => navigator.share({ files: [d], text: metin.value + (t.fotolar[0].ornek ? '\n(Resim örnektir)' : '') }).then(gonderildi).catch(() => {});
  }).catch(() => {});

  const alan = (ad, k, uzun) => { const i = h(uzun ? 'textarea' : 'input', { value: t[k] || '' }); i.dataset.k = k; return h('label', {}, ad, i); };
  const bilgi = h('form', { onsubmit: e => { e.preventDefault(); kaydet('', 'PATCH', Object.fromEntries([...bilgi.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value]))); } },
    alan('Müşteri adı', 'ad'), alan('Araç', 'arac'), alan('Şase no', 'sase'), alan('Parça', 'parca'), alan('Parça kodu', 'kod'), alan('Not', 'notlar', true),
    h('button', {}, 'Bilgileri kaydet'));

  const ft = h('select', {}, Object.entries(TUR).map(([k, a]) => h('option', { value: k }, a)));
  const fp = h('input', { inputMode: 'decimal', required: true }), fs = h('input'), fl = h('input', { type: 'url', placeholder: 'https://' });
  const dosya = h('input', { type: 'file', accept: 'image/*', onchange: async () => {
    if (!dosya.files[0]) return;
    try { await kaydet('/foto', 'POST', { veri: await kucult(dosya.files[0]) }); }
    catch { hata.textContent = 'Bu resim açılamadı. Başka bir resim seç.'; }
  } });
  sayfa(t.ad || tel(t.telefon), hata,
    h('section', {}, h('label', {}, 'Durum', h('select', { onchange: e => kaydet('', 'PATCH', { durum: e.target.value }) },
      Object.entries(DURUM).map(([k, a]) => h('option', { value: k, selected: k === t.durum }, a)))),
      h('p', { className: 'soluk' }, 'Telefon: ', h('a', { href: 'tel:+' + t.telefon }, tel(t.telefon))),
      t.mesaj && h('p', { className: 'mesaj' }, t.mesaj)),
    h('section', {}, h('h2', {}, 'Müşteriye gönder'),
      !kar && t.fiyatlar.length && h('p', { className: 'soluk' }, "Ayarlar'a kâr oranını yazarsan satış fiyatları kendiliğinden dolar."),
      Object.values(kutu), h('label', {}, 'Mesaj', metin), wa, resimli,
      h('div', { className: 'aksiyon' }, h('button', { onclick: () => kaydet('', 'PATCH', satisVeri()) }, 'Göndermeden kaydet'))),
    h('section', {}, h('h2', {}, 'Ürün resmi'),
      !t.fotolar.length && h('p', { className: 'soluk' }, 'Henüz resim yok.'),
      h('div', { className: 'fotolar' }, t.fotolar.map(f => h('figure', {},
        resim(f.id, { alt: t.parca || 'Ürün resmi' }),
        h('figcaption', { className: 'soluk' }, f.ornek ? 'Örnek resim, parçanın aynısı olmayabilir. ' : '',
          f.link ? h('a', { href: f.link, target: '_blank', rel: 'noopener noreferrer' }, f.kaynak || 'Kaynak') : f.kaynak),
        h('button', { onclick: () => confirm('Bu resim silinsin mi?') && kaydet('/foto/' + f.id, 'DELETE') }, 'Resmi sil')))),
      h('label', {}, 'Resim ekle', dosya)),
    h('section', {}, h('h2', {}, 'Bulunan fiyatlar'),
      !t.fiyatlar.length && h('p', { className: 'soluk' }, 'Henüz fiyat eklenmedi.'),
      Object.entries(TUR).map(([k, a]) => {
        const l = t.fiyatlar.filter(f => f.tur === k);
        if (!l.length) return null;
        return [h('h3', {}, a), h('p', { className: 'ozet mesaj' }, `En ucuz ${tl(l[0].tutar)}, ortalama ${tl(Math.round(l.reduce((s, f) => s + f.tutar, 0) / l.length))}`),
          l.map(f => h('div', { className: 'fiyat' },
            h('div', {}, f.link ? h('a', { href: f.link, target: '_blank', rel: 'noopener noreferrer' }, f.satici || 'Satıcı') : f.satici || 'Satıcı yok', f.aciklama && h('div', { className: 'soluk' }, f.aciklama)),
            h('b', {}, tl(f.tutar)),
            h('button', { 'aria-label': `${f.satici || a} fiyatını sil`, onclick: () => confirm('Bu fiyat silinsin mi?') && kaydet('/fiyat/' + f.id, 'DELETE') }, 'Sil')))];
      }),
      h('details', {}, h('summary', {}, 'Fiyat ekle'), h('form', { onsubmit: e => { e.preventDefault(); kaydet('/fiyat', 'POST', { tur: ft.value, tutar: para(fp.value), satici: fs.value, link: fl.value }); } },
        h('div', { className: 'iki' }, h('label', {}, 'Tür', ft), h('label', {}, 'Fiyat (TL)', fp)), h('label', {}, 'Satıcı', fs), h('label', {}, 'Link', fl), h('button', {}, 'Fiyatı ekle')))),
    h('section', {}, h('h2', {}, 'Müşteri bilgileri'), bilgi));
}
// Telefon fotoğrafı büyük olur: en uzun kenarı 1200 piksele indirip JPEG yapar.
async function kucult(f) {
  const b = await createImageBitmap(f), o = Math.min(1, 1200 / Math.max(b.width, b.height));
  const c = h('canvas', { width: Math.round(b.width * o), height: Math.round(b.height * o) }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82).split(',')[1];
}
function yeni() {
  const hata = h('p', { className: 'hata', role: 'alert' });
  const a = { telefon: h('input', { type: 'tel', required: true }), arac: h('input'), parca: h('input') };
  sayfa('Yeni müşteri', h('form', { onsubmit: async e => {
    e.preventDefault();
    try { acik = (await api('talepler', 'POST', Object.fromEntries(Object.entries(a).map(([k, i]) => [k, i.value])))).id; await yukle(); }
    catch (x) { hata.textContent = x.message; }
  } }, h('label', {}, 'Telefon', a.telefon), h('label', {}, 'Araç', a.arac), h('label', {}, 'Parça', a.parca), hata, h('button', { className: 'ana' }, 'Müşteriyi ekle')));
}
function ayarlar() {
  const hata = h('p', { className: 'hata', role: 'alert' });
  const k = h('input', { inputMode: 'decimal', value: kar || '' });
  sayfa('Ayarlar', h('form', { onsubmit: async e => {
    e.preventDefault();
    try { await api('ayar', 'PATCH', { kar: para(k.value) }); await yukle(); } catch (x) { hata.textContent = x.message; }
  } }, h('label', {}, 'Kâr oranı (%)', k), hata, h('button', { className: 'ana' }, 'Kaydet')),
    h('h2', {}, 'Yedek'), h('p', {}, h('button', { onclick: async () => {
      try {
        const u = URL.createObjectURL(new Blob([JSON.stringify(await Veri.yedekAl())], { type: 'application/json' }));
        h('a', { href: u, download: 'ince-oto-yedek.json' }).click();
      } catch (x) { hata.textContent = x.message; }
    } }, 'Yedek indir')),
    !veri.length && h('label', {}, 'Yedek yükle', h('input', { type: 'file', accept: '.json', onchange: async e => {
      hata.textContent = 'Yükleniyor...';
      try { await Veri.yedekYukle(JSON.parse(await e.target.files[0].text())); await yukle(); } catch (x) { hata.textContent = x.message; }
    } })),
    h('p', {}, h('button', { onclick: async () => { try { await api('cikis', 'POST', {}); basla(); } catch (x) { hata.textContent = x.message; } } }, 'Çıkış yap')));
}
async function basla() {
  acik = null;
  if (!Veri.girisli()) return giris();
  try { await yukle(); }
  catch (e) { if (e.kod !== 401) kok.replaceChildren(h('div', { className: 'bos' }, h('p', {}, e.message), h('button', { onclick: basla }, 'Tekrar dene'), ' ', h('button', { onclick: async () => { await api('cikis'); giris(); } }, 'Çıkış yap'))); }
}
// Liste açıkken yeni müşteriler kendiliğinden gelsin; yazı yazarken ekran yenilenmez.
setInterval(() => {
  if (!acik && !document.hidden && kok.querySelector('.liste') && document.activeElement?.type !== 'search') yukle().catch(() => {});
}, 30000);
basla();

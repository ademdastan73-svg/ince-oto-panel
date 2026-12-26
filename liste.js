// Toptancı Excel/CSV dosyasını parça satırlarına çevirir.
const Liste = (() => {
  const ALAN = { ad: 'Parça adı', kod: 'Parça kodu', oem: 'OEM kodu', marka: 'Marka', arac: 'Araç', fiyat: 'Fiyat' };
  const sade = s => String(s ?? '').replace(/[İIı]/g, 'i').toLocaleLowerCase('tr').replace(/[şğüöç]/g, c => ({ ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c' })[c]).trim();
  const KURAL = [
    ['oem', /oem|orijinal (no|kod|numara)|orjinal (no|kod|numara)|muadil/], ['marka', /marka|uretici/], ['arac', /arac|model|uyum/],
    ['fiyat', /fiyat|tutar|price/], ['kod', /\bkod|kodu|parca no|stok no|urun no|part no|numara/], ['ad', /\badi?\b|aciklama|tanim|cinsi|isim|urun|parca|name/],
  ];
  function tahmin(baslik) {
    const e = {};
    baslik.forEach((b, i) => { const m = KURAL.find(([k, r]) => !(k in e) && r.test(sade(b))); if (m) e[m[0]] = i; });
    return e;
  }
  function para(v) {
    if (typeof v === 'number') return v;
    let s = String(v ?? '');
    if (/€|\$|eur|usd|gbp|£/i.test(s)) return NaN; // döviz TL sanılmasın
    s = s.replace(/[^\d.,]/g, '');
    if (!s) return NaN;
    const v1 = s.lastIndexOf(','), n1 = s.lastIndexOf('.');
    if (v1 > n1) s = s.replace(/\./g, '').replace(',', '.');
    else if (v1 >= 0) s = s.replace(/,/g, '');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return Number(s);
  }
  function tablo(XLSX, veri, csv) {
    let wb;
    if (csv) {
      let y;
      try { y = new TextDecoder('utf-8', { fatal: true }).decode(veri); } catch { y = new TextDecoder('windows-1254').decode(veri); }
      wb = XLSX.read(y, { type: 'string', raw: true, dense: true });
    } else wb = XLSX.read(veri, { type: 'array', dense: true });
    const sayfalar = wb.SheetNames.map(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, blankrows: false, defval: '' }));
    const s = sayfalar.sort((a, b) => b.length - a.length)[0] || [];
    let en = 0, puan = 0;
    s.slice(0, 25).forEach((r, i) => { const p = Object.keys(tahmin(r)).length; if (p > puan) { puan = p; en = i; } });
    return { baslik: (s[en] || []).map((b, i) => String(b).trim() || `${i + 1}. sütun`), satirlar: s.slice(en + 1), esle: tahmin(s[en] || []) };
  }
  function cevir(satirlar, esle, kdv) {
    const al = (r, k) => k in esle ? String(r[esle[k]] ?? '').trim().slice(0, 500) : '';
    const iyi = []; let atlanan = 0;
    for (const r of satirlar) {
      const f = Math.round(para(r[esle.fiyat]) * (kdv ? 1.2 : 1) * 100) / 100;
      const s = { kod: al(r, 'kod'), ad: al(r, 'ad'), marka: al(r, 'marka'), oem: al(r, 'oem'), arac: al(r, 'arac'), fiyat: f };
      if (f > 0 && (s.ad || s.kod)) iyi.push(s); else atlanan++;
    }
    return { iyi, atlanan };
  }
  return { ALAN, tablo, cevir, para };
})();
if (typeof module !== 'undefined') module.exports = Liste;

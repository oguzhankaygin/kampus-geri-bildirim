const harf = /\p{L}/u;
const sade = metin => {
  const t = metin.trim();
  if (!t) return '';
  const n = t.normalize('NFC').replace(/\s+/gu, ' ');
  return /[Iİ]/.test(n) ? n.toLocaleLowerCase('tr') : n.toLowerCase();
};

function csvOku(metin, ayirici, sinir = Infinity) {
  const satirlar = [];
  // serbest: tırnaklı alanın dışında kalan tırnak sayısı; doğru ayraçta RFC 4180 CSV'de sıfırdır.
  let satir = [], alan = '', tirnak = false, serbest = 0;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    if (tirnak) {
      if (c !== '"') alan += c;
      else if (metin[i + 1] === '"') { alan += c; i++; }
      else {
        tirnak = false;
        const sonraki = metin[i + 1];
        if (sonraki !== undefined && sonraki !== ayirici && sonraki !== '\n' && sonraki !== '\r') serbest++;
      }
    } else if (c === '"' && !alan) tirnak = true;
    else if (c === '"') { serbest++; alan += c; }
    else if (c === ayirici || c === '\n' || c === '\r') {
      satir.push(alan);
      alan = '';
      if (c !== ayirici) {
        satirlar.push(satir);
        if (satirlar.length >= sinir) return {satirlar, kirik: false, serbest};
        satir = [];
        if (c === '\r' && metin[i + 1] === '\n') i++;
      }
    } else alan += c;
  }
  if (alan || satir.length || (metin && !/[\r\n]$/.test(metin))) satirlar.push([...satir, alan]);
  return {satirlar, kirik: tirnak, serbest};
}

export function sutunOner(basliklar) {
  // Gerçek anket dışa aktarımları birkaç yüz sütunu geçmez; kötü girdide binlerce boş sütunu tarama.
  const adlar = basliklar.slice(0, 300).map(sade);
  const tarih = adlar.findIndex(ad => /zaman damgası|timestamp|start time|completion time|başlangıç (?:zamanı|saati)|tamamlanma (?:zamanı|saati)|tarih/.test(ad));
  const kisaBirim = adlar.findIndex(ad => /^(?:kampüs|kampus|fakülte|yerleşke|birim|bölüm)(?: adı| seçimi)?$/.test(ad));
  const birim = kisaBirim >= 0 ? kisaBirim : adlar.findIndex(ad =>
    /kampüs|kampus|fakülte|yerleşke|birim|bölüm/.test(ad) && !/görüş|öneri|şik[âa]yet|yorum|sorun/.test(ad));
  const yorum = adlar.findIndex((ad, i) => i !== tarih && i !== birim && /görüş|öneri|şik[âa]yet|yorum|feedback|açıklama/.test(ad));
  const geriBildirim = adlar.findIndex((ad, i) => i !== tarih && i !== birim && /geri bildirim/.test(ad));
  const aday = adlar.findIndex((ad, i) => i !== tarih && i !== birim && !/^(id|kimlik|ad|ad soyad|name|e-?posta|email)$/.test(ad));
  return {metin: yorum >= 0 ? yorum : geriBildirim >= 0 ? geriBildirim : Math.max(0, aday), birim, tarih};
}

export function girdiOku(metin, {tur = 'otomatik', sutunlar, paragraf = false} = {}) {
  metin = metin.replace(/^\uFEFF/, '');
  let basliklar = [], satirlar, secim = {}, uyari = '';
  if (tur === 'csv' || (tur !== 'satir' && /[,;\t]/.test(metin))) {
    const adaylar = [',', ';', '\t'].map(ayirici => {
      const sonuc = csvOku(metin, ayirici, 30);
      const dolu = sonuc.satirlar.filter(satir => satir.some(alan => alan.trim())).slice(0, 21);
      const genislik = dolu[0]?.length ?? 0;
      const eslesen = dolu.slice(1).filter(satir => satir.length === genislik).length;
      return {ayirici, dolu, puan: genislik > 1 ? (eslesen + 1) / (dolu.length || 1) * 100 + Math.min(genislik, 20) : 0, eslesen, serbest: sonuc.serbest};
    }).sort((a, b) => (b.puan > 0) - (a.puan > 0) || a.serbest - b.serbest || b.puan - a.puan);
    const aday = adaylar[0];
    const baslik = aday.dolu[0] ?? [];
    const tahmin = sutunOner(baslik);
    if (tur === 'csv' || (aday.puan && (tahmin.tarih >= 0 || baslik.some(ad => /görüş|öneri|yorum|geri bildirim|feedback/i.test(ad)) || (aday.eslesen >= 1 && aday.eslesen >= (aday.dolu.length - 1) * .8 && baslik.every(ad => ad.length <= 60 && !/[.!?]/.test(ad)))))) {
      tur = 'csv';
      const csv = csvOku(metin, aday.ayirici);
      const ilk = csv.satirlar.findIndex(satir => satir.some(alan => alan.trim()));
      basliklar = ilk < 0 ? [] : csv.satirlar[ilk].map(ad => ad.trim());
      secim = {...sutunOner(basliklar), ...sutunlar};
      satirlar = ilk < 0 ? csv.satirlar : csv.satirlar.slice(ilk + 1);
      if (csv.kirik) uyari = 'Kapanmamış CSV tırnağı var. Son alanı kontrol edin.';
    }
  }
  if (!satirlar) {
    tur = 'satir';
    const satirlarHam = metin ? metin.split(/\r\n?|\n/) : [];
    if (satirlarHam.at(-1) === '') satirlarHam.pop();
    satirlar = [];
    if (paragraf) {
      let parca = [];
      for (const satir of satirlarHam) {
        if (satir.trim()) parca.push(satir);
        else {
          satirlar.push([parca.join('\n')]);
          parca = [];
        }
      }
      if (parca.length) satirlar.push([parca.join('\n')]);
    } else satirlar = satirlarHam.map(satir => [satir]);
    secim = {metin: 0, birim: -1, tarih: -1};
  }
  const gorulen = new Set(), kayitlar = [];
  let bos = 0, yinelenen = 0;
  for (const [id, satir] of satirlar.entries()) {
    const yorum = (satir[secim.metin] ?? '').trim();
    if (!harf.test(yorum)) { bos++; continue; }
    const anahtar = sade(yorum);
    if (gorulen.has(anahtar)) { yinelenen++; continue; }
    gorulen.add(anahtar);
    kayitlar.push({id, metin: yorum, birim: (satir[secim.birim] ?? '').trim(), tarih: (satir[secim.tarih] ?? '').trim()});
  }
  return {tur, basliklar, sutunlar: secim, kayitlar, bos, yinelenen, uyari};
}

// Excel satırlarını mevcut CSV okuyucusunun kayıpsız geri okuyacağı virgüllü metne çevirir.
export function csvYaz(satirlar) {
  return satirlar.map(satir => satir.map(alan => {
    const metin = String(alan ?? '');
    return /[",;\t\r\n]/.test(metin) || /^\s|\s$/.test(metin) ? `"${metin.replaceAll('"', '""')}"` : metin;
  }).join(',')).join('\n');
}

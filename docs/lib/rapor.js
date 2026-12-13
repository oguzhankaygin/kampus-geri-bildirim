import {maskele} from './maske.js';

const sayi = deger => new Intl.NumberFormat('tr-TR').format(Math.round(deger));
export const yuzde = pay => new Intl.NumberFormat('tr-TR', {style: 'percent', maximumFractionDigits: 1}).format(pay);
const temiz = metin => maskele(String(metin ?? '')).metin.replace(/\s+/gu, ' ').trim();
const dagilim = (grup, bicim, ay = false) => Object.entries(grup).map(([ad, adet]) => {
  const etiket = ay ? ad : bicim(ad);
  return `${etiket} (${sayi(adet)})`;
}).join(', ');

export function markdownKacir(metin) {
  return temiz(metin).replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c])
    .replace(/[\\`*_{}\[\]#~!|().+=-]/g, '\\$&')
    .replace(/:/g, '&#58;');
}

export function raporMetni(ozet, ayarlar = {}, bicim = markdownKacir) {
  const {baslik, kurum, donem, yontemNotu, katilim, claude} = ayarlar;
  const satirlar = [
    {tur: 'h1', metin: bicim(baslik || 'Kampüs Geri Bildirim Raporu')},
  ];
  const ekle = (tur, metin) => satirlar.push({tur, metin});
  if (kurum?.trim()) ekle('p', `Muhatap kurum: ${bicim(kurum)}`);
  if (donem?.trim()) ekle('p', `Dönem: ${bicim(donem)}`);
  ekle('h2', 'Özet');
  ekle('p', `${sayi(ozet.toplam)} geri bildirim incelendi.`);
  if (katilim?.trim()) ekle('p', `Katılım bilgisi: ${bicim(katilim)}`);
  if (ozet.temalar.length) ekle('h2', 'Öncelikli temalar');
  for (const tema of ozet.temalar.slice(0, 5)) {
    ekle('h3', bicim(tema.ad));
    ekle('p', `${sayi(tema.sayi)} kayıt (${yuzde(tema.pay)}), ${sayi(tema.oneriSayisi)} öneri içeren kayıt.`);
    ekle('p', `Kampüs ve birim dağılımı: ${dagilim(tema.birimler, bicim)}.`);
    if (Object.keys(tema.aylar).length) ekle('p', `Aylık kayıt sayısı: ${dagilim(tema.aylar, bicim, true)}.`);
    if (tema.ifadeler.length) ekle('p', `Tekrarlanan ifadeler: ${tema.ifadeler.map(({ifade, sayi: adet}) => `${bicim(ifade)} (${sayi(adet)})`).join(', ')}.`);
    if (tema.alintilar.length) {
      ekle('p', 'Temsilî alıntılar');
      for (const alinti of tema.alintilar) ekle('blockquote', bicim(alinti));
    }
    ekle('p', tema.oneriler.length ? 'Talep edilen iyileştirme' : 'Talep edilen iyileştirme için doğrudan aktarılabilecek bir öğrenci önerisi bulunmadı.');
    for (const oneri of tema.oneriler) ekle('li', bicim(oneri));
  }
  if (claude?.temalar.length || claude?.kacanTemalar.length) {
    ekle('h2', 'Claude değerlendirmesi');
    for (const tema of claude.temalar) {
      ekle('h3', bicim(tema.tema));
      ekle('p', bicim(tema.bulgu));
      if (tema.talep) ekle('p', `Önerilen talep: ${bicim(tema.talep)}`);
      for (const alinti of tema.alintilar) ekle('blockquote', bicim(alinti));
    }
    if (claude.kacanTemalar.length) ekle('p', `Önerilen ek temalar: ${claude.kacanTemalar.map(bicim).join(', ')}.`);
  }
  ekle('h2', 'Yöntem ve sınırlamalar');
  ekle('p', 'Boş ve yinelenen kayıtlar ayıklandı. Temalar Türkçe anahtar sözcük kurallarıyla eşleştirildi ve gerektiğinde elle düzeltildi. Bir kayıt birden fazla temaya girebildiği için tema yüzdeleri toplamı %100’ü aşabilir. Aylık sayımlar tanınabilen tarihleri kapsar.');
  ekle('p', 'Bu geri bildirimler ulaşılabilen örneklemi yansıtır. Örneklem tüm öğrencileri temsil etmeyebilir.');
  if (yontemNotu?.trim()) ekle('p', bicim(yontemNotu));
  return satirlar;
}

export function raporMarkdown(ozet, ayarlar) {
  const isaret = {h1: '# ', h2: '## ', h3: '### ', blockquote: '> ', li: '- ', p: ''};
  return raporMetni(ozet, ayarlar).map(({tur, metin}) => isaret[tur] + metin).join('\n\n') + '\n';
}

export function raporCsv(ozet) {
  const hucre = deger => {
    let metin = String(deger);
    if (/^[\s\uFEFF]*[=+@-]/u.test(metin) || /^[\t\r\n]/.test(metin)) metin = "'" + metin;
    return '"' + metin.replaceAll('"', '""') + '"';
  };
  const satirlar = [['Tema', 'Kayıt sayısı', 'Pay (%)', 'Öneri sayısı', 'Kampüs ve birim dağılımı', 'Aylık kayıt sayısı']];
  for (const tema of ozet.temalar) {
    satirlar.push([temiz(tema.ad), tema.sayi, (tema.pay * 100).toFixed(1).replace('.', ','),
      tema.oneriSayisi, dagilim(tema.birimler, temiz), dagilim(tema.aylar, temiz, true)]);
  }
  return '\uFEFF' + satirlar.map(satir => satir.map(hucre).join(';')).join('\r\n') + '\r\n';
}

export function ustYazi({kurum, birim, imzaci} = {}) {
  return `${temiz(kurum) || '[ Muhatap kurum ]'}
${temiz(birim) || '[ Muhatap birim ]'}

Konu: Kampüs geri bildirim raporunun iletilmesi

Öğrencilerden derlenen geri bildirimleri ve bu bildirimlerde dile getirilen iyileştirme taleplerini içeren rapor ekte sunulmuştur. Rapordaki konuların değerlendirilmesini ve uygun görülen adımlar hakkında [ iletişim kanalı ] üzerinden bilgi verilmesini rica ederiz.

[ Tarih ]
${temiz(imzaci) || '[ Ad soyad ve görev ]'}

Ek: Kampüs Geri Bildirim Raporu`;
}

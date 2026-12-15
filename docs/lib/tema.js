import {maskele} from './maske.js';

export const temalar = {
  ulasim: 'Ulaşım', barinma: 'Barınma ve yurt', yemek: 'Yemekhane ve beslenme',
  kutuphane: 'Kütüphane ve çalışma alanı', internet: 'İnternet ve teknoloji',
  erisim: 'Erişilebilirlik', guvenlik: 'Güvenlik ve aydınlatma', akademik: 'Akademik süreçler',
  saglik: 'Sağlık ve psikolojik destek', sosyal: 'Sosyal yaşam ve kulüpler',
  bakim: 'Temizlik ve bakım', ucret: 'Ücretler ve burs', diger: 'Diğer',
};
const kokler = {
  ulasim: 'ulaşım otobüs ring servis metro durak durağ sefer yoğunlu yoğunluk bisiklet otopark park_yer',
  barinma: 'barınma yurt kontenjan oda kira kyk',
  yemek: 'yemek menü porsiyon kuyruk kuyruğ kantin kafeterya',
  kutuphane: 'kütüphane çalışma_masa priz sessiz 7/24',
  internet: 'wifi wi-fi eduroam internet bağlantı obs sistem',
  erisim: 'erişilebilir rampa asansör engelli görme işitme',
  guvenlik: 'aydınlatma karanlık karanlığ güvenlik güvenliğ kamera',
  akademik: 'ders_kay danışman not sınav_takvim devamsızlık devamsızlığ hoca akademisyen',
  saglik: 'revir mediko psikolojik_danış psikolojik_destek',
  sosyal: 'kulüp kulüb etkinlik etkinliğ topluluk topluluğ sosyal',
  bakim: 'tuvalet temizlik temizliğ ısıtma klima bozuk bakım',
  ucret: 'ücret burs harç fiyat zam yemek_kart yemekhane_kart',
};
const ek = /^(?:(?:lar|ler|ları|leri|daki|deki|taki|teki|dan|den|tan|ten|da|de|ta|te|ın|in|un|ün|nın|nin|nun|nün|ya|ye|na|ne|yı|yi|yu|yü|sı|si|su|sü|ım|im|um|üm|mız|miz|muz|müz|ımız|imiz|umuz|ümüz|sız|siz|suz|süz|la|le|lık|lik|luk|lük|a|e|ı|i|u|ü|m|n)){0,4}$/u;
// Türkçe yerel ayarlı dönüşüm pahalıdır; yalnız I/İ varsa gerekir, diğer harflerde toLowerCase aynı sonucu verir.
const kucuk = metin => /[Iİ]/.test(metin) ? metin.toLocaleLowerCase('tr') : metin.toLowerCase();
const sozcukler = metin => kucuk(metin).match(/7\/24|wi-fi|\p{L}+|\d+/gu) ?? [];
function kokUyuyor(sozcuk, kok) {
  if (kok === 'yemek' && sozcuk.startsWith('yemekhane')) return ek.test(sozcuk.slice(9));
  if (kok === 'kay' || kok === 'danış') return sozcuk.startsWith(kok);
  if (kok === 'zam' && sozcuk.startsWith('zaman')) return false;
  return sozcuk.startsWith(kok) && sozcuk.length - kok.length <= 12 && ek.test(sozcuk.slice(kok.length));
}
const sozluk = new Map();
for (const [id, liste] of Object.entries(kokler)) {
  for (const ifade of liste.split(' ')) {
    const kalip = ifade.split('_');
    const harf = ifade[0];
    if (!sozluk.has(harf)) sozluk.set(harf, []);
    sozluk.get(harf).push([id, kalip]);
  }
}
export function temaBul(metin) {
  const kelimeler = sozcukler(metin);
  const eslesen = new Set();
  for (let i = 0; i < kelimeler.length; i++) {
    const kelime = kelimeler[i];
    if (kelime === 'sosyal' && kokUyuyor(kelimeler[i + 1] ?? '', 'medya')) continue;
    if (!eslesen.has('kutuphane') && kokUyuyor(kelime, 'masa') &&
        baglamda(kelimeler, i, s => s.startsWith('bulamıyor')) &&
        baglamda(kelimeler, i, s => kokUyuyor(s, 'çalışma') || s === 'çalışmak' || s === 'çalışırken')) {
      eslesen.add('kutuphane');
    }
    for (const [id, kalip] of sozluk.get(kelime[0]) ?? []) {
      if (!eslesen.has(id) && kelimeler[i + kalip.length - 1] &&
          kalip.every((kok, j) => kokUyuyor(kelimeler[i + j], kok))) eslesen.add(id);
    }
  }
  return eslesen.size ? [...eslesen] : ['diger'];
}

const oneriIsareti = /^(?:(?:olsa(?:ydı)?|eklensin|öneri(?:m|miz|yorum)?|artırılsın|arttırılsın|azaltılsın|yapılsın|uzatılsın|açılsın)|\p{L}+(?:meli|malı)(?:yız|siniz|dır|dir)?)$/u;
const olumsuzIsaret = /^(?:geç$|yok$|zor$|değil(?:im|iz|ler|dir)?$|saatlerce$|yetersiz|bozuk|gecik|pahalı|kalabalık|çalışmıyor|kesiliyor|soğuk|eksik|kötü|yoğunluk|yetmiyor|yetişmiyor|yetmez|beğenmedi|beğenmemiş|beğenmiyor|kopuyor|çöküyor|kirli|dolu(?:$|dur$|ydu$)|kapalı|bulunmuyor|sorun|şik[âa]yet|mağdur|arıza|güvensiz)/u;
// "çekmiyor", "çıkamıyorum", "binemiyoruz" gibi olumsuz fiiller de şikâyettir.
const olumsuzFiil = /^\p{L}{2,}m[ıiuü]yor(?:um|uz|lar|sun|sunuz)?$/u;
const olumluIsaretler = ['güzel', 'teşekkür', 'memnun', 'iyi', 'harika', 'ilgili', 'başarılı'];
const sureBirimleri = new Set(['dk', 'dakika', 'dakikadır', 'saat', 'saattir', 'sn', 'saniye', 'saniyedir']);

function oneriBul(kelimeler) {
  return kelimeler.some(kelime => kelime.length <= 40 && kelime !== 'temeli' && oneriIsareti.test(kelime));
}

function baglamda(kelimeler, i, uyuyor) {
  for (let j = Math.max(0, i - 5); j < Math.min(kelimeler.length, i + 6); j++) {
    if (j !== i && uyuyor(kelimeler[j], j)) return true;
  }
  return false;
}

export function duyguAnalizi(metin) {
  const kelimeler = sozcukler(metin);
  const oneriVar = oneriBul(kelimeler);
  const olumsuz = kelimeler.some((kelime, i) => {
    // "hiçbir sorun yaşamıyoruz" çift olumsuzdur; şikâyet sayılmaz.
    const hicbir = baglamda(kelimeler, i, s => s === 'hiçbir' || s === 'hiç');
    if (kokUyuyor(kelime, 'sorun') && hicbir) return false;
    if (kelime === 'yok' && /^(?:sorun|şik[âa]yet|problem)/u.test(kelimeler[i - 1] ?? '')) return false;
    if (olumsuzIsaret.test(kelime) && !kokUyuyor(kelime, 'sorunsuz')) return true;
    if (olumsuzFiil.test(kelime)) return !baglamda(kelimeler, i, s => kokUyuyor(s, 'sorun') || kokUyuyor(s, 'şikâyet'));
    if (kelime === 'yakıyor') return baglamda(kelimeler, i, s => kokUyuyor(s, 'fiyat') || kokUyuyor(s, 'ücret'));
    if (kelime === 'uzun') return baglamda(kelimeler, i, s => /^(?:kuyru[kğ]|bekle)/.test(s));
    if (kelime === 'arttı' || kelime === 'yüksek' || kokUyuyor(kelime, 'zam')) {
      return baglamda(kelimeler, i, s => kokUyuyor(s, 'fiyat') || kokUyuyor(s, 'ücret'));
    }
    if (kelime === 'bekliyoruz' || kelime === 'bekledim') {
      return baglamda(kelimeler, i, (s, j) => sureBirimleri.has(s) && /^\d+$/.test(kelimeler[j - 1] ?? ''));
    }
    return false;
  });
  if (olumsuz) return {duygu: 'olumsuz', oneriVar};
  if (oneriVar) return {duygu: 'öneri', oneriVar};
  const olumlu = kelimeler.some(kelime => kelime.startsWith('beğen') || kelime.startsWith('memnun') ||
    olumluIsaretler.some(kok => kokUyuyor(kelime, kok)));
  return {duygu: olumlu ? 'olumlu' : 'nötr', oneriVar};
}

export function duygu(metin) {
  return duyguAnalizi(metin).duygu;
}

export function cumleler(metin) {
  const parcalar = [];
  let bas = 0;
  for (let i = 0; i < metin.length; i++) {
    const c = metin[i];
    if (c === '.' && /[0-9]/.test(metin[i - 1] ?? '') && (/[0-9]/.test(metin[i + 1] ?? '') || /^\s{1,12}\p{Ll}/u.test(metin.slice(i + 1, i + 15)))) continue;
    if (c === '.' && /(?:\bvd|M\.[ÖS]|\bDr)\.$/u.test(metin.slice(Math.max(0, i - 8), i + 1))) continue;
    if (c === '\n' || ('.!?…'.includes(c) && (!metin[i + 1] || /\s/u.test(metin[i + 1])))) {
      const parca = metin.slice(bas, i + 1).trim();
      if (/\p{L}/u.test(parca)) parcalar.push(parca);
      bas = i + 1;
    }
  }
  const son = metin.slice(bas).trim();
  if (/\p{L}/u.test(son)) parcalar.push(son);
  return parcalar;
}

const durak = new Set('ve veya bir bu şu o ile için de da çok ama daha olarak gibi olan var her ben benim biz en kadar sonra önce ise ki mı mi mu mü hem sadece olsa eklensin'.split(' '));
const maskeKelime = /\[(?:e-posta|iban|telefon|öğrenci no|t\.c\. kimlik no|kullanıcı adı|ad|oda no)\]/g;
function ifadeler(metin) {
  const sonuc = new Set();
  for (const bolum of kucuk(metin).replace(maskeKelime, '|').split(/[.!?…;|\r\n]/u)) {
    const kelimeler = bolum.match(/\p{L}+/gu)?.filter(kelime => !durak.has(kelime)) ?? [];
    for (let i = 0; i < kelimeler.length - 1; i++) {
      const ilk = kelimeler[i], ikinci = kelimeler[i + 1], ucuncu = kelimeler[i + 2];
      if (ilk.length > 32 || ikinci.length > 32) continue;
      sonuc.add(`${ilk} ${ikinci}`);
      if (ucuncu && ucuncu.length <= 32) sonuc.add(`${ilk} ${ikinci} ${ucuncu}`);
    }
  }
  return sonuc;
}
function ayBul(tarih = '') {
  const iso = /^(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2})(?=$|[ T,]))?(?=$|[ T,])/.exec(tarih);
  const yerel = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?=$|[ T,])/.exec(tarih);
  const yil = Number(iso?.[1] ?? yerel?.[3]), ay = Number(iso?.[2] ?? yerel?.[2]);
  const gun = Number(iso?.[3] ?? yerel?.[1] ?? 1);
  if (!yil || ay < 1 || ay > 12 || gun < 1 || gun > new Date(Date.UTC(yil, ay, 0)).getUTCDate()) return '';
  return `${yil}-${String(ay).padStart(2, '0')}`;
}

function arttir(harita, anahtar) {
  harita.set(anahtar, (harita.get(anahtar) ?? 0) + 1);
}

export function temaOzeti(kayitlar) {
  const gruplar = new Map(), cumleOnbellek = new Map();
  for (const kayit of kayitlar) {
    const metin = maskele(kayit.metin).metin;
    const secili = [...new Set((kayit.temalar ?? temaBul(metin)).filter(id => Object.hasOwn(temalar, id)))];
    const birim = maskele(kayit.birim).metin || 'Belirtilmemiş';
    const ay = ayBul(kayit.tarih);
    const onerimi = kayit.oneriVar ?? oneriBul(sozcukler(metin));
    const cumle = [...new Set(cumleler(metin))].sort((a, b) => a.length - b.length);
    const ifade = ifadeler(metin);
    const cumleTemalari = cumle.map(c => {
      if (cumleOnbellek.has(c)) return cumleOnbellek.get(c);
      const bilgi = {c, temalar: temaBul(c), oneri: oneriBul(sozcukler(c))};
      if (c.length <= 200 && cumleOnbellek.size < 2048) cumleOnbellek.set(c, bilgi);
      return bilgi;
    });
    for (const id of secili.length ? secili : ['diger']) {
      if (!gruplar.has(id)) gruplar.set(id, {id, ad: temalar[id], sayi: 0, oneriSayisi: 0, birimler: new Map(), aylar: new Map(), ifadeler: new Map(), alintilar: new Set(), oneriler: new Set()});
      const grup = gruplar.get(id);
      grup.sayi++;
      arttir(grup.birimler, birim);
      if (ay) arttir(grup.aylar, ay);
      for (const soz of ifade) arttir(grup.ifadeler, soz);
      const ilgili = cumleTemalari.filter(c => c.temalar.includes(id));
      const alinti = ilgili.find(({c}) => c.length <= 200)?.c ?? (!ilgili.length ? cumle.find(c => c.length <= 200) : '');
      if (alinti) {
        grup.alintilar.add(alinti);
        if (grup.alintilar.size > 3) {
          const enUzun = [...grup.alintilar].reduce((a, b) => a.length > b.length ? a : b);
          grup.alintilar.delete(enUzun);
        }
      }
      const oneri = onerimi && (ilgili.find(c => c.oneri)?.c ?? (secili.length <= 1 ? cumleTemalari.find(c => c.oneri)?.c : ''));
      if (oneri) {
        grup.oneriSayisi++;
        if (oneri.length <= 200 && grup.oneriler.size < 3) grup.oneriler.add(oneri);
      }
    }
  }
  const temalarOzet = [...gruplar.values()].map(grup => ({
    ...grup, pay: grup.sayi / kayitlar.length,
    birimler: Object.fromEntries(grup.birimler),
    aylar: Object.fromEntries([...grup.aylar].sort(([a], [b]) => a.localeCompare(b))),
    ifadeler: [...grup.ifadeler].filter(([, sayi]) => sayi > 1).sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).slice(0, 5).map(([ifade, sayi]) => ({ifade, sayi})),
    alintilar: [...grup.alintilar], oneriler: [...grup.oneriler],
  })).sort((a, b) => b.sayi - a.sayi || Number(b.oneriSayisi > 0) - Number(a.oneriSayisi > 0) || b.oneriSayisi - a.oneriSayisi || a.ad.localeCompare(b.ad, 'tr'));
  return {toplam: kayitlar.length, temalar: temalarOzet};
}

import {csvYaz, girdiOku} from './lib/girdi.js';
import {xlsxSatirlari} from './lib/xlsx.js';
import {maskele} from './lib/maske.js';
import {duyguAnalizi, temaBul, temaOzeti, temalar} from './lib/tema.js';
import {raporMarkdown, raporMetni, raporCsv, ustYazi, yuzde} from './lib/rapor.js';
import {raporIstemi, claudeYaniti} from './lib/claude.js';
import {ornekCsv} from './lib/ornek.js';

const $ = id => document.getElementById(id);
const anahtar = 'kampus-geri-bildirim-v1';
const alanlar = ['baslik', 'kurum', 'donem', 'katilim', 'yontemNotu', 'ust-birim', 'imzaci'];
const sutunlar = ['metin', 'birim', 'tarih'];
const sayfaBoyu = 15;
const duyguAdlari = {olumsuz: 'Olumsuz', öneri: 'Öneri', olumlu: 'Olumlu', nötr: 'Nötr'};
const tr = new Intl.NumberFormat('tr-TR');
let durum = {};
try { durum = JSON.parse(localStorage.getItem(anahtar)) ?? {}; } catch { /* Depolama kapalı olabilir. */ }

let sonuc, maskeli = [], gorunen = [], ozet, seciliTema = '', sayfa = 0;
let etkinHam = durum.etkinHam ?? '', etkinTur = durum.etkinTur ?? '';
let duzeltmeler = durum.duzeltmeler ?? {};
let claude = durum.claude ?? null;
let renk = durum.renk ?? '';
let depolamaSorunu = false;

function oge(tur, metin, sinif) {
  const eleman = document.createElement(tur);
  if (metin !== undefined) eleman.textContent = metin;
  if (sinif) eleman.className = sinif;
  return eleman;
}
function secenek(metin, deger) {
  const eleman = oge('option', metin);
  eleman.value = String(deger);
  return eleman;
}
function bildir(metin) {
  $('durum').textContent = depolamaSorunu ? `${metin} Tarayıcı depolaması kullanılamıyor veya dolu.` : metin;
}
function sakla() {
  try {
    localStorage.setItem(anahtar, JSON.stringify({
      ham: $('ham').value, tur: $('tur').value, etkinHam, etkinTur, secim: sonuc?.sutunlar,
      duzeltmeler, claude, renk, filtre: $('filtre').value,
      alanlar: Object.fromEntries(alanlar.map(id => [id, $(id).value])),
    }));
    depolamaSorunu = false;
  } catch {
    depolamaSorunu = true;
    bildir('');
  }
}
function renkGoster() {
  if (renk) document.documentElement.dataset.renk = renk;
  else delete document.documentElement.dataset.renk;
  const koyu = renk ? renk === 'koyu' : matchMedia('(prefers-color-scheme: dark)').matches;
  $('tema-modu').textContent = koyu ? 'Açık temaya geç' : 'Koyu temaya geç';
}
function claudeTemizle() {
  claude = null;
  $('claude-durum').textContent = '';
  $('claude-yanit').value = '';
  $('kopya-panel').hidden = true;
  $('kopya').value = '';
}
function csvSutunlariniGoster() {
  $('sutunlar').hidden = sonuc.tur !== 'csv' || !sonuc.basliklar.length;
  if ($('sutunlar').hidden) return;
  for (const ad of sutunlar) {
    const sec = $(ad + '-sutun');
    sec.replaceChildren();
    if (ad !== 'metin') sec.append(secenek('Yok', '-1'));
    sonuc.basliklar.forEach((baslik, i) => sec.append(secenek(maskele(baslik).metin || `Sütun ${i + 1}`, i)));
    sec.value = sonuc.sutunlar[ad];
  }
  $('sutun-ornek').textContent = maskeli.length ? `İlk kayıt: ${maskeli[0].metin.slice(0, 220)}${maskeli[0].birim ? ' · ' + maskeli[0].birim : ''}` : 'Seçilen sütunda geri bildirim bulunamadı.';
}
function hazirla(secim, filtre = '') {
  const paragraf = etkinTur === 'paragraf';
  sonuc = girdiOku(etkinHam, {tur: paragraf ? 'satir' : etkinTur, sutunlar: secim, paragraf});
  let maskelenen = 0;
  maskeli = sonuc.kayitlar.map(({id, metin, birim, tarih}) => {
    const yazi = maskele(metin), yer = maskele(birim);
    maskelenen += yazi.sayi + yer.sayi;
    return {id, metin: yazi.metin, birim: yer.metin, tarih, ...duyguAnalizi(yazi.metin), temalar: duzeltmeler[id] ?? temaBul(yazi.metin)};
  });
  csvSutunlariniGoster();
  const birimler = [...new Set(maskeli.map(kayit => kayit.birim || 'Belirtilmemiş'))].sort((a, b) => a.localeCompare(b, 'tr'));
  $('filtre').replaceChildren(secenek('Tümü', ''), ...birimler.map(birim => secenek(birim, birim)));
  $('filtre').disabled = !birimler.length;
  if (birimler.includes(filtre)) $('filtre').value = filtre;
  $('sayim').textContent = etkinHam
    ? `${tr.format(maskeli.length)} kayıt · ${tr.format(sonuc.bos)} boş · ${tr.format(sonuc.yinelenen)} yinelenen · ${tr.format(maskelenen)} maskelenen öğe`
    : 'Geri bildirimleri inceleyince temalar burada görünür.';
  goster();
}
function goster() {
  const filtre = $('filtre').value;
  gorunen = filtre ? maskeli.filter(kayit => (kayit.birim || 'Belirtilmemiş') === filtre) : maskeli;
  ozet = temaOzeti(gorunen);
  $('tema-notu').hidden = !ozet.toplam;
  $('temalar').replaceChildren();
  if (!ozet.temalar.some(tema => tema.id === seciliTema)) seciliTema = '';
  for (const tema of ozet.temalar) {
    const dugme = oge('button', undefined, 'tema-dugme');
    dugme.type = 'button';
    dugme.dataset.tema = tema.id;
    dugme.setAttribute('aria-controls', 'kayit-panel');
    dugme.setAttribute('aria-pressed', String(tema.id === seciliTema));
    const cubuk = oge('span', undefined, 'cubuk');
    const dolgu = oge('span');
    dolgu.style.width = `${tema.pay * 100}%`;
    cubuk.setAttribute('aria-hidden', 'true');
    cubuk.append(dolgu);
    dugme.append(oge('strong', tema.ad), oge('span', `${tr.format(tema.sayi)} kayıt · ${yuzde(tema.pay)}`, 'tema-sayi'), cubuk);
    dugme.addEventListener('click', () => {
      seciliTema = seciliTema === tema.id ? '' : tema.id;
      sayfa = 0;
      for (const kart of $('temalar').children) kart.setAttribute('aria-pressed', String(kart.dataset.tema === seciliTema));
      kayitlariGoster();
      if (seciliTema) $('kayit-baslik').focus();
    });
    $('temalar').append(dugme);
  }
  kayitlariGoster();
  raporuGoster();
  istemiGoster();
}

function kayitlariGoster() {
  $('kayit-panel').hidden = !seciliTema;
  $('kayitlar').replaceChildren();
  if (!seciliTema) return;
  const liste = gorunen.filter(kayit => kayit.temalar.includes(seciliTema));
  sayfa = Math.max(0, Math.min(sayfa, Math.ceil(liste.length / sayfaBoyu) - 1));
  const bas = sayfa * sayfaBoyu;
  $('kayit-baslik').textContent = `${temalar[seciliTema]} kayıtları`;
  $('kayit-sayfa').textContent = `${tr.format(bas + 1)}–${tr.format(Math.min(bas + sayfaBoyu, liste.length))} / ${tr.format(liste.length)} kayıt`;
  $('onceki').disabled = sayfa === 0;
  $('sonraki').disabled = bas + sayfaBoyu >= liste.length;
  for (const kayit of liste.slice(bas, bas + sayfaBoyu)) {
    const satir = oge('li');
    if (kayit.birim) satir.append(oge('strong', kayit.birim));
    const duyguEtiketi = duyguAdlari[kayit.duygu];
    satir.append(oge('p', `Duygu: ${duyguEtiketi} · Öneri: ${kayit.oneriVar ? 'Var' : 'Yok'}`, 'tema-sayi'));
    satir.append(oge('p', kayit.metin));
    const grup = oge('fieldset');
    grup.append(oge('legend', 'Kayıt temaları'));
    const etiketler = oge('div', undefined, 'etiketler');
    for (const [id, ad] of Object.entries(temalar)) {
      const etiket = oge('label');
      const kutu = oge('input');
      kutu.type = 'checkbox';
      kutu.value = id;
      kutu.checked = kayit.temalar.includes(id);
      etiket.append(kutu, oge('span', ad));
      etiketler.append(etiket);
    }
    const kaydet = oge('button', 'Temaları kaydet');
    kaydet.type = 'button';
    kaydet.addEventListener('click', () => {
      const etiketler = [...grup.querySelectorAll('input:checked')].map(kutu => kutu.value);
      kayit.temalar = etiketler.filter(id => id !== 'diger');
      if (!kayit.temalar.length) kayit.temalar.push('diger');
      duzeltmeler[kayit.id] = kayit.temalar;
      claudeTemizle();
      goster();
      sakla();
      bildir('Kayıt temaları güncellendi.');
      if (seciliTema) $('kayit-baslik').focus();
      else $('temalar').querySelector('button')?.focus();
    });
    grup.append(etiketler, kaydet);
    // 13 onay kutusu her kayıtta açık durunca mobilde liste çok uzuyor.
    const duzenle = oge('details');
    duzenle.append(oge('summary', 'Temaları düzenle'), grup);
    satir.append(duzenle);
    $('kayitlar').append(satir);
  }
}
function raporAyarlari() {
  return {...Object.fromEntries(alanlar.map(id => [id, $(id).value.trim()])), claude};
}
function raporuGoster() {
  const bos = !ozet?.toplam;
  $('rapor-bos').hidden = !bos;
  $('rapor-araclari').hidden = bos;
  $('onizleme').hidden = bos;
  $('claude-sil').hidden = !claude;
  $('onizleme').replaceChildren();
  if (bos) return;
  $('ust-yazi').value = ustYazi({kurum: $('kurum').value, birim: $('ust-birim').value, imzaci: $('imzaci').value});
  let liste;
  const maske = metin => maskele(metin).metin.replace(/\s+/gu, ' ').trim();
  for (const {tur, metin} of raporMetni(ozet, raporAyarlari(), maske)) {
    if (tur === 'li') {
      if (!liste) {
        liste = oge('ul');
        $('onizleme').append(liste);
      }
      liste.append(oge('li', metin));
    } else {
      liste = null;
      const onizlemeTuru = {h1: 'h3', h2: 'h4', h3: 'h5'}[tur] ?? tur;
      $('onizleme').append(oge(onizlemeTuru, metin));
    }
  }
}
function istemiGoster() {
  const istem = ozet.toplam ? raporIstemi(ozet, gorunen) : '';
  $('istem').value = istem;
  const uzun = encodeURIComponent(istem).length > 1800;
  $('claude-ac').href = uzun ? 'https://claude.ai/new' : 'https://claude.ai/new?q=' + encodeURIComponent(istem);
  $('istem-yol').textContent = uzun ? 'İstem uzun. Önce kopyalayın, ardından Claude’a yapıştırın.' : 'Bağlantı kısa istemi Claude’a iletir.';
}
async function kopyala(metin, alan) {
  try {
    await navigator.clipboard.writeText(metin);
    bildir('Metin panoya kopyalandı.');
  } catch {
    if (!alan) {
      $('kopya-panel').hidden = false;
      alan = $('kopya');
      alan.value = metin;
    }
    alan.focus();
    alan.select();
    bildir('Panoya erişilemedi. Seçili metni kopyalayabilirsiniz.');
  }
}
function indir(ad, metin, tur) {
  const adres = URL.createObjectURL(new Blob([metin], {type: tur + ';charset=utf-8'}));
  const baglanti = oge('a');
  baglanti.href = adres;
  baglanti.download = ad;
  baglanti.click();
  setTimeout(() => URL.revokeObjectURL(adres), 1000);
}
function incele(mesaj = '') {
  const yeniHam = $('ham').value, yeniTur = $('tur').value;
  const ayni = yeniHam === etkinHam && yeniTur === etkinTur;
  if (!ayni) {
    duzeltmeler = {};
    seciliTema = '';
    sayfa = 0;
    claudeTemizle();
  }
  etkinHam = yeniHam;
  etkinTur = yeniTur;
  hazirla(ayni ? sonuc?.sutunlar : undefined, ayni ? $('filtre').value : '');
  sakla();
  bildir([mesaj, maskeli.length ? (mesaj ? '' : 'Geri bildirimler incelendi.') : 'İncelenecek geri bildirim bulunamadı.', sonuc.uyari].filter(Boolean).join(' '));
}
$('incele').addEventListener('click', () => incele());
$('ornek').addEventListener('click', () => {
  $('ham').value = ornekCsv;
  $('tur').value = 'csv';
  incele('Örnek Üniversitesi’nin 40 kurgusal geri bildirimi yüklendi.');
});
let dosyaSirasi = 0;
$('dosya').addEventListener('change', async () => {
  const dosya = $('dosya').files[0];
  if (!dosya) return;
  const sira = ++dosyaSirasi;
  const excel = /\.xls[xm]?$/i.test(dosya.name) || dosya.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  try {
    if (dosya.size > 20 * 1024 * 1024) return bildir('Dosya boyutu 20 MB sınırını aşıyor.');
    if (excel) {
      const {satirlar, sayfa, atlananSayfa} = await xlsxSatirlari(await dosya.arrayBuffer());
      if (sira !== dosyaSirasi) return;
      $('ham').value = csvYaz(satirlar);
      $('tur').value = 'csv';
      incele(`Excel dosyasının “${sayfa}” sayfası okundu.${atlananSayfa ? ` Diğer ${atlananSayfa} sayfa atlandı.` : ''}`);
    } else {
      const metin = await dosya.text();
      if (sira !== dosyaSirasi) return;
      $('ham').value = metin;
      $('tur').value = /\.(csv|tsv)$/i.test(dosya.name) ? 'csv' : 'satir';
      incele();
    }
  } catch (hata) { if (sira === dosyaSirasi) bildir(excel ? hata.message : 'Dosya okunamadı. Metni yapıştırarak tekrar deneyin.'); }
  finally { $('dosya').value = ''; }
});
for (const ad of sutunlar) $(ad + '-sutun').addEventListener('change', () => {
  duzeltmeler = {};
  seciliTema = '';
  sayfa = 0;
  claudeTemizle();
  const secim = Object.fromEntries(sutunlar.map(isim => [isim, Number($(isim + '-sutun').value)]));
  hazirla(secim, $('filtre').value);
  sakla();
  bildir('CSV sütunları güncellendi.');
});
$('filtre').addEventListener('change', () => {
  sayfa = 0;
  claudeTemizle();
  goster();
  sakla();
  bildir(`${tr.format(ozet.toplam)} kayıt gösteriliyor.`);
});
for (const [id, fark] of [['onceki', -1], ['sonraki', 1]]) $(id).addEventListener('click', () => {
  sayfa += fark;
  kayitlariGoster();
  $('kayit-baslik').focus();
});
for (const id of alanlar) $(id).addEventListener('input', () => { raporuGoster(); sakla(); });
$('ham').addEventListener('change', sakla);
$('tur').addEventListener('change', sakla);
$('md').addEventListener('click', () => indir('kampus-geri-bildirim-raporu.md', raporMarkdown(ozet, raporAyarlari()), 'text/markdown'));
$('csv').addEventListener('click', () => indir('kampus-temalari.csv', raporCsv(ozet), 'text/csv'));
$('kopyala').addEventListener('click', () => kopyala(raporMarkdown(ozet, raporAyarlari())));
$('ust-kopyala').addEventListener('click', () => kopyala($('ust-yazi').value, $('ust-yazi')));
$('istem-kopyala').addEventListener('click', () => kopyala($('istem').value, $('istem')));
$('yazdir').addEventListener('click', () => print());
$('claude-ekle').addEventListener('click', () => {
  const yanit = claudeYaniti($('claude-yanit').value, gorunen);
  if (yanit.hata) {
    $('claude-durum').textContent = yanit.hata;
    return;
  }
  const eklendi = yanit.temalar.length || yanit.kacanTemalar.length;
  if (eklendi) {
    claude = yanit;
    raporuGoster();
    sakla();
  }
  $('claude-durum').textContent = `${eklendi ? 'Claude değerlendirmesi rapora eklendi.' : 'Eklenebilecek bir değerlendirme bulunamadı.'} ${tr.format(yanit.atilan)} geçersiz öğe atlandı.`;
});
$('claude-sil').addEventListener('click', () => {
  claudeTemizle();
  raporuGoster();
  sakla();
  $('claude-ekle').focus();
  $('claude-durum').textContent = 'Claude değerlendirmesi kaldırıldı.';
});
$('tema-modu').addEventListener('click', () => {
  renk = $('tema-modu').textContent.startsWith('Açık') ? 'acik' : 'koyu';
  renkGoster();
  sakla();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renkGoster);
$('sil').addEventListener('click', () => {
  dosyaSirasi++;
  if (!confirm('Bu tarayıcıdaki geri bildirimler, rapor bilgileri ve düzenlemeler silinsin mi?')) return;
  try { localStorage.removeItem(anahtar); depolamaSorunu = false; }
  catch { depolamaSorunu = true; }
  etkinHam = '';
  etkinTur = 'otomatik';
  seciliTema = '';
  sayfa = 0;
  renk = '';
  duzeltmeler = {};
  durum = {};
  claudeTemizle();
  for (const id of [...alanlar, 'ham', 'ust-yazi', 'dosya']) $(id).value = '';
  $('tur').value = 'otomatik';
  $('sutun-ornek').textContent = '';
  for (const ad of sutunlar) $(ad + '-sutun').replaceChildren();
  renkGoster();
  hazirla();
  bildir(depolamaSorunu ? 'Ekran temizlendi. Tarayıcıdaki kayıt silinemedi.' : 'Bu tarayıcıdaki veriler silindi.');
});
$('ham').value = durum.ham ?? '';
$('tur').value = durum.tur ?? 'otomatik';
for (const id of alanlar) $(id).value = durum.alanlar?.[id] ?? '';
renkGoster();
hazirla(durum.secim, durum.filtre);
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

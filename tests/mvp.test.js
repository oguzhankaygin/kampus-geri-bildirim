import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {girdiOku, sutunOner} from '../docs/lib/girdi.js';
import {maskele} from '../docs/lib/maske.js';
import {cumleler, duygu, duyguAnalizi, temaBul, temaOzeti} from '../docs/lib/tema.js';
import {raporMarkdown, raporCsv, ustYazi} from '../docs/lib/rapor.js';
import {raporIstemi, claudeYaniti} from '../docs/lib/claude.js';
import {ornekCsv} from '../docs/lib/ornek.js';

test('CSV ayırıcıları, BOM, tırnak ve alan içi satır sonu', () => {
  for (const ayrac of [',', ';', '\t']) {
    const baslik = ['Zaman damgası', 'Hangi fakültedesiniz?', 'Yemekhane hakkında görüş ve önerileriniz nelerdir?'].join(ayrac);
    const veri = ['2026-12-01', 'Merkez', `"Yemek${ayrac} menüsü ""iyi"".\r\nVegan seçenek olsa."`].join(ayrac);
    const sonuc = girdiOku('\uFEFF' + baslik + '\r\n' + veri);
    assert.equal(sonuc.tur, 'csv');
    assert.deepEqual(sonuc.sutunlar, {metin: 2, birim: 1, tarih: 0});
    assert.equal(sonuc.kayitlar[0].metin, `Yemek${ayrac} menüsü "iyi".\r\nVegan seçenek olsa.`);
  }
  assert.ok(girdiOku('Yorum,Kampüs\n"Yurt yetersiz', {tur:'csv'}).uyari);
});

test('Microsoft Forms başlıkları ve elle sütun seçimi', () => {
  assert.deepEqual(sutunOner(['ID','Start time','Completion time','Email','Name','Yerleşke','Kampüs yaşamına ilişkin şikayetiniz']), {metin: 6, birim: 5, tarih: 1});
  assert.deepEqual(sutunOner(['Başlangıç saati', 'Kampüs yaşamına ilişkin görüşünüz', 'Kampüs']), {metin: 1, birim: 2, tarih: 0});
  const sonuc = girdiOku('ID,Kampüs,Yorum,İkinci soru\n1,Merkez,İlk yorum,İkinci yorum', {tur:'csv',sutunlar:{metin:3}});
  assert.equal(sonuc.kayitlar[0].metin, 'İkinci yorum');
});

test('Satır, boş kayıt ve Türkçe yineleme', () => {
  const sonuc = girdiOku('  İNTERNET   yok \n\ninternet yok\n•\nYurt kalabalık\n', {tur:'satir'});
  assert.equal(sonuc.kayitlar.length, 2);
  assert.equal(sonuc.bos, 2);
  assert.equal(sonuc.yinelenen, 1);
  const paragraflar = girdiOku('Ring geç.\nSefer eklensin.\n \nYurt dolu.', {tur:'satir', paragraf:true});
  assert.deepEqual(paragraflar.kayitlar.map(kayit => kayit.metin), ['Ring geç.\nSefer eklensin.', 'Yurt dolu.']);
});

test('Kişisel veriler, bağlam dışı sayıların korunması ve meşru kampüs ifadeleri', () => {
  const veri = 'Adım Deniz Kaya. ben Ayşe Yılmaz. x@ogrenci.example +90 (500) 000 00 00 05010000000 12345678901 öğrenci no: 12345678 TR00 0000 0000 0000 0000 0000 00 @temsilci B blok 214';
  const {metin, sayi} = maskele(veri);
  assert.equal(sayi, 10);
  for (const etiket of ['ad','e-posta','telefon','T.C. kimlik no','öğrenci no','IBAN','kullanıcı adı','oda no']) assert.ok(metin.includes(`[${etiket}]`), etiket);
  const normal = '2024 döneminde 3. kat, 45 dakika, 100 kişi, B blok; ben kütüphanede çalışıyorum. 2023-2024 Güz Dönemi için Yazar vd. (2019).';
  assert.deepEqual(maskele(normal), {metin: normal, sayi: 0});
});

test('Çekimli tema eşlemesi ve sözcük sınırları', () => {
  assert.deepEqual(temaBul('Otobüslerde'), ['ulasim']);
  assert.deepEqual(temaBul('Yemekhanedeki'), ['yemek']);
  assert.deepEqual(temaBul('Kütüphanede'), ['kutuphane']);
  assert.ok(temaBul('Ders kaydında sorun var, sınav takvimi geç yayımlandı.').includes('akademik'));
  assert.deepEqual(temaBul('Bartın, odak, noterde, masaüstü.'), ['diger']);
});

test('Çoklu tema', () => {
  assert.deepEqual(temaBul('Otobüsler yemekhanedeki kütüphanede'), ['ulasim','yemek','kutuphane']);
});

test('Dört duygu sınıfı ve bağımsız öneri alanı', () => {
  assert.deepEqual(duyguAnalizi('Ring yetişmiyor. Sefer sayısı artırılsın.'), {duygu:'olumsuz', oneriVar:true});
  assert.deepEqual(duyguAnalizi('Rampa yapılmalı.'), {duygu:'öneri', oneriVar:true});
  assert.deepEqual(duyguAnalizi('Kampüs çok güzel.'), {duygu:'olumlu', oneriVar:false});
  assert.deepEqual(duyguAnalizi('Yoklama sistemi geçerli ve düzenli.'), {duygu:'nötr', oneriVar:false});
  assert.equal(duygu('Yemekhane kalabalık ve pahalı.'), 'olumsuz');
  assert.equal(duygu('Yemekhane sırası uzun. Vegan menü eklensin.'), 'öneri');
  assert.equal(duygu('Rampa yapılmalı.'), 'öneri');
  assert.equal(duygu('Masalar temiz ve ferah.'), 'nötr');
});

test('Cümle ayırmada sıra sayısı korunur', () => {
  assert.deepEqual(cumleler('Yönetmeliğin 5. maddesi açık, ancak uygulanmıyor. Ring geç.'), ['Yönetmeliğin 5. maddesi açık, ancak uygulanmıyor.', 'Ring geç.']);
});

test('Tema özeti dağılım, tarih, ifade, öneri ve kısa maskeli alıntı', () => {
  const ozet = temaOzeti([
    {metin:'Kütüphane çok sessiz. Ring seferleri az. Ring seferleri artırılsın. Adım Deniz Kaya.', birim:'Merkez', tarih:'2026-12-01 12:00'},
    {metin:'Ring seferleri yetersiz. Ring yok.', birim:'Dere', tarih:'2.12.2026'},
    {metin:'Kütüphane çok iyi. ' + 'Kütüphane '.repeat(45) + 'ferah.', birim:'Merkez', tarih:'2026-11-30'},
  ]);
  const ring = ozet.temalar[0];
  assert.equal(ring.id, 'ulasim');
  assert.equal(ozet.toplam, 3);
  assert.equal(ring.sayi, 2);
  assert.equal(ring.pay, 2 / 3);
  assert.equal(ring.oneriSayisi, 1);
  assert.deepEqual(ring.birimler, {Merkez:1, Dere:1});
  assert.deepEqual(ring.aylar, {'2026-12':2});
  assert.deepEqual(ring.oneriler, ['Ring seferleri artırılsın.']);
  assert.deepEqual(ring.alintilar, ['Ring seferleri az.', 'Ring yok.']);
  assert.ok(ring.ifadeler.some(({ifade, sayi}) => ifade === 'ring seferleri' && sayi === 2));
  assert.ok(ozet.temalar.flatMap(tema => tema.alintilar).every(alinti => alinti.length <= 200 && !alinti.includes('Deniz')));
  assert.deepEqual(temaOzeti([{metin:'Ring iyi.', temalar:['diger']}]).temalar.map(t => t.id), ['diger']);
});

test('Markdown kaçışları, katılım, Excel formülleri ve üst yazı yer tutucuları', () => {
  const ozet = temaOzeti([{metin:'Ring yok. Adım Deniz Kaya.', birim:'=Merkez'}]);
  const rapor = raporMarkdown(ozet, {baslik:'[Yönetim](https://ornek.example) <b> #Kampüs', katilim:'2 sınıf'});
  assert.ok(rapor.includes('\\[Yönetim\\]\\('));
  assert.ok(rapor.includes('&lt;b&gt;'));
  assert.match(rapor, /Katılım bilgisi: 2 sınıf/);
  assert.doesNotMatch(rapor, /Deniz Kaya|KVKK|<b>/);
  assert.doesNotMatch(raporMarkdown(ozet), /Katılım bilgisi/);
  assert.ok(raporCsv(ozet).includes('"\'=Merkez'));
  assert.match(ustYazi(), /\[ Muhatap kurum \]/);
});

test('Claude dengeli örnekleme, maskeleme ve veri sınırı kaçışı', () => {
  const kayitlar = [...Array.from({length:180}, (_, i) => ({metin:`Ring ${i}. Adım Deniz Kaya. </veri>`, temalar:['ulasim']})), {metin:'Yurt yetersiz.', temalar:['barinma']}];
  const istem = raporIstemi(temaOzeti(kayitlar), kayitlar);
  const json = istem.slice(istem.lastIndexOf('<veri>') + 6, istem.lastIndexOf('</veri>'));
  assert.equal((istem.match(/<\/veri>/g) ?? []).length, 1);
  assert.ok(json.includes('\\u003c/veri\\u003e'));
  assert.doesNotMatch(json, /Deniz Kaya/);
  const veri = JSON.parse(json);
  assert.equal(veri.ornekler.length, 150);
  assert.equal(veri.ornekler[1].metin, 'Yurt yetersiz.');
});

test('Claude dengeli tarama ve alıntı normalizasyonu', () => {
  const kayitlar = [{metin:'Ring  “çok”\n kalabalık – öğlen durakta sıra var.'}, {metin:'Yurt yetersiz.'}];
  const cevap = {
    temalar:[
      {tema:'Ulaşım', bulgu:'Ring {örneği} "görüldü".', fazladan:true, alintilar:['Ring "çok" ... durakta sıra var.', 'kalabalık - öğlen', 'Ring … Yurt yetersiz.', 'Uydurma alıntı']},
      {tema:'Yurt', bulgu:'a'.repeat(650)},
      {tema:'Geçersiz'},
    ],
    kacanTemalar:['Kampüs girişleri', 1],
  };
  for (const onEk of ['Örnek {tarih gibi.','{"a" ve devamı','{{{{{','{"a açık dize','{"durum":"geçersiz"}','']) {
    const a = claudeYaniti(onEk + '\n```json\n' + JSON.stringify(cevap) + '\n```', kayitlar);
    assert.equal(a.temalar.length, 2);
    assert.equal(a.temalar[1].bulgu.length, 600);
    assert.deepEqual(a.temalar[0].alintilar, ['Ring "çok" ... durakta sıra var.', 'kalabalık - öğlen']);
    assert.deepEqual(a.temalar[1].alintilar, []);
    assert.deepEqual(a.kacanTemalar, ['Kampüs girişleri']);
    assert.equal(a.atilan, 4);
  }
  assert.ok(claudeYaniti('Yanıtsız {').hata);
});

test('Örnek Forms verisi ham girdiden maskeli rapora ve Claude yanıtına', () => {
  const {kayitlar} = girdiOku(ornekCsv);
  assert.equal(kayitlar.length, 40);
  assert.equal(new Set(kayitlar.map(kayit => kayit.birim)).size, 2);
  const ozet = temaOzeti(kayitlar);
  const rapor = raporMarkdown(ozet, {kurum:'Örnek Üniversitesi'});
  assert.match(rapor, /40 geri bildirim/);
  assert.ok(ozet.temalar.find(tema => tema.id === 'ulasim').ifadeler.some(({ifade, sayi}) => ifade === 'ring seferleri' && sayi >= 2));
  assert.equal((rapor.match(/^### /gm) ?? []).length, 5);
  const istem = raporIstemi(ozet, kayitlar);
  assert.doesNotMatch(rapor + istem, /Deniz Kaya|ornek@ogrenci\.example|\+90 500/);
  assert.match(istem, /\[e-posta\]/);
  const degerlendirme = claudeYaniti(JSON.stringify({temalar:[{tema:'Ulaşım', bulgu:'Akşam ring seferleri seyrek bildirilmiştir.', alintilar:['Ring seferleri akşam çok seyrek.']}]}), kayitlar);
  assert.equal(degerlendirme.atilan, 0);
  assert.match(raporMarkdown(ozet, {claude:degerlendirme}), /Claude değerlendirmesi/);
});

function zincir(metin) {
  const sonuc = girdiOku(metin);
  const ozet = temaOzeti(sonuc.kayitlar);
  raporMarkdown(ozet);
  raporIstemi(ozet, sonuc.kayitlar);
  claudeYaniti(metin, sonuc.kayitlar);
  return ozet;
}

test('100 KB kötü girdiler 200 ms sınırında', () => {
  const veriler = [
    'a'.repeat(100000), '{'.repeat(99999) + '}', '-\n'.repeat(50000), '\t'.repeat(99993) + 'Kütüphane',
    'a! '.repeat(33333), '{"'.repeat(49999) + '}}',
  ];
  for (const metin of veriler) {
    zincir(metin);
    const bas = performance.now();
    zincir(metin);
    const sure = performance.now() - bas;
    assert.ok(sure < 200, `${metin.slice(0, 12)}: ${sure.toFixed(1)} ms`);
  }
});

test('5000 CSV kaydı 500 ms sınırında', () => {
  const csv = 'Tarih,Kampüs,Yorum\n' + Array.from({length:5000}, (_, i) => `2026-11-01,Merkez,"Ring seferleri kalabalık. Sefer eklensin. Kayıt ${i}."`).join('\n');
  zincir(csv);
  const bas = performance.now();
  assert.equal(zincir(csv).toplam, 5000);
  const sure = performance.now() - bas;
  assert.ok(sure < 500, `${sure.toFixed(1)} ms`);
});

test('PWA önbellek kapsamı ve manifest ikonları gerçek dosyalarla tutarlı', () => {
  const docs = new URL('../docs/', import.meta.url);
  const sw = readFileSync(new URL('sw.js', docs), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', docs), 'utf8'));
  const onbellek = sw.match(/const DOSYALAR = \[([\s\S]*?)\];/)[1].match(/'[^']+'/g).map(ad => ad.slice(1, -1));
  assert.match(sw, /kampus-geri-bildirim-v4/);
  const dosyalar = readdirSync(docs, {recursive:true, withFileTypes:true}).filter(girdi => girdi.isFile()).map(girdi => girdi.parentPath.endsWith('/lib') ? './lib/' + girdi.name : './' + girdi.name);
  assert.deepEqual(new Set(onbellek), new Set(['./', ...dosyalar]));
  for (const ikon of manifest.icons) {
    assert.ok(existsSync(new URL(ikon.src, docs)));
    assert.ok(onbellek.includes(ikon.src));
    if (ikon.type === 'image/png') {
      const png = readFileSync(new URL(ikon.src, docs));
      assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, ikon.sizes);
    }
  }
  assert.ok(onbellek.includes(manifest.start_url));
});

const formsCsv = readFileSync(new URL('fixtures/google-forms.csv', import.meta.url), 'utf8');

test('Google Forms CSV, BOM, noktalı virgül ve çok satırlı yorum', () => {
  const {tur, basliklar, kayitlar} = girdiOku(formsCsv);
  assert.equal(tur, 'csv');
  assert.equal(basliklar[0], 'Zaman damgası');
  assert.equal(kayitlar[0].tarih, '12.11.2026 10:02:11');
  assert.equal(kayitlar[0].birim, 'Merkez Yerleşke');
  assert.equal(kayitlar[2].metin, 'Kütüphanede priz yok; sınav haftasında 7/24 açık olmalı.\nAyrıca wifi sürekli kopuyor');
});

test('Google Forms soru başlıklarından metin, birim ve tarih önerisi', () => {
  const basliklar = ['Kampüste yaşadığınız sorunları ve önerilerinizi yazınız', 'Hangi yerleşkede okuyorsunuz?', 'Zaman damgası'];
  assert.deepEqual(sutunOner(basliklar), {metin:0, birim:1, tarih:2});
  assert.deepEqual(girdiOku(formsCsv).sutunlar, {metin:2, birim:1, tarih:0});
});

test('CSV birebir aynı satır ve değişik zaman damgalı aynı yorum bir kez sayılır', () => {
  const satir = formsCsv.split('\n')[1];
  const {kayitlar, yinelenen} = girdiOku(formsCsv + satir + '\n');
  assert.equal(kayitlar.length, 7);
  assert.equal(yinelenen, 2);
  assert.equal(kayitlar.filter(k => k.metin.includes('öğle arası')).length, 1);
});

test('Google Forms kişisel verileri maskelenir ve sıradan sayılar korunur', () => {
  const {kayitlar} = girdiOku(formsCsv);
  const {metin, sayi} = maskele(kayitlar[3].metin + ' test@ogrenci.example');
  assert.equal(sayi, 5);
  for (const etiket of ['ad', 'öğrenci no', 'telefon', 'oda no', 'e-posta']) assert.ok(metin.includes(`[${etiket}]`));
  assert.doesNotMatch(metin, /Ahmet Yılmaz|20231234567|0532|214|ogrenci\.example/);
  const normal = '2024, 3. kat, 45 dakika, 100 kişi, B blok';
  assert.deepEqual(maskele(normal), {metin:normal, sayi:0});
});

test('Ücret, yemek, çalışma masası, sosyal medya, kart ve oda bağlamları', () => {
  assert.deepEqual(temaBul('Kira fiyatları ve yurt fiyatı'), ['barinma', 'ucret']);
  assert.deepEqual(temaBul('Yemekhane fiyatı ve yemek kartı'), ['yemek', 'ucret']);
  assert.deepEqual(temaBul('Masa bulamıyoruz. Sosyal medyada yazdık. Kartımı aldım. Odak.'), ['diger']);
  assert.deepEqual(temaBul('Sosyal medyadaki duyuru'), ['diger']);
  assert.deepEqual(temaBul('Sosyal etkinlik'), ['sosyal']);
  assert.deepEqual(temaBul('Yemekhanede masa bulamıyoruz.'), ['yemek']);
  assert.deepEqual(temaBul('Kütüphanede masa bulamıyoruz.'), ['kutuphane']);
  assert.deepEqual(temaBul('Çalışma masası arıyorum.'), ['kutuphane']);
  assert.deepEqual(temaBul('Çalışmak için masa bulamıyoruz.'), ['kutuphane']);
  assert.deepEqual(temaBul('Ulaşım kartını aldım.'), ['ulasim']);
  assert.deepEqual(temaBul('Öğrenci kartı ile otobüse bindim.'), ['ulasim']);
  assert.deepEqual(temaBul('Oda arkadaşımla konuştum.'), ['barinma']);
});

test('Olumsuz işaretler ve süre, kuyruk ve fiyat bağlamları', () => {
  for (const metin of [
    'Burs yetmiyor', 'Ring yetişmiyor', 'Bu yetmez', 'Isıtma çalışmıyor', 'Wifi kopuyor',
    'Sistem çöküyor', 'Otobüs gecikiyor', '40 dk bekliyoruz', '45 dakika kuyrukta bekledim',
    'Kuyruk çok uzun', 'Bekleme süresi uzun', 'Fiyatlar 3. kez arttı', 'Ücrete zam geldi',
    'Oda kirli', 'Yurt dolu', 'Kapı kapalı', 'Priz bulunmuyor', 'Büyük sorun', 'Şikayet bildirdim',
    'Şikâyet bildirdim', 'Öğrenciler mağdur', 'Yurt kira fiyatları çok yüksek',
  ]) assert.equal(duygu(metin), 'olumsuz', metin);
  for (const metin of ['Uzun bir yol', 'Kulüp sayısı arttı', 'Sonucu bekliyoruz', '10 kişi bekledim']) {
    assert.equal(duygu(metin), 'nötr', metin);
  }
});

test('Olumlu duygu için açık işaret gerekir', () => {
  for (const metin of ['Güzel', 'Teşekkürler', 'Memnunum', 'İyi', 'Harika', 'İlgili', 'Başarılı', 'Beğendim']) {
    assert.equal(duygu(metin), 'olumlu', metin);
  }
});

test('Google Forms kayıtlarının duyguları, önerileri ve son kaydın temaları', () => {
  const {kayitlar} = girdiOku(formsCsv);
  const analiz = kayitlar.map(k => ({...k, ...duyguAnalizi(maskele(k.metin).metin)}));
  assert.deepEqual(analiz.map(k => k.duygu), ['olumsuz','olumsuz','olumsuz','olumsuz','olumlu','olumsuz','olumsuz']);
  assert.deepEqual(analiz.filter(k => k.oneriVar).map(k => k.id), [0, 2]);
  assert.deepEqual(temaBul(kayitlar.at(-1).metin), ['barinma', 'ucret']);
  const {temalar} = temaOzeti(analiz);
  const ring = temalar.find(t => t.id === 'ulasim');
  assert.equal(ring.oneriSayisi, 1);
  assert.deepEqual(ring.oneriler, ['Sefer sayısı artırılsın.']);
  assert.ok(temalar.flatMap(t => t.alintilar).every(alinti => alinti.length <= 200));
});

test('Sık geçen 2–3 kelimelik ifadeler temizlenir ve kayıt başına bir kez sayılır', () => {
  const {temalar} = temaOzeti([
    {metin:'RİNG, ve otobüs öğle arası. Ring otobüs. Tekrar burada. Tekrar burada.'},
    {metin:'ring ile otobüs öğle arası kalabalık.'},
    {metin:'Ring otobüsleri akşam geliyor.'},
  ]);
  const {ifadeler} = temalar.find(t => t.id === 'ulasim');
  for (const ifade of ['ring otobüs', 'öğle arası', 'ring otobüs öğle']) {
    assert.ok(ifadeler.some(oge => oge.ifade === ifade && oge.sayi === 2), ifade);
  }
  assert.ok(ifadeler.every(({ifade}) => !ifade.includes('tekrar') && !ifade.includes('otobüsleri')));
});

test('Claude alıntısının 200 karakterden sonraki uydurma kısmı da elenir', () => {
  const metin = 'Ring durağında uzun bir kuyruk vardı. '.repeat(6).trim();
  const yanit = JSON.stringify({temalar: [{
    tema:'Ulaşım', bulgu:'Kuyruk bildirildi.', alintilar:[metin + ' Uydurma devam.', metin],
  }]});
  const sonuc = claudeYaniti(yanit, [{metin}]);
  assert.equal(sonuc.atilan, 1);
  assert.deepEqual(sonuc.temalar[0].alintilar, [metin.slice(0, 200).trimEnd()]);
});

test('Olumsuz fiiller, çift olumsuz ve yeni tema kökleri', () => {
  assert.equal(duygu('Wi-Fi yurtta hiç çekmiyor'), 'olumsuz');
  assert.equal(duygu('Asansör sürekli arızalı, derse çıkamıyorum'), 'olumsuz');
  assert.equal(duygu('Kantinde fiyatlar el yakıyor'), 'olumsuz');
  assert.equal(duygu('Memnun değilim'), 'olumsuz');
  assert.equal(duygu('Hiçbir sorun yaşamıyoruz, memnunuz'), 'olumlu');
  assert.equal(duygu('Hiç sorun yok'), 'nötr');
  assert.equal(duygu('Yurtta sorun yok ama yemek kötü'), 'olumsuz');
  assert.deepEqual(temaBul('Otobüsler zamanında geliyor'), ['ulasim']);
  assert.deepEqual(temaBul('Bisiklet park yeri yetersiz'), ['ulasim']);
  assert.deepEqual(temaBul('Hocalar çok ilgili'), ['akademik']);
  assert.ok(temaBul('Kantinde fiyatlar el yakıyor').includes('yemek'));
});

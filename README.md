# Kampüs Geri Bildirim Raporu

Öğrenci konseyleri, kulüpler ve sınıf temsilcileri için toplu geri bildirim analizi. Araç, birden çok öğrenciden gelen görüşleri kampüs ve konu bazında gruplar, belirgin kişisel verileri maskeler ve üniversite yönetimine veya belediyeye sunulabilecek Türkçe bir rapor hazırlar.

## Kullanım

1. Anket CSV’sini, Google Forms veya Microsoft Forms yanıtlarının Excel (.xlsx) dosyasını ya da bir TXT dosyasını yükleyin, metni yapıştırın ya da Örnek Üniversitesi’nin 40 kurgusal kaydını açın. Düz metinde her satıra bir geri bildirim yazın. Çok satırlı kayıtlar için paragraf biçimini seçin ve araya boş satır bırakın. Otomatik seçim yanılırsa girdi biçimini elle seçin. CSV’de ilk satır sütun başlıklarını içermelidir.
2. Geri bildirimleri inceleyin. CSV’de metin, kampüs veya birim ve tarih sütunlarını kontrol edin. Kayıt sayımında boş, yinelenen ve maskelenen öğeleri görebilirsiniz.
3. Bir tema seçip maskelenmiş kayıtları gözden geçirin. Kaydı başka bir temaya taşımak için önceki etiketi kaldırın, yeni etiketi seçin ve kaydedin. Kampüs filtresi özet, rapor ve dışa aktarma kapsamını birlikte değiştirir.
4. Rapor başlığını, kurumu ve dönemi girin. Biliyorsanız katılım bilgisini ve yöntem notunu ekleyin. Önizlemeyi inceleyin, Markdown indirin, kopyalayın veya A4 yazdırın. Tema tablosu ayrıca CSV olarak indirilebilir. Üst yazı taslağındaki yer tutucuları gönderimden önce tamamlayın.
5. İsteğe bağlı olarak maskelenmiş Claude istemini inceleyin ve kendi hesabınızda açın. Uzun istemi kopyalayıp Claude’a yapıştırın. Gelen JSON’u uygulamaya yapıştırıp rapora ekleyin. Alıntılar, seçili kapsamdaki maskelenmiş kayıtlarda doğrulanır. Claude değerlendirmesindeki bulgu ve talepleri paylaşmadan önce kaynaklarla karşılaştırın.

Veriler tarayıcının yerel depolamasında saklanır. **Verilerimi sil** bu tarayıcıdaki çalışma verilerini kaldırır. Claude’a açılan kısa istem bağlantıyla, uzun istem ise yalnızca kullanıcı yapıştırdığında Claude’a iletilir.

## Sınırlamalar

- Maskeleme yaygın biçimleri ve bazı açık ad ifadelerini tanır. Serbest metindeki her kişisel bilgiyi bulamayabilir. KVKK kapsamında ham geri bildirimi paylaşmadan önce kişisel verileri çıkarın ve maskelenmiş çıktıyı gözden geçirin.
- Yinelenenler, boşluklar ve Türkçe harf büyüklüğü normalleştirildikten sonra geri bildirim metnine göre belirlenir. İlk kayıt tutulur. Kayıt sayısı, benzersiz öğrenci sayısından farklı olabilir.
- Konu ve öneri eşlemesi Türkçe sözcük kurallarına dayanır. Bağlam, ironi ve örtük talepler elle inceleme gerektirebilir. Rapor, sayı bakımından ilk beş temayı veya mevcut tema sayısı daha azsa tümünü kapsar.
- Aylık sayımlar yıl-ay-gün ve gün-ay-yıl biçimlerini destekler. Eğik çizgili yıl-sonu tarihler gün/ay/yıl kabul edilir. Ay/gün/yıl kullanan dışa aktarmalarda tarih sütununu önce dönüştürün.
- Temsilî alıntılarda temaya uyan kısa cümleler tercih edilir. Uygun uzunlukta cümle yoksa alıntı atlanabilir. Seçilen örneklem tüm öğrencileri temsil etmeyebilir.
- Çevrimdışı kullanım, çevrimiçi ilk yüklemede önbellek tamamlandıktan sonra çalışır. Claude için internet bağlantısı ve kullanıcı hesabı gerekir.

Canlı sürüm: https://oguzhankaygin.github.io/kampus-geri-bildirim/

## Gerekli bilgiler

- Kullanıcıdan zorunlu bilgi gerekmiyor: araç kural tabanlı çalışır, sunucu ve API anahtarı istemez.
- İsteğe bağlı: gerçek bir öğrenci konseyi anketinin (kişisel veriler çıkarılmış) dışa aktarımıyla deneme; tema sözlüğüne eklenmesi gereken yerel terimler.

- **Yerel önizleme** için `python3 -m http.server 8000 --directory docs` çalıştırın ve `http://localhost:8000` adresini açın.
- **Yayın** için GitHub Pages kaynağı olarak ilgili dalın `/docs` klasörünü seçin. Derleme, paket kurulumu veya API anahtarı gerekmez.
- **Test** için `npm test`, sözdizimi denetimi için `find docs tests -name '*.js' -exec node --check {} \;` çalıştırın.
- **PWA güncellemesi** sırasında `docs/sw.js` önbellek sürümünü, yeni dosya listesini ve ilgili testi birlikte güncelleyin.
- **Lisans** MIT. Hak sahibi Orkestra katkıcıları.

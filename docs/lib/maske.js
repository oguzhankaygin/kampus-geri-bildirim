const ad = '[A-ZÇĞİÖŞÜ][a-zçğıöşü]{1,29}';
const kurallar = [
  ['e-posta', /(?<![\p{L}\d._%+\-])[\p{L}\d._%+\-]{1,64}@[\p{L}\d-]{1,63}(?:\.[\p{L}\d-]{1,63}){0,4}\.[\p{L}]{2,24}(?![\p{L}\d-])/gu],
  ['IBAN', /(?<![\p{L}\d])TR\d{2}(?:[ \t-]?\d){22}(?!\d)/giu],
  ['telefon', /(?<![\p{L}\d+])(?:\+90[ .-]?|0[ .-]?)\(?5\d{2}\)?[ .-]?\d{3}[ .-]?\d{2}[ .-]?\d{2}(?!\d)/gu],
  ['öğrenci no', /(?<!\p{L})(öğrenci[ \t]{1,4}(?:no(?:su|m)?\.?|numara(?:sı|m)?)[ \t:=-]{0,8})\d{8,12}(?!\d)/giu, true],
  ['T.C. kimlik no', /(?<!\d)\d{11}(?!\d)/g],
  ['kullanıcı adı', /(?<![\p{L}\d@])@[\p{L}\d_][\p{L}\d_.-]{0,62}[\p{L}\d_]|(?<![\p{L}\d@])@[\p{L}\d_]/gu],
  ['ad', new RegExp(`(?<!\\p{L})([Aa]d[ıi]m[ \\t]{1,4})(?:${ad})(?:[ \\t]${ad}){0,2}(?!\\p{L})`, 'gu'), true],
  ['ad', new RegExp(`(?<!\\p{L})([Bb]en[ \\t]{1,4})(?:${ad})(?:[ \\t]${ad}){1,2}(?!\\p{L})`, 'gu'), true],
  ['oda no', /(?<!\p{L})(?:[A-ZÇĞİÖŞÜa-zçğıöşü][ \t-]{1,3}[Bb][Ll][Oo][Kk][ \t-]{1,3}|[Oo]da[ \t]{1,3}(?:(?:no\.?|numarası)[ \t:]{1,4})?)\d{2,4}(?![\p{L}\d])/gu],
];

export function maskele(metin = '') {
  let sayi = 0;
  const rakam = /\d/.test(metin), et = metin.includes('@');
  for (const [etiket, desen, onEk] of kurallar) {
    // Ucuz ön kontrol: çoğu yorumda rakam ya da @ yoktur, pahalı desenleri hiç çalıştırma.
    if ((etiket === 'e-posta' || etiket === 'kullanıcı adı') ? !et : etiket !== 'ad' && !rakam) continue;
    metin = metin.replace(desen, (...eslesme) => {
      sayi++;
      return `${onEk ? eslesme[1] : ''}[${etiket}]`;
    });
  }
  return {metin, sayi};
}

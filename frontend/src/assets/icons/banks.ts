const logos = import.meta.glob<string>('./bank-logos/*.{png,svg}', {
  eager: true,
  import: 'default',
  query: '?inline',
})

// Иконки из каталога Dezigma. Новикомбанк и Примсоцбанк из пакета sbp,
// Металлинвестбанк из набора sergey-tkach/top-russian-banks-icons.
const files: Readonly<Partial<Record<string, string>>> = {
  Сбербанк: 'sber.svg',
  ВТБ: 'vtb.svg',
  Газпромбанк: 'gazprom-bank.png',
  'Альфа-Банк': 'alfa-bank.svg',
  Совкомбанк: 'sovcombank.svg',
  Россельхозбанк: 'rshb.svg',
  'Т-Банк': 't-bank.svg',
  МКБ: 'mkb.svg',
  'Банк ДОМ.РФ': 'dom-rf-bank.svg',
  'Банк Санкт-Петербург': 'bspb.svg',
  Уралсиб: 'uralsib.svg',
  'Ак Барс': 'ak-bars.svg',
  'МТС Банк': 'mts-bank.svg',
  Новикомбанк: 'novikom.png',
  'Банк Синара': 'bank-sinara.svg',
  'Ренессанс Банк': 'renaissance.svg',
  'ОТП Банк': 'otp-bank.svg',
  'Центр-инвест': 'centrinvest.svg',
  'Банк Зенит': 'zenit-bank.svg',
  Примсоцбанк: 'pskb.png',
  Металлинвестбанк: 'metallinvestbank.svg',
  'Локо-Банк': 'loko-bank.svg',
  'Кредит Европа Банк': 'europa-bank.svg',
  Экспобанк: 'ekspobank.png',
  'Абсолют Банк': 'absolut-bank.svg',
}

export function bankIcon(name: string, border = '#8b9db6') {
  const logo = logos[`./bank-logos/${files[name]}`]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <clipPath id="badge"><circle cx="16" cy="16" r="13"/></clipPath>
    <circle cx="16" cy="16" r="14.5" fill="#fff"/>
    ${logo ? `<image href="${logo.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}" x="3" y="3" width="26" height="26" clip-path="url(#badge)"/>` : ''}
    <circle cx="16" cy="16" r="14.5" fill="none" stroke="${border}" stroke-width="3"/>
  </svg>`

  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

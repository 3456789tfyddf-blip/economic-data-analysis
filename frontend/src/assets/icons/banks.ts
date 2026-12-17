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

const badges: Record<string, [string, string]> = {
  'Озон Банк': ['О', '#005bff'],
  'ВБ Банк': ['ВБ', '#9c21bd'],
  'Яндекс Банк': ['Я', '#e93921'],
  'Банк Точка': ['Т', '#6542cc'],
  Модульбанк: ['М', '#1569da'],
}

export function bankIcon(name: string, border = 'none') {
  const logo = logos[`./bank-logos/${files[name]}`]
  const [letters, fill] = badges[name] ?? [name.charAt(0), '#56647b']
  const badge = `<circle cx="16" cy="16" r="13" fill="${fill}"/><text x="16" y="21" text-anchor="middle" fill="white" font-family="Arial" font-weight="bold" font-size="14">${letters}</text>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <clipPath id="badge"><circle cx="16" cy="16" r="13"/></clipPath>
    <circle cx="16" cy="16" r="14.5" fill="#fff"/>
    ${logo ? `<image href="${logo.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}" x="3" y="3" width="26" height="26" clip-path="url(#badge)"/>` : badge}
    <circle cx="16" cy="16" r="14.5" fill="none" stroke="${border}" stroke-width="3"/>
  </svg>`

  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

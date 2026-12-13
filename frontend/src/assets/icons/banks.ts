const monograms: Readonly<Record<string, string>> = {
  Сбербанк: 'СБ',
  ВТБ: 'ВТБ',
  Газпромбанк: 'ГП',
  'Альфа-Банк': 'АБ',
  Совкомбанк: 'СК',
  Россельхозбанк: 'РСХ',
  'Т-Банк': 'Т',
  МКБ: 'МКБ',
  'Банк ДОМ.РФ': 'ДР',
  'Банк Санкт-Петербург': 'СПБ',
  Уралсиб: 'УС',
  'Ак Барс': 'АК',
  'МТС Банк': 'МТС',
  Новикомбанк: 'НК',
  'Банк Синара': 'СН',
  'Ренессанс Банк': 'РБ',
  'ОТП Банк': 'ОТП',
  'Центр-инвест': 'ЦИ',
  'Банк Зенит': 'ЗБ',
  Примсоцбанк: 'ПС',
  Металлинвестбанк: 'МИ',
  'Локо-Банк': 'ЛК',
  'Кредит Европа Банк': 'КЕ',
  Экспобанк: 'ЭБ',
  'Абсолют Банк': 'АБС',
}

export function bankIcon(name: string, border = '#8b9db6') {
  const letters = monograms[name] ?? 'Б'
  const size = letters.length > 2 ? 10 : 13
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <circle cx="16" cy="16" r="14.5" fill="#edf2f8" stroke="${border}" stroke-width="3"/>
    <text x="16" y="16" text-anchor="middle" dominant-baseline="central" fill="#182b46"
      font-family="Arial,sans-serif" font-size="${size}" font-weight="700">${letters}</text>
  </svg>`

  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

import Overview from '../pages/OverviewPage'
import Research from '../pages/ResearchPage'
export const routes = [
  {
    path: '/',
    name: 'Обзор экономики',
    short: 'Обзор',
    topics: ['Ставка, М2, кредиты и депозиты', 'Курсы валют и цены металлов', 'Показатели банков'],
    icon: 'overview',
    Page: Overview,
  },
  {
    path: '/research',
    name: 'Исследования',
    short: 'Анализ',
    topics: ['Сравнение рядов', 'Корреляции и лаги', 'Распределение и поиск аномалий'],
    icon: 'research',
    Page: Research,
  },
]

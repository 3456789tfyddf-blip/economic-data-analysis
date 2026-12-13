import Overview from '../pages/OverviewPage'
import Research from '../pages/ResearchPage'
import Forecast from '../pages/ForecastPage'
export const routes = [
  { path: '/', name: 'Обзор экономики', short: 'Обзор', icon: 'overview', Page: Overview },
  { path: '/research', name: 'Исследования', short: 'Анализ', icon: 'research', Page: Research },
  { path: '/forecast', name: 'Прогнозирование', short: 'Прогноз', icon: 'forecast', Page: Forecast },
]

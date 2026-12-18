import Overview from '../pages/OverviewPage'
import Research from '../pages/ResearchPage'
export const routes = [
  { path: '/', name: 'Обзор экономики', short: 'Обзор', icon: 'overview', Page: Overview },
  { path: '/research', name: 'Исследования', short: 'Анализ', icon: 'research', Page: Research },
]

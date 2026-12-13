import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import sprite from './assets/icons/sprite.svg?raw'
import flags from './assets/flags/flags.svg?raw'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import '@fontsource-variable/onest'
import '@fontsource/jetbrains-mono/latin-400.css'
import './styles/index.css'
import App from './app/App'
const Router = location.protocol === 'file:' ? HashRouter : BrowserRouter
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 60000, refetchOnWindowFocus: false } },
})
createRoot(document.getElementById('root')!).render(
  <>
    <div hidden dangerouslySetInnerHTML={{ __html: sprite + flags }} />
    <Router>
      <QueryClientProvider client={client}>
        <App />
      </QueryClientProvider>
    </Router>
  </>,
)

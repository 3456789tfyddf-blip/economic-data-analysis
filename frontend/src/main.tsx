import {createRoot} from 'react-dom/client'
import {QueryClient,QueryClientProvider} from '@tanstack/react-query'
import {BrowserRouter} from 'react-router-dom'
import '@fontsource-variable/onest'
import '@fontsource/jetbrains-mono/latin-400.css'
import './styles/index.css'
import App from './app/App'
const client=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:60000,refetchOnWindowFocus:false}}})
createRoot(document.getElementById('root')!).render(<BrowserRouter><QueryClientProvider client={client}><App/></QueryClientProvider></BrowserRouter>)
import { useEffect, useState } from 'react'
import { NavLink, useLocation, Navigate } from 'react-router-dom'
import { Icon, Toast, notify } from '../components/ui'
import { routes } from './router'

const palettes = ['Холодная', 'Тёплая', 'Контрастная']

export default function App() {
  const { pathname } = useLocation(),
    route = routes.find((r) => r.path === pathname)
  const [palette, setPalette] = useState(() => {
    const saved = Number(localStorage.getItem('palette'))
    return palettes[saved] ? saved : 0
  })
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')

  function cyclePalette() {
    const next = (palette + 1) % palettes.length
    setPalette(next)
    localStorage.setItem('palette', String(next))
    notify(`Палитра «${palettes[next]}»`)
  }

  function toggleTheme() {
    setDark(!dark)
    localStorage.setItem('theme', dark ? 'light' : 'dark')
  }

  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = route?.name || 'Обзор'
  }, [route])
  return (
    <div className="shell" data-palette={palette} data-theme={dark ? 'dark' : 'light'}>
      <aside>
        <nav>
          {routes.map((r) => (
            <NavLink key={r.path} to={r.path} title={r.name}>
              <Icon id={r.icon} />
              {r.short}
            </NavLink>
          ))}
        </nav>
        <div className="appearance">
          <button
            className="palette-button"
            aria-label="Сменить палитру"
            title={`Сменить палитру · ${palettes[palette]}`}
            onClick={cyclePalette}
          >
            <Icon id="palette" />
          </button>
          <button
            aria-label="Тёмная тема"
            aria-pressed={dark}
            title={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
            onClick={toggleTheme}
          >
            <Icon id={dark ? 'sun' : 'moon'} />
          </button>
        </div>
      </aside>
      {route ? (
        <main key={pathname}>
          <header>
            <h1>{route.name}</h1>
          </header>
          <route.Page />
        </main>
      ) : (
        <Navigate to="/" replace />
      )}
      <Toast />
    </div>
  )
}

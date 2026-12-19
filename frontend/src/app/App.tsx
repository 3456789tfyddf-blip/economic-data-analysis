import { useEffect, useState } from 'react'
import { NavLink, useLocation, Navigate } from 'react-router-dom'
import { Icon, Toast, notify } from '../components/ui'
import { routes } from './router'

const palettes = ['Холодная', 'Тёплая', 'Контрастная']

function SectionCover({ overview }: { overview: boolean }) {
  return (
    <svg className="nav-cover" aria-hidden="true" viewBox="0 0 120 72" fill="none">
      {overview
        ? Array.from({ length: 13 }, (_, i) => (
            <path
              key={i}
              d={`M-2 ${52 + i * 3} C45 ${-12 + i * 7} 64 ${82 + i * 2} 122 ${2 + i * 4}`}
              stroke="currentColor"
              strokeWidth="1.4"
            />
          ))
        : [8, 11, 16, 23, 31, 35, 33, 28, 24, 23, 27, 36, 48, 59, 64, 59, 46, 32, 23, 18].map(
            (height, i) => (
              <rect key={i} x={i * 6 + 1} y={72 - height} width="4" height={height} fill="currentColor" />
            ),
          )}
    </svg>
  )
}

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
        <nav aria-label="Разделы">
          {routes.map((r) => (
            <NavLink key={r.path} to={r.path} title={r.name}>
              <span className="nav-caption">
                <Icon id={r.icon} />
                {r.short}
              </span>
              <span className="nav-description">
                {r.topics.map((topic) => (
                  <span key={topic}>{topic}</span>
                ))}
              </span>
              <SectionCover overview={r.icon === 'overview'} />
            </NavLink>
          ))}
        </nav>
        <div className="appearance" role="group" aria-label="Оформление">
          <button
            className="palette-button"
            aria-label="Сменить палитру"
            title={`Сменить палитру · ${palettes[palette]}`}
            onClick={cyclePalette}
          >
            <span className="swatches" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="palette-name">{palettes[palette]}</span>
          </button>
          <button
            className="theme-switch"
            aria-label="Тёмная тема"
            aria-pressed={dark}
            title={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
            onClick={toggleTheme}
          >
            <span>
              <Icon id="sun" />
            </span>
            <span>
              <Icon id="moon" />
            </span>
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

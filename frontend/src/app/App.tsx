import { useEffect, useState } from 'react'
import { NavLink, useLocation, Navigate } from 'react-router-dom'
import { Icon, Toast, notify } from '../components/ui'
import { routes } from './router'
export default function App() {
  const { pathname } = useLocation(),
    route = routes.find((r) => r.path === pathname)
  const [theme, set] = useState(localStorage.getItem('palette') || '0')
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = route?.name || 'Обзор'
  }, [route])
  return (
    <div className="shell" data-theme={theme}>
      <aside>
        <nav>
          {routes.map((r) => (
            <NavLink key={r.path} to={r.path} title={r.name}>
              <Icon id={r.icon} />
              {r.short}
            </NavLink>
          ))}
        </nav>
        <div className="palettes" aria-label="Палитра">
          {['Холодная', 'Тёплая', 'Контрастная'].map((name, i) => (
            <button
              key={i}
              title={name}
              aria-label={name}
              data-theme={i}
              aria-pressed={theme === String(i)}
              onClick={() => {
                localStorage.setItem('palette', String(i))
                set(String(i))
                notify('Палитра «' + name + '»')
              }}
            >
              {theme === String(i) && <Icon id="tick" />}
            </button>
          ))}
        </div>
      </aside>
      {route ? (
        <main key={pathname}>
          <header>
            <h1>{route.name}</h1>
            <span className="demo">
              <i />
              Демо-данные
            </span>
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

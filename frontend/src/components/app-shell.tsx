import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { ArrowLeftRight, CarFront, ChevronDown, ClipboardList, FlaskConical, House, Layers3, Menu, RefreshCcw, Settings } from 'lucide-react'

const navigation = [
  { to: '/', label: 'Overview', icon: House },
  { to: '/trips', label: 'Trips', icon: CarFront },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/replication', label: 'Replication', icon: Layers3 },
  { to: '/recovery', label: 'Recovery', icon: RefreshCcw },
  { to: '/test-lab', label: 'Test Lab', icon: FlaskConical },
  { to: '/activity', label: 'Activity Logs', icon: ClipboardList },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function AppShell() {
  const menuButton = useRef<HTMLButtonElement>(null)
  const main = useRef<HTMLElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    const page = navigation.find((item) => item.to === pathname)
    document.title = page ? `${page.label} · NYC Taxi` : 'NYC Taxi'
    if (main.current) main.current.scrollTop = 0
  }, [pathname])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="sidebar" data-expanded={menuOpen} onKeyDown={(event) => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false)
          menuButton.current?.focus()
        }
      }}>
        <div className="sidebar-heading">
          <Link className="brand" to="/" aria-label="NYC Taxi home" onClick={() => setMenuOpen(false)}>
            <img className="brand-mark" src={`${import.meta.env.BASE_URL}taxi-mark.svg`} alt="" />
          </Link>
          <button type="button" ref={menuButton} className="mobile-menu" aria-expanded={menuOpen} aria-controls="page-navigation" onClick={() => setMenuOpen((open) => !open)}>
            <Menu size={16} aria-hidden="true" /> Menu <ChevronDown size={13} aria-hidden="true" />
          </button>
        </div>
        <nav className="navigation-links" id="page-navigation" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className="nav-link" onClick={() => {
              if (menuOpen) menuButton.current?.focus()
              setMenuOpen(false)
            }}>
              <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <main ref={main} className="main-content" id="main-content" tabIndex={-1}><Outlet /></main>
    </div>
  )
}

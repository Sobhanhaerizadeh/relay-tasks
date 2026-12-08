import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { getMe, type Me } from '../services/api'
import {
    ChartIcon,
    DashboardIcon,
    FolderIcon,
    ListIcon,
    LogoutIcon,
    RelayLogo,
    SettingsIcon,
    UsersIcon,
} from './icons'

// Menüpunkte der Seitenleiste
const navItems = [
    { to: '/dashboard', label: 'Dashboard', Icon: DashboardIcon },
    { to: '/aufgaben', label: 'Aufgaben', Icon: ListIcon },
    { to: '/projekte', label: 'Projekte', Icon: FolderIcon },
    { to: '/team', label: 'Team', Icon: UsersIcon },
    { to: '/reports', label: 'Reports', Icon: ChartIcon },
    { to: '/einstellungen', label: 'Einstellungen', Icon: SettingsIcon },
]

function handleLogout() {
    localStorage.removeItem('token')
    window.location.href = '/login'
}

// Rahmen für alle Seiten nach dem Login: links die Seitenleiste, rechts die Seite (<Outlet />)
function AppLayout() {
    const [me, setMe] = useState<Me | null>(null)

    useEffect(() => {
        getMe().then(setMe).catch(() => setMe(null))
    }, [])

    return (
        <div className="min-h-screen bg-gray-950 bg-[radial-gradient(ellipse_at_top_right,rgba(56,189,248,0.07),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(139,92,246,0.06),transparent_55%)] text-gray-100">
            {/* Seitenleiste (ab lg) */}
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-white/5 bg-gray-950/80 px-4 py-6 backdrop-blur lg:flex">
                <Link to="/dashboard" className="mb-10 flex items-center gap-3 px-2">
                    <RelayLogo />
                    <span className="text-xl font-semibold tracking-tight text-white">Relay</span>
                </Link>

                <nav className="flex flex-col gap-1">
                    {navItems.map(({ to, label, Icon }) => (
                        <NavLink
                            key={to}
                            to={to}
                            className={({ isActive }) =>
                                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive
                                    ? 'bg-sky-500/10 text-sky-300 ring-1 ring-inset ring-sky-500/30'
                                    : 'text-gray-400 hover:bg-white/5 hover:text-white'}`
                            }
                        >
                            <Icon className="h-[18px] w-[18px]" />
                            {label}
                        </NavLink>
                    ))}
                </nav>

                {/* Unten: wer ist eingeloggt + Logout */}
                <div className="mt-auto rounded-2xl border border-white/5 bg-white/[0.02] p-3">
                    <p className="truncate text-sm font-medium text-white" title={me?.email}>{me?.email ?? '…'}</p>
                    <p className="mt-0.5 text-xs text-gray-500">{me?.is_admin ? '👑 Admin' : 'Mitglied'}</p>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 py-2 text-xs font-medium text-gray-300 transition hover:border-white/20 hover:bg-white/5 hover:text-white"
                    >
                        <LogoutIcon className="h-3.5 w-3.5" />
                        Logout
                    </button>
                </div>
            </aside>

            {/* Handy/Tablet: Kopfzeile mit Logo und Menü zum Wischen */}
            <header className="sticky top-0 z-30 border-b border-white/5 bg-gray-950/85 backdrop-blur lg:hidden">
                <div className="flex items-center justify-between px-4 pt-3">
                    <Link to="/dashboard" className="flex items-center gap-2">
                        <RelayLogo className="h-7 w-7" />
                        <span className="text-lg font-semibold text-white">Relay</span>
                    </Link>
                    <button
                        type="button"
                        onClick={handleLogout}
                        aria-label="Logout"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-white/5 hover:text-white"
                    >
                        <LogoutIcon />
                    </button>
                </div>
                <nav className="flex gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none]">
                    {navItems.map(({ to, label, Icon }) => (
                        <NavLink
                            key={to}
                            to={to}
                            className={({ isActive }) =>
                                `flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
                                    ? 'bg-sky-500/10 text-sky-300'
                                    : 'text-gray-400 hover:text-white'}`
                            }
                        >
                            <Icon className="h-4 w-4" />
                            {label}
                        </NavLink>
                    ))}
                </nav>
            </header>

            <main className="px-4 py-6 sm:px-6 lg:ml-60 lg:px-8 lg:py-8">
                <Outlet />
            </main>
        </div>
    )
}

export default AppLayout

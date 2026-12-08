import { Link } from 'react-router-dom'
import { ArrowRightIcon, CheckIcon, CircleDotIcon, ClockIcon, LogoutIcon, RelayLogo, UsersIcon } from '../components/icons'

// Die Idee von Relay in 4 Schritten (wird in Phase 7 echte Phasen im Board)
const stages = [
    { label: 'Analyse', Icon: CircleDotIcon, color: 'border-sky-400/50 bg-sky-500/10 text-sky-300' },
    { label: 'Umsetzung', Icon: ClockIcon, color: 'border-violet-400/50 bg-violet-500/10 text-violet-300' },
    { label: 'Review', Icon: UsersIcon, color: 'border-amber-400/50 bg-amber-500/10 text-amber-300' },
    { label: 'Freigabe', Icon: CheckIcon, color: 'border-emerald-400/50 bg-emerald-500/10 text-emerald-300' },
]

const primaryButton =
    'inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-gray-950 shadow-lg shadow-sky-500/25 transition hover:bg-sky-400 active:scale-95'

const secondaryButton =
    'inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-5 py-3 text-sm font-medium text-gray-200 transition hover:border-white/20 hover:bg-white/5 active:scale-95'

function handleLogout() {
    localStorage.removeItem('token')
    window.location.href = '/login'
}

function Home() {
    const loggedIn = localStorage.getItem('token') !== null

    return (
        <div className="flex min-h-screen flex-col bg-gray-950 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(139,92,246,0.10),transparent_55%)]">
            {/* Kopfzeile */}
            <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
                <Link to="/" className="flex items-center gap-3">
                    <RelayLogo />
                    <span className="text-xl font-semibold tracking-tight text-white">Relay</span>
                </Link>
                <nav className="flex items-center gap-2">
                    {loggedIn ? (
                        <button type="button" onClick={handleLogout} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-400 transition hover:bg-white/5 hover:text-white">
                            <LogoutIcon />
                            Logout
                        </button>
                    ) : (
                        <>
                            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-gray-300 transition hover:bg-white/5 hover:text-white">
                                Login
                            </Link>
                            <Link to="/register" className="rounded-lg bg-white/10 px-3 py-2 text-sm font-medium text-white transition hover:bg-white/15">
                                Registrieren
                            </Link>
                        </>
                    )}
                </nav>
            </header>

            {/* Hauptteil */}
            <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-6 pb-20 pt-10 text-center">
                <span className="mb-6 rounded-full bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300 ring-1 ring-inset ring-sky-500/25">
                    Team-Aufgaben, die weiterfließen
                </span>
                <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-6xl">
                    Jede Aufgabe kommt{' '}
                    <span className="bg-gradient-to-r from-sky-400 to-violet-400 bg-clip-text text-transparent">ans Ziel.</span>
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-gray-400 sm:text-lg">
                    Jedes Teammitglied besitzt seine Phase und gibt die Aufgabe weiter, von der Analyse bis zur Freigabe.
                </p>

                <div className="mt-9 flex flex-wrap justify-center gap-3">
                    {loggedIn ? (
                        <Link to="/dashboard" className={primaryButton}>
                            Zum Dashboard
                            <ArrowRightIcon />
                        </Link>
                    ) : (
                        <>
                            <Link to="/register" className={primaryButton}>
                                Konto erstellen
                                <ArrowRightIcon />
                            </Link>
                            <Link to="/login" className={secondaryButton}>
                                Ich habe schon ein Konto
                            </Link>
                        </>
                    )}
                </div>

                {/* Ablauf: Analyse → Umsetzung → Review → Freigabe */}
                <div className="mt-16 w-full max-w-3xl rounded-3xl border border-white/5 bg-gray-900/40 px-4 py-7 backdrop-blur sm:px-8">
                    <div className="flex items-start justify-between gap-1">
                        {stages.map((stage, i) => (
                            <div key={stage.label} className="contents">
                                <div className="flex w-16 flex-col items-center gap-2 sm:w-20">
                                    <span className={`flex h-11 w-11 items-center justify-center rounded-full border-2 sm:h-12 sm:w-12 ${stage.color}`}>
                                        <stage.Icon className="h-5 w-5" />
                                    </span>
                                    <span className="text-xs font-medium text-gray-300 sm:text-sm">{stage.label}</span>
                                </div>
                                {i < stages.length - 1 && (
                                    <div className="mt-5 flex flex-1 items-center text-gray-700 sm:mt-6">
                                        <span className="h-px flex-1 bg-gradient-to-r from-white/5 to-white/15" />
                                        <ArrowRightIcon className="-ml-1 h-4 w-4" />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </main>
        </div>
    )
}

export default Home

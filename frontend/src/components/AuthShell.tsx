import { Link } from 'react-router-dom'
import { RelayLogo } from './icons'

// Gemeinsamer Rahmen für Login und Register: Logo oben, Karte in der Mitte
function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
    return (
        <div className="relative flex min-h-screen items-center justify-center bg-gray-950 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.10),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(139,92,246,0.08),transparent_55%)] px-4 py-16">
            <Link to="/" className="absolute left-6 top-6 text-sm font-medium text-gray-400 transition hover:text-white">
                ← Zurück
            </Link>

            <div className="w-full max-w-md">
                <Link to="/" className="mb-8 flex items-center justify-center gap-3">
                    <RelayLogo className="h-9 w-9" />
                    <span className="text-2xl font-semibold tracking-tight text-white">Relay</span>
                </Link>

                <div className="rounded-3xl border border-white/5 bg-gray-900/70 p-8 shadow-2xl shadow-black/40 backdrop-blur">
                    <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
                    <p className="mb-7 mt-1 text-sm text-gray-400">{subtitle}</p>
                    {children}
                </div>
            </div>
        </div>
    )
}

export default AuthShell

// Gleiche Klassen für alle Formulare auf diesen Seiten
export const authInput =
    'w-full rounded-xl border border-white/10 bg-gray-950/60 px-4 py-3 text-white placeholder:text-gray-500 transition focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-500/10'

export const authLabel = 'flex flex-col gap-2 text-sm font-medium text-gray-300'

export const authButton =
    'w-full rounded-xl bg-sky-500 py-3 text-sm font-semibold text-gray-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-500/30'

export const authError = 'rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300'

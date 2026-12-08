import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import TaskModal, { type Task } from '../components/TaskModal'
import { createTask, getTasks, type ApiTask } from '../services/api'

// Status: Text, Farbe des Badges und Farbe des Punkts
const statusLabels: Record<string, string> = {
    open: 'Offen',
    in_progress: 'In Arbeit',
    done: 'Erledigt',
}

const statusColors: Record<string, string> = {
    open: 'bg-sky-400/10 text-sky-300 ring-sky-400/20',
    in_progress: 'bg-amber-400/10 text-amber-300 ring-amber-400/20',
    done: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20',
}

const statusDots: Record<string, string> = {
    open: 'bg-sky-400',
    in_progress: 'bg-amber-400',
    done: 'bg-emerald-400',
}

// Priorität: Text, Farbe des Badges und Farbe des Streifens links an der Karte
const priorityLabels: Record<ApiTask['priority'], string> = {
    low: 'Niedrig',
    medium: 'Mittel',
    high: 'Hoch',
}

const priorityColors: Record<ApiTask['priority'], string> = {
    low: 'bg-gray-400/10 text-gray-300 ring-gray-400/20',
    medium: 'bg-orange-400/10 text-orange-300 ring-orange-400/20',
    high: 'bg-rose-500/10 text-rose-300 ring-rose-500/25',
}

const priorityAccents: Record<ApiTask['priority'], string> = {
    low: 'bg-gray-500',
    medium: 'bg-orange-400',
    high: 'bg-rose-500',
}

// Heutiges Datum als "2026-12-08" (gleiches Format wie due_date)
function todayString() {
    const d = new Date()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${d.getFullYear()}-${month}-${day}`
}

// Überfällig = Datum liegt vor heute und die Aufgabe ist nicht erledigt
function isOverdue(task: ApiTask) {
    return task.due_date !== null && task.due_date < todayString() && task.status !== 'done'
}

// "2026-12-24" → "24.12.2026"
function formatDate(date: string) {
    return new Date(date + 'T00:00:00').toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    })
}

function CalendarIcon() {
    return (
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
    )
}

function Dashboard() {
    const [showModal, setShowModal] = useState(false)
    const [tasks, setTasks] = useState<ApiTask[]>([])
    const [error, setError] = useState('')

    // Beim Öffnen: alle Aufgaben vom Backend laden
    useEffect(() => {
        getTasks()
            .then(setTasks)
            .catch(() => setError('Aufgaben konnten nicht geladen werden. Bitte neu einloggen.'))
    }, [])

    function handleLogout() {
        localStorage.removeItem('token')
        window.location.href = '/login'
    }

    // Neue Aufgabe mit allen Feldern im Backend speichern
    async function handleSaveTask(task: Task) {
        try {
            const newTask = await createTask({
                title: task.title,
                description: task.description || null,
                priority: task.priority,
                due_date: task.dueDate,
            })
            setTasks((prev) => [newTask, ...prev])
            setShowModal(false)
        } catch {
            setError('Aufgabe konnte nicht gespeichert werden.')
        }
    }

    const overdueCount = tasks.filter(isOverdue).length

    return (
        <div className="min-h-screen bg-gray-950 bg-[radial-gradient(ellipse_at_top,rgba(34,197,94,0.08),transparent_60%)] px-6 py-10">
            <div className="max-w-3xl mx-auto">
                <Link
                    to="/"
                    className="inline-flex items-center gap-1 mb-10 text-gray-400 hover:text-white text-sm font-medium transition-colors">
                    ← Zurück
                </Link>

                {/* Kopfzeile: Titel + Zähler links, Buttons rechts */}
                <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-white text-3xl font-bold tracking-tight">Dashboard</h1>
                        <p className="mt-1 text-sm text-gray-400">
                            {tasks.length} {tasks.length === 1 ? 'Aufgabe' : 'Aufgaben'}
                            {overdueCount > 0 && (
                                <span className="text-rose-400"> · {overdueCount} überfällig</span>
                            )}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        {tasks.length > 0 && (
                            <button
                                onClick={() => setShowModal(true)}
                                className="bg-green-500 hover:bg-green-400 text-gray-950 font-semibold text-sm py-2.5 px-4 rounded-xl shadow-lg shadow-green-500/20 transition-all duration-200 active:scale-95">
                                + Neue Aufgabe
                            </button>
                        )}
                        <button
                            onClick={handleLogout}
                            className="text-gray-300 hover:text-white hover:bg-gray-800 border border-gray-800 font-medium text-sm py-2.5 px-4 rounded-xl transition-all duration-200">
                            Logout
                        </button>
                    </div>
                </div>

                {error && (
                    <p className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">
                        {error}
                    </p>
                )}

                {tasks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-gray-800 py-24 text-center">
                        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-green-500/10 text-2xl">📋</div>
                        <p className="text-white font-semibold mb-1">Noch keine Aufgaben</p>
                        <p className="text-gray-500 text-sm mb-6">Leg die erste an, damit das Team loslegen kann.</p>
                        <button
                            onClick={() => setShowModal(true)}
                            className="bg-green-500 hover:bg-green-400 text-gray-950 font-semibold text-sm py-2.5 px-5 rounded-xl shadow-lg shadow-green-500/20 transition-all duration-200 active:scale-95"
                        >
                            + Erste Aufgabe erstellen
                        </button>
                    </div>
                ) : (
                    <ul className="flex flex-col gap-3">
                        {tasks.map((task) => (
                            <li
                                key={task.task_id}
                                className="group relative overflow-hidden rounded-2xl border border-gray-800 bg-gray-900/60 p-5 pl-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-700 hover:bg-gray-900 hover:shadow-xl hover:shadow-black/30"
                            >
                                
                                <span className={`absolute left-0 top-0 h-full w-1 ${priorityAccents[task.priority]}`} />

                                
                                <div className="flex items-start justify-between gap-4">
                                    <h2 className="text-white font-semibold leading-snug break-words min-w-0">{task.title}</h2>
                                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${statusColors[task.status] ?? 'bg-gray-400/10 text-gray-300 ring-gray-400/20'}`}>
                                        <span className={`h-1.5 w-1.5 rounded-full ${statusDots[task.status] ?? 'bg-gray-400'}`} />
                                        {statusLabels[task.status] ?? task.status}
                                    </span>
                                </div>

                                {task.description && (
                                    <p className="mt-2 text-sm leading-relaxed text-gray-400 line-clamp-2">{task.description}</p>
                                )}

                               
                                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-800/80 pt-3">
                                    <span className={`rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${priorityColors[task.priority]}`}>
                                        {priorityLabels[task.priority]}
                                    </span>

                                    {task.due_date && (
                                        <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${isOverdue(task)
                                            ? 'bg-rose-500/10 text-rose-300 ring-1 ring-inset ring-rose-500/30'
                                            : 'text-gray-400'}`}>
                                            <CalendarIcon />
                                            {isOverdue(task) && 'Überfällig · '}
                                            {formatDate(task.due_date)}
                                        </span>
                                    )}

                                    <span className="ml-auto font-mono text-xs text-gray-600">#{task.task_id}</span>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {showModal && (
                <TaskModal onClose={() => setShowModal(false)} onSave={handleSaveTask} />
            )}
        </div>
    )
}

export default Dashboard

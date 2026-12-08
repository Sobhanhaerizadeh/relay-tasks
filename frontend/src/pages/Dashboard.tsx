import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import TaskModal, { type Task } from '../components/TaskModal'
import { createTask, deleteTask, getMe, getTasks, updateTask, type ApiTask } from '../services/api'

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

function PencilIcon() {
    return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
    )
}

function TrashIcon() {
    return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M19 6l-1 14H6L5 6" />
            <path d="M10 11v6M14 11v6" />
        </svg>
    )
}

function PlusIcon() {
    return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
        </svg>
    )
}

function LogoutIcon() {
    return (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="M16 17l5-5-5-5M21 12H9" />
        </svg>
    )
}


const iconButton =
    'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-800 bg-gray-900 text-gray-400 transition-all duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2'


const primaryButton =
    'inline-flex items-center gap-2 rounded-xl bg-green-500 px-4 py-2.5 text-sm font-semibold text-gray-950 shadow-lg shadow-green-500/20 transition-all duration-200 hover:bg-green-400 hover:shadow-green-500/30 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-500/30'

const secondaryButton =
    'inline-flex items-center gap-2 rounded-xl border border-gray-800 px-4 py-2.5 text-sm font-medium text-gray-300 transition-all duration-200 hover:border-gray-600 hover:bg-gray-800/60 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500/50'

// Textknöpfe in der Auswahl-Leiste ("Alle auswählen", "Abbrechen")
const barButton =
    'whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500/50 sm:px-3'

function Dashboard() {
    const [showModal, setShowModal] = useState(false)
    const [tasks, setTasks] = useState<ApiTask[]>([])
    const [error, setError] = useState('')
    const [isAdmin, setIsAdmin] = useState(false)
    const [editingTask, setEditingTask] = useState<ApiTask | null>(null)
    const [selected, setSelected] = useState<Set<number>>(new Set())

    // Beim Öffnen: alle Aufgaben vom Backend laden
    useEffect(() => {
        getTasks()
            .then(setTasks)
            .catch(() => setError('Aufgaben konnten nicht geladen werden. Bitte neu einloggen.'))

        getMe()
            .then((me) => setIsAdmin(me.is_admin))
            .catch(() => setIsAdmin(false))
    }, [])

    function handleLogout() {
        localStorage.removeItem('token')
        window.location.href = '/login'
    }

    // Speichern: bearbeiten (wenn editingTask gesetzt) oder neu anlegen
    async function handleSaveTask(task: Task) {
        try {
            if (editingTask) {
                const updated = await updateTask(editingTask.task_id, {
                    title: task.title,
                    description: task.description || null,
                    priority: task.priority,
                    due_date: task.dueDate,
                    status: task.status,
                })
                setTasks((prev) => prev.map((t) => (t.task_id === updated.task_id ? updated : t)))
            } else {
                const newTask = await createTask({
                    title: task.title,
                    description: task.description || null,
                    priority: task.priority,
                    due_date: task.dueDate,
                })
                setTasks((prev) => [newTask, ...prev])
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Aufgabe konnte nicht gespeichert werden.')
        } finally {
            closeModal()
        }
    }

    // Bearbeiten-Button: Aufgabe merken und Formular öffnen
    function handleEdit(task: ApiTask) {
        setEditingTask(task)
        setShowModal(true)
    }

    // Formular schließen und "Bearbeiten" vergessen
    function closeModal() {
        setShowModal(false)
        setEditingTask(null)
    }

    // Aufgabe löschen
    async function handleDelete(id: number) {
        if (!confirm('Aufgabe wirklich löschen?')) return
        try {
            await deleteTask(id)
            setTasks((prev) => prev.filter((t) => t.task_id !== id))
            setSelected((prev) => { const next = new Set(prev); next.delete(id); return next })
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Aufgabe konnte nicht gelöscht werden.')
        }
    }


    function toggleSelect(id: number) {
        setSelected((prev) => {
            const next = new Set(prev)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            return next
        })
    }

    function selectAll() {
        setSelected(new Set(tasks.map((t) => t.task_id)))
    }

    function clearSelection() {
        setSelected(new Set())
    }

    // Alle ausgewählten Aufgaben löschen
    async function handleDeleteSelected() {
        const ids = [...selected]
        if (!confirm(`${ids.length} Aufgaben wirklich löschen?`)) return

        const results = await Promise.allSettled(ids.map((id) => deleteTask(id)))
        const deleted = ids.filter((_, i) => results[i].status === 'fulfilled')

        setTasks((prev) => prev.filter((t) => !deleted.includes(t.task_id)))
        clearSelection()
        if (deleted.length < ids.length) {
            setError(`${ids.length - deleted.length} Aufgabe(n) konnten nicht gelöscht werden.`)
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
                        <div className="flex items-center gap-3">
                            <h1 className="text-white text-3xl font-bold tracking-tight">Dashboard</h1>
                            {isAdmin && (
                                <span className="rounded-full bg-green-500/10 px-2.5 py-1 text-xs font-semibold text-green-300 ring-1 ring-inset ring-green-500/30">
                                    👑 Admin
                                </span>
                            )}
                        </div>
                        <p className="mt-1 text-sm text-gray-400">
                            {tasks.length} {tasks.length === 1 ? 'Aufgabe' : 'Aufgaben'}
                            {overdueCount > 0 && (
                                <span className="text-rose-400"> · {overdueCount} überfällig</span>
                            )}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        {tasks.length > 0 && (
                            <button onClick={() => setShowModal(true)} className={primaryButton}>
                                <PlusIcon />
                                Neue Aufgabe
                            </button>
                        )}
                        <button onClick={handleLogout} className={secondaryButton}>
                            <LogoutIcon />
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
                        <button onClick={() => setShowModal(true)} className={primaryButton}>
                            <PlusIcon />
                            Erste Aufgabe erstellen
                        </button>
                    </div>
                ) : (
                    <ul className="flex flex-col gap-3">
                        {tasks.map((task) => (
                            <li
                                key={task.task_id}
                                // Admin klickt irgendwo auf die Karte → auswählen (außer auf Checkbox und Buttons, die machen ihr eigenes Ding)
                                onClick={(e) => {
                                    if (isAdmin && !(e.target as HTMLElement).closest('button, input')) {
                                        toggleSelect(task.task_id)
                                    }
                                }}
                                className={`group relative overflow-hidden rounded-2xl border p-5 pl-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-black/30 ${isAdmin ? 'cursor-pointer select-none' : ''} ${selected.has(task.task_id)
                                    ? 'border-green-500/60 bg-green-500/5 ring-1 ring-green-500/30'
                                    : 'border-gray-800 bg-gray-900/60 hover:border-gray-700 hover:bg-gray-900'}`}
                            >
                                <span className={`absolute left-0 top-0 h-full w-1 ${priorityAccents[task.priority]}`} />


                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex min-w-0 items-start gap-3">
                                        {isAdmin && (
                                            <input
                                                type="checkbox"
                                                checked={selected.has(task.task_id)}
                                                onChange={() => toggleSelect(task.task_id)}
                                                aria-label={`Aufgabe #${task.task_id} auswählen`}
                                                className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-green-500"
                                            />
                                        )}
                                        <h2 className="text-white font-semibold leading-snug break-words min-w-0">{task.title}</h2>
                                    </div>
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

                                    <div className="ml-auto flex items-center gap-3">
                                        {isAdmin && (
                                            <div className="flex items-center gap-1.5 transition-opacity duration-200 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEdit(task)}
                                                    title="Bearbeiten"
                                                    aria-label={`Aufgabe #${task.task_id} bearbeiten`}
                                                    className={`${iconButton} hover:border-gray-600 hover:bg-gray-800 hover:text-white focus-visible:ring-green-500/50`}
                                                >
                                                    <PencilIcon />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(task.task_id)}
                                                    title="Löschen"
                                                    aria-label={`Aufgabe #${task.task_id} löschen`}
                                                    className={`${iconButton} hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 focus-visible:ring-rose-500/50`}
                                                >
                                                    <TrashIcon />
                                                </button>
                                            </div>
                                        )}
                                        <span className="font-mono text-xs text-gray-600">#{task.task_id}</span>
                                    </div>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}

                {/* Leiste unten: erscheint, sobald etwas ausgewählt ist */}
                {selected.size > 0 && (
                    <>
                        {/* Platzhalter, damit die Leiste die letzte Karte nicht verdeckt */}
                        <div className="h-24" aria-hidden="true" />

                        {/* Handy: volle Breite, kurze Texte · ab sm: schwebende Leiste in der Mitte */}
                        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 sm:bottom-6 sm:px-4">
                            <div className="flex w-full max-w-md items-center gap-1 rounded-2xl border border-gray-800 bg-gray-900/90 p-1.5 pl-3 shadow-2xl shadow-black/50 backdrop-blur sm:w-auto sm:max-w-none sm:p-2 sm:pl-4">
                                <span className="whitespace-nowrap text-sm font-semibold text-white">{selected.size} ausgewählt</span>
                                <span className="mx-2 hidden h-5 w-px bg-gray-800 sm:block" />

                                <div className="ml-auto flex items-center gap-1 sm:ml-0">
                                    {selected.size < tasks.length && (
                                        <button type="button" onClick={selectAll} className={barButton}>
                                            <span className="sm:hidden">Alle</span>
                                            <span className="hidden sm:inline">Alle auswählen</span>
                                        </button>
                                    )}
                                    <button type="button" onClick={clearSelection} className={barButton}>
                                        Abbrechen
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleDeleteSelected}
                                        className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-500 px-3 py-2 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:bg-rose-400 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-500/30 sm:gap-2 sm:px-4"
                                    >
                                        <TrashIcon />
                                        Löschen
                                    </button>
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {showModal && (
                <TaskModal
                    initialTask={editingTask ?? undefined}
                    onClose={closeModal}
                    onSave={handleSaveTask}
                />
            )}
        </div>
    )
}

export default Dashboard

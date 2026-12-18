import { useEffect, useState } from 'react'
import TaskModal, { type Task } from '../components/TaskModal'
import { AvatarStack } from '../components/Avatar'
import {
    AlertIcon,
    ArrowRightIcon,
    CalendarIcon,
    CheckIcon,
    CircleDotIcon,
    ClockIcon,
    FolderIcon,
    PencilIcon,
    PlusIcon,
    TrashIcon,
} from '../components/icons'
import {
    createTask,
    deleteTask,
    getMe,
    getProjects,
    getTasks,
    updateTask,
    type ApiProject,
    type ApiTask,
    type TaskChanges,
    type TaskStatus,
} from '../services/api'

// Die Spalten des Boards. Heute nach Status, in Phase 7 nach Phase (Analyse → Umsetzung → Review → Freigabe).
const columns: {
    status: TaskStatus
    label: string
    header: string
    badge: string
    Icon: (props: { className?: string }) => React.ReactNode
    step: string
}[] = [
    {
        status: 'open',
        label: 'Offen',
        header: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
        badge: 'bg-sky-500/15 text-sky-300',
        Icon: CircleDotIcon,
        step: 'border-sky-400/60 bg-sky-500/10 text-sky-300 shadow-sky-500/20',
    },
    {
        status: 'in_progress',
        label: 'In Arbeit',
        header: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
        badge: 'bg-violet-500/15 text-violet-300',
        Icon: ClockIcon,
        step: 'border-violet-400/60 bg-violet-500/10 text-violet-300 shadow-violet-500/20',
    },
    {
        status: 'done',
        label: 'Erledigt',
        header: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
        badge: 'bg-emerald-500/15 text-emerald-300',
        Icon: CheckIcon,
        step: 'border-emerald-400/60 bg-emerald-500/10 text-emerald-300 shadow-emerald-500/20',
    },
]

// Priorität: Text und Farbe des Punkts
const priorityLabels: Record<ApiTask['priority'], string> = {
    low: 'Niedrig',
    medium: 'Mittel',
    high: 'Hoch',
}

const priorityDots: Record<ApiTask['priority'], string> = {
    low: 'bg-gray-400',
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

const iconButton =
    'inline-flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition active:scale-90 focus-visible:outline-none focus-visible:ring-2'

const primaryButton =
    'inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-gray-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-500/30'

// Textknöpfe in der Auswahl-Leiste ("Alle auswählen", "Abbrechen")
const barButton =
    'whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500/50 sm:px-3'

// Kasten für die Kennzahlen rechts
const statCard = 'rounded-2xl border border-white/5 bg-gray-900/50 p-5'

const filterControl =
    'rounded-xl border px-3 py-2.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50'

function sameIds(a: number[], b: number[]) {
    return a.length === b.length && a.every((id) => b.includes(id))
}

function Dashboard() {
    const [showModal, setShowModal] = useState(false)
    const [tasks, setTasks] = useState<ApiTask[]>([])
    const [error, setError] = useState('')
    const [isAdmin, setIsAdmin] = useState(false)
    const [editingTask, setEditingTask] = useState<ApiTask | null>(null)
    const [selected, setSelected] = useState<Set<number>>(new Set())
    const [myId, setMyId] = useState<number | null>(null)
    const [projects, setProjects] = useState<ApiProject[]>([])
    const [projectFilter, setProjectFilter] = useState<number | null>(null)
    const [onlyMine, setOnlyMine] = useState(false)

    useEffect(() => {
        getMe()
            .then((me) => { setIsAdmin(me.is_admin); setMyId(me.user_id) })
            .catch(() => setIsAdmin(false))

        getProjects()
            .then(setProjects)
            .catch(() => setProjects([]))
    }, [])

    useEffect(() => {
        let active = true
        getTasks({ projectId: projectFilter, onlyMine })
            .then((list) => { if (active) setTasks(list) })
            .catch(() => setError('Aufgaben konnten nicht geladen werden. Bitte neu einloggen.'))
        return () => { active = false }
    }, [projectFilter, onlyMine])

    // Only projects that can have tasks
    const filterProjects = projects.filter((p) => p.status === 'approved' || p.status === 'inactive')
    const projectNames = new Map(projects.map((p) => [p.project_id, p.project_name]))
    const defaultProjectId = projects.some((p) => p.project_id === projectFilter && p.status === 'approved') ? projectFilter : null

    function matchesFilter(task: ApiTask) {
        if (projectFilter !== null && task.project_id !== projectFilter) return false
        if (onlyMine && !task.assignees.some((a) => a.user_id === myId)) return false
        return true
    }

    // Hidden tasks must not stay selected, otherwise bulk delete would hit them
    function changeProjectFilter(value: string) {
        setProjectFilter(value ? Number(value) : null)
        clearSelection()
    }

    function toggleOnlyMine() {
        setOnlyMine((prev) => !prev)
        clearSelection()
    }

    // Speichern: bearbeiten (wenn editingTask gesetzt) oder neu anlegen
    async function handleSaveTask(task: Task) {
        try {
            if (editingTask) {
                const changes: TaskChanges = {
                    title: task.title,
                    description: task.description || null,
                    priority: task.priority,
                    due_date: task.dueDate,
                    status: task.status,
                }
                // Send project and assignees only when they changed, so editing a task in a deactivated project still works
                if (task.projectId !== editingTask.project_id) {
                    changes.project_id = task.projectId
                    changes.assignee_ids = task.assigneeIds
                } else if (!sameIds(task.assigneeIds, editingTask.assignees.map((a) => a.user_id))) {
                    changes.assignee_ids = task.assigneeIds
                }
                const updated = await updateTask(editingTask.task_id, changes)
                setTasks((prev) => matchesFilter(updated)
                    ? prev.map((t) => (t.task_id === updated.task_id ? updated : t))
                    : prev.filter((t) => t.task_id !== updated.task_id))
            } else {
                const newTask = await createTask({
                    title: task.title,
                    description: task.description || null,
                    priority: task.priority,
                    due_date: task.dueDate,
                    project_id: task.projectId,
                    assignee_ids: task.assigneeIds,
                })
                if (matchesFilter(newTask)) setTasks((prev) => [newTask, ...prev])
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

    function canChangeStatus(task: ApiTask) {
        return isAdmin || task.owner_id === myId || task.assignees.some((a) => a.user_id === myId)
    }

    async function handleStatusChange(task: ApiTask, status: TaskStatus) {
        setError('')
        try {
            const updated = await updateTask(task.task_id, { status })
            setTasks((prev) => prev.map((t) => (t.task_id === updated.task_id ? updated : t)))
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Status konnte nicht geändert werden.')
        }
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

    // Karte an- oder abwählen
    function toggleSelect(id: number) {
        setSelected((prev) => {
            const next = new Set(prev)
            if (next.has(id)) next.delete(id)
            else next.add(id)
            return next
        })
    }

    // Alle Karten auswählen
    function selectAll() {
        setSelected(new Set(tasks.map((t) => t.task_id)))
    }

    // Auswahl leeren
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

    // Zahlen für die Kennzahlen und den Ablauf unten
    const countByStatus = (status: TaskStatus) => tasks.filter((t) => t.status === status).length
    const inProgressCount = countByStatus('in_progress')
    const openCount = countByStatus('open')
    const doneCount = countByStatus('done')
    const overdueTasks = tasks.filter(isOverdue)
    const percent = (n: number) => (tasks.length === 0 ? 0 : Math.round((n / tasks.length) * 100))

    return (
        <div className="mx-auto max-w-7xl">
            {/* Kopfzeile */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="text-3xl font-bold tracking-tight text-white">Dashboard</h1>
                        {isAdmin && (
                            <span className="rounded-full bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-300 ring-1 ring-inset ring-sky-500/30">
                                👑 Admin
                            </span>
                        )}
                    </div>
                    <p className="mt-1 text-sm text-gray-400">
                        {tasks.length} {tasks.length === 1 ? 'Aufgabe' : 'Aufgaben'}
                        {overdueTasks.length > 0 && <span className="text-rose-400"> · {overdueTasks.length} überfällig</span>}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={projectFilter ?? ''}
                        onChange={(e) => changeProjectFilter(e.target.value)}
                        aria-label="Nach Projekt filtern"
                        className={`${filterControl} max-w-48 border-white/10 bg-gray-900/60 text-gray-200 [color-scheme:dark] hover:border-white/20`}
                    >
                        <option value="">Alle Projekte</option>
                        {filterProjects.map((p) => (
                            <option key={p.project_id} value={p.project_id}>
                                {p.project_name}{p.status === 'inactive' ? ' (deaktiviert)' : ''}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        aria-pressed={onlyMine}
                        onClick={toggleOnlyMine}
                        className={`${filterControl} ${onlyMine
                            ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                            : 'border-white/10 bg-gray-900/60 text-gray-400 hover:border-white/20 hover:text-white'}`}
                    >
                        Nur meine
                    </button>
                    <button type="button" onClick={() => setShowModal(true)} className={primaryButton}>
                        <PlusIcon />
                        Neue Aufgabe
                    </button>
                </div>
            </div>

            {error && (
                <p className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">
                    {error}
                </p>
            )}

            <div className="grid gap-4 xl:grid-cols-[1fr_260px]">
                {/* Board: eine Spalte pro Status */}
                <div className="grid gap-4 md:grid-cols-3">
                    {columns.map((col) => {
                        const columnTasks = tasks.filter((t) => t.status === col.status)
                        return (
                            <section key={col.status} className="flex flex-col rounded-2xl border border-white/5 bg-gray-900/30 p-2.5">
                                <header className={`mb-2.5 flex items-center justify-between rounded-xl border px-3 py-2.5 ${col.header}`}>
                                    <h2 className="text-sm font-semibold">{col.label}</h2>
                                    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${col.badge}`}>{columnTasks.length}</span>
                                </header>

                                <ul className="flex flex-col gap-2">
                                    {columnTasks.map((task) => {
                                        const isSelected = selected.has(task.task_id)
                                        return (
                                            <li
                                                key={task.task_id}
                                                // Admin klickt irgendwo auf die Karte → auswählen (außer auf Checkbox, Status und Buttons)
                                                onClick={(e) => {
                                                    if (isAdmin && !(e.target as HTMLElement).closest('button, input, select')) {
                                                        toggleSelect(task.task_id)
                                                    }
                                                }}
                                                className={`group rounded-xl border p-3.5 transition ${isAdmin ? 'cursor-pointer select-none' : ''} ${isSelected
                                                    ? 'border-sky-400/60 bg-sky-500/10 ring-1 ring-sky-400/30'
                                                    : 'border-white/5 bg-gray-900/80 hover:border-white/10 hover:bg-gray-900'}`}
                                            >
                                                <div className="flex items-start gap-2.5">
                                                    {isAdmin && (
                                                        <input
                                                            type="checkbox"
                                                            checked={isSelected}
                                                            onChange={() => toggleSelect(task.task_id)}
                                                            aria-label={`Aufgabe #${task.task_id} auswählen`}
                                                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-sky-500"
                                                        />
                                                    )}
                                                    <h3 className="min-w-0 flex-1 break-words text-sm font-medium leading-snug text-white">{task.title}</h3>
                                                    {task.status === 'done' && (
                                                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                                                            <CheckIcon className="h-3 w-3" />
                                                        </span>
                                                    )}
                                                </div>

                                                {task.description && (
                                                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-gray-500">{task.description}</p>
                                                )}

                                                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                                                    <span className="inline-flex items-center gap-1.5 text-gray-400">
                                                        <span className={`h-2 w-2 rounded-full ${priorityDots[task.priority]}`} />
                                                        {priorityLabels[task.priority]}
                                                    </span>
                                                    {task.due_date && (
                                                        <span className={`inline-flex items-center gap-1 ${isOverdue(task) ? 'font-medium text-rose-400' : 'text-gray-500'}`}>
                                                            <CalendarIcon className="h-3.5 w-3.5" />
                                                            {formatDate(task.due_date)}
                                                        </span>
                                                    )}
                                                    {projectFilter === null && task.project_id !== null && (
                                                        <span className="inline-flex min-w-0 max-w-full items-center gap-1 text-gray-500">
                                                            <FolderIcon className="h-3.5 w-3.5 shrink-0" />
                                                            <span className="truncate">{projectNames.get(task.project_id)}</span>
                                                        </span>
                                                    )}

                                                    <div className="ml-auto flex items-center gap-0.5">
                                                        {isAdmin && (
                                                            <div className="flex items-center gap-0.5 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleEdit(task)}
                                                                    title="Bearbeiten"
                                                                    aria-label={`Aufgabe #${task.task_id} bearbeiten`}
                                                                    className={`${iconButton} hover:bg-white/5 hover:text-white focus-visible:ring-sky-500/50`}
                                                                >
                                                                    <PencilIcon className="h-3.5 w-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(task.task_id)}
                                                                    title="Löschen"
                                                                    aria-label={`Aufgabe #${task.task_id} löschen`}
                                                                    className={`${iconButton} hover:bg-rose-500/10 hover:text-rose-300 focus-visible:ring-rose-500/50`}
                                                                >
                                                                    <TrashIcon className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        )}
                                                        <AvatarStack users={task.assignees} />
                                                        <span className="pl-1 font-mono text-gray-600">#{task.task_id}</span>
                                                    </div>
                                                </div>

                                                {canChangeStatus(task) && (
                                                    <select
                                                        value={task.status}
                                                        onChange={(e) => handleStatusChange(task, e.target.value as TaskStatus)}
                                                        aria-label={`Status von Aufgabe #${task.task_id}`}
                                                        className={`mt-3 cursor-pointer rounded-lg border px-2 py-1.5 text-xs font-medium transition [color-scheme:dark] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 ${col.header}`}
                                                    >
                                                        {columns.map((c) => (
                                                            <option key={c.status} value={c.status} className="bg-gray-900 text-gray-200">{c.label}</option>
                                                        ))}
                                                    </select>
                                                )}
                                            </li>
                                        )
                                    })}

                                    {/* Neue Aufgaben starten immer in "Offen" */}
                                    {col.status === 'open' && (
                                        <li>
                                            <button
                                                type="button"
                                                onClick={() => setShowModal(true)}
                                                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/10 py-6 text-sm text-gray-500 transition hover:border-sky-500/40 hover:bg-sky-500/5 hover:text-sky-300"
                                            >
                                                <PlusIcon className="h-5 w-5" />
                                                Neue Aufgabe
                                            </button>
                                        </li>
                                    )}

                                    {col.status !== 'open' && columnTasks.length === 0 && (
                                        <li className="py-6 text-center text-xs text-gray-600">Keine Aufgaben</li>
                                    )}
                                </ul>
                            </section>
                        )
                    })}
                </div>

                {/* Kennzahlen rechts (auf kleinen Bildschirmen unter dem Board) */}
                <aside className="grid content-start gap-4 sm:grid-cols-3 xl:grid-cols-1">
                    <div className={statCard}>
                        <p className="text-sm font-medium text-violet-300">Aktuell in Arbeit</p>
                        <p className="mt-2 text-4xl font-bold text-white">{inProgressCount}</p>
                        <p className="text-sm text-gray-500">Aufgaben</p>
                        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/5">
                            <div className="h-full rounded-full bg-violet-400 transition-all" style={{ width: `${percent(inProgressCount)}%` }} />
                        </div>
                    </div>

                    <div className={statCard}>
                        <p className="text-sm font-medium text-amber-300">Wartet auf Start</p>
                        <p className="mt-2 text-4xl font-bold text-white">{openCount}</p>
                        <p className="text-sm text-gray-500">Aufgaben offen</p>
                        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/5">
                            <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${percent(openCount)}%` }} />
                        </div>
                    </div>

                    {overdueTasks.length > 0 ? (
                        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/[0.07] p-5">
                            <p className="flex items-center gap-2 text-sm font-semibold text-rose-300">
                                <AlertIcon />
                                Überfällig
                            </p>
                            <p className="mt-2 text-sm text-gray-300">
                                {overdueTasks.length} {overdueTasks.length === 1 ? 'Aufgabe ist' : 'Aufgaben sind'} über dem Termin
                            </p>
                            <ul className="mt-3 flex flex-col gap-1.5">
                                {overdueTasks.slice(0, 3).map((t) => (
                                    <li key={t.task_id} className="flex items-center justify-between gap-2 text-xs">
                                        <span className="truncate text-gray-400">{t.title}</span>
                                        <span className="shrink-0 text-rose-400">{t.due_date && formatDate(t.due_date)}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-5">
                            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                                <CheckIcon />
                                Alles im Plan
                            </p>
                            <p className="mt-2 text-sm text-gray-400">Keine Aufgabe ist über dem Termin.</p>
                        </div>
                    )}
                </aside>
            </div>

            {/* Ablauf unten: Offen → In Arbeit → Erledigt */}
            <section className="mt-4 rounded-2xl border border-white/5 bg-gray-900/30 px-4 py-6 sm:px-8">
                <div className="flex items-center justify-between gap-2">
                    {columns.map((col, i) => (
                        <div key={col.status} className="contents">
                            <div className="flex flex-col items-center gap-2 text-center">
                                <span className={`flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-lg ${col.step}`}>
                                    <col.Icon className="h-5 w-5" />
                                </span>
                                <span className="text-sm font-medium text-gray-200">{col.label}</span>
                                <span className="text-xs text-gray-500">{countByStatus(col.status)} · {percent(countByStatus(col.status))} %</span>
                            </div>
                            {i < columns.length - 1 && (
                                <div className="flex flex-1 items-center pb-10 text-gray-700">
                                    <span className="h-px flex-1 bg-gradient-to-r from-white/5 to-white/15" />
                                    <ArrowRightIcon className="-ml-1 h-4 w-4" />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                <p className="mt-4 text-center text-xs text-gray-500">
                    {doneCount} von {tasks.length} Aufgaben erledigt
                </p>
            </section>

            {/* Leiste unten: erscheint, sobald etwas ausgewählt ist */}
            {selected.size > 0 && (
                <>
                    {/* Platzhalter, damit die Leiste den Inhalt nicht verdeckt */}
                    <div className="h-24" aria-hidden="true" />

                    {/* Handy: volle Breite, kurze Texte · ab sm: schwebende Leiste in der Mitte */}
                    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 sm:bottom-6 sm:px-4 lg:pl-64">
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

            {showModal && (
                <TaskModal
                    initialTask={editingTask ?? undefined}
                    projects={projects}
                    defaultProjectId={defaultProjectId}
                    onClose={closeModal}
                    onSave={handleSaveTask}
                />
            )}
        </div>
    )
}

export default Dashboard

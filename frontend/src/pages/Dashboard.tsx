import { useEffect, useState } from 'react'
import TaskModal, { type Task } from '../components/TaskModal'
import TaskCard from '../components/TaskCard'
import StageFooter from '../components/StageFooter'
import HandoffModal, { type MoveAction } from '../components/HandoffModal'
import HistoryModal from '../components/HistoryModal'
import {
    AlertIcon,
    ArrowRightIcon,
    CheckIcon,
    CircleDotIcon,
    ClockIcon,
    PlusIcon,
    TrashIcon,
    UsersIcon,
} from '../components/icons'
import {
    createTask,
    deleteTask,
    getMe,
    getProjects,
    getTasks,
    handoffTask,
    returnTask,
    updateTask,
    type ApiProject,
    type ApiTask,
    type Stage,
    type TaskChanges,
    type TaskStatus,
} from '../services/api'
import { formatDate, isOverdue, isRelay, stageLabels, type RelayTask } from '../utils/taskInfo'

type Column = {
    key: TaskStatus | Stage
    label: string
    header: string
    badge: string
    Icon: (props: { className?: string }) => React.ReactNode
    step: string
}

const statusColumns: Column[] = [
    {
        key: 'open',
        label: 'Offen',
        header: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
        badge: 'bg-sky-500/15 text-sky-300',
        Icon: CircleDotIcon,
        step: 'border-sky-400/60 bg-sky-500/10 text-sky-300 shadow-sky-500/20',
    },
    {
        key: 'in_progress',
        label: 'In Arbeit',
        header: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
        badge: 'bg-violet-500/15 text-violet-300',
        Icon: ClockIcon,
        step: 'border-violet-400/60 bg-violet-500/10 text-violet-300 shadow-violet-500/20',
    },
    {
        key: 'done',
        label: 'Erledigt',
        header: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
        badge: 'bg-emerald-500/15 text-emerald-300',
        Icon: CheckIcon,
        step: 'border-emerald-400/60 bg-emerald-500/10 text-emerald-300 shadow-emerald-500/20',
    },
]

const stageColumns: Column[] = [
    {
        key: 'analysis',
        label: stageLabels.analysis,
        header: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
        badge: 'bg-sky-500/15 text-sky-300',
        Icon: CircleDotIcon,
        step: 'border-sky-400/60 bg-sky-500/10 text-sky-300 shadow-sky-500/20',
    },
    {
        key: 'implementation',
        label: stageLabels.implementation,
        header: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
        badge: 'bg-violet-500/15 text-violet-300',
        Icon: ClockIcon,
        step: 'border-violet-400/60 bg-violet-500/10 text-violet-300 shadow-violet-500/20',
    },
    {
        key: 'review',
        label: stageLabels.review,
        header: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
        badge: 'bg-amber-500/15 text-amber-300',
        Icon: UsersIcon,
        step: 'border-amber-400/60 bg-amber-500/10 text-amber-300 shadow-amber-500/20',
    },
    {
        key: 'approval',
        label: stageLabels.approval,
        header: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
        badge: 'bg-emerald-500/15 text-emerald-300',
        Icon: CheckIcon,
        step: 'border-emerald-400/60 bg-emerald-500/10 text-emerald-300 shadow-emerald-500/20',
    },
]

type View = 'stages' | 'status'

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
    const [view, setView] = useState<View>(localStorage.getItem('dashboardView') === 'status' ? 'status' : 'stages')
    const [reloadCount, setReloadCount] = useState(0)
    const [moving, setMoving] = useState<{ task: RelayTask; action: MoveAction } | null>(null)
    const [historyTask, setHistoryTask] = useState<ApiTask | null>(null)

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
    }, [projectFilter, onlyMine, reloadCount])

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

    function changeView(next: View) {
        localStorage.setItem('dashboardView', next)
        setView(next)
        clearSelection()
    }

    // Replaces the task in the list, or removes it when it no longer matches the filter
    function showUpdated(updated: ApiTask) {
        setTasks((prev) => matchesFilter(updated)
            ? prev.map((t) => (t.task_id === updated.task_id ? updated : t))
            : prev.filter((t) => t.task_id !== updated.task_id))
    }

    function toggleOnlyMine() {
        setOnlyMine((prev) => !prev)
        clearSelection()
    }

    // Speichern: bearbeiten (wenn editingTask gesetzt) oder neu anlegen
    async function handleSaveTask(task: Task) {
        setError('')
        try {
            if (editingTask) {
                const changes: TaskChanges = {
                    title: task.title,
                    description: task.description || null,
                    priority: task.priority,
                    due_date: task.dueDate,
                }
                // Send project and assignees only when they changed, so editing a task in a deactivated project still works
                const projectChanged = task.projectId !== editingTask.project_id
                if (projectChanged) changes.project_id = task.projectId
                if (isRelay(editingTask)) {
                    if (task.stageOwners) changes.stage_owners = task.stageOwners
                } else {
                    changes.status = task.status
                    if (projectChanged || !sameIds(task.assigneeIds, editingTask.assignees.map((a) => a.user_id))) {
                        changes.assignee_ids = task.assigneeIds
                    }
                }
                showUpdated(await updateTask(editingTask.task_id, changes))
            } else {
                const newTask = await createTask({
                    title: task.title,
                    description: task.description || null,
                    priority: task.priority,
                    due_date: task.dueDate,
                    project_id: task.projectId,
                    ...(task.stageOwners ? { stage_owners: task.stageOwners } : { assignee_ids: task.assigneeIds }),
                })
                if (matchesFilter(newTask)) setTasks((prev) => [newTask, ...prev])
                // Simple tasks are not on the stage board, so show the board where the new task is
                if (view === 'stages' && !isRelay(newTask)) changeView('status')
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
            showUpdated(await updateTask(task.task_id, { status }))
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Status konnte nicht geändert werden.')
        }
    }

    function canMove(task: RelayTask) {
        if (task.status === 'done') return false
        if (projects.some((p) => p.project_id === task.project_id && p.status === 'inactive')) return false
        return isAdmin || task.assignees.some((a) => a.user_id === myId)
    }

    async function handleMove(note: string) {
        if (!moving) return
        const { task, action } = moving
        const move = action === 'handoff' ? handoffTask : returnTask
        try {
            showUpdated(await move(task.task_id, task.stage, note))
            setMoving(null)
        } catch (err) {
            // Someone else was probably faster: load the current state, the dialog shows the message
            setReloadCount((n) => n + 1)
            throw err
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
        setSelected(new Set(visibleTasks.map((t) => t.task_id)))
    }

    // Auswahl leeren
    function clearSelection() {
        setSelected(new Set())
    }

    // Alle ausgewählten Aufgaben löschen
    async function handleDeleteSelected() {
        const ids = selectedIds
        if (!confirm(`${ids.length} Aufgaben wirklich löschen?`)) return

        const results = await Promise.allSettled(ids.map((id) => deleteTask(id)))
        const deleted = ids.filter((_, i) => results[i].status === 'fulfilled')

        setTasks((prev) => prev.filter((t) => !deleted.includes(t.task_id)))
        clearSelection()
        if (deleted.length < ids.length) {
            setError(`${ids.length - deleted.length} Aufgabe(n) konnten nicht gelöscht werden.`)
        }
    }

    const isStageView = view === 'stages'
    const columns = isStageView ? stageColumns : statusColumns
    const visibleTasks = isStageView ? tasks.filter((t) => isRelay(t) && t.status !== 'done') : tasks
    const tasksIn = (col: Column) => visibleTasks.filter((t) => (isStageView ? t.stage : t.status) === col.key)

    // Cards that left the board must not stay selected, otherwise bulk delete would hit them
    const selectedIds = visibleTasks.filter((t) => selected.has(t.task_id)).map((t) => t.task_id)

    // Zahlen für die Kennzahlen und den Ablauf unten
    const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length
    const openCount = tasks.filter((t) => t.status === 'open').length
    const doneCount = tasks.filter((t) => t.status === 'done').length
    const doneRelayCount = tasks.filter((t) => isRelay(t) && t.status === 'done').length
    const overdueTasks = visibleTasks.filter(isOverdue)
    const percent = (n: number) => (visibleTasks.length === 0 ? 0 : Math.round((n / visibleTasks.length) * 100))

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
                        {visibleTasks.length} {visibleTasks.length === 1 ? 'Aufgabe' : 'Aufgaben'}{isStageView && ' unterwegs'}
                        {overdueTasks.length > 0 && <span className="text-rose-400"> · {overdueTasks.length} überfällig</span>}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-xl border border-white/10 bg-gray-900/60 p-1">
                        {([['stages', 'Etappen'], ['status', 'Status']] as const).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={view === key}
                                onClick={() => changeView(key)}
                                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 ${view === key
                                    ? 'bg-white/10 text-white'
                                    : 'text-gray-400 hover:text-white'}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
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
                        {isStageView ? 'Ich bin dran' : 'Nur meine'}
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

            {isStageView && visibleTasks.length === 0 && tasks.length > 0 && (
                <p className="mb-4 rounded-xl border border-white/5 bg-gray-900/50 px-4 py-3 text-sm text-gray-400">
                    Hier ist gerade keine Staffel unterwegs. {tasks.length === 1 ? 'Eine Aufgabe' : `${tasks.length} Aufgaben`} findest du unter{' '}
                    <button type="button" onClick={() => changeView('status')} className="font-medium text-sky-300 hover:underline">Status</button>.
                </p>
            )}

            <div className={`grid gap-4 ${isStageView ? '' : 'xl:grid-cols-[1fr_260px]'}`}>
                {/* Board: eine Spalte pro Etappe oder Status */}
                <div className={`grid gap-4 ${isStageView ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3'}`}>
                    {columns.map((col, i) => {
                        const columnTasks = tasksIn(col)
                        return (
                            <section key={col.key} className="flex min-w-0 flex-col rounded-2xl border border-white/5 bg-gray-900/30 p-2.5">
                                <header className={`mb-2.5 flex items-center justify-between rounded-xl border px-3 py-2.5 ${col.header}`}>
                                    <h2 className="text-sm font-semibold">{col.label}</h2>
                                    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${col.badge}`}>{columnTasks.length}</span>
                                </header>

                                <ul className="flex flex-col gap-2">
                                    {columnTasks.map((task) => (
                                        <TaskCard
                                            key={task.task_id}
                                            task={task}
                                            projectName={projectFilter === null && task.project_id !== null ? projectNames.get(task.project_id) ?? null : null}
                                            isAdmin={isAdmin}
                                            isSelected={selected.has(task.task_id)}
                                            onToggleSelect={() => toggleSelect(task.task_id)}
                                            onEdit={() => handleEdit(task)}
                                            onDelete={() => handleDelete(task.task_id)}
                                        >
                                            {isRelay(task) ? (
                                                <StageFooter
                                                    task={task}
                                                    myId={myId}
                                                    showStage={!isStageView}
                                                    canMove={canMove(task)}
                                                    onMove={(action) => setMoving({ task, action })}
                                                    onShowHistory={() => setHistoryTask(task)}
                                                />
                                            ) : canChangeStatus(task) && (
                                                <select
                                                    value={task.status}
                                                    onChange={(e) => handleStatusChange(task, e.target.value as TaskStatus)}
                                                    aria-label={`Status von Aufgabe #${task.task_id}`}
                                                    className={`mt-3 cursor-pointer rounded-lg border px-2 py-1.5 text-xs font-medium transition [color-scheme:dark] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 ${col.header}`}
                                                >
                                                    {statusColumns.map((c) => (
                                                        <option key={c.key} value={c.key} className="bg-gray-900 text-gray-200">{c.label}</option>
                                                    ))}
                                                </select>
                                            )}
                                        </TaskCard>
                                    ))}

                                    {/* New tasks always start in the first column */}
                                    {i === 0 && (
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

                                    {i > 0 && columnTasks.length === 0 && (
                                        <li className="py-6 text-center text-xs text-gray-600">Keine Aufgaben</li>
                                    )}
                                </ul>
                            </section>
                        )
                    })}
                </div>

                {!isStageView && (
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
                )}
            </div>

            {/* Ablauf unten: alle Spalten mit Anzahl */}
            <section className="mt-4 rounded-2xl border border-white/5 bg-gray-900/30 px-4 py-6 sm:px-8">
                <div className="flex items-center justify-between gap-2">
                    {columns.map((col, i) => (
                        <div key={col.key} className="contents">
                            <div className="flex flex-col items-center gap-2 text-center">
                                <span className={`flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-lg ${col.step}`}>
                                    <col.Icon className="h-5 w-5" />
                                </span>
                                <span className="text-sm font-medium text-gray-200">{col.label}</span>
                                <span className="text-xs text-gray-500">{tasksIn(col).length} · {percent(tasksIn(col).length)} %</span>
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
                    {isStageView
                        ? `${doneRelayCount} ${doneRelayCount === 1 ? 'Staffel-Aufgabe' : 'Staffel-Aufgaben'} schon im Ziel`
                        : `${doneCount} von ${tasks.length} Aufgaben erledigt`}
                </p>
            </section>

            {/* Leiste unten: erscheint, sobald etwas ausgewählt ist */}
            {selectedIds.length > 0 && (
                <>
                    {/* Platzhalter, damit die Leiste den Inhalt nicht verdeckt */}
                    <div className="h-24" aria-hidden="true" />

                    {/* Handy: volle Breite, kurze Texte · ab sm: schwebende Leiste in der Mitte */}
                    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 sm:bottom-6 sm:px-4 lg:pl-64">
                        <div className="flex w-full max-w-md items-center gap-1 rounded-2xl border border-gray-800 bg-gray-900/90 p-1.5 pl-3 shadow-2xl shadow-black/50 backdrop-blur sm:w-auto sm:max-w-none sm:p-2 sm:pl-4">
                            <span className="whitespace-nowrap text-sm font-semibold text-white">{selectedIds.length} ausgewählt</span>
                            <span className="mx-2 hidden h-5 w-px bg-gray-800 sm:block" />

                            <div className="ml-auto flex items-center gap-1 sm:ml-0">
                                {selectedIds.length < visibleTasks.length && (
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
                    defaultIsRelay={isStageView}
                    onClose={closeModal}
                    onSave={handleSaveTask}
                />
            )}
            {moving && (
                <HandoffModal task={moving.task} action={moving.action} onClose={() => setMoving(null)} onSubmit={handleMove} />
            )}
            {historyTask && <HistoryModal task={historyTask} onClose={() => setHistoryTask(null)} />}
        </div>
    )
}

export default Dashboard

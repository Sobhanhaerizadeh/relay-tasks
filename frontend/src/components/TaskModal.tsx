import { useEffect, useState } from 'react'
import { Avatar } from './Avatar'
import { displayName, getMembers, type ApiProject, type ApiTask, type Member, type Stage, type StageOwners, type TaskStatus } from '../services/api'
import { stageLabels, stages } from '../utils/taskInfo'

export type Priority = 'low' | 'medium' | 'high'

export interface Task {
    id: string,
    title: string
    description: string
    priority: Priority
    dueDate: string | null
    status: TaskStatus
    createdAt: string
    projectId: number | null
    assigneeIds: number[]
    stageOwners: StageOwners | null   // null: simple task, or stages unchanged while editing
}

interface TaskModalProps {
    onClose: () => void
    onSave: (task: Task) => void
    initialTask?: ApiTask   // gesetzt = Bearbeiten, leer = Neu
    projects: ApiProject[]
    defaultProjectId: number | null
    defaultIsRelay: boolean
}

const priorityLabels: Record<Priority, string> = {
    low: 'Niedrig',
    medium: 'Mittel',
    high: 'Hoch',
}

const statusLabels: Record<TaskStatus, string> = {
    open: 'Offen',
    in_progress: 'In Arbeit',
    done: 'Erledigt',
}

const priorityActive: Record<Priority, string> = {
    low: 'border-gray-500/60 bg-gray-500/15 text-white',
    medium: 'border-orange-400/60 bg-orange-400/15 text-orange-200',
    high: 'border-rose-500/60 bg-rose-500/15 text-rose-200',
}

const priorityDots: Record<Priority, string> = {
    low: 'bg-gray-400',
    medium: 'bg-orange-400',
    high: 'bg-rose-500',
}

const statusActive: Record<TaskStatus, string> = {
    open: 'border-sky-400/60 bg-sky-400/15 text-sky-200',
    in_progress: 'border-amber-400/60 bg-amber-400/15 text-amber-200',
    done: 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200',
}

const statusDots: Record<TaskStatus, string> = {
    open: 'bg-sky-400',
    in_progress: 'bg-amber-400',
    done: 'bg-emerald-400',
}

const inputClass =
    'w-full rounded-xl border border-gray-800 bg-gray-950/60 px-4 py-3 text-white placeholder:text-gray-500 transition focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-500/10'

const labelClass = 'text-sm font-medium text-gray-300'

const choiceClass =
    'flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50'

const choiceIdle = 'border-gray-800 text-gray-400 hover:border-gray-700 hover:bg-gray-800/50 hover:text-white'

function TaskModal({ onClose, onSave, initialTask, projects, defaultProjectId, defaultIsRelay }: TaskModalProps) {
    const isEdit = initialTask !== undefined
    const [title, setTitle] = useState(initialTask?.title ?? '')
    const [description, setDescription] = useState(initialTask?.description ?? '')
    const [priority, setPriority] = useState<Priority>(initialTask?.priority ?? 'medium')
    const [dueDate, setDueDate] = useState(initialTask?.due_date ?? '')
    const [status, setStatus] = useState<TaskStatus>(initialTask?.status ?? 'open')
    const [errors, setErrors] = useState<string[]>([])
    const [projectId, setProjectId] = useState<number | null>(initialTask ? initialTask.project_id : defaultProjectId)
    const [assigneeIds, setAssigneeIds] = useState<number[]>(initialTask?.assignees.map((a) => a.user_id) ?? [])
    const [isRelay, setIsRelay] = useState(initialTask ? initialTask.stage !== null : defaultIsRelay)
    const initialOwners = Object.fromEntries(initialTask?.stage_owners.map((s) => [s.stage, s.user.user_id]) ?? [])
    const [stageOwners, setStageOwners] = useState<Partial<StageOwners>>(initialOwners)
    const [members, setMembers] = useState<{ projectId: number; list: Member[] } | null>(null)

    useEffect(() => {
        if (projectId === null) return
        let active = true
        getMembers(projectId)
            .then((list) => { if (active) setMembers({ projectId, list }) })
            .catch(() => { if (active) setMembers({ projectId, list: [] }) })
        return () => { active = false }
    }, [projectId])

    // null while the members of the chosen project are still loading
    const projectMembers = members?.projectId === projectId ? members.list : null

    // A task keeps its project even if that project was deactivated later
    const projectOptions = projects.filter((p) => p.status === 'approved' || p.project_id === initialTask?.project_id)

    function changeProject(value: string) {
        setProjectId(value ? Number(value) : null)
        setAssigneeIds([])
        setStageOwners({})
    }

    function changeStageOwner(stage: Stage, value: string) {
        setStageOwners((prev) => ({ ...prev, [stage]: value ? Number(value) : undefined }))
    }

    function toggleAssignee(id: number) {
        setAssigneeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
    }

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        const newErrors: string[] = []
        if (!title.trim()) newErrors.push('Titel darf nicht leer sein.')

        const stagesChanged = !isEdit || projectId !== initialTask.project_id || stages.some((s) => stageOwners[s] !== initialOwners[s])
        if (isRelay && stagesChanged) {
            if (projectId === null) newErrors.push('Eine Staffel braucht ein Projekt.')
            else if (stages.some((s) => stageOwners[s] === undefined)) newErrors.push('Bitte wähle für jede Etappe eine Person.')
        }
        if (newErrors.length > 0) {
            setErrors(newErrors)
            return
        }
        onSave({
            id: crypto.randomUUID(),
            title: title.trim(),
            description: description.trim(),
            priority,
            dueDate: dueDate || null,
            status,
            createdAt: new Date().toISOString(),
            projectId,
            assigneeIds,
            stageOwners: isRelay && stagesChanged ? stageOwners as StageOwners : null,
        })
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
        >
            <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-gray-800 bg-gray-900 p-7 shadow-2xl shadow-black/50">
                <div className="mb-6 flex items-start justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight text-white">
                            {isEdit ? 'Aufgabe bearbeiten' : 'Neue Aufgabe'}
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                            {isEdit ? `#${initialTask.task_id} · Änderungen gelten für das ganze Team` : 'Felder mit * sind Pflicht'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Schließen"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-400 transition hover:bg-gray-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50"
                    >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                            <path d="M18 6 6 18M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
                    {!isEdit && (
                        <fieldset className="flex flex-col gap-2">
                            <legend className={`${labelClass} mb-2`}>Art</legend>
                            <div className="grid grid-cols-2 gap-2">
                                {[{ label: 'Einfach', relay: false }, { label: 'Staffel', relay: true }].map(({ label, relay }) => (
                                    <button
                                        key={label}
                                        type="button"
                                        aria-pressed={isRelay === relay}
                                        onClick={() => setIsRelay(relay)}
                                        className={`${choiceClass} ${isRelay === relay ? 'border-sky-400/60 bg-sky-400/15 text-sky-200' : choiceIdle}`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                            <p className="text-sm text-gray-500">
                                {isRelay ? 'Läuft durch vier Etappen, jede hat eine Person.' : 'Eine normale Aufgabe ohne Etappen.'}
                            </p>
                        </fieldset>
                    )}

                    <label className="flex flex-col gap-2">
                        <span className={labelClass}>Titel *</span>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className={inputClass}
                            placeholder="Was ist zu tun?"
                            autoFocus
                        />
                    </label>

                    <label className="flex flex-col gap-2">
                        <span className={labelClass}>Beschreibung</span>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            className={`${inputClass} h-24 resize-none`}
                            placeholder="Optional: Details für das Team"
                        />
                    </label>

                    {/* Priorität als Knöpfe statt Auswahlliste */}
                    <fieldset className="flex flex-col gap-2">
                        <legend className={`${labelClass} mb-2`}>Priorität</legend>
                        <div className="grid grid-cols-3 gap-2">
                            {(Object.keys(priorityLabels) as Priority[]).map((p) => (
                                <button
                                    key={p}
                                    type="button"
                                    aria-pressed={priority === p}
                                    onClick={() => setPriority(p)}
                                    className={`${choiceClass} ${priority === p ? priorityActive[p] : choiceIdle}`}
                                >
                                    <span className={`h-2 w-2 rounded-full ${priorityDots[p]}`} />
                                    {priorityLabels[p]}
                                </button>
                            ))}
                        </div>
                    </fieldset>

                    {isEdit && !isRelay && (
                        <fieldset className="flex flex-col gap-2">
                            <legend className={`${labelClass} mb-2`}>Status</legend>
                            <div className="grid grid-cols-3 gap-2">
                                {(Object.keys(statusLabels) as TaskStatus[]).map((s) => (
                                    <button
                                        key={s}
                                        type="button"
                                        aria-pressed={status === s}
                                        onClick={() => setStatus(s)}
                                        className={`${choiceClass} ${status === s ? statusActive[s] : choiceIdle}`}
                                    >
                                        <span className={`h-2 w-2 rounded-full ${statusDots[s]}`} />
                                        {statusLabels[s]}
                                    </button>
                                ))}
                            </div>
                        </fieldset>
                    )}

                    <label className="flex flex-col gap-2">
                        <span className={labelClass}>{isRelay ? 'Projekt *' : 'Projekt'}</span>
                        <select
                            value={projectId ?? ''}
                            onChange={(e) => changeProject(e.target.value)}
                            className={`${inputClass} [color-scheme:dark]`}
                        >
                            <option value="">{isRelay ? 'Projekt wählen' : 'Kein Projekt'}</option>
                            {projectOptions.map((p) => (
                                <option key={p.project_id} value={p.project_id}>
                                    {p.project_name}{p.status === 'inactive' ? ' (deaktiviert)' : ''}
                                </option>
                            ))}
                        </select>
                    </label>

                    {isRelay ? (
                        <fieldset className="flex flex-col gap-2">
                            <legend className={`${labelClass} mb-2`}>Wer macht welche Etappe? *</legend>
                            {projectId === null ? (
                                <p className="text-sm text-gray-500">Wähle zuerst ein Projekt.</p>
                            ) : projectMembers === null ? (
                                <p className="text-sm text-gray-500">Mitglieder werden geladen …</p>
                            ) : (
                                stages.map((stage, i) => (
                                    <label key={stage} className="flex items-center gap-3">
                                        <span className="w-28 shrink-0 text-sm text-gray-400">{i + 1}. {stageLabels[stage]}</span>
                                        <select
                                            value={stageOwners[stage] ?? ''}
                                            onChange={(e) => changeStageOwner(stage, e.target.value)}
                                            className={`${inputClass} min-w-0 py-2.5 [color-scheme:dark]`}
                                        >
                                            <option value="">Person wählen</option>
                                            {projectMembers.map((m) => (
                                                <option key={m.user_id} value={m.user_id}>{displayName(m)}</option>
                                            ))}
                                        </select>
                                    </label>
                                ))
                            )}
                        </fieldset>
                    ) : (
                        <fieldset className="flex flex-col gap-2">
                            <legend className={`${labelClass} mb-2`}>Zuständig</legend>
                            {projectId === null ? (
                                <p className="text-sm text-gray-500">Zuständige gibt es nur in Projekten. Wähle zuerst ein Projekt.</p>
                            ) : projectMembers === null ? (
                                <p className="text-sm text-gray-500">Mitglieder werden geladen …</p>
                            ) : (
                                <div className="flex flex-wrap gap-2">
                                    {projectMembers.map((m) => {
                                        const active = assigneeIds.includes(m.user_id)
                                        return (
                                            <button
                                                key={m.user_id}
                                                type="button"
                                                aria-pressed={active}
                                                onClick={() => toggleAssignee(m.user_id)}
                                                className={`${choiceClass} justify-start py-1.5 pl-1.5 ${active ? 'border-sky-400/60 bg-sky-400/15 text-sky-200' : choiceIdle}`}
                                            >
                                                <Avatar user={m} />
                                                {displayName(m)}
                                            </button>
                                        )
                                    })}
                                </div>
                            )}
                        </fieldset>
                    )}

                    <label className="flex flex-col gap-2">
                        <span className={labelClass}>Fälligkeitsdatum</span>
                        <input
                            type="date"
                            value={dueDate}
                            onChange={(e) => setDueDate(e.target.value)}
                            className={`${inputClass} [color-scheme:dark]`}
                        />
                    </label>

                    {errors.length > 0 && (
                        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">
                            {errors.map((err, i) => <p key={i}>{err}</p>)}
                        </div>
                    )}

                    <div className="mt-2 flex gap-3 border-t border-gray-800 pt-5">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 rounded-xl border border-gray-800 py-3 text-sm font-semibold text-gray-300 transition hover:border-gray-600 hover:bg-gray-800/50 hover:text-white active:scale-[0.98]"
                        >
                            Abbrechen
                        </button>
                        <button
                            type="submit"
                            className="flex-1 rounded-xl bg-sky-500 py-3 text-sm font-semibold text-gray-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-500/30"
                        >
                            {isEdit ? 'Änderungen speichern' : 'Aufgabe erstellen'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}

export default TaskModal

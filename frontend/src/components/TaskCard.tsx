import { AvatarStack } from './Avatar'
import { CalendarIcon, CheckIcon, FolderIcon, PencilIcon, TrashIcon } from './icons'
import type { ApiTask } from '../services/api'
import { formatDate, isOverdue } from '../utils/taskInfo'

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

const iconButton =
    'inline-flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition active:scale-90 focus-visible:outline-none focus-visible:ring-2'

type TaskCardProps = {
    task: ApiTask
    projectName: string | null
    isAdmin: boolean
    isSelected: boolean
    onToggleSelect: () => void
    onEdit: () => void
    onDelete: () => void
    children?: React.ReactNode
}

function TaskCard({ task, projectName, isAdmin, isSelected, onToggleSelect, onEdit, onDelete, children }: TaskCardProps) {
    // Open relay tasks name their person in the footer
    const showAssignees = task.stage === null || task.status === 'done'

    return (
        <li
            // Admins select a card by clicking anywhere on it except on its controls
            onClick={(e) => {
                if (isAdmin && !(e.target as HTMLElement).closest('button, input, select')) onToggleSelect()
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
                        onChange={onToggleSelect}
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
                {projectName && (
                    <span className="inline-flex min-w-0 max-w-full items-center gap-1 text-gray-500">
                        <FolderIcon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{projectName}</span>
                    </span>
                )}

                <div className="ml-auto flex items-center gap-0.5">
                    {isAdmin && (
                        <div className="flex items-center gap-0.5 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                            <button
                                type="button"
                                onClick={onEdit}
                                title="Bearbeiten"
                                aria-label={`Aufgabe #${task.task_id} bearbeiten`}
                                className={`${iconButton} hover:bg-white/5 hover:text-white focus-visible:ring-sky-500/50`}
                            >
                                <PencilIcon className="h-3.5 w-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={onDelete}
                                title="Löschen"
                                aria-label={`Aufgabe #${task.task_id} löschen`}
                                className={`${iconButton} hover:bg-rose-500/10 hover:text-rose-300 focus-visible:ring-rose-500/50`}
                            >
                                <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    )}
                    {showAssignees && <AvatarStack users={task.assignees} />}
                    <span className="pl-1 font-mono text-gray-600">#{task.task_id}</span>
                </div>
            </div>

            {children}
        </li>
    )
}

export default TaskCard

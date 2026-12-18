import { Avatar } from './Avatar'
import type { MoveAction } from './HandoffModal'
import { AlertIcon, ClockIcon } from './icons'
import { displayName } from '../services/api'
import { stageLabels, waitingTime, type RelayTask } from '../utils/taskInfo'

const button =
    'rounded-lg border px-2 py-1.5 text-xs font-semibold transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50'

type StageFooterProps = {
    task: RelayTask
    myId: number | null
    showStage: boolean
    canMove: boolean
    onMove: (action: MoveAction) => void
    onShowHistory: () => void
}

function StageFooter({ task, myId, showStage, canMove, onMove, onShowHistory }: StageFooterProps) {
    const person = task.assignees[0]
    const waiting = task.stage_since ? waitingTime(task.stage_since) : null
    const canReturn = task.stage === 'review' || task.stage === 'approval'

    return (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-white/5 pt-3 text-xs">
            {showStage && task.status !== 'done' && (
                <p className="text-gray-400">Etappe: <span className="font-medium text-gray-200">{stageLabels[task.stage]}</span></p>
            )}

            {task.status !== 'done' && (
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                    {person ? (
                        <span className="inline-flex min-w-0 items-center gap-1.5 text-gray-300">
                            <Avatar user={person} />
                            <span className={`truncate ${person.user_id === myId ? 'font-semibold text-sky-300' : ''}`}>
                                {person.user_id === myId ? 'Du bist dran' : `${displayName(person)} ist dran`}
                            </span>
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-2 py-1 font-semibold text-amber-300 ring-1 ring-inset ring-amber-500/30">
                            <AlertIcon className="h-3.5 w-3.5" />
                            Etappe nicht besetzt
                        </span>
                    )}
                    {waiting && <span className={waiting.color}>{waiting.label}</span>}
                </div>
            )}

            <div className="flex items-center gap-1.5">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                    {task.status === 'done' && <span className="text-gray-500">Staffel im Ziel</span>}
                    {canMove && (
                        <button
                            type="button"
                            onClick={() => onMove('handoff')}
                            className={`${button} border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25`}
                        >
                            {task.stage === 'approval' ? 'Freigeben' : 'Weitergeben'}
                        </button>
                    )}
                    {canMove && canReturn && (
                        <button
                            type="button"
                            onClick={() => onMove('return')}
                            className={`${button} border-white/10 text-gray-300 hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-200`}
                        >
                            Zurückgeben
                        </button>
                    )}
                </div>
                <button
                    type="button"
                    onClick={onShowHistory}
                    title="Verlauf"
                    aria-label={`Verlauf von Aufgabe #${task.task_id}`}
                    className={`${button} shrink-0 border-transparent text-gray-500 hover:bg-white/5 hover:text-white`}
                >
                    <ClockIcon className="h-4 w-4" />
                </button>
            </div>
        </div>
    )
}

export default StageFooter

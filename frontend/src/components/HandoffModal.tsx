import { useState } from 'react'
import Modal from './Modal'
import { Avatar } from './Avatar'
import { ArrowRightIcon } from './icons'
import { displayName, type Stage } from '../services/api'
import { stageLabels, stages, type RelayTask } from '../utils/taskInfo'

export type MoveAction = 'handoff' | 'return'

type HandoffModalProps = {
    task: RelayTask
    action: MoveAction
    onClose: () => void
    onSubmit: (note: string) => Promise<void>
}

function HandoffModal({ task, action, onClose, onSubmit }: HandoffModalProps) {
    const [note, setNote] = useState('')
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)

    const isReturn = action === 'return'
    // undefined after the last stage: the task is done then
    const target: Stage | undefined = stages[stages.indexOf(task.stage) + (isReturn ? -1 : 1)]
    const nextPerson = task.stage_owners.find((s) => s.stage === target)?.user
    const isBlocked = target !== undefined && nextPerson === undefined
    const title = isReturn ? 'Zurückgeben' : target ? 'Weitergeben' : 'Freigeben'

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        if (isReturn && !note.trim()) {
            setError('Bitte schreib kurz, was noch fehlt.')
            return
        }
        setError('')
        setSaving(true)
        try {
            await onSubmit(note.trim())
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Das hat nicht geklappt.')
            setSaving(false)
        }
    }

    return (
        <Modal title={title} subtitle={`#${task.task_id} · ${task.title}`} onClose={onClose}>
            <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-gray-800 bg-gray-950/60 px-4 py-3 text-sm">
                    <span className="text-gray-400">{stageLabels[task.stage]}</span>
                    <ArrowRightIcon className="h-4 w-4 text-gray-600" />
                    <span className="font-medium text-white">{target ? stageLabels[target] : 'Erledigt'}</span>
                    {nextPerson && (
                        <span className="ml-auto inline-flex items-center gap-2 text-gray-300">
                            <Avatar user={nextPerson} />
                            {displayName(nextPerson)}
                        </span>
                    )}
                </div>

                {isBlocked && (
                    <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-300">
                        Die Etappe „{stageLabels[target]}“ ist nicht besetzt. Ein Admin muss sie zuerst neu vergeben.
                    </p>
                )}

                <label className="flex flex-col gap-2">
                    <span className="text-sm font-medium text-gray-300">{isReturn ? 'Was fehlt noch? *' : 'Notiz'}</span>
                    <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={1000}
                        autoFocus
                        placeholder={isReturn ? 'Zum Beispiel: Die Tests fehlen noch' : 'Optional: Was sollte man wissen?'}
                        className="h-24 w-full resize-none rounded-xl border border-gray-800 bg-gray-950/60 px-4 py-3 text-white placeholder:text-gray-500 transition focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-500/10"
                    />
                </label>

                {error && (
                    <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">
                        {error}
                    </p>
                )}

                <div className="flex gap-3 border-t border-gray-800 pt-5">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 rounded-xl border border-gray-800 py-3 text-sm font-semibold text-gray-300 transition hover:border-gray-600 hover:bg-gray-800/50 hover:text-white active:scale-[0.98]"
                    >
                        Abbrechen
                    </button>
                    <button
                        type="submit"
                        disabled={saving || isBlocked}
                        className={`flex-1 rounded-xl py-3 text-sm font-semibold text-gray-950 shadow-lg transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-50 ${isReturn
                            ? 'bg-amber-400 shadow-amber-500/20 hover:bg-amber-300 focus-visible:ring-amber-500/30'
                            : 'bg-sky-500 shadow-sky-500/20 hover:bg-sky-400 focus-visible:ring-sky-500/30'}`}
                    >
                        {title}
                    </button>
                </div>
            </form>
        </Modal>
    )
}

export default HandoffModal

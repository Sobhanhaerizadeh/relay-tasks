import { useEffect, useState } from 'react'
import Modal from './Modal'
import { Avatar } from './Avatar'
import { displayName, getTaskHistory, type ApiTask, type TaskEvent } from '../services/api'
import { formatDateTime, stageLabels } from '../utils/taskInfo'

function describe(event: TaskEvent) {
    const stage = event.to_stage ? stageLabels[event.to_stage] : ''
    const person = event.to_user ? ` (${displayName(event.to_user)})` : ''
    switch (event.kind) {
        case 'start': return `hat die Staffel mit ${stage}${person} gestartet`
        case 'handoff': return `hat an ${stage}${person} weitergegeben`
        case 'return': return `hat an ${stage}${person} zurückgegeben`
        case 'done': return 'hat die Aufgabe freigegeben und abgeschlossen'
    }
}

function HistoryModal({ task, onClose }: { task: ApiTask; onClose: () => void }) {
    const [events, setEvents] = useState<TaskEvent[] | null>(null)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true
        getTaskHistory(task.task_id)
            .then((list) => { if (active) setEvents(list) })
            .catch(() => { if (active) setError('Der Verlauf konnte nicht geladen werden.') })
        return () => { active = false }
    }, [task.task_id])

    return (
        <Modal title="Verlauf" subtitle={`#${task.task_id} · ${task.title}`} onClose={onClose}>
            {error ? (
                <p className="text-sm text-rose-300">{error}</p>
            ) : events === null ? (
                <p className="text-sm text-gray-500">Verlauf wird geladen …</p>
            ) : (
                <ol className="flex flex-col gap-5">
                    {events.map((event, i) => (
                        <li key={i} className="flex gap-3">
                            <Avatar user={event.actor} />
                            <div className="min-w-0 flex-1">
                                <p className="break-words text-sm text-gray-300">
                                    <span className="font-semibold text-white">{displayName(event.actor)}</span> {describe(event)}
                                </p>
                                <p className="mt-0.5 text-xs text-gray-500">{formatDateTime(event.created_at)}</p>
                                {event.note && (
                                    <p className={`mt-2 whitespace-pre-wrap break-words rounded-xl border-l-2 px-3 py-2 text-sm text-gray-300 ${event.kind === 'return' ? 'border-amber-400 bg-amber-500/10' : 'border-gray-600 bg-gray-950/60'}`}>
                                        {event.note}
                                    </p>
                                )}
                            </div>
                        </li>
                    ))}
                </ol>
            )}
        </Modal>
    )
}

export default HistoryModal

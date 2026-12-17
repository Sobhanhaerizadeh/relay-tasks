import { useState } from 'react'
import { Avatar } from './Avatar'
import { TrashIcon } from './icons'
import { displayName, type ApiProject, type Member, type UserPublic } from '../services/api'

interface MembersModalProps {
    project: ApiProject
    members: Member[]
    users: UserPublic[]
    meId: number | null
    canAdd: boolean
    canRemove: boolean
    onAdd: (userId: number) => Promise<void>
    onRemove: (userId: number) => Promise<void>
    onClose: () => void
}

function MembersModal({ project, members, users, meId, canAdd, canRemove, onAdd, onRemove, onClose }: MembersModalProps) {
    const [newUserId, setNewUserId] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const candidates = users.filter((u) => !members.some((m) => m.user_id === u.user_id))

    async function run(action: () => Promise<void>) {
        setBusy(true)
        setError('')
        try {
            await action()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Das hat nicht geklappt.')
        } finally {
            setBusy(false)
        }
    }

    function handleAdd(e: React.FormEvent) {
        e.preventDefault()
        if (!newUserId) return
        run(async () => {
            await onAdd(Number(newUserId))
            setNewUserId('')
        })
    }

    function handleRemove(member: Member) {
        const ok = confirm(
            `${displayName(member)} aus „${project.project_name}“ entfernen?\n\nDie Zuweisungen dieser Person in diesem Projekt werden aufgehoben.`
        )
        if (ok) run(() => onRemove(member.user_id))
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
        >
            <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-3xl border border-gray-800 bg-gray-900 p-7 shadow-2xl shadow-black/50">
                <div className="mb-6 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h2 className="text-2xl font-bold tracking-tight text-white">Mitglieder</h2>
                        <p className="mt-1 truncate text-sm text-gray-500">{project.project_name} · {members.length} {members.length === 1 ? 'Person' : 'Personen'}</p>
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

                <ul className="-mx-2 flex flex-col overflow-y-auto">
                    {members.map((m) => (
                        <li key={m.user_id} className="flex items-center gap-3 rounded-xl px-2 py-2.5">
                            <Avatar user={m} size="md" />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-white">
                                    {displayName(m)}
                                    {m.user_id === meId && <span className="text-gray-500"> (du)</span>}
                                </p>
                                <p className="truncate text-xs text-gray-500">{m.email}</p>
                            </div>
                            {m.role === 'owner' ? (
                                <span className="shrink-0 rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-300 ring-1 ring-inset ring-amber-400/30">
                                    Owner
                                </span>
                            ) : canRemove && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleRemove(m)}
                                    aria-label={`${displayName(m)} entfernen`}
                                    title="Entfernen"
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 transition hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50"
                                >
                                    <TrashIcon className="h-4 w-4" />
                                </button>
                            )}
                        </li>
                    ))}
                </ul>

                {error && (
                    <p className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">{error}</p>
                )}

                <div className="mt-5 border-t border-gray-800 pt-5">
                    {canAdd ? (
                        candidates.length > 0 ? (
                            <form className="flex gap-2" onSubmit={handleAdd}>
                                <select
                                    value={newUserId}
                                    onChange={(e) => setNewUserId(e.target.value)}
                                    aria-label="Person auswählen"
                                    className="min-w-0 flex-1 rounded-xl border border-gray-800 bg-gray-950/60 px-3 py-2.5 text-sm text-white [color-scheme:dark] focus:border-sky-500 focus:outline-none"
                                >
                                    <option value="">Person wählen …</option>
                                    {candidates.map((u) => (
                                        <option key={u.user_id} value={u.user_id}>{displayName(u)} · {u.email}</option>
                                    ))}
                                </select>
                                <button
                                    type="submit"
                                    disabled={!newUserId || busy}
                                    className="shrink-0 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-gray-950 transition hover:bg-sky-400 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Hinzufügen
                                </button>
                            </form>
                        ) : (
                            <p className="text-sm text-gray-500">Alle im Team sind schon dabei.</p>
                        )
                    ) : (
                        <p className="text-sm text-gray-500">
                            {canRemove
                                ? 'Neue Mitglieder gibt es nur in aktiven Projekten.'
                                : 'Mitglieder ändern dürfen nur der Owner und Admins.'}
                        </p>
                    )}
                </div>
            </div>
        </div>
    )
}

export default MembersModal

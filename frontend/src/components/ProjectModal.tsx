import { useState } from 'react'
import type { ApiProject } from '../services/api'

interface ProjectModalProps {
    onClose: () => void
    onSave: (name: string, description: string | null) => Promise<void>
    initialProject?: ApiProject
}

const inputClass =
    'w-full rounded-xl border border-gray-800 bg-gray-950/60 px-4 py-3 text-white placeholder:text-gray-500 transition focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-500/10'

function ProjectModal({ onClose, onSave, initialProject }: ProjectModalProps) {
    const isEdit = initialProject !== undefined
    const [name, setName] = useState(initialProject?.project_name ?? '')
    const [description, setDescription] = useState(initialProject?.description ?? '')
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        if (!name.trim()) {
            setError('Bitte gib dem Projekt einen Namen.')
            return
        }
        setSaving(true)
        setError('')
        try {
            await onSave(name.trim(), description.trim() || null)
            onClose()
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Speichern hat nicht geklappt.')
            setSaving(false)
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
        >
            <div className="w-full max-w-lg rounded-3xl border border-gray-800 bg-gray-900 p-7 shadow-2xl shadow-black/50">
                <h2 className="text-2xl font-bold tracking-tight text-white">
                    {isEdit ? 'Projekt bearbeiten' : 'Neues Projekt'}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                    {isEdit ? `#${initialProject.project_id} · Änderungen sieht das ganze Team` : 'Ein Admin prüft deinen Vorschlag und gibt ihn frei.'}
                </p>

                <form className="mt-6 flex flex-col gap-5" onSubmit={handleSubmit}>
                    <label className="flex flex-col gap-2">
                        <span className="text-sm font-medium text-gray-300">Name *</span>
                        <input
                            autoFocus
                            maxLength={100}
                            value={name}
                            onChange={(e) => { setName(e.target.value); setError('') }}
                            placeholder="z. B. Mobile App"
                            className={inputClass}
                        />
                    </label>

                    <label className="flex flex-col gap-2">
                        <span className="text-sm font-medium text-gray-300">Beschreibung</span>
                        <textarea
                            rows={3}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Worum geht es in diesem Projekt?"
                            className={`${inputClass} resize-none`}
                        />
                    </label>

                    {error && (
                        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">{error}</p>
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
                            disabled={saving}
                            className="flex-1 rounded-xl bg-sky-500 py-3 text-sm font-semibold text-gray-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
                        >
                            {saving ? 'Wird gespeichert …' : isEdit ? 'Speichern' : 'Vorschlagen'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}

export default ProjectModal
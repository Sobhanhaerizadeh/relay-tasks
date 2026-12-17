import { useEffect, useState } from 'react'
import {
    activateProject,
    addMember,
    approveProject,
    createProject,
    deactivateProject,
    deleteProject,
    getMe,
    getMembers,
    getProjects,
    getUsers,
    rejectProject,
    removeMember,
    updateProject,
} from '../services/api'
import type { ApiProject, Me, Member, ProjectStatus, UserPublic } from '../services/api'
import { FolderIcon, PencilIcon, PlusIcon, TrashIcon, UsersIcon } from '../components/icons'
import ProjectModal from '../components/ProjectModal'
import MembersModal from '../components/MembersModal'
import { AvatarStack } from '../components/Avatar'

// Text und Farbe für jeden Status
const statusInfo: Record<ProjectStatus, { label: string; badge: string }> = {
    pending: { label: 'Wartet auf Freigabe', badge: 'bg-amber-400/10 text-amber-300 ring-amber-400/30' },
    approved: { label: 'Aktiv', badge: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30' },
    rejected: { label: 'Abgelehnt', badge: 'bg-rose-500/10 text-rose-300 ring-rose-500/30' },
    inactive: { label: 'Deaktiviert', badge: 'bg-gray-500/10 text-gray-300 ring-gray-500/30' },
}

function formatDate(date: string) {
    return new Date(date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

// Wer darf was? Gleiche Regeln wie im Backend (#39)
function permissions(project: ApiProject, me: Me | null) {
    const isAdmin = me?.is_admin ?? false
    const isOwner = me !== null && project.owner_id === me.user_id
    return {
        isOwner,
        canApprove: isAdmin && (project.status === 'pending' || project.status === 'rejected'),
        canReject: isAdmin && project.status === 'pending',
        canEdit: isAdmin || (isOwner && project.status === 'pending'),
        canDelete: isAdmin || (isOwner && (project.status === 'pending' || project.status === 'rejected')),
        canDeactivate: (isAdmin || isOwner) && project.status === 'approved',
        canActivate: (isAdmin || isOwner) && project.status === 'inactive',
        hasMembers: project.status === 'approved' || project.status === 'inactive',
        canAddMembers: (isAdmin || isOwner) && project.status === 'approved',
        canRemoveMembers: (isAdmin || isOwner) && (project.status === 'approved' || project.status === 'inactive'),
    }
}

const barButton =
    'whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-800 hover:text-white sm:px-3'

function Projects() {
    const [projects, setProjects] = useState<ApiProject[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [showModal, setShowModal] = useState(false)
    const [me, setMe] = useState<Me | null>(null)
    const [busyId, setBusyId] = useState<number | null>(null)
    const [editing, setEditing] = useState<ApiProject | null>(null)
    const [selected, setSelected] = useState<Set<number>>(new Set())
    const [members, setMembers] = useState<Record<number, Member[]>>({})
    const [users, setUsers] = useState<UserPublic[]>([])
    const [managingId, setManagingId] = useState<number | null>(null)

    // Beim Öffnen: alle Projekte laden
    useEffect(() => {
        getProjects()
            .then((list) => {
                setProjects(list)
                list.forEach(loadMembers)
            })
            .catch(() => setError('Projekte konnten nicht geladen werden.'))
            .finally(() => setLoading(false))

        getUsers()
            .then(setUsers)
            .catch(() => setUsers([]))
    }, [])

    // Only approved and inactive projects have a team worth showing
    function loadMembers(project: ApiProject) {
        if (project.status !== 'approved' && project.status !== 'inactive') return
        getMembers(project.project_id)
            .then((list) => setMembers((prev) => ({ ...prev, [project.project_id]: list })))
            .catch(() => {})
    }

    async function handleAddMember(projectId: number, userId: number) {
        const member = await addMember(projectId, userId)
        setMembers((prev) => ({ ...prev, [projectId]: [...(prev[projectId] ?? []), member] }))
    }

    async function handleRemoveMember(projectId: number, userId: number) {
        await removeMember(projectId, userId)
        setMembers((prev) => ({ ...prev, [projectId]: (prev[projectId] ?? []).filter((m) => m.user_id !== userId) }))
    }

    // Wer ist eingeloggt? (für die Buttons)
    useEffect(() => {
        getMe()
            .then(setMe)
            .catch(() => setMe(null))
    }, [])

    // Neues Projekt anlegen und vorne in die Liste setzen
    async function handleCreate(name: string, description: string | null) {
        const project = await createProject(name, description)
        setProjects((prev) => [project, ...prev])
    }

    // Geändertes Projekt speichern und in der Liste ersetzen
    async function handleUpdate(name: string, description: string | null) {
        if (!editing) return
        const updated = await updateProject(editing.project_id, { project_name: name, description })
        setProjects((prev) => prev.map((p) => (p.project_id === updated.project_id ? updated : p)))
    }

    // Projekt löschen, vorher nachfragen
    async function handleDelete(project: ApiProject) {
        const ok = confirm(
            `„${project.project_name}“ wirklich löschen?\n\nAufgaben in diesem Projekt bleiben erhalten, sie verlieren nur ihr Projekt.`
        )
        if (!ok) return
        setBusyId(project.project_id)
        setError('')
        try {
            await deleteProject(project.project_id)
            setProjects((prev) => prev.filter((p) => p.project_id !== project.project_id))
            setSelected((prev) => { const next = new Set(prev); next.delete(project.project_id); return next })
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Löschen hat nicht geklappt.')
        } finally {
            setBusyId(null)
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
        setSelected(new Set(deletableIds))
    }


    function clearSelection() {
        setSelected(new Set())
    }


    async function handleDeleteSelected() {
        const ids = [...selected]
        const ok = confirm(
            `${ids.length} ${ids.length === 1 ? 'Projekt' : 'Projekte'} wirklich löschen?\n\nAufgaben in diesen Projekten bleiben erhalten, sie verlieren nur ihr Projekt.`
        )
        if (!ok) return
        setError('')

        const results = await Promise.allSettled(ids.map((id) => deleteProject(id)))
        const deleted = ids.filter((_, i) => results[i].status === 'fulfilled')

        setProjects((prev) => prev.filter((p) => !deleted.includes(p.project_id)))
        clearSelection()
        if (deleted.length < ids.length) {
            setError(`${ids.length - deleted.length} Projekt(e) konnten nicht gelöscht werden.`)
        }
    }

    // Status ändern
    async function handleDecision(id: number, action: 'approve' | 'reject' | 'deactivate' | 'activate') {
        const run = { approve: approveProject, reject: rejectProject, deactivate: deactivateProject, activate: activateProject }[action]
        setBusyId(id)
        setError('')
        try {
            const updated = await run(id)
            setProjects((prev) => prev.map((p) => (p.project_id === id ? updated : p)))
            loadMembers(updated)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Das hat nicht geklappt.')
        } finally {
            setBusyId(null)
        }
    }

    const pendingCount = projects.filter((p) => p.status === 'pending').length
    const managing = projects.find((p) => p.project_id === managingId)
    const deletableIds = projects.filter((p) => permissions(p, me).canDelete).map((p) => p.project_id)

    return (
        <div className="mx-auto max-w-7xl">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-white">Projekte</h1>
                    <p className="mt-1 text-sm text-gray-400">
                        {projects.length} Projekte
                        {pendingCount > 0 && (
                            <span className="text-amber-300">
                                {' · '}{pendingCount} {pendingCount === 1 ? 'wartet' : 'warten'} auf Freigabe
                            </span>
                        )}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setShowModal(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-gray-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 active:scale-95"
                >
                    <PlusIcon className="h-4 w-4" />
                    Neues Projekt
                </button>
            </div>
            {error && (
                <p className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">
                    {error}
                </p>
            )}

            {loading ? (
                <p className="py-16 text-center text-sm text-gray-500">Projekte werden geladen …</p>
            ) : projects.length === 0 ? (
                <div className="flex flex-col items-center rounded-3xl border border-dashed border-white/10 px-6 py-20 text-center">
                    <FolderIcon className="mb-3 h-6 w-6 text-gray-500" />
                    <p className="text-sm text-gray-400">Noch keine Projekte. Schlag das erste vor!</p>
                </div>
            ) : (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {projects.map((project) => {
                        const status = statusInfo[project.status]
                        const can = permissions(project, me)
                        const isSelected = selected.has(project.project_id)
                        return (
                            <li
                                key={project.project_id}
                                // Karte anklicken → auswählen (außer auf Buttons und Häkchen)
                                onClick={(e) => {
                                    if (can.canDelete && !(e.target as HTMLElement).closest('button, input')) {
                                        toggleSelect(project.project_id)
                                    }
                                }}
                                className={`flex flex-col rounded-2xl border p-5 transition ${can.canDelete ? 'cursor-pointer select-none' : ''} ${isSelected
                                    ? 'border-sky-400/60 bg-sky-500/10 ring-1 ring-sky-400/30'
                                    : 'border-white/5 bg-gray-900/50'} ${project.status === 'inactive' ? 'opacity-70' : ''}`}
                            >
                                <div className="flex items-start gap-3">
                                    {can.canDelete && (
                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => toggleSelect(project.project_id)}
                                            aria-label={`Projekt #${project.project_id} auswählen`}
                                            className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-sky-500"
                                        />
                                    )}
                                    <h2 className="min-w-0 flex-1 break-words text-base font-semibold text-white">{project.project_name}</h2>
                                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${status.badge}`}>
                                        {status.label}
                                    </span>
                                </div>
                                
                                {project.description && (
                                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-gray-400">{project.description}</p>
                                )}

                                {can.hasMembers && (
                                    <div className="mt-4 flex items-center gap-3">
                                        <AvatarStack users={members[project.project_id] ?? []} max={5} />
                                        <span className="text-xs text-gray-500">
                                            {(members[project.project_id] ?? []).length} {(members[project.project_id] ?? []).length === 1 ? 'Mitglied' : 'Mitglieder'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setManagingId(project.project_id)}
                                            className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-gray-300 ring-1 ring-inset ring-white/10 transition hover:bg-white/5 hover:text-white"
                                        >
                                            <UsersIcon className="h-3.5 w-3.5" />
                                            {can.canAddMembers ? 'Verwalten' : 'Ansehen'}
                                        </button>
                                    </div>
                                )}

                                {(can.canApprove || can.canReject) && (
                                    <div className="mt-4 flex gap-2">
                                        {can.canApprove && (
                                            <button
                                                type="button"
                                                disabled={busyId === project.project_id}
                                                onClick={() => handleDecision(project.project_id, 'approve')}
                                                className="flex-1 rounded-lg bg-emerald-500/15 py-2 text-sm font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-500/30 transition hover:bg-emerald-500/25 disabled:opacity-50"
                                            >
                                                {project.status === 'rejected' ? 'Doch genehmigen' : 'Genehmigen'}
                                            </button>
                                        )}
                                        {can.canReject && (
                                            <button
                                                type="button"
                                                disabled={busyId === project.project_id}
                                                onClick={() => handleDecision(project.project_id, 'reject')}
                                                className="flex-1 rounded-lg py-2 text-sm font-semibold text-rose-300 ring-1 ring-inset ring-rose-500/30 transition hover:bg-rose-500/10 disabled:opacity-50"
                                            >
                                                Ablehnen
                                            </button>
                                        )}
                                    </div>
                                )}

                                {(can.canDeactivate || can.canActivate) && (
                                    <div className="mt-4">
                                        <button
                                            type="button"
                                            disabled={busyId === project.project_id}
                                            onClick={() => handleDecision(project.project_id, can.canActivate ? 'activate' : 'deactivate')}
                                            className={`w-full rounded-lg py-2 text-sm font-semibold ring-1 ring-inset transition disabled:opacity-50 ${can.canActivate
                                                ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30 hover:bg-emerald-500/25'
                                                : 'text-gray-400 ring-white/10 hover:bg-white/5 hover:text-white'}`}
                                        >
                                            {can.canActivate ? 'Wieder aktivieren' : 'Deaktivieren'}
                                        </button>
                                    </div>
                                )}

                                <div className="mt-auto flex items-center gap-1 pt-4 text-xs text-gray-500">
                                    <p className="min-w-0 flex-1">
                                        {can.isOwner ? 'Von dir vorgeschlagen am' : 'Vorgeschlagen am'} {formatDate(project.created_at)}
                                        <span className="font-mono text-gray-600"> · #{project.project_id}</span>
                                    </p>
                                    {can.canEdit && (
                                        <button
                                            type="button"
                                            onClick={() => setEditing(project)}
                                            aria-label="Projekt bearbeiten"
                                            title="Bearbeiten"
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition hover:bg-white/5 hover:text-white"
                                        >
                                            <PencilIcon className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                    {can.canDelete && (
                                        <button
                                            type="button"
                                            disabled={busyId === project.project_id}
                                            onClick={() => handleDelete(project)}
                                            aria-label="Projekt löschen"
                                            title="Löschen"
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50"
                                        >
                                            <TrashIcon className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>
                            </li>
                        )
                    })}
                </ul>
            )}

            {selected.size > 0 && (
                <>
                    {/* Platzhalter, damit die Leiste den Inhalt nicht verdeckt */}
                    <div className="h-24" aria-hidden="true" />

                    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 sm:bottom-6 sm:px-4 lg:pl-64">
                        <div className="flex w-full max-w-md items-center gap-1 rounded-2xl border border-gray-800 bg-gray-900/90 p-1.5 pl-3 shadow-2xl shadow-black/50 backdrop-blur sm:w-auto sm:max-w-none sm:p-2 sm:pl-4">
                            <span className="whitespace-nowrap text-sm font-semibold text-white">{selected.size} ausgewählt</span>
                            <span className="mx-2 hidden h-5 w-px bg-gray-800 sm:block" />

                            <div className="ml-auto flex items-center gap-1 sm:ml-0">
                                {selected.size < deletableIds.length && (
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
                                    className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-500 px-3 py-2 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition hover:bg-rose-400 active:scale-95 sm:gap-2 sm:px-4"
                                >
                                    <TrashIcon className="h-4 w-4" />
                                    Löschen
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}
            {showModal && <ProjectModal onClose={() => setShowModal(false)} onSave={handleCreate} />}
            {editing && (
                <ProjectModal initialProject={editing} onClose={() => setEditing(null)} onSave={handleUpdate} />
            )}
            {managing && (
                <MembersModal
                    project={managing}
                    members={members[managing.project_id] ?? []}
                    users={users}
                    meId={me?.user_id ?? null}
                    canAdd={permissions(managing, me).canAddMembers}
                    canRemove={permissions(managing, me).canRemoveMembers}
                    onAdd={(userId) => handleAddMember(managing.project_id, userId)}
                    onRemove={(userId) => handleRemoveMember(managing.project_id, userId)}
                    onClose={() => setManagingId(null)}
                />
            )}
        </div>
    )
}

export default Projects
import { getMe as realGetMe } from './api'
import type { ApiProject, Me, ProjectChanges } from './api'

// Platzhalter-Daten, bis die echte API aus #39 da ist
let projects: ApiProject[] = [
    {
        project_id: 1, project_name: 'Relay Website',
        description: 'Startseite, Login und Dashboard im neuen Design.',
        status: 'approved', owner_id: 1, approved_by: 1,
        approved_at: '2026-12-09T10:00:00', created_at: '2026-12-08T09:00:00'
    },
    {
        project_id: 2, project_name: 'Mobile App',
        description: 'Relay auch unterwegs auf dem Handy nutzen.',
        status: 'pending', owner_id: 2, approved_by: null,
        approved_at: null, created_at: '2026-12-10T14:30:00'
    },
    {
        project_id: 3, project_name: 'Hell- und Dunkelmodus',
        description: 'Umschalter zwischen hellem und dunklem Design.',
        status: 'rejected', owner_id: 1, approved_by: null,
        approved_at: null, created_at: '2026-12-10T16:00:00'
    },
    {
        project_id: 4, project_name: 'Team-Kalender',
        description: 'Fälligkeiten aller Aufgaben in einem Kalender.',
        status: 'pending', owner_id: 1, approved_by: null,
        approved_at: null, created_at: '2026-12-11T08:15:00'
    },
]
let nextId = 5


let me: Me | null = null

// kurz warten, wie bei einem echten Server
const wait = () => new Promise((resolve) => setTimeout(resolve, 300))

function find(id: number): ApiProject {
    const project = projects.find((p) => p.project_id === id)
    if (!project) throw new Error('Projekt nicht gefunden')
    return project
}

function save(updated: ApiProject): ApiProject {
    projects = projects.map((p) => (p.project_id === updated.project_id ? updated : p))
    return updated
}

// Echtes /me fragen; user_id kommt erst mit #39, bis dahin ist man Nutzer 1
export async function getMe(): Promise<Me> {
    const real = await realGetMe()
    me = { ...real, user_id: real.user_id ?? 1 }
    return me
}

export async function getProjects(): Promise<ApiProject[]> {
    await wait()
    return [...projects].sort((a, b) => b.project_id - a.project_id)
}

export async function createProject(project_name: string, description: string | null): Promise<ApiProject> {
    await wait()
    const isAdmin = me?.is_admin ?? false
    const project: ApiProject = {
        project_id: nextId++, project_name, description,
        status: isAdmin ? 'approved' : 'pending',
        owner_id: me?.user_id ?? 1,
        approved_by: isAdmin ? me!.user_id : null,
        approved_at: isAdmin ? new Date().toISOString() : null,
        created_at: new Date().toISOString()
    }
    projects = [...projects, project]
    return project
}

export async function approveProject(id: number): Promise<ApiProject> {
    await wait()
    const project = find(id)
    if (project.status !== 'pending' && project.status !== 'rejected') throw new Error('Nur wartende oder abgelehnte Projekte können genehmigt werden')
    return save({ ...project, status: 'approved', approved_by: me?.user_id ?? 1, approved_at: new Date().toISOString() })
}

export async function rejectProject(id: number): Promise<ApiProject> {
    await wait()
    const project = find(id)
    if (project.status !== 'pending') throw new Error('Über dieses Projekt wurde schon entschieden')
    return save({ ...project, status: 'rejected', approved_by: null, approved_at: null })
}

export async function updateProject(id: number, changes: ProjectChanges): Promise<ApiProject> {
    await wait()
    const project = find(id)
    const isOwner = project.owner_id === me?.user_id
    if (!me?.is_admin) {
        if (!isOwner) throw new Error('Du darfst dieses Projekt nicht bearbeiten')
        if (project.status !== 'pending') throw new Error('Das Projekt ist schon entschieden und kann nicht mehr bearbeitet werden')
    }
    return save({ ...project, ...changes })
}

export async function deleteProject(id: number): Promise<void> {
    await wait()
    const project = find(id)
    const isOwner = project.owner_id === me?.user_id
    if (!me?.is_admin && !(isOwner && (project.status === 'pending' || project.status === 'rejected'))) {
        throw new Error('Du darfst dieses Projekt nicht löschen')
    }
    projects = projects.filter((p) => p.project_id !== id)
}


// Deaktivieren (active = false) oder wieder aktivieren (active = true)
async function setActive(id: number, active: boolean): Promise<ApiProject> {
    await wait()
    const project = find(id)
    const isOwner = project.owner_id === me?.user_id
    if (!me?.is_admin && !isOwner) throw new Error('Nur Admin oder Owner dürfen das')
    if (active && project.status !== 'inactive') throw new Error('Das Projekt ist nicht deaktiviert')
    if (!active && project.status !== 'approved') throw new Error('Nur aktive Projekte können deaktiviert werden')
    return save({ ...project, status: active ? 'approved' : 'inactive' })
}

export const deactivateProject = (id: number) => setActive(id, false)
export const activateProject = (id: number) => setActive(id, true)
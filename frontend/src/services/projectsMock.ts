import type { ApiProject } from './api'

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
    status: 'rejected', owner_id: 3, approved_by: null,
    approved_at: null, created_at: '2026-12-10T16:00:00'
  },
]
let nextId = 4

// kurz warten, wie bei einem echten Server
const wait = () => new Promise((resolve) => setTimeout(resolve, 300))

export async function getProjects(): Promise<ApiProject[]> {
  await wait()
  return [...projects].sort((a, b) => b.project_id - a.project_id)
}

export async function createProject(project_name: string, description: string | null): Promise<ApiProject> {
  await wait()
  const project: ApiProject = {
    project_id: nextId++, project_name, description,
    status: 'pending', owner_id: 1, approved_by: null,
    approved_at: null, created_at: new Date().toISOString()
  }
  projects = [...projects, project]
  return project
}

async function decide(id: number, status: 'approved' | 'rejected'): Promise<ApiProject> {
  await wait()
  const project = projects.find((p) => p.project_id === id)
  if (!project) throw new Error('Projekt nicht gefunden')
  if (project.status !== 'pending') throw new Error('Über dieses Projekt wurde schon entschieden')

  const approved = status === 'approved'
  const updated: ApiProject = {
    ...project, status,
    approved_by: approved ? 1 : null,
    approved_at: approved ? new Date().toISOString() : null
  }
  projects = projects.map((p) => (p.project_id === id ? updated : p))
  return updated
}

export const approveProject = (id: number) => decide(id, 'approved')
export const rejectProject = (id: number) => decide(id, 'rejected')
const BASE_URL = 'http://localhost:8000'

export async function loginUser(email: string, password: string) {
  const response = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  })
  return response
}

export async function registerUser(email: string, password: string) {
  const response = await fetch(`${BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  })
  return response
}

export type TaskStatus = 'open' | 'in_progress' | 'done'

export type Stage = 'analysis' | 'implementation' | 'review' | 'approval'

export type StageOwners = Record<Stage, number>

export type UserPublic = {
  user_id: number
  username: string | null
  email: string
}

export function displayName(user: UserPublic) {
  return user.username || user.email.split('@')[0]
}

// So sieht eine Aufgabe aus, die das Backend schickt
export type ApiTask = {
  task_id: number
  title: string
  status: TaskStatus
  owner_id: number
  description: string | null
  priority: 'low' | 'medium' | 'high'
  due_date: string | null
  created_at: string
  project_id: number | null
  assignees: UserPublic[]
  // null for simple tasks, the current stage for relay tasks
  stage: Stage | null
  stage_since: string | null
  stage_owners: { stage: Stage; user: UserPublic }[]
}

// Das schickt das Frontend beim Erstellen
export type NewTask = {
  title: string
  description: string | null
  priority: 'low' | 'medium' | 'high'
  due_date: string | null
  project_id: number | null
  assignee_ids?: number[]
  stage_owners?: StageOwners
}

// Token aus dem localStorage mitschicken
function authHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('token')}`
  }
}

// Abgelaufenes oder ungültiges Token → raus und zum Login
function checkAuth(response: Response)
{
    if (response.status === 401)
    {
      localStorage.removeItem('token')
      window.location.href = ('/login')
      throw new Error('Sitzung abgelaufen. Bitte erneut einloggen.')
    }
}

// The backend explains assignment errors (404/422) in "detail"
async function errorDetail(response: Response) {
  const body = await response.json().catch(() => null)
  return typeof body?.detail === 'string' ? body.detail : `Fehler ${response.status}`
}

export type TaskFilter = {
  projectId: number | null
  onlyMine: boolean
}

export async function getTasks(filter: TaskFilter): Promise<ApiTask[]> {
  const params = new URLSearchParams()
  if (filter.projectId !== null) params.set('project_id', String(filter.projectId))
  if (filter.onlyMine) params.set('assigned_to', 'me')
  const response = await fetch(`${BASE_URL}/tasks/?${params}`, { headers: authHeaders() })
  checkAuth(response)
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

export async function createTask(task: NewTask): Promise<ApiTask> {
  const response = await fetch(`${BASE_URL}/tasks/`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(task)
  })
  checkAuth(response)
  if (!response.ok) throw new Error(await errorDetail(response))
  return response.json()
}


export type Me = {
  user_id: number
  email: string
  is_admin: boolean
}

export async function getMe(): Promise<Me> {
  const response = await fetch(`${BASE_URL}/me`, { headers: authHeaders() })
  checkAuth(response)
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

export type TaskChanges = Partial<NewTask> & { status?: TaskStatus }

export async function updateTask(id: number, changes: TaskChanges): Promise<ApiTask> {
  const response = await fetch(`${BASE_URL}/tasks/${id}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(changes)
  })
  checkAuth(response)
  if (!response.ok) throw new Error(await errorDetail(response))
  return response.json()
}

export async function deleteTask(id: number): Promise<void> {
  const response = await fetch(`${BASE_URL}/tasks/${id}`, {
    method: 'DELETE',
    headers: authHeaders()
  })
  checkAuth(response)
  if (response.status === 403) throw new Error('Nur Admins dürfen das')
  if (!response.ok) throw new Error(`Fehler ${response.status}`)

}

async function moveTask(id: number, action: 'handoff' | 'return', from_stage: Stage, note: string): Promise<ApiTask> {
  const response = await fetch(`${BASE_URL}/tasks/${id}/${action}`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ from_stage, note })
  })
  checkAuth(response)
  if (!response.ok) throw new Error(await errorDetail(response))
  return response.json()
}

export const handoffTask = (id: number, fromStage: Stage, note: string) => moveTask(id, 'handoff', fromStage, note)
export const returnTask = (id: number, fromStage: Stage, note: string) => moveTask(id, 'return', fromStage, note)

export type TaskEvent = {
  kind: 'start' | 'handoff' | 'return' | 'done'
  from_stage: Stage | null
  to_stage: Stage | null
  actor: UserPublic
  to_user: UserPublic | null
  note: string | null
  created_at: string
}

export async function getTaskHistory(id: number): Promise<TaskEvent[]> {
  const response = await fetch(`${BASE_URL}/tasks/${id}/history`, { headers: authHeaders() })
  checkAuth(response)
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

export type ProjectStatus = 'pending' | 'approved' | 'rejected' | 'inactive'

export type ApiProject = {
  project_id: number
  project_name: string
  description: string | null
  status: ProjectStatus
  owner_id: number
  approved_by: number | null
  approved_at: string | null
  created_at: string
}

export async function getProjects(): Promise<ApiProject[]> {
  const response = await fetch(`${BASE_URL}/projects`, { headers: authHeaders() })
  checkAuth(response)
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

export async function createProject(project_name: string, description: string | null): Promise<ApiProject> {
  const response = await fetch(`${BASE_URL}/projects`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ project_name, description })
  })
  checkAuth(response)
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

// Genehmigen oder ablehnen: nur Admins, sonst 403
async function decideProject(id: number, action: 'approve' | 'reject'): Promise<ApiProject> {
  const response = await fetch(`${BASE_URL}/projects/${id}/${action}`, {
    method: 'POST',
    headers: authHeaders()
  })
  checkAuth(response)
  if (response.status === 403) throw new Error('Nur Admins dürfen das')
  if (response.status === 409) throw new Error('Über dieses Projekt wurde schon entschieden')
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

export const approveProject = (id: number) => decideProject(id, 'approve')
export const rejectProject = (id: number) => decideProject(id, 'reject')

export type ProjectChanges = {
  project_name?: string
  description?: string | null
}

export async function updateProject(id: number, changes: ProjectChanges): Promise<ApiProject> {
  const response = await fetch(`${BASE_URL}/projects/${id}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(changes)
  })
  checkAuth(response)
  if (response.status === 403) throw new Error('Du darfst dieses Projekt nicht bearbeiten')
  if (response.status === 409) throw new Error('Das Projekt ist schon entschieden und kann nicht mehr bearbeitet werden')
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

export async function deleteProject(id: number): Promise<void> {
  const response = await fetch(`${BASE_URL}/projects/${id}`, {
    method: 'DELETE',
    headers: authHeaders()
  })
  checkAuth(response)
  if (response.status === 403) throw new Error('Du darfst dieses Projekt nicht löschen')
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
}


// Deaktivieren oder wieder aktivieren
async function toggleProject(id: number, action: 'deactivate' | 'activate'): Promise<ApiProject> {
  const response = await fetch(`${BASE_URL}/projects/${id}/${action}`, {
    method: 'POST',
    headers: authHeaders()
  })
  checkAuth(response)
  if (response.status === 403) throw new Error('Nur Admin oder Owner dürfen das')
  if (response.status === 409) {
    throw new Error(action === 'deactivate' ? 'Nur aktive Projekte können deaktiviert werden' : 'Das Projekt ist nicht deaktiviert')
  }
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

export const deactivateProject = (id: number) => toggleProject(id, 'deactivate')
export const activateProject = (id: number) => toggleProject(id, 'activate')

export type Member = UserPublic & {
  role: 'owner' | 'member'
  joined_at: string
}

export async function getMembers(projectId: number): Promise<Member[]> {
  const response = await fetch(`${BASE_URL}/projects/${projectId}/members`, { headers: authHeaders() })
  checkAuth(response)
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

export async function getUsers(): Promise<UserPublic[]> {
  const response = await fetch(`${BASE_URL}/users`, { headers: authHeaders() })
  checkAuth(response)
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
  return response.json()
}

export async function addMember(projectId: number, userId: number): Promise<Member> {
  const response = await fetch(`${BASE_URL}/projects/${projectId}/members`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ user_id: userId })
  })
  checkAuth(response)
  if (response.status === 403) throw new Error('Nur Owner und Admins dürfen Mitglieder ändern')
  if (!response.ok) throw new Error(await errorDetail(response))
  return response.json()
}

export async function removeMember(projectId: number, userId: number): Promise<void> {
  const response = await fetch(`${BASE_URL}/projects/${projectId}/members/${userId}`, {
    method: 'DELETE',
    headers: authHeaders()
  })
  checkAuth(response)
  if (response.status === 403) throw new Error('Nur Owner und Admins dürfen Mitglieder ändern')
  if (!response.ok) throw new Error(await errorDetail(response))
}

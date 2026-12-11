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
}

// Das schickt das Frontend beim Erstellen
export type NewTask = {
  title: string
  description: string | null
  priority: 'low' | 'medium' | 'high'
  due_date: string | null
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

export async function getTasks(): Promise<ApiTask[]> {
  const response = await fetch(`${BASE_URL}/tasks/`, { headers: authHeaders() })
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
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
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
  if (response.status === 403) throw new Error('Nur Admins dürfen das')
  if (!response.ok) throw new Error(`Fehler ${response.status}`)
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
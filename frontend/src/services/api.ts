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
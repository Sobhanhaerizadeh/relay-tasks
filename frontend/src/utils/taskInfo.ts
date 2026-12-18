import type { ApiTask, Stage } from '../services/api'

// A task that is handed from stage to stage
export type RelayTask = ApiTask & { stage: Stage }

export function isRelay(task: ApiTask): task is RelayTask {
    return task.stage !== null
}

export const stages: Stage[] = ['analysis', 'implementation', 'review', 'approval']

export const stageLabels: Record<Stage, string> = {
    analysis: 'Analyse',
    implementation: 'Umsetzung',
    review: 'Review',
    approval: 'Freigabe',
}

// Today as "2026-12-08", the same format as due_date
function todayString() {
    const d = new Date()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${d.getFullYear()}-${month}-${day}`
}

export function isOverdue(task: ApiTask) {
    return task.due_date !== null && task.due_date < todayString() && task.status !== 'done'
}

// "2026-12-24" → "24.12.2026"
export function formatDate(date: string) {
    return new Date(date + 'T00:00:00').toLocaleDateString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    })
}

// The backend sends UTC without a time zone. Without the "Z" the browser would read it as local time.
function parseUtc(timestamp: string) {
    return new Date(timestamp + 'Z')
}

export function formatDateTime(timestamp: string) {
    return parseUtc(timestamp).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
}

export function waitingTime(since: string): { label: string; color: string } {
    const hours = Math.floor((Date.now() - parseUtc(since).getTime()) / 3_600_000)
    const days = Math.floor(hours / 24)

    let label = 'gerade angekommen'
    if (days >= 1) label = `seit ${days} ${days === 1 ? 'Tag' : 'Tagen'} hier`
    else if (hours >= 1) label = `seit ${hours} Std. hier`

    if (days >= 7) return { label, color: 'font-medium text-rose-400' }
    if (days >= 3) return { label, color: 'font-medium text-amber-300' }
    return { label, color: 'text-gray-500' }
}

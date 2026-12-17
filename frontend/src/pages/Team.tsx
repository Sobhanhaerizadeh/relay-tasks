import { useEffect, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { UsersIcon } from '../components/icons'
import { displayName, getMe, getTasks, getUsers, type ApiTask, type UserPublic } from '../services/api'

function Team() {
    const [users, setUsers] = useState<UserPublic[]>([])
    const [tasks, setTasks] = useState<ApiTask[]>([])
    const [meId, setMeId] = useState<number | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        Promise.all([getUsers(), getTasks({ projectId: null, onlyMine: false })])
            .then(([userList, taskList]) => {
                setUsers(userList)
                setTasks(taskList)
            })
            .catch(() => setError('Team konnte nicht geladen werden.'))
            .finally(() => setLoading(false))

        getMe()
            .then((me) => setMeId(me.user_id))
            .catch(() => setMeId(null))
    }, [])

    // Open = assigned and not done yet
    function openTasksOf(userId: number) {
        return tasks.filter((t) => t.status !== 'done' && t.assignees.some((a) => a.user_id === userId))
    }

    return (
        <div className="mx-auto max-w-7xl">
            <div className="mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-white">Team</h1>
                <p className="mt-1 text-sm text-gray-400">
                    {users.length} {users.length === 1 ? 'Person' : 'Personen'}
                </p>
            </div>

            {error && (
                <p className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-300">
                    {error}
                </p>
            )}

            {loading ? (
                <p className="py-16 text-center text-sm text-gray-500">Team wird geladen …</p>
            ) : users.length === 0 ? (
                <div className="flex flex-col items-center rounded-3xl border border-dashed border-white/10 px-6 py-20 text-center">
                    <UsersIcon className="mb-3 h-6 w-6 text-gray-500" />
                    <p className="text-sm text-gray-400">Noch niemand im Team.</p>
                </div>
            ) : (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {users.map((user) => {
                        const open = openTasksOf(user.user_id)
                        const inProgress = open.filter((t) => t.status === 'in_progress').length
                        return (
                            <li key={user.user_id} className="flex items-center gap-4 rounded-2xl border border-white/5 bg-gray-900/50 p-5">
                                <Avatar user={user} size="lg" />
                                <div className="min-w-0 flex-1">
                                    <p className="flex items-center gap-2 font-semibold text-white">
                                        <span className="truncate">{displayName(user)}</span>
                                        {user.user_id === meId && (
                                            <span className="shrink-0 rounded-full bg-sky-500/10 px-2 py-0.5 text-xs font-semibold text-sky-300 ring-1 ring-inset ring-sky-500/30">
                                                Du
                                            </span>
                                        )}
                                    </p>
                                    <p className="truncate text-sm text-gray-500">{user.email}</p>
                                    {inProgress > 0 && <p className="mt-1 text-xs text-violet-300">{inProgress} in Arbeit</p>}
                                </div>
                                <div className="shrink-0 text-right">
                                    <p className={`text-3xl font-bold ${open.length > 0 ? 'text-white' : 'text-gray-600'}`}>{open.length}</p>
                                    <p className="text-xs text-gray-500">{open.length === 1 ? 'Aufgabe offen' : 'Aufgaben offen'}</p>
                                </div>
                            </li>
                        )
                    })}
                </ul>
            )}
        </div>
    )
}

export default Team

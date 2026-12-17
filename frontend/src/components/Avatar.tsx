import { displayName, type UserPublic } from '../services/api'

// Solid colors, because avatars overlap in a stack
const colors = [
    'bg-sky-900 text-sky-200',
    'bg-violet-900 text-violet-200',
    'bg-emerald-900 text-emerald-200',
    'bg-amber-900 text-amber-200',
    'bg-rose-900 text-rose-200',
    'bg-teal-900 text-teal-200',
]

function initials(name: string) {
    const parts = name.split(/[\s._-]+/).filter(Boolean)
    const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 1)
    return letters.toUpperCase()
}

export function Avatar({ user, className = '' }: { user: UserPublic; className?: string }) {
    const name = displayName(user)
    return (
        <span
            title={name}
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${colors[user.user_id % colors.length]} ${className}`}
        >
            {initials(name)}
        </span>
    )
}

export function AvatarStack({ users, max = 3 }: { users: UserPublic[]; max?: number }) {
    if (users.length === 0) return null
    const hidden = users.length - max
    return (
        <span className="flex -space-x-1.5">
            <span className="sr-only">Zuständig: {users.map(displayName).join(', ')}</span>
            {users.slice(0, max).map((user) => (
                <Avatar key={user.user_id} user={user} className="ring-2 ring-gray-900" />
            ))}
            {hidden > 0 && (
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gray-800 text-[10px] font-semibold text-gray-300 ring-2 ring-gray-900">
                    +{hidden}
                </span>
            )}
        </span>
    )
}

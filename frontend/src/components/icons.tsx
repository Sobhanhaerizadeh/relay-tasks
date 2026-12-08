import { useId } from 'react'

// Alle Icons an einer Stelle. Größe kommt über className (Standard: 16×16).

type IconProps = { className?: string }

function Svg({ className = 'h-4 w-4', children }: IconProps & { children: React.ReactNode }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {children}
        </svg>
    )
}

export function DashboardIcon(p: IconProps) {
    return <Svg {...p}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z" /></Svg>
}

export function ListIcon(p: IconProps) {
    return <Svg {...p}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></Svg>
}

export function FolderIcon(p: IconProps) {
    return <Svg {...p}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /></Svg>
}

export function UsersIcon(p: IconProps) {
    return (
        <Svg {...p}>
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
        </Svg>
    )
}

export function ChartIcon(p: IconProps) {
    return <Svg {...p}><path d="M3 3v18h18M8 17v-5M13 17V8M18 17v-9" /></Svg>
}

export function SettingsIcon(p: IconProps) {
    return (
        <Svg {...p}>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
        </Svg>
    )
}

export function PlusIcon(p: IconProps) {
    return <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>
}

export function PencilIcon(p: IconProps) {
    return <Svg {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></Svg>
}

export function TrashIcon(p: IconProps) {
    return <Svg {...p}><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></Svg>
}

export function CalendarIcon(p: IconProps) {
    return <Svg {...p}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></Svg>
}

export function LogoutIcon(p: IconProps) {
    return <Svg {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></Svg>
}

export function CheckIcon(p: IconProps) {
    return <Svg {...p}><path d="M20 6 9 17l-5-5" /></Svg>
}

export function ClockIcon(p: IconProps) {
    return <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>
}

export function CircleDotIcon(p: IconProps) {
    return <Svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" fill="currentColor" /></Svg>
}

export function AlertIcon(p: IconProps) {
    return <Svg {...p}><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01" /></Svg>
}

export function ArrowRightIcon(p: IconProps) {
    return <Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>
}

// Relay-Logo: ein "R" mit Bewegungsstreifen (Aufgaben, die weiterfließen)
// useId: jedes Logo braucht eine eigene Farbverlauf-ID, sonst verschwindet das zweite Logo,
// wenn das erste versteckt ist (Seitenleiste auf dem Handy)
export function RelayLogo({ className = 'h-8 w-8' }: IconProps) {
    const gradientId = useId()
    return (
        <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#38bdf8" />
                    <stop offset="1" stopColor="#8b5cf6" />
                </linearGradient>
            </defs>
            <path d="M2 11h6M0 16h7M2 21h5" stroke={`url(#${gradientId})`} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M11 27V5h9a6.5 6.5 0 0 1 0 13h-6l9 9" stroke={`url(#${gradientId})`} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    )
}

// Platzhalter für Seiten, die in Phase 7 gebaut werden (Aufgaben, Projekte, Team, Reports, Einstellungen)

type ComingSoonProps = {
    title: string
    description: string
    Icon: (props: { className?: string }) => React.ReactNode
}

function ComingSoon({ title, description, Icon }: ComingSoonProps) {
    return (
        <div className="mx-auto max-w-6xl">
            <h1 className="mb-8 text-3xl font-bold tracking-tight text-white">{title}</h1>

            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-white/[0.015] px-6 py-24 text-center">
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-300 ring-1 ring-inset ring-sky-500/20">
                    <Icon className="h-6 w-6" />
                </div>
                <span className="mb-3 rounded-full bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300 ring-1 ring-inset ring-violet-500/25">
                    Kommt in Phase 7
                </span>
                <p className="max-w-sm text-sm leading-relaxed text-gray-400">{description}</p>
            </div>
        </div>
    )
}

export default ComingSoon

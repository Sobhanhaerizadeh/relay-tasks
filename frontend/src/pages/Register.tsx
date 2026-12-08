import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthShell, { authButton, authError, authInput, authLabel } from '../components/AuthShell'
import { registerUser } from '../services/api'

function Register() {

    const [error, setError] = useState<string[]>([]);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [email, setEmail] = useState('');

    // Live-Hinweis beim Tippen. Wird direkt aus den Eingaben berechnet, dafür braucht es kein useEffect.
    const passwordsDiffer = confirmPassword.length > 0 && password.length > 0 && password !== confirmPassword

    async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();

        const newErrors = [];

        if (password.length === 0) newErrors.push('Passwort darf nicht leer sein! ');
        if (email.length === 0) newErrors.push('E-Mail darf nicht leer sein! ');
        if (password !== confirmPassword) newErrors.push('Passwörter stimmen nicht überein! ');

        if (newErrors.length > 0) {
            setError(newErrors);
            return
        }

        const response = await registerUser(email, password)
        if (response.ok) {
            window.location.href = '/login'
        } else {
            setError(['Registrierung fehlgeschlagen!'])
        }
    }

    // Fehler vom Absenden + Live-Hinweis, ohne denselben Satz doppelt zu zeigen
    const shownErrors = passwordsDiffer && !error.includes('Passwörter stimmen nicht überein! ')
        ? [...error, 'Passwörter stimmen nicht überein! ']
        : error

    return (
        <AuthShell title="Konto erstellen" subtitle="Leg ein Konto an und arbeite mit deinem Team.">
            <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
                <label className={authLabel}>
                    E-Mail
                    <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={authInput}
                        placeholder="name@beispiel.de"
                        autoComplete="email"
                    />
                </label>
                <label className={authLabel}>
                    Passwort
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => { setPassword(e.target.value); setError([]) }}
                        className={authInput}
                        placeholder="Passwort"
                        autoComplete="new-password"
                    />
                </label>
                <label className={authLabel}>
                    Passwort wiederholen
                    <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => { setConfirmPassword(e.target.value); setError([]) }}
                        className={authInput}
                        placeholder="Passwort bestätigen"
                        autoComplete="new-password"
                    />
                </label>

                {shownErrors.length > 0 && (
                    <div className={authError}>
                        {shownErrors.map((err, index) => (
                            <p key={index}>{err}</p>
                        ))}
                    </div>
                )}

                <button type="submit" className={authButton}>
                    Registrieren
                </button>

                <p className="text-center text-sm text-gray-400">
                    Schon ein Konto?{' '}
                    <Link to="/login" className="font-medium text-sky-400 hover:text-sky-300">
                        Login
                    </Link>
                </p>
            </form>
        </AuthShell>
    )
}

export default Register;

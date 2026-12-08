import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthShell, { authButton, authError, authInput, authLabel } from '../components/AuthShell'
import { loginUser } from '../services/api'

function Login() {

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string[]>([]);

    async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
        e.preventDefault();

        const newErrors: string[] = [];

        if (email.length === 0) newErrors.push('E-Mail darf nicht leer sein! ');
        if (password.length === 0) newErrors.push('Passwort darf nicht leer sein! ');

        if (newErrors.length > 0) {

            setError(newErrors);
            return;
        }

        const response = await loginUser(email, password);
        const data = await response.json();

        if (response.ok) {
            localStorage.setItem('token', data.access_token);
            window.location.href = '/dashboard';
        } else if (response.status === 429) {
            setError(['Zu viele Versuche. Bitte versuche es später erneut.']);
        } else {
            setError([typeof data.detail === 'string' ? data.detail : 'Login fehlgeschlagen']);
        }
    }

    return (
        <AuthShell title="Willkommen zurück" subtitle="Melde dich an, um deine Aufgaben zu sehen.">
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
                        onChange={(e) => setPassword(e.target.value)}
                        className={authInput}
                        placeholder="Passwort"
                        autoComplete="current-password"
                    />
                </label>

                {error.length > 0 && (
                    <div className={authError}>
                        {error.map((err, index) => (
                            <p key={index}>{err}</p>
                        ))}
                    </div>
                )}

                <button type="submit" className={authButton}>
                    Login
                </button>

                <p className="text-center text-sm text-gray-400">
                    Noch kein Konto?{' '}
                    <Link to="/register" className="font-medium text-sky-400 hover:text-sky-300">
                        Registrieren
                    </Link>
                </p>
            </form>
        </AuthShell>
    )
}

export default Login;

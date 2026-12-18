import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ProtectedRoute from './components/ProtectedRoute';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import Team from './pages/Team';
import AppLayout from './components/AppLayout';
import ComingSoon from './pages/ComingSoon';
import { ChartIcon, ListIcon, SettingsIcon } from './components/icons';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Alle Seiten nach dem Login: gemeinsamer Rahmen mit Seitenleiste */}
      <Route element={
        <ProtectedRoute>
          <AppLayout />
        </ProtectedRoute>
      }>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/aufgaben" element={<ComingSoon title="Aufgaben" badge="Kommt in Phase 8" Icon={ListIcon} description="Alle Aufgaben als Liste, mit Suche und Filtern." />} />
        <Route path="/projekte" element={<Projects />} />
        <Route path="/team" element={<Team />} />
        <Route path="/reports" element={<ComingSoon title="Reports" badge="Kommt später" Icon={ChartIcon} description="Wie lange Aufgaben in jeder Phase bleiben und wo es hakt." />} />
        <Route path="/einstellungen" element={<ComingSoon title="Einstellungen" badge="Kommt in Phase 8" Icon={SettingsIcon} description="Profil, Passwort und Rollen verwalten." />} />
      </Route>
    </Routes>
  );
}

export default App;

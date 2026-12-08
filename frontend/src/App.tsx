import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ProtectedRoute from './components/ProtectedRoute';
import Dashboard from './pages/Dashboard';
import AppLayout from './components/AppLayout';
import ComingSoon from './pages/ComingSoon';
import { ChartIcon, FolderIcon, ListIcon, SettingsIcon, UsersIcon } from './components/icons';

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
        <Route path="/aufgaben" element={<ComingSoon title="Aufgaben" Icon={ListIcon} description="Alle Aufgaben als Liste, mit Suche und Filtern." />} />
        <Route path="/projekte" element={<ComingSoon title="Projekte" Icon={FolderIcon} description="Aufgaben in Projekte ordnen und das Dashboard nach Projekt filtern." />} />
        <Route path="/team" element={<ComingSoon title="Team" Icon={UsersIcon} description="Wer ist im Team, wer arbeitet gerade woran, wer gibt an wen weiter." />} />
        <Route path="/reports" element={<ComingSoon title="Reports" Icon={ChartIcon} description="Wie lange Aufgaben in jeder Phase bleiben und wo es hakt." />} />
        <Route path="/einstellungen" element={<ComingSoon title="Einstellungen" Icon={SettingsIcon} description="Profil, Passwort und Rollen verwalten." />} />
      </Route>
    </Routes>
  );
}

export default App;

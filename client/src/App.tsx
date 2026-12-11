import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from './contexts/AuthContext';
import { api } from './services/api';
import { Spinner } from './components/UI';
import { AppShell } from './components/AppShell';
import { AdminShell } from './components/AdminShell';
import { HomePage, LoginPage, RegisterPage, VaultSetupPage, VaultUnlockPage } from './pages/PublicPages';
import { DashboardPage, PasswordsPage, NotesPage, DocumentsPage, GeneratorPage, SecurityPage, ActivityPage, SettingsPage } from './pages/UserPages';
import { AdminDashboardPage, AdminUsersPage, AdminSecurityPage, AdminAuditPage, AdminStoragePage, AdminSubscriptionsPage } from './pages/AdminPages';

function SignedInOnly() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner/>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }}/>;
  return <Outlet/>;
}

function VaultGate() {
  const { user, vaultKey } = useAuth();
  const [status, setStatus] = useState<'checking' | 'ready' | 'setup' | 'unlock'>('checking');
  useEffect(() => {
    let active = true;
    api<{ initialized: boolean }>('/vault/config').then((config) => {
      if (!active) return;
      if (!config.initialized) setStatus('setup');
      else if (!vaultKey) setStatus('unlock');
      else setStatus('ready');
    }).catch(() => { if (active) setStatus('unlock'); });
    return () => { active = false; };
  }, [vaultKey]);
  if (user?.role === 'admin') return <Navigate to="/admin" replace/>;
  if (status === 'checking') return <Spinner label="Checking your encrypted vault…"/>;
  if (status === 'setup') return <Navigate to="/setup" replace/>;
  if (status === 'unlock') return <Navigate to="/unlock" replace/>;
  return <Outlet/>;
}

function SetupGate() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner/>;
  if (!user) return <Navigate to="/login" replace/>;
  if (user.role === 'admin') return <Navigate to="/admin" replace/>;
  return <VaultSetupPage/>;
}

function UnlockGate() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner/>;
  if (!user) return <Navigate to="/login" replace/>;
  if (user.role === 'admin') return <Navigate to="/admin" replace/>;
  return <VaultUnlockPage/>;
}

function AdminGate() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner/>;
  if (!user) return <Navigate to="/login" replace/>;
  if (user.role !== 'admin') return <Navigate to="/app" replace/>;
  return <Outlet/>;
}

export default function App() {
  return <Routes>
    <Route path="/" element={<HomePage/>}/>
    <Route path="/login" element={<LoginPage/>}/>
    <Route path="/register" element={<RegisterPage/>}/>
    <Route element={<SignedInOnly/>}>
      <Route path="/setup" element={<SetupGate/>}/>
      <Route path="/unlock" element={<UnlockGate/>}/>
      <Route element={<VaultGate/>}>
        <Route path="/app" element={<AppShell/>}>
          <Route index element={<DashboardPage/>}/>
          <Route path="passwords" element={<PasswordsPage/>}/>
          <Route path="notes" element={<NotesPage/>}/>
          <Route path="documents" element={<DocumentsPage/>}/>
          <Route path="generator" element={<GeneratorPage/>}/>
          <Route path="security" element={<SecurityPage/>}/>
          <Route path="activity" element={<ActivityPage/>}/>
          <Route path="settings" element={<SettingsPage/>}/>
        </Route>
      </Route>
    </Route>
    <Route element={<AdminGate/>}>
      <Route path="/admin" element={<AdminShell/>}>
        <Route index element={<AdminDashboardPage/>}/>
        <Route path="users" element={<AdminUsersPage/>}/>
        <Route path="security" element={<AdminSecurityPage/>}/>
        <Route path="audit" element={<AdminAuditPage/>}/>
        <Route path="storage" element={<AdminStoragePage/>}/>
        <Route path="subscriptions" element={<AdminSubscriptionsPage/>}/>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>;
}

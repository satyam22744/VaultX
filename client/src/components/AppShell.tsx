import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Activity, BookText, ChevronLeft, ChevronRight, CircleHelp, FileLock2, Gauge, KeyRound, LayoutDashboard, LockKeyhole, LogOut, Menu, Settings, Shield, ShieldCheck, Sparkles, Users, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Brand } from './UI';

const links = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/passwords', label: 'Password vault', icon: KeyRound },
  { to: '/app/notes', label: 'Secure notes', icon: BookText },
  { to: '/app/documents', label: 'Documents', icon: FileLock2 },
  { to: '/app/generator', label: 'Password generator', icon: Sparkles },
  { to: '/app/security', label: 'Security center', icon: ShieldCheck },
  { to: '/app/activity', label: 'Login activity', icon: Activity },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export function AppShell() {
  const { user, logout, setVaultKey } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const signOut = async () => { await logout(); navigate('/'); };
  const lockVault = () => { setVaultKey(null); navigate('/unlock'); };
  const navContent = <>
    <div className="flex h-[76px] items-center justify-between px-5"><Brand small /><button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 lg:hidden"><X size={18} /></button></div>
    <div className="px-4 pb-3 pt-2"><div className="rounded-xl bg-blue-50 px-3 py-2.5"><div className="flex items-center gap-2 text-xs font-bold text-blue-700"><LockKeyhole size={14} /> PRIVATE VAULT</div><div className="mt-1 text-[11px] text-blue-600/80">Encrypted on this device</div></div></div>
    <nav className="flex-1 space-y-1 px-3 py-2">{links.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-slate-950 text-white shadow-lg shadow-slate-900/10' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'} ${collapsed ? 'justify-center' : ''}`} title={collapsed ? label : undefined}><Icon size={18} />{!collapsed && <span>{label}</span>}</NavLink>)}</nav>
    <div className="border-t border-slate-100 p-4"><div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">{user?.fullName?.slice(0, 1).toUpperCase()}</div>{!collapsed && <div className="min-w-0 flex-1"><div className="truncate text-xs font-bold text-slate-800">{user?.fullName}</div><div className="truncate text-[10px] text-slate-400">{user?.email}</div></div>}</div><div className={`mt-3 flex gap-2 ${collapsed ? 'flex-col' : ''}`}><button onClick={lockVault} className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100"><LockKeyhole size={14}/>{!collapsed && 'Lock vault'}</button><button onClick={signOut} className="flex items-center justify-center rounded-lg px-3 py-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Sign out"><LogOut size={15}/></button></div></div>
  </>;

  return <div className="min-h-screen bg-[#f5f7fb]">
    <aside className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-slate-200/80 bg-white transition-all lg:flex ${collapsed ? 'w-[84px]' : 'w-[264px]'}`}>{navContent}<button onClick={() => setCollapsed(!collapsed)} className="absolute -right-3 top-24 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm hover:text-slate-700">{collapsed ? <ChevronRight size={14}/> : <ChevronLeft size={14}/>}</button></aside>
    {mobileOpen && <div className="fixed inset-0 z-50 bg-slate-950/40 lg:hidden" onClick={() => setMobileOpen(false)}><aside className="flex h-full w-[290px] flex-col bg-white" onClick={(e) => e.stopPropagation()}>{navContent}</aside></div>}
    <div className={`min-h-screen transition-all ${collapsed ? 'lg:pl-[84px]' : 'lg:pl-[264px]'}`}>
      <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8"><div className="flex items-center gap-3"><button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><Menu size={20}/></button><div className="hidden items-center gap-2 text-xs font-medium text-slate-400 sm:flex"><Shield size={14} className="text-emerald-500"/> End-to-end encrypted workspace</div></div><div className="flex items-center gap-3"><span className="hidden rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 sm:inline-flex">● Vault unlocked</span><button onClick={() => navigate('/app/security')} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><CircleHelp size={18}/></button><div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 p-[1px]"><div className="flex h-full w-full items-center justify-center rounded-full bg-white text-xs font-bold text-blue-700">{user?.fullName?.slice(0, 1).toUpperCase()}</div></div></div></header>
      <main className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8"><Outlet/></main>
      <footer className="px-8 pb-7 text-center text-[11px] text-slate-400">VaultX keeps vault contents encrypted on your device. Metadata such as sign-in times and storage size may be processed by the service.</footer>
    </div>
  </div>;
}

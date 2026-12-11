import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Activity, Database, FileClock, LayoutDashboard, LogOut, Menu, ShieldCheck, Users, X, CreditCard } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Brand } from './UI';

const links = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User management', icon: Users },
  { to: '/admin/security', label: 'Security events', icon: ShieldCheck },
  { to: '/admin/audit', label: 'Admin audit log', icon: FileClock },
  { to: '/admin/storage', label: 'Storage analytics', icon: Database },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
];

export function AdminShell() {
  const { user, logout } = useAuth(); const navigate = useNavigate(); const [open, setOpen] = useState(false);
  const signOut = async () => { await logout(); navigate('/'); };
  const sidebar = <><div className="flex h-[76px] items-center justify-between px-5"><Brand small/><button onClick={() => setOpen(false)} className="lg:hidden"><X size={18}/></button></div><div className="mx-4 mb-4 rounded-xl border border-amber-100 bg-amber-50 px-3 py-3"><div className="text-[10px] font-extrabold tracking-[.16em] text-amber-700">ADMIN CONSOLE</div><div className="mt-1 text-xs leading-5 text-amber-800">Operational access only. Private vault data is not available here.</div></div><nav className="flex-1 space-y-1 px-3">{links.map(({to,label,icon:Icon,end})=><NavLink key={to} to={to} end={end} onClick={()=>setOpen(false)} className={({isActive})=>`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${isActive?'bg-slate-950 text-white':'text-slate-500 hover:bg-slate-100'}`}><Icon size={18}/>{label}</NavLink>)}</nav><div className="border-t border-slate-100 p-4"><div className="truncate text-xs font-bold text-slate-800">{user?.fullName}</div><div className="truncate text-[10px] text-slate-400">{user?.email}</div><button onClick={signOut} className="mt-3 flex w-full items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50"><LogOut size={14}/> Sign out</button></div></>;
  return <div className="min-h-screen bg-[#f5f7fb]"><aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-slate-200 bg-white lg:flex">{sidebar}</aside>{open&&<div className="fixed inset-0 z-50 bg-slate-950/40 lg:hidden" onClick={()=>setOpen(false)}><aside className="flex h-full w-[290px] flex-col bg-white" onClick={e=>e.stopPropagation()}>{sidebar}</aside></div>}<div className="lg:pl-[264px]"><header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-slate-200 bg-white/90 px-5 backdrop-blur sm:px-8"><button onClick={()=>setOpen(true)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"><Menu size={20}/></button><div className="flex items-center gap-2 text-xs font-semibold text-slate-400"><Activity size={15} className="text-emerald-500"/> Platform operations</div><span className="rounded-full border border-amber-100 bg-amber-50 px-3 py-1.5 text-[10px] font-extrabold text-amber-700">ADMIN ACCESS</span></header><main className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8"><Outlet/></main><footer className="px-8 pb-7 text-center text-[11px] text-slate-400">VaultX administration · Private vault contents are intentionally excluded from this console.</footer></div></div>;
}

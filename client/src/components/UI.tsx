import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';

export function Brand({ small = false }: { small?: boolean }) {
  return <div className="flex items-center gap-2.5">
    <div className={`flex items-center justify-center rounded-xl bg-slate-950 text-blue-300 ${small ? 'h-8 w-8' : 'h-10 w-10'}`}><ShieldCheck size={small ? 18 : 21} /></div>
    <div className="leading-none"><div className={`font-extrabold tracking-tight text-slate-950 ${small ? 'text-lg' : 'text-xl'}`}>Vault<span className="text-blue-600">X</span></div>{!small && <div className="mt-1 text-[9px] font-bold uppercase tracking-[.2em] text-slate-400">Private by design</div>}</div>
  </div>;
}

export function Button({ children, loading, variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; variant?: 'primary' | 'secondary' | 'danger' }) {
  const base = variant === 'primary' ? 'btn-primary' : variant === 'danger' ? 'btn-danger' : 'btn-secondary';
  return <button {...props} className={`${base} ${className}`} disabled={props.disabled || loading}>
    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{children}
  </button>;
}

export function TextInput({ label, hint, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; error?: string }) {
  return <label className="block space-y-1.5">
    {label && <span className="text-sm font-semibold text-slate-700">{label}</span>}
    <input {...props} className={`input-field ${props.className ?? ''}`} />
    {error ? <span className="block text-xs text-rose-600">{error}</span> : hint ? <span className="block text-xs text-slate-400">{hint}</span> : null}
  </label>;
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div>{eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}<h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>{description && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>}</div>
    {action && <div className="shrink-0">{action}</div>}
  </div>;
}

export function StatCard({ label, value, note, icon, tone = 'blue' }: { label: string; value: string | number; note: string; icon: ReactNode; tone?: 'blue' | 'green' | 'amber' | 'violet' }) {
  const tones = { blue: 'bg-blue-50 text-blue-600', green: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600', violet: 'bg-violet-50 text-violet-600' };
  return <div className="card p-5"><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-500">{label}</p><div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950">{value}</div><p className="mt-1 text-xs text-slate-400">{note}</p></div><div className={`rounded-xl p-3 ${tones[tone]}`}>{icon}</div></div></div>;
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white/70 px-6 py-12 text-center"><div className="mb-4 rounded-2xl bg-slate-100 p-4 text-slate-500">{icon}</div><h3 className="font-bold text-slate-800">{title}</h3><p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">{description}</p>{action && <div className="mt-5">{action}</div>}</div>;
}

export function Modal({ title, children, onClose, width = 'max-w-lg' }: { title: string; children: ReactNode; onClose: () => void; width?: string }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={`my-auto w-full ${width} rounded-3xl border border-white/70 bg-white p-6 shadow-2xl`}><div className="mb-5 flex items-center justify-between"><h2 className="font-display text-lg font-extrabold text-slate-950">{title}</h2><button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">✕</button></div>{children}</div>
  </div>;
}

export function Spinner({ label = 'Loading your secure workspace…' }: { label?: string }) {
  return <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-sm text-slate-500"><Loader2 className="h-6 w-6 animate-spin text-blue-600" />{label}</div>;
}

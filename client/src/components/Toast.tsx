import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

type ToastItem = { id: number; message: string; type: 'success' | 'error' | 'info' };
type ToastContextValue = { toast: (message: string, type?: ToastItem['type']) => void };
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const toast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current, { id, message, type }]);
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 4200);
  }, []);
  return <ToastContext.Provider value={{ toast }}>
    {children}
    <div className="fixed bottom-5 right-5 z-[100] flex w-[min(92vw,380px)] flex-col gap-2">
      {items.map((item) => {
        const Icon = item.type === 'success' ? CheckCircle2 : item.type === 'error' ? XCircle : Info;
        return <div key={item.id} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
          <Icon className={item.type === 'error' ? 'mt-0.5 h-5 w-5 text-rose-500' : 'mt-0.5 h-5 w-5 text-emerald-500'} />
          <p className="flex-1 text-sm text-slate-700">{item.message}</p>
          <button onClick={() => setItems((current) => current.filter((toast) => toast.id !== item.id))} className="text-slate-400 hover:text-slate-700"><X size={16} /></button>
        </div>;
      })}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context.toast;
}

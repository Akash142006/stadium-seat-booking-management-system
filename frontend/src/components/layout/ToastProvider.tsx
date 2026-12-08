'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const timerRef = useRef<number | null>(null);
  const pausedRef = useRef(false);

  const startTimer = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (!pausedRef.current) {
        onDismiss(toast.id);
      }
    }, 5200);
  }, [onDismiss, toast.id]);

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [startTimer]);

  const Icon =
    toast.variant === 'success'
      ? CheckCircle2
      : toast.variant === 'error'
        ? AlertCircle
        : Info;

  const accentClass =
    toast.variant === 'success'
      ? 'text-[#c4ff0e]'
      : toast.variant === 'error'
        ? 'text-[#f43f5e]'
        : 'text-[#38bdf8]';

  return (
    <div
      className="sx-toast-item flex items-start gap-3"
      onFocus={() => {
        pausedRef.current = true;
        if (timerRef.current) window.clearTimeout(timerRef.current);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          pausedRef.current = false;
          startTimer();
        }
      }}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${accentClass}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#f4f7fb]">{toast.title}</p>
        {toast.description && (
          <p className="mt-0.5 text-xs text-[#9aa7b8]">{toast.description}</p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label={`Close notification: ${toast.title}`}
        className="rounded-md p-1 text-[#9aa7b8] hover:bg-white/10 hover:text-white"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [liveMessage, setLiveMessage] = useState('');
  const regionRef = useRef<HTMLDivElement | null>(null);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setLiveMessage(
      toast.description ? `${toast.title}. ${toast.description}` : toast.title
    );
  }, []);

  useEffect(() => {
    const el = regionRef.current;
    if (!el || typeof el.showPopover !== 'function') return;
    try {
      if (toasts.length > 0 && !el.matches(':popover-open')) {
        el.showPopover();
      } else if (toasts.length === 0 && el.matches(':popover-open')) {
        el.hidePopover();
      }
    } catch {
      // Ignore popover state races
    }
  }, [toasts.length]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="visually-hidden" aria-live="polite" role="status">
        {liveMessage}
      </div>
      <div
        ref={regionRef}
        {...({ popover: 'manual' } as Record<string, string>)}
        role="region"
        aria-label="Notifications"
        className="sx-toast-region no-print"
      >
        {toasts.map((t) => (
          <ToastCard key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}

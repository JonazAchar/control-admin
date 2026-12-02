'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AppState } from './types';
import { ensureMonth, initialState, importAny } from './logic';

const KEY = 'control-admin:state:v1';
const PRIV_KEY = 'control-admin:privacy';

interface StoreCtx {
  state: AppState;
  ready: boolean;
  update: (fn: (draft: AppState) => void) => void;
  replace: (s: AppState) => void;
  savedAt: Date | null;
  hidden: boolean;
  toggleHidden: () => void;
  confirm: (msg: string, okLabel?: string) => Promise<boolean>;
  notify: (msg: string) => void;
}

const Ctx = createContext<StoreCtx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [ready, setReady] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [hidden, setHidden] = useState(false);
  const [dialog, setDialog] = useState<{ msg: string; ok: string; resolve: (v: boolean) => void } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const saveTO = useRef<ReturnType<typeof setTimeout> | null>(null);

  // cargar
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = importAny(JSON.parse(raw));
        ensureMonth(s, s.currentMonthId);
        setState(s);
        setSavedAt(new Date(s.updatedAt));
      }
      setHidden(localStorage.getItem(PRIV_KEY) === '1');
    } catch {
      /* sin datos guardados: arranca vacío */
    }
    setReady(true);
  }, []);

  const persist = useCallback((s: AppState) => {
    if (saveTO.current) clearTimeout(saveTO.current);
    saveTO.current = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(s));
        setSavedAt(new Date());
      } catch {
        /* almacenamiento lleno o bloqueado */
      }
    }, 300);
  }, []);

  const update = useCallback(
    (fn: (d: AppState) => void) => {
      setState((prev) => {
        const draft = structuredClone(prev);
        fn(draft);
        draft.updatedAt = new Date().toISOString();
        persist(draft);
        return draft;
      });
    },
    [persist]
  );

  const replace = useCallback(
    (s: AppState) => {
      ensureMonth(s, s.currentMonthId);
      setState(s);
      persist(s);
    },
    [persist]
  );

  const toggleHidden = useCallback(() => {
    setHidden((h) => {
      try { localStorage.setItem(PRIV_KEY, h ? '0' : '1'); } catch { /* ignore */ }
      return !h;
    });
  }, []);

  const confirm = useCallback((msg: string, ok = 'Eliminar') => new Promise<boolean>((resolve) => setDialog({ msg, ok, resolve })), []);
  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }, []);

  const close = (v: boolean) => {
    dialog?.resolve(v);
    setDialog(null);
  };

  return (
    <Ctx.Provider value={{ state, ready, update, replace, savedAt, hidden, toggleHidden, confirm, notify }}>
      {children}
      {dialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => close(false)}>
          <div className="w-full max-w-sm rounded-2xl border border-line bg-card p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-[15px] text-ink">{dialog.msg}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => close(false)}>Cancelar</button>
              <button className="btn-danger" autoFocus onClick={() => close(true)}>{dialog.ok}</button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-line bg-card px-4 py-3 text-sm text-ink shadow-2xl">{toast}</div>
      )}
    </Ctx.Provider>
  );
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore fuera de StoreProvider');
  return c;
}

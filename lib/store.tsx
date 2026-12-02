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

  const cloud = useRef(false); // true cuando la base de datos (Supabase) está conectada
  const pending = useRef(false);

  const pushCloud = useCallback(async (s: AppState) => {
    if (!cloud.current) return true;
    try {
      const r = await fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) });
      return r.ok;
    } catch {
      return false;
    }
  }, []);

  const loadCloud = useCallback(async (): Promise<AppState | null | undefined> => {
    try {
      const r = await fetch('/api/state', { cache: 'no-store' });
      if (r.status === 503) return undefined; // sin base de datos configurada
      if (!r.ok) return undefined;
      cloud.current = true;
      const j = await r.json();
      return j.data ? importAny(j.data) : null;
    } catch {
      return undefined;
    }
  }, []);

  // cargar: primero la base de datos; si está vacía, sube lo que haya en este aparato
  useEffect(() => {
    (async () => {
      let local: AppState | null = null;
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) local = importAny(JSON.parse(raw));
        setHidden(localStorage.getItem(PRIV_KEY) === '1');
      } catch { /* sin datos locales */ }
      const remote = await loadCloud();
      const s = remote || local;
      if (remote === null && local) await pushCloud(local);
      if (s) {
        ensureMonth(s, s.currentMonthId);
        setState(s);
        setSavedAt(new Date(s.updatedAt));
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
      }
      setReady(true);
    })();
  }, [loadCloud, pushCloud]);

  // al regresar a la pestaña o abrir la app en otro aparato, trae lo más nuevo
  useEffect(() => {
    const onFocus = async () => {
      if (!cloud.current || pending.current || document.visibilityState !== 'visible') return;
      const remote = await loadCloud();
      if (remote && !pending.current) {
        setState((prev) => (remote.updatedAt > prev.updatedAt ? (ensureMonth(remote, remote.currentMonthId), remote) : prev));
      }
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => { document.removeEventListener('visibilitychange', onFocus); window.removeEventListener('focus', onFocus); };
  }, [loadCloud]);

  const persist = useCallback((s: AppState) => {
    pending.current = true;
    if (saveTO.current) clearTimeout(saveTO.current);
    saveTO.current = setTimeout(async () => {
      try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* almacenamiento lleno o bloqueado */ }
      const ok = await pushCloud(s);
      pending.current = false;
      if (ok) setSavedAt(new Date());
      else { setToast('No se pudo guardar en la nube; quedó guardado en este aparato.'); setTimeout(() => setToast(null), 4000); }
    }, 400);
  }, [pushCloud]);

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

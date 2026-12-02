'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, DollarSign, Download, Eye, EyeOff, Upload } from 'lucide-react';
import { useStore } from '@/lib/store';
import { ensureMonth, importAny, monthLabel, nextMonthId, prevMonthId, recomputePositions } from '@/lib/logic';

function ago(d: Date | null) {
  if (!d) return 'Sin cambios';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return `Guardado hace ${s} seg`;
  const m = Math.round(s / 60);
  if (m < 60) return `Guardado hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `Guardado hace ${h} h`;
  return `Guardado el ${d.toLocaleDateString('es-MX')}`;
}

export const TABS = ['Resumen', 'Ingresos', 'Gastos', 'Maaser', 'Inversiones'] as const;
export type TabName = (typeof TABS)[number];

export function Header({ tab, setTab }: { tab: TabName; setTab: (t: TabName) => void }) {
  const { state, update, replace, savedAt, hidden, toggleHidden, notify, confirm } = useStore();
  const [, tick] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, []);

  const goMonth = (id: string) =>
    update((d) => {
      ensureMonth(d, id);
      d.currentMonthId = id;
      recomputePositions(d);
    });

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `control-admin-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const parsed = importAny(JSON.parse(await f.text()));
      const ok = await confirm(`Esto reemplaza todos tus datos actuales con el respaldo (${Object.keys(parsed.months).length} meses). ¿Continuar?`, 'Reemplazar');
      if (!ok) return;
      replace(parsed);
      notify('Respaldo importado');
    } catch (e) {
      notify('No pude leer ese archivo: ' + (e as Error).message);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <header className="mb-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-pos/80 text-pos">
            <DollarSign size={22} strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Control administrativo</h1>
            <p className="text-sm text-soft">Ingresos, gastos, maaser e inversiones</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button className="icon-btn" title="Descargar respaldo" onClick={exportJson}><Download size={17} /></button>
          <button className="icon-btn" title="Importar respaldo" onClick={() => fileRef.current?.click()}><Upload size={17} /></button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
          <span className="mx-1 h-5 w-px bg-line" />
          <button className="icon-btn" title={hidden ? 'Mostrar cantidades' : 'Ocultar cantidades'} onClick={toggleHidden}>{hidden ? <EyeOff size={17} /> : <Eye size={17} />}</button>
          <span className="ml-2 hidden items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-xs text-soft sm:inline-flex">
            <Clock size={13} /> {ago(savedAt)}
          </span>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <nav className="scroll-thin flex max-w-full overflow-x-auto rounded-xl border border-line bg-card p-1">
          {TABS.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition ${tab === t ? 'bg-card2 text-ink shadow-[inset_0_0_0_1px_#2c2c31]' : 'text-soft hover:text-ink'}`}>
              {t}
            </button>
          ))}
        </nav>
        <div className="flex items-center rounded-xl border border-line bg-card p-1">
          <button className="icon-btn h-8 w-8" title="Mes anterior" onClick={() => goMonth(prevMonthId(state.currentMonthId))}><ChevronLeft size={16} /></button>
          <span className="min-w-[132px] px-2 text-center text-sm font-medium">{monthLabel(state.currentMonthId)}</span>
          <button className="icon-btn h-8 w-8" title="Mes siguiente" onClick={() => goMonth(nextMonthId(state.currentMonthId))}><ChevronRight size={16} /></button>
        </div>
      </div>
    </header>
  );
}

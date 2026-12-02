'use client';
import { useEffect, useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useStore } from '@/lib/store';

export const fmt = (v: number, dec = 0) => '$' + (Number(v) || 0).toLocaleString('es-MX', { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const fmtCompact = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(0) + 'k';
  return '$' + v.toFixed(0);
};
export const fmtQty = (v: number) => (Number(v) || 0).toLocaleString('es-MX', { maximumFractionDigits: 8 });

/** Muestra dinero, o $ •••• en modo privado. */
export function Money({ v, dec = 0, sign = false, className = '' }: { v: number; dec?: number; sign?: boolean; className?: string }) {
  const { hidden } = useStore();
  if (hidden) return <span className={`tnum ${className}`}>$ ••••</span>;
  const s = sign && v > 0 ? '+' : sign && v < 0 ? '−' : '';
  return <span className={`tnum ${className}`}>{s}{fmt(sign ? Math.abs(v) : v, dec)}</span>;
}

export function useMasked() {
  const { hidden } = useStore();
  return (v: number, f: (x: number) => string = (x) => fmt(x)) => (hidden ? '••••' : f(v));
}

export function Pct({ v, className = '' }: { v: number | null; className?: string }) {
  if (v === null || !isFinite(v)) return <span className="text-faint">—</span>;
  const c = v > 0 ? 'text-pos bg-pos/10' : v < 0 ? 'text-neg bg-neg/10' : 'text-soft bg-card2';
  return <span className={`tnum inline-block rounded-md px-1.5 py-0.5 text-xs font-medium ${c} ${className}`}>{v > 0 ? '+' : ''}{v.toFixed(1)}%</span>;
}

const TONES = {
  green: 'bg-pos/10 text-pos',
  violet: 'bg-violet/12 text-violet',
  blue: 'bg-blue/10 text-blue',
  red: 'bg-neg/10 text-neg',
  orange: 'bg-orange/10 text-orange',
  cyan: 'bg-cyan/10 text-cyan',
} as const;
export type Tone = keyof typeof TONES;
export const TONE_TEXT: Record<Tone, string> = { green: 'text-pos', violet: 'text-violet', blue: 'text-blue', red: 'text-neg', orange: 'text-orange', cyan: 'text-cyan' };

export function IconBadge({ icon: Icon, tone }: { icon: LucideIcon; tone: Tone }) {
  return (
    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES[tone]}`}>
      <Icon size={18} strokeWidth={2} />
    </div>
  );
}

export function Kpi({ icon, tone, label, value, sub, children }: { icon: LucideIcon; tone: Tone; label: string; value: number; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="card flex flex-col">
      <IconBadge icon={icon} tone={tone} />
      <div className="label mt-5">{label}</div>
      <div className={`mt-1.5 text-2xl font-semibold tracking-tight ${tone === 'red' ? 'text-neg' : 'text-ink'}`}><Money v={value} /></div>
      {sub && <div className="mt-1 text-xs text-soft">{sub}</div>}
      {children && <div className="mt-4 border-t border-line pt-4">{children}</div>}
    </div>
  );
}

export function SubStat({ label, value, tone }: { label: string; value: number; tone: Tone }) {
  return (
    <div>
      <div className="text-[10px] font-medium tracking-wide text-soft uppercase">{label}</div>
      <div className={`mt-0.5 text-sm font-medium ${TONE_TEXT[tone]}`}><Money v={value} /></div>
    </div>
  );
}

export function CardHead({ title, sub, icon, tone = 'violet', right }: { title: string; sub?: ReactNode; icon?: LucideIcon; tone?: Tone; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="flex items-start gap-3">
        {icon && <IconBadge icon={icon} tone={tone} />}
        <div>
          <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
          {sub && <p className="mt-0.5 text-xs text-soft">{sub}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

/** Celda editable: guarda al salir del campo o con Enter, así nunca pierde el foco mientras escribes. */
export function EditCell({ value, onCommit, money = false, placeholder, className = '', type = 'text', list }: { value: string | number; onCommit: (v: string) => void; money?: boolean; placeholder?: string; className?: string; type?: string; list?: string }) {
  const { hidden } = useStore();
  const display = (v: string | number) => (money ? (v === '' || v === null || v === undefined ? '' : fmt(Number(v), 2)) : String(v ?? ''));
  const [val, setVal] = useState(display(value));
  const [focus, setFocus] = useState(false);
  useEffect(() => { if (!focus) setVal(display(value)); }, [value, focus]); // eslint-disable-line react-hooks/exhaustive-deps
  if (money && hidden && !focus) return <button className={`cell-input text-left tnum ${className}`} onClick={() => setFocus(true)}>$ ••••</button>;
  return (
    <input
      className={`cell-input ${money ? 'tnum' : ''} ${className}`}
      value={val}
      type={type}
      list={list}
      inputMode={money ? 'decimal' : undefined}
      placeholder={placeholder}
      autoFocus={money && hidden && focus}
      onFocus={(e) => { setFocus(true); if (money) { setVal(value === '' ? '' : String(value)); setTimeout(() => e.target.select(), 0); } }}
      onChange={(e) => setVal(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
      onBlur={() => {
        setFocus(false);
        const out = money ? val.replace(/[^0-9.\-]/g, '') : val;
        if (out !== String(value ?? '')) onCommit(out);
        else setVal(display(value));
      }}
    />
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-soft">{children}</div>;
}

export function ChartTip({ active, payload, label, hidden }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; hidden: boolean }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-card2 px-3 py-2 text-xs shadow-xl">
      <div className="mb-1 font-medium text-ink capitalize">{label}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-soft">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="tnum text-ink">{hidden ? '$ ••••' : fmt(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

export const CHART = {
  grid: '#232327',
  axis: '#5c5c63',
  green: '#4ade80',
  violet: '#8b7cf6',
  blue: '#60a5fa',
  cyan: '#38bdf8',
  amber: '#fbbf24',
  red: '#f87171',
  orange: '#fb923c',
  palette: ['#f87171', '#8b7cf6', '#38bdf8', '#fb923c', '#4ade80', '#a78bfa', '#a3e635', '#fbbf24', '#f472b6', '#2dd4bf', '#e879f9', '#94a3b8'],
};

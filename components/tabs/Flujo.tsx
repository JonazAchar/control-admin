'use client';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, CalendarDays, DollarSign, Plus, Receipt, Trash2, TrendingUp, Tags } from 'lucide-react';
import { useStore } from '@/lib/store';
import { monthLabel, n, uid, MAASER_PERCENT } from '@/lib/logic';
import type { Row } from '@/lib/types';
import { CardHead, CHART, ChartTip, Empty, EditCell, Kpi, Money, fmtCompact } from '../ui';
import { useSeries } from './Resumen';

type Kind = 'ingresos' | 'gastos';
const CONCEPTOS = ['Salario', 'Comisión', 'Bonos de participación', 'Rentas', 'Efectivo', 'Regalo'];

export function Flujo({ kind }: { kind: Kind }) {
  const { state, update, confirm, hidden } = useStore();
  const series = useSeries();
  const isIng = kind === 'ingresos';
  const color = isIng ? CHART.green : CHART.amber;
  const key = isIng ? 'ingresos' : 'gastos';
  const rows = state.months[state.currentMonthId]?.[kind] || [];
  const totalMes = rows.reduce((s, r) => s + n(r.cantidad), 0);

  const withData = series.filter((s) => s[key] > 0);
  const total = withData.reduce((s, r) => s + r[key], 0);
  const avg = withData.length ? total / withData.length : 0;
  const best = withData.reduce<(typeof series)[number] | null>((b, r) => (!b || r[key] > b[key] ? r : b), null);

  // desglose por categoría (ingresos) o forma de pago (gastos), en todos los meses
  const cats: Record<string, number> = {};
  Object.values(state.months).forEach((m) =>
    (m[kind] || []).forEach((r) => {
      const c = ((isIng ? r.articulo : r.pago) || 'Sin categoría').trim() || 'Sin categoría';
      const k = c.charAt(0).toUpperCase() + c.slice(1).toLowerCase();
      cats[k] = (cats[k] || 0) + n(r.cantidad);
    })
  );
  const catList = Object.entries(cats).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 7);

  // formulario de agregar
  const [desc, setDesc] = useState('');
  const [monto, setMonto] = useState('');
  const [pago, setPago] = useState('');
  const add = () => {
    const v = monto.replace(/[^0-9.\-]/g, '');
    if (!desc.trim() || !v) return;
    update((d) => {
      d.months[d.currentMonthId][kind].push({ id: uid(), articulo: desc.trim(), cantidad: Number(v), ...(isIng ? {} : { pago: pago.trim() }) });
    });
    setDesc(''); setMonto(''); setPago('');
  };
  const edit = (id: string, field: keyof Row, v: string) =>
    update((d) => {
      const r = d.months[d.currentMonthId][kind].find((x) => x.id === id);
      if (r) (r as unknown as Record<string, unknown>)[field] = field === 'cantidad' ? (v === '' ? '' : Number(v)) : v;
    });
  const del = async (id: string) => {
    if (!(await confirm(`¿Eliminar este ${isIng ? 'ingreso' : 'gasto'}?`))) return;
    update((d) => { d.months[d.currentMonthId][kind] = d.months[d.currentMonthId][kind].filter((x) => x.id !== id); });
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-3">
        <Kpi icon={isIng ? DollarSign : Receipt} tone={isIng ? 'green' : 'orange'} label={`${isIng ? 'Ingresos' : 'Gastos'} de ${monthLabel(state.currentMonthId).toLowerCase()}`} value={totalMes}
          sub={isIng ? <>Maaser del mes: <Money v={totalMes * MAASER_PERCENT} className="text-blue" /></> : undefined} />
        <Kpi icon={TrendingUp} tone="violet" label="Promedio mensual" value={avg} sub={`${withData.length} meses con registro`} />
        <Kpi icon={BarChart3} tone="cyan" label="Total acumulado" value={total} sub={best ? <>Mejor mes: <span className="text-ink capitalize">{monthLabel(best.id)}</span></> : 'Sin registros todavía'} />
      </div>

      {/* Editor del mes */}
      <div className="card">
        <CardHead icon={CalendarDays} tone={isIng ? 'green' : 'orange'} title={`${isIng ? 'Ingresos' : 'Gastos'} de ${monthLabel(state.currentMonthId).toLowerCase()}`} sub="Cambia de mes con las flechas de arriba" />
        <form className="mb-4 grid gap-2 rounded-xl border border-line bg-bg/60 p-3 sm:grid-cols-[1fr_160px_auto] md:grid-cols-[1fr_160px_160px_auto]" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input className="field" placeholder="Descripción" value={desc} onChange={(e) => setDesc(e.target.value)} list={isIng ? 'conceptos' : undefined} />
          <input className="field tnum" placeholder="$ 0.00" inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} />
          {!isIng && <input className="field" placeholder="Forma de pago" value={pago} onChange={(e) => setPago(e.target.value)} />}
          <button className="btn justify-center" type="submit" disabled={!desc.trim() || !monto}><Plus size={15} /> Agregar</button>
          <datalist id="conceptos">{CONCEPTOS.map((c) => <option key={c} value={c} />)}</datalist>
        </form>
        {!rows.length ? (
          <Empty>Sin {kind} este mes.</Empty>
        ) : (
          <table className="w-full">
            <thead><tr><th className="th">Descripción</th>{!isIng && <th className="th">Forma de pago</th>}<th className="th text-right">Cantidad</th><th className="w-10" /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="group">
                  <td className="td py-1.5"><EditCell value={r.articulo} onCommit={(v) => edit(r.id, 'articulo', v)} list={isIng ? 'conceptos' : undefined} /></td>
                  {!isIng && <td className="td py-1.5"><EditCell value={r.pago || ''} onCommit={(v) => edit(r.id, 'pago', v)} placeholder="—" /></td>}
                  <td className="td w-44 py-1.5"><EditCell money value={r.cantidad} onCommit={(v) => edit(r.id, 'cantidad', v)} className="text-right" /></td>
                  <td className="td py-1.5 text-right"><button className="icon-btn h-8 w-8 opacity-50 group-hover:opacity-100 hover:text-neg" title="Eliminar" onClick={() => del(r.id)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td className="td font-semibold" colSpan={isIng ? 1 : 2}>Total {kind}:</td><td className={`td px-5 text-right text-base font-semibold ${isIng ? 'text-pos' : 'text-amber'}`}><Money v={totalMes} dec={2} /></td><td className="td" /></tr></tfoot>
          </table>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="card">
          <CardHead icon={BarChart3} tone={isIng ? 'green' : 'orange'} title={`${isIng ? 'Ingreso' : 'Gasto'} por mes`} sub={<>Promedio: <Money v={avg} /> / mes</>} />
          {withData.length < 1 ? <Empty>Aún no hay meses con {kind}.</Empty> : (
            <div className="h-72">
              <ResponsiveContainer>
                <BarChart data={series} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={CHART.grid} strokeDasharray="3 6" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} width={hidden ? 30 : 56} tickFormatter={(v) => (hidden ? '••' : fmtCompact(v))} />
                  <Tooltip content={<ChartTip hidden={hidden} />} cursor={{ fill: '#ffffff08' }} />
                  <Bar dataKey={key} name={isIng ? 'Ingresos' : 'Gastos'} fill={color} radius={[4, 4, 0, 0]} maxBarSize={36} />
                  {avg > 0 && <ReferenceLine y={avg} stroke={CHART.amber} strokeDasharray="5 5" label={{ value: 'Prom.', fill: CHART.amber, fontSize: 10, position: 'insideTopRight' }} />}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="card">
          <CardHead icon={Tags} tone="violet" title={isIng ? 'Categorías de ingreso' : 'Por forma de pago'} sub="Suma de todos los meses" />
          {!catList.length ? <Empty>Sin datos.</Empty> : (
            <div className="space-y-4">
              {catList.map(([c, v], i) => (
                <div key={c}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART.palette[(i + 4) % 12] }} />{c}</span>
                    <span><Money v={v} className="font-medium" /> <span className="text-xs text-soft">({((v / total) * 100).toFixed(1)}%)</span></span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-card2"><div className="h-1.5 rounded-full" style={{ width: `${(v / catList[0][1]) * 100}%`, background: CHART.palette[(i + 4) % 12] }} /></div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';
import { Fragment, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, ChevronRight, HandHeart, History, Landmark, Plus, Trash2, TrendingDown } from 'lucide-react';
import { useStore } from '@/lib/store';
import { cmpId, debidoDeMes, maaserRunning, monthLabel, n, pagadoDeMes, pagosDeMes, todayISO, uid } from '@/lib/logic';
import type { Pago } from '@/lib/types';
import { CardHead, CHART, ChartTip, Empty, EditCell, Kpi, Money, SubStat } from '../ui';

export function Maaser() {
  const { state, update, confirm, hidden } = useStore();
  const mes = state.currentMonthId;
  const running = maaserRunning(state);
  const pendiente = running.length ? running[running.length - 1].running : 0;
  const debido = debidoDeMes(state, mes);
  const pagado = pagadoDeMes(state.pagos, mes);
  const debidoTotal = running.reduce((s, r) => s + r.debido, 0);
  const pagadoTotal = running.reduce((s, r) => s + r.pagado, 0);
  const pct = debidoTotal > 0 ? Math.min(100, (pagadoTotal / debidoTotal) * 100) : 0;
  const pagos = pagosDeMes(state.pagos, mes);

  const [concepto, setConcepto] = useState('');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(todayISO());
  const [open, setOpen] = useState<string | null>(null);

  const add = () => {
    const v = monto.replace(/[^0-9.\-]/g, '');
    if (!v) return;
    update((d) => { d.pagos.push({ id: uid(), monto: Number(v), concepto: concepto.trim() || 'Donativo', mes: d.currentMonthId, fecha }); });
    setConcepto(''); setMonto('');
  };
  const edit = (id: string, f: keyof Pago, v: string) => update((d) => {
    const p = d.pagos.find((x) => x.id === id);
    if (p) (p as unknown as Record<string, unknown>)[f] = f === 'monto' ? (v === '' ? '' : Number(v)) : v;
  });
  const del = async (id: string) => {
    if (!(await confirm('¿Eliminar este pago de maaser?'))) return;
    update((d) => { d.pagos = d.pagos.filter((p) => p.id !== id); });
  };

  // top instituciones
  const inst: Record<string, number> = {};
  state.pagos.forEach((p) => { const k = (p.concepto || 'Donativo').trim().toUpperCase(); inst[k] = (inst[k] || 0) + n(p.monto); });
  const top = Object.entries(inst).map(([name, value]) => ({ name, value })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 10);

  const historial = running.filter((r) => r.id !== mes && (r.debido > 0 || r.pagado > 0)).sort((a, b) => cmpId(b.id, a.id));
  const recientes = [...state.pagos].sort((a, b) => cmpId(b.fecha || b.mes, a.fecha || a.mes)).slice(0, 6);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-3">
        <Kpi icon={Landmark} tone="blue" label={`Maaser de ${monthLabel(mes).toLowerCase()}`} value={debido}>
          <div className="grid grid-cols-2 gap-3">
            <SubStat label="Pagado este mes" value={pagado} tone="green" />
            <SubStat label="Falta este mes" value={Math.max(0, debido - pagado)} tone="red" />
          </div>
        </Kpi>
        <Kpi icon={HandHeart} tone="green" label="Donado total" value={pagadoTotal}>
          <div className="text-[10px] font-medium tracking-wide text-soft uppercase">Cumplimiento</div>
          <div className="mt-2 flex items-center gap-3">
            <div className="h-1.5 flex-1 rounded-full bg-card2"><div className="h-1.5 rounded-full bg-pos" style={{ width: `${pct}%` }} /></div>
            <span className="tnum text-xs text-ink">{pct.toFixed(0)}%</span>
          </div>
        </Kpi>
        <Kpi icon={TrendingDown} tone="red" label="Maaser acumulado pendiente" value={Math.max(0, pendiente)}>
          {pendiente < -0.5 ? <div className="text-xs text-pos">Vas adelantado por <Money v={-pendiente} /></div> : <SubStat label="Debido total histórico" value={debidoTotal} tone="blue" />}
        </Kpi>
      </div>

      <div className="card">
        <CardHead icon={HandHeart} tone="green" title={`Pagos de maaser · ${monthLabel(mes).toLowerCase()}`} sub="Cada mes empieza en blanco; lo anterior queda en el historial" />
        <form className="mb-4 grid gap-2 rounded-xl border border-line bg-bg/60 p-3 sm:grid-cols-[1fr_150px_160px_auto]" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input className="field" placeholder="Institución o concepto" value={concepto} onChange={(e) => setConcepto(e.target.value)} list="instituciones" />
          <input className="field tnum" placeholder="$ 0.00" inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} />
          <input className="field" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          <button className="btn justify-center" disabled={!monto}><Plus size={15} /> Agregar pago</button>
          <datalist id="instituciones">{Object.keys(inst).map((k) => <option key={k} value={k} />)}</datalist>
        </form>
        {!pagos.length ? <Empty>Sin pagos registrados este mes.</Empty> : (
          <table className="w-full">
            <thead><tr><th className="th">Concepto</th><th className="th w-40">Fecha</th><th className="th text-right">Monto</th><th className="w-10" /></tr></thead>
            <tbody>
              {pagos.map((p) => (
                <tr key={p.id} className="group">
                  <td className="td py-1.5"><EditCell value={p.concepto} onCommit={(v) => edit(p.id, 'concepto', v)} /></td>
                  <td className="td py-1.5"><EditCell type="date" value={p.fecha || ''} onCommit={(v) => edit(p.id, 'fecha', v)} /></td>
                  <td className="td w-40 py-1.5"><EditCell money value={p.monto} onCommit={(v) => edit(p.id, 'monto', v)} className="text-right" /></td>
                  <td className="td py-1.5 text-right"><button className="icon-btn h-8 w-8 opacity-50 group-hover:opacity-100 hover:text-neg" onClick={() => del(p.id)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td className="td font-semibold" colSpan={2}>Total pagado:</td><td className="td px-5 text-right text-base font-semibold text-pos"><Money v={pagado} dec={2} /></td><td className="td" /></tr></tfoot>
          </table>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card">
          <CardHead icon={History} tone="blue" title="Historial por mes" sub="Toca un mes para ver el desglose" />
          {!historial.length ? <Empty>Aún no hay meses anteriores.</Empty> : (
            <table className="w-full">
              <thead><tr><th className="th">Mes</th><th className="th text-right">Debido</th><th className="th text-right">Pagado</th><th className="th text-right">Corte</th></tr></thead>
              <tbody>
                {historial.map((r) => (
                  <Fragment key={r.id}>
                    <tr className="cursor-pointer hover:bg-card2" onClick={() => setOpen(open === r.id ? null : r.id)}>
                      <td className="td"><span className="flex items-center gap-1.5"><ChevronRight size={14} className={`text-soft transition ${open === r.id ? 'rotate-90' : ''}`} /><span className="capitalize">{monthLabel(r.id)}</span></span></td>
                      <td className="td text-right text-blue"><Money v={r.debido} /></td>
                      <td className="td text-right text-pos"><Money v={r.pagado} /></td>
                      <td className="td text-right">{r.running > 0.5 ? <Money v={r.running} className="text-neg" /> : <span className="text-pos">Al día</span>}</td>
                    </tr>
                    {open === r.id && (
                      <tr><td colSpan={4} className="bg-bg/60 px-6 py-3 text-sm">
                        {pagosDeMes(state.pagos, r.id).length ? pagosDeMes(state.pagos, r.id).map((p) => (
                          <div key={p.id} className="flex justify-between py-1 text-soft"><span>{p.concepto || 'Pago'} <span className="text-faint">{p.fecha || ''}</span></span><Money v={n(p.monto)} className="text-ink" /></div>
                        )) : <span className="text-soft">Sin pagos ese mes.</span>}
                      </td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <CardHead icon={Award} tone="violet" title="Top instituciones" sub="A quién le has donado más" />
          {!top.length ? <Empty>Registra pagos para ver el ranking.</Empty> : (
            <div style={{ height: Math.max(160, top.length * 30) }}>
              <ResponsiveContainer>
                <BarChart data={top} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fill: CHART.axis, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip hidden={hidden} />} cursor={{ fill: '#ffffff08' }} />
                  <Bar dataKey="value" name="Donado" fill={CHART.green} radius={[0, 4, 4, 0]} barSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          {!!recientes.length && (
            <div className="mt-5 border-t border-line pt-4">
              <div className="label mb-2">Recientes</div>
              {recientes.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-1.5 text-sm">
                  <span className="min-w-0 truncate">{p.concepto || 'Donativo'} <span className="ml-1 text-xs text-faint">{p.fecha || monthLabel(p.mes)}</span></span>
                  <Money v={n(p.monto)} className="ml-3 font-medium" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

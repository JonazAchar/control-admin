'use client';
import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts';
import { CalendarRange, DollarSign, HandHeart, Landmark, LineChart as LineIcon, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useStore } from '@/lib/store';
import { accountValue, cmpId, debidoDeMes, ensureMonth, esPosicion, maaserRunning, MAASER_PERCENT, MESES, monthIds, monthShortLabel, pagadoDeMes, recomputePositions, totalGastos, totalIngresos, totalLiquidez, totalPatrimonio, totalPosiciones } from '@/lib/logic';
import { CardHead, CHART, ChartTip, Empty, Kpi, Money, Pct, SubStat, fmtCompact, useMasked } from '../ui';
import type { TabName } from '../Header';

export function useSeries() {
  const { state } = useStore();
  const fx = state.settings.fxRate;
  return useMemo(
    () =>
      monthIds(state).map((id) => {
        const m = state.months[id];
        const ingresos = totalIngresos(m);
        return {
          id,
          label: monthShortLabel(id),
          ingresos,
          gastos: totalGastos(m),
          maaser: ingresos * MAASER_PERCENT,
          pagado: pagadoDeMes(state.pagos, id),
          patrimonio: totalPatrimonio(m, fx),
          posiciones: totalPosiciones(m, fx),
          liquidez: totalLiquidez(m, fx),
        };
      }),
    [state, fx]
  );
}

const RANGES = { '6M': 6, '1A': 12, Todo: 999 } as const;

export function Resumen({ setTab }: { setTab: (t: TabName) => void }) {
  const { state, update, hidden } = useStore();
  const mask = useMasked();
  const fx = state.settings.fxRate;
  const series = useSeries();
  const [range, setRange] = useState<keyof typeof RANGES>('1A');
  const cur = state.months[state.currentMonthId];
  const year = state.currentMonthId.slice(0, 4);

  const patrimonio = totalPatrimonio(cur, fx);
  const posiciones = totalPosiciones(cur, fx);
  const liquidez = totalLiquidez(cur, fx);
  const idx = series.findIndex((s) => s.id === state.currentMonthId);
  const prev = idx > 0 ? series[idx - 1].patrimonio : null;
  const vsPrev = prev ? ((patrimonio - prev) / prev) * 100 : null;

  const yearRows = series.filter((s) => s.id.startsWith(year));
  const ingresosAno = yearRows.reduce((s, r) => s + r.ingresos, 0);
  const conIngreso = yearRows.filter((r) => r.ingresos > 0).length;
  const maaserAno = yearRows.reduce((s, r) => s + r.maaser, 0);
  const pagadoAno = yearRows.reduce((s, r) => s + r.pagado, 0);
  const running = maaserRunning(state);
  const pendiente = Math.max(0, running.length ? running[running.length - 1].running : 0);

  const chartData = series.filter((s) => cmpId(s.id, state.currentMonthId) <= 0).slice(-RANGES[range]);

  const posList = (cur?.accounts || [])
    .filter((a) => accountValue(a, fx) > 0)
    .map((a) => ({ name: a.nombre || a.ticker || '—', value: accountValue(a, fx), pos: esPosicion(a) }))
    .sort((a, b) => b.value - a.value);
  const top = posList.slice(0, 8);
  const rest = posList.slice(8).reduce((s, x) => s + x.value, 0);
  if (rest > 0) top.push({ name: 'Otros', value: rest, pos: false });
  const maxV = top[0]?.value || 1;

  const goMonth = (id: string) => update((d) => { ensureMonth(d, id); d.currentMonthId = id; recomputePositions(d); });

  return (
    <div className="space-y-5">
      {/* Patrimonio */}
      <div className="card relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-violet/10 blur-3xl" />
        <div className="flex items-start justify-between">
          <div>
            <div className="label">Patrimonio total · {MESES[Number(state.currentMonthId.slice(5)) - 1]}</div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-4xl font-semibold tracking-tight sm:text-5xl"><Money v={patrimonio} /></span>
              {vsPrev !== null && <Pct v={vsPrev} />}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-soft">
              <span>Inversiones <Money v={posiciones} className="text-violet" /></span>
              <span>Liquidez <Money v={liquidez} className="text-pos" /></span>
            </div>
            <button onClick={() => setTab('Inversiones')} className="mt-4 text-sm text-violet hover:underline">Ver desglose ›</button>
          </div>
          <div className="hidden h-14 w-14 items-center justify-center rounded-2xl bg-violet/12 text-violet sm:flex"><Wallet size={22} /></div>
        </div>
      </div>

      {/* Evolución */}
      <div className="card">
        <CardHead
          icon={LineIcon}
          title="Evolución del patrimonio"
          sub={<span className="flex gap-3"><Legend c={CHART.violet} t="Patrimonio total" /><Legend c={CHART.cyan} t="Inversiones" /></span>}
          right={
            <div className="flex rounded-lg border border-line bg-bg p-0.5">
              {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((r) => (
                <button key={r} onClick={() => setRange(r)} className={`rounded-md px-3 py-1 text-xs font-medium ${range === r ? 'bg-card2 text-ink' : 'text-soft'}`}>{r}</button>
              ))}
            </div>
          }
        />
        {chartData.length < 2 ? (
          <Empty>La gráfica aparece cuando tengas al menos dos meses registrados.</Empty>
        ) : (
          <div className="h-72">
            <ResponsiveContainer>
              <LineChart data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={CHART.grid} strokeDasharray="3 6" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} width={hidden ? 30 : 56} tickFormatter={(v) => (hidden ? '••' : fmtCompact(v))} />
                <Tooltip content={<ChartTip hidden={hidden} />} cursor={{ stroke: CHART.grid }} />
                <Line type="monotone" dataKey="patrimonio" name="Patrimonio" stroke={CHART.violet} strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} />
                <Line type="monotone" dataKey="posiciones" name="Inversiones" stroke={CHART.cyan} strokeWidth={1.8} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={DollarSign} tone="green" label={`Ingresos ${year}`} value={ingresosAno}>
          <SubStat label="Promedio mensual" value={conIngreso ? ingresosAno / conIngreso : 0} tone="green" />
        </Kpi>
        <Kpi icon={Landmark} tone="blue" label={`Maaser ${year}`} value={maaserAno}>
          <SubStat label="Este mes (10%)" value={debidoDeMes(state, state.currentMonthId)} tone="blue" />
        </Kpi>
        <Kpi icon={HandHeart} tone="red" label={`Donado ${year}`} value={pagadoAno}>
          <SubStat label="Este mes" value={pagadoDeMes(state.pagos, state.currentMonthId)} tone="red" />
        </Kpi>
        <Kpi icon={TrendingDown} tone="red" label="Pendiente por donar" value={pendiente}>
          <div className="text-xs text-soft">Acumulado de todos los meses</div>
        </Kpi>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Ingresos mensuales */}
        <div className="card">
          <CardHead icon={TrendingUp} tone="green" title="Ingresos mensuales" sub={<span className="flex gap-3"><Legend c={CHART.green} t="Ingresos" /><Legend c={CHART.violet} t="Maaser 10%" /><Legend c={CHART.amber} t="Gastos" /></span>} />
          {series.length < 2 ? (
            <Empty>Registra ingresos en al menos dos meses para ver la tendencia.</Empty>
          ) : (
            <div className="h-72">
              <ResponsiveContainer>
                <AreaChart data={series} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gIng" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={CHART.green} stopOpacity={0.25} /><stop offset="100%" stopColor={CHART.green} stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid stroke={CHART.grid} strokeDasharray="3 6" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: CHART.axis, fontSize: 11 }} axisLine={false} tickLine={false} width={hidden ? 30 : 56} tickFormatter={(v) => (hidden ? '••' : fmtCompact(v))} />
                  <Tooltip content={<ChartTip hidden={hidden} />} cursor={{ stroke: CHART.grid }} />
                  <Area type="monotone" dataKey="ingresos" name="Ingresos" stroke={CHART.green} strokeWidth={2} fill="url(#gIng)" />
                  <Area type="monotone" dataKey="gastos" name="Gastos" stroke={CHART.amber} strokeWidth={1.5} fill="transparent" />
                  <Area type="monotone" dataKey="maaser" name="Maaser" stroke={CHART.violet} strokeWidth={1.5} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Distribución */}
        <div className="card">
          <CardHead icon={Wallet} title="Patrimonio por cuenta" sub={`Cómo está repartido en ${MESES[Number(state.currentMonthId.slice(5)) - 1]}`} />
          {!top.length ? (
            <Empty>Agrega cuentas o posiciones en Inversiones.</Empty>
          ) : (
            <>
              <div className="grid items-center gap-6 sm:grid-cols-[180px_1fr]">
                <div className="mx-auto h-44 w-44">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={top} dataKey="value" innerRadius={52} outerRadius={80} paddingAngle={2} stroke="none">
                        {top.map((_, i) => <Cell key={i} fill={CHART.palette[i % CHART.palette.length]} />)}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-3">
                  {top.map((p, i) => (
                    <div key={p.name + i}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CHART.palette[i % CHART.palette.length] }} /><span className="truncate">{p.name}</span></span>
                        <Money v={p.value} className="ml-3 shrink-0 font-medium" />
                      </div>
                      <div className="mt-1.5 h-1 rounded-full bg-card2"><div className="h-1 rounded-full" style={{ width: `${(p.value / maxV) * 100}%`, background: CHART.palette[i % CHART.palette.length] }} /></div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-6 border-t border-line pt-4">
                <div className="flex justify-between text-[11px] font-medium tracking-wide text-soft uppercase"><span>Distribución</span><span>{mask(patrimonio)} total</span></div>
                <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-card2">
                  <div className="bg-violet" style={{ width: `${patrimonio ? (posiciones / patrimonio) * 100 : 0}%` }} />
                  <div className="bg-pos" style={{ width: `${patrimonio ? (liquidez / patrimonio) * 100 : 0}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-xs text-soft">
                  <span><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-violet" />Invertido <b className="text-violet">{patrimonio ? ((posiciones / patrimonio) * 100).toFixed(1) : 0}%</b></span>
                  <span>Liquidez <b className="text-pos">{patrimonio ? ((liquidez / patrimonio) * 100).toFixed(1) : 0}%</b><span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-pos" /></span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Registro anual */}
      <div className="card">
        <CardHead icon={CalendarRange} tone="cyan" title={`Registro anual ${year}`} sub="Toca un mes para abrirlo" />
        <div className="scroll-thin -mx-2 overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead><tr><th className="th">Mes</th><th className="th text-right">Ingresos</th><th className="th text-right">Gastos</th><th className="th text-right">Balance</th><th className="th text-right">Patrimonio</th></tr></thead>
            <tbody>
              {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map((id, i) => {
                const m = state.months[id];
                const active = id === state.currentMonthId;
                if (!m) return (
                  <tr key={id} className="cursor-pointer hover:bg-card2" onClick={() => goMonth(id)}>
                    <td className="td text-faint capitalize">{MESES[i]}</td><td className="td text-right text-faint" colSpan={4}>—</td>
                  </tr>
                );
                const ing = totalIngresos(m), gas = totalGastos(m), bal = ing - gas;
                return (
                  <tr key={id} className={`cursor-pointer hover:bg-card2 ${active ? 'bg-violet/8' : ''}`} onClick={() => goMonth(id)}>
                    <td className={`td capitalize ${active ? 'font-semibold text-violet' : ''}`}>{MESES[i]}</td>
                    <td className="td text-right text-pos"><Money v={ing} /></td>
                    <td className="td text-right text-amber"><Money v={gas} /></td>
                    <td className={`td text-right ${bal >= 0 ? 'text-ink' : 'text-neg'}`}><Money v={bal} /></td>
                    <td className="td text-right font-medium"><Money v={totalPatrimonio(m, fx)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function Legend({ c, t }: { c: string; t: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 rounded" style={{ background: c }} />{t}</span>;
}

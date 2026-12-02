'use client';
import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, BarChart3, Banknote, Coins, Landmark, LineChart, Plus, RefreshCw, Trash2, TrendingUp, Wallet } from 'lucide-react';
import { useStore } from '@/lib/store';
import { accountValue, changePct, cmpId, costBasis, esLiquidez, esPosicion, gananciaPorTicker, gananciaVenta, monthLabel, n, recomputePositions, resyncFromPrevious, TIPO_LABEL, todayISO, totalInvertido, totalLiquidez, totalPosiciones, uid } from '@/lib/logic';
import type { Account, Mov, Tipo } from '@/lib/types';
import { CardHead, CHART, Empty, EditCell, IconBadge, Money, Pct, fmtQty } from '../ui';

const TIPO_COLOR: Record<Tipo, string> = { accion: 'text-cyan bg-cyan/10', cripto: 'text-orange bg-orange/10', efectivo: 'text-pos bg-pos/10', sofom: 'text-violet bg-violet/12', bono: 'text-amber bg-amber/10' };
const Tag = ({ t }: { t: Tipo }) => <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${TIPO_COLOR[t]}`}>{TIPO_LABEL[t]}</span>;

export function Inversiones() {
  const { state, update, confirm, notify } = useStore();
  const fx = state.settings.fxRate;
  const cur = state.months[state.currentMonthId];
  const [filtro, setFiltro] = useState<'todas' | 'accion' | 'cripto'>('todas');

  const posiciones = useMemo(() => (cur?.accounts || []).filter(esPosicion).filter((a) => n(a.cantidad) > 0).sort((a, b) => costBasis(b, fx) - costBasis(a, fx)), [cur, fx]);
  const vendidas = (cur?.accounts || []).filter((a) => esPosicion(a) && n(a.cantidad) <= 0);
  const liquidez = (cur?.accounts || []).filter(esLiquidez);
  const valor = totalPosiciones(cur, fx);
  const invertido = totalInvertido(cur, fx);
  const ganancia = valor - invertido;
  const liq = totalLiquidez(cur, fx);
  const shown = posiciones.filter((p) => filtro === 'todas' || p.tipo === filtro);
  const sinPrecio = posiciones.filter((p) => !n(p.precio)).length;
  const usdSinFx = posiciones.some((p) => p.tipo === 'accion' && (p.moneda || 'usd') === 'usd') && !fx;

  const editAcc = (id: string, f: keyof Account, v: string) => update((d) => {
    const a = d.months[d.currentMonthId].accounts.find((x) => x.id === id);
    if (!a) return;
    (a as unknown as Record<string, unknown>)[f] = ['cantidad', 'precio'].includes(f) ? (v === '' ? '' : Number(v)) : v;
  });
  const delAcc = async (a: Account) => {
    const msg = esPosicion(a) ? `¿Quitar ${a.nombre || a.ticker} de este mes? (Lo normal es venderla en Movimientos.)` : `¿Eliminar la cuenta "${a.nombre || TIPO_LABEL[a.tipo]}"?`;
    if (!(await confirm(msg))) return;
    update((d) => { d.months[d.currentMonthId].accounts = d.months[d.currentMonthId].accounts.filter((x) => x.id !== a.id); });
  };
  const addLiq = (tipo: Tipo) => update((d) => { d.months[d.currentMonthId].accounts.push({ id: uid(), nombre: '', tipo, cantidad: '' }); });
  const resync = () => {
    let r = { added: 0, from: null as string | null };
    update((d) => { r = resyncFromPrevious(d); });
    setTimeout(() => notify(!r.from ? 'No hay un mes anterior con datos.' : r.added ? `Se trajeron ${r.added} cuenta(s) de ${monthLabel(r.from)}.` : `Ya tenías todo lo de ${monthLabel(r.from)}.`), 0);
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card">
          <IconBadge icon={TrendingUp} tone="violet" />
          <div className="label mt-5">Valor de inversiones</div>
          <div className="mt-1.5 text-2xl font-semibold tracking-tight"><Money v={valor} /></div>
          <div className="mt-1 text-xs text-soft">Acciones y cripto a precio actual, en pesos</div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
            <div><div className="text-[10px] font-medium tracking-wide text-soft uppercase">Acciones</div><Money v={posiciones.filter((p) => p.tipo === 'accion').reduce((s, a) => s + accountValue(a, fx), 0)} className="text-cyan" /></div>
            <div><div className="text-[10px] font-medium tracking-wide text-soft uppercase">Cripto</div><Money v={posiciones.filter((p) => p.tipo === 'cripto').reduce((s, a) => s + accountValue(a, fx), 0)} className="text-orange" /></div>
          </div>
        </div>
        <div className="card">
          <IconBadge icon={BarChart3} tone="green" />
          <div className="label mt-5">Invertido (costo)</div>
          <div className="mt-1.5 text-2xl font-semibold tracking-tight"><Money v={invertido} /></div>
          <div className="mt-4 flex items-end justify-between border-t border-line pt-4">
            <div><div className="text-[10px] font-medium tracking-wide text-soft uppercase">Ganancia / pérdida</div><Money v={ganancia} sign className={ganancia >= 0 ? 'text-pos' : 'text-neg'} /></div>
            <Pct v={invertido ? (ganancia / invertido) * 100 : null} className="text-sm" />
          </div>
        </div>
        <div className="card">
          <IconBadge icon={Landmark} tone="cyan" />
          <div className="label mt-5">Liquidez</div>
          <div className="mt-1.5 text-2xl font-semibold tracking-tight"><Money v={liq} /></div>
          <div className="mt-1 text-xs text-soft">Efectivo, Sofom y bonos</div>
          <div className="mt-4 border-t border-line pt-4">
            <div className="text-[10px] font-medium tracking-wide text-soft uppercase">Tipo de cambio USD/MXN</div>
            <div className="mt-1 w-32"><EditCell money value={fx ?? ''} placeholder="Ej. 18.50" onCommit={(v) => update((d) => { d.settings.fxRate = v ? Number(v) : null; })} className="-ml-2" /></div>
          </div>
        </div>
      </div>

      {/* Posiciones */}
      <div className="card">
        <CardHead icon={LineChart} tone="orange" title="Posiciones" sub="Ordenadas de mayor a menor inversión · se crean y venden desde Movimientos"
          right={<div className="flex rounded-lg border border-line bg-bg p-0.5">{(['todas', 'accion', 'cripto'] as const).map((f) => (
            <button key={f} onClick={() => setFiltro(f)} className={`rounded-md px-3 py-1 text-xs font-medium ${filtro === f ? 'bg-card2 text-ink' : 'text-soft'}`}>{f === 'todas' ? 'Todas' : f === 'accion' ? 'Acciones' : 'Cripto'}</button>
          ))}</div>} />
        {(sinPrecio > 0 || usdSinFx) && (
          <div className="mb-4 rounded-xl border border-amber/30 bg-amber/5 px-4 py-2.5 text-xs text-amber">
            {sinPrecio > 0 && <>{sinPrecio} posición(es) sin precio actual. </>}{usdSinFx && <>Falta el tipo de cambio para convertir acciones en dólares. </>}Por ahora se captura a mano; en el siguiente paso se jalan solos.
          </div>
        )}
        {!shown.length ? <Empty>Sin posiciones. Registra una compra en Movimientos.</Empty> : (
          <div className="space-y-2.5">
            {shown.map((a) => {
              const v = accountValue(a, fx);
              const share = valor ? (v / valor) * 100 : 0;
              const isCripto = a.tipo === 'cripto';
              const mon = isCripto ? 'MXN' : (a.moneda || 'usd').toUpperCase();
              const gan = v - costBasis(a, fx);
              return (
                <div key={a.id} className={`group rounded-xl border p-4 ${isCripto ? 'border-orange/20 bg-orange/[0.04]' : 'border-cyan/20 bg-cyan/[0.04]'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-[15px] font-semibold ${isCripto ? 'text-orange' : 'text-cyan'}`}>{(a.ticker || '—').toUpperCase()}</span>
                        <Tag t={a.tipo} />
                      </div>
                      <div className="-ml-2 w-56 max-w-full"><EditCell value={a.nombre} placeholder="Nombre" onCommit={(x) => editAcc(a.id, 'nombre', x)} className="py-0.5 text-xs text-soft" /></div>
                    </div>
                    <div className="text-right">
                      <Money v={v} className="text-[15px] font-semibold" />
                      <div className="text-xs text-soft">{share.toFixed(1)}%</div>
                    </div>
                  </div>
                  <div className="my-3 h-1 rounded-full bg-card2"><div className="h-1 rounded-full" style={{ width: `${share}%`, background: isCripto ? CHART.orange : CHART.cyan }} /></div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-soft">
                    <span><span className="tnum text-ink">{fmtQty(n(a.cantidad))}</span> {isCripto ? 'unid.' : 'acc.'}</span>
                    <span>Compra prom. <Money v={n(a.precioCompra)} dec={2} className="text-ink" /> {mon}</span>
                    <span className="flex items-center gap-1">Actual <span className="w-24"><EditCell money value={a.precio ?? ''} placeholder="Capturar" onCommit={(x) => editAcc(a.id, 'precio', x)} className="py-0.5 text-xs" /></span>{isCripto && 'MXN'}</span>
                    {!isCripto && (
                      <select className="rounded-md border border-line bg-bg px-1.5 py-0.5 text-xs text-soft" value={a.moneda || 'usd'} onChange={(e) => editAcc(a.id, 'moneda', e.target.value)}>
                        <option value="usd">USD</option><option value="mxn">MXN</option>
                      </select>
                    )}
                    <span className="ml-auto flex items-center gap-2">
                      <Money v={gan} sign className={gan >= 0 ? 'text-pos' : 'text-neg'} />
                      <Pct v={changePct(a)} />
                      <button className="icon-btn h-7 w-7 opacity-0 group-hover:opacity-100 hover:text-neg" title="Quitar de este mes" onClick={() => delAcc(a)}><Trash2 size={14} /></button>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {!!vendidas.length && <p className="mt-3 text-xs text-faint">Vendidas por completo este mes: {vendidas.map((v) => (v.ticker || '').toUpperCase()).join(', ')} — ya no pasan al mes siguiente.</p>}
      </div>

      <Movimientos />

      {/* Liquidez */}
      <div className="card">
        <CardHead icon={Wallet} tone="green" title="Liquidez" sub={`Efectivo, Sofom y bonos de ${monthLabel(state.currentMonthId).toLowerCase()}`}
          right={<button className="btn-ghost text-xs" onClick={resync} title="Trae lo que falte del mes anterior"><RefreshCw size={13} /> Traer del mes anterior</button>} />
        {!liquidez.length ? <Empty>Sin cuentas de liquidez este mes.</Empty> : (
          <table className="w-full">
            <thead><tr><th className="th">Nombre</th><th className="th w-28">Tipo</th><th className="th text-right">Monto</th><th className="w-10" /></tr></thead>
            <tbody>
              {liquidez.map((a) => (
                <tr key={a.id} className="group">
                  <td className="td py-1.5"><EditCell value={a.nombre} placeholder={a.tipo === 'sofom' ? 'Nombre de la Sofom' : a.tipo === 'bono' ? 'Nombre del bono' : 'Banco o cuenta'} onCommit={(v) => editAcc(a.id, 'nombre', v)} /></td>
                  <td className="td py-1.5"><Tag t={a.tipo} /></td>
                  <td className="td w-48 py-1.5"><EditCell money value={a.cantidad} onCommit={(v) => editAcc(a.id, 'cantidad', v)} className="text-right" /></td>
                  <td className="td py-1.5 text-right"><button className="icon-btn h-8 w-8 opacity-50 group-hover:opacity-100 hover:text-neg" onClick={() => delAcc(a)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td className="td font-semibold" colSpan={2}>Total liquidez:</td><td className="td px-5 text-right text-base font-semibold text-pos"><Money v={liq} dec={2} /></td><td className="td" /></tr></tfoot>
          </table>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-ghost text-xs" onClick={() => addLiq('efectivo')}><Plus size={13} /> Efectivo</button>
          <button className="btn-ghost text-xs" onClick={() => addLiq('sofom')}><Plus size={13} /> Sofom</button>
          <button className="btn-ghost text-xs" onClick={() => addLiq('bono')}><Plus size={13} /> Bono</button>
        </div>
      </div>
    </div>
  );
}

function Movimientos() {
  const { state, update, confirm, notify } = useStore();
  const cur = state.months[state.currentMonthId];
  const [view, setView] = useState<'compra' | 'venta'>('compra');
  const [c, setC] = useState({ fecha: todayISO(), activo: 'accion' as Mov['activo'], nombre: '', ticker: '', cantidad: '', precio: '', moneda: 'usd' as Mov['moneda'] });
  const [v, setV] = useState({ fecha: todayISO(), pos: '', cantidad: '', precio: '' });
  const abiertas = (cur?.accounts || []).filter((a) => esPosicion(a) && n(a.cantidad) > 0);
  const selPos = abiertas.find((a) => `${a.tipo}|${a.ticker}` === v.pos);
  const num = (s: string) => Number(s.replace(/[^0-9.\-]/g, ''));

  const addCompra = () => {
    if (!c.ticker.trim() || !num(c.cantidad) || !num(c.precio)) return;
    update((d) => {
      d.movimientos.push({ id: uid(), tipo: 'compra', fecha: c.fecha, activo: c.activo, nombre: c.nombre.trim(), ticker: c.activo === 'cripto' ? c.ticker.trim().toLowerCase() : c.ticker.trim().toUpperCase(), cantidad: num(c.cantidad), precio: num(c.precio), moneda: c.activo === 'cripto' ? 'mxn' : c.moneda });
      recomputePositions(d);
    });
    setC({ ...c, nombre: '', ticker: '', cantidad: '', precio: '' });
    notify('Compra registrada y aplicada a la posición');
  };
  const addVenta = () => {
    if (!selPos || !num(v.cantidad) || !num(v.precio)) return;
    if (num(v.cantidad) > n(selPos.cantidad) + 1e-9) { notify(`Solo tienes ${fmtQty(n(selPos.cantidad))} disponibles.`); return; }
    update((d) => {
      d.movimientos.push({ id: uid(), tipo: 'venta', fecha: v.fecha, activo: selPos.tipo as Mov['activo'], nombre: selPos.nombre, ticker: selPos.ticker || '', cantidad: num(v.cantidad), precio: num(v.precio), moneda: selPos.tipo === 'cripto' ? 'mxn' : selPos.moneda || 'usd' });
      recomputePositions(d);
    });
    setV({ ...v, pos: '', cantidad: '', precio: '' });
    notify('Venta registrada');
  };
  const del = async (m: Mov) => {
    if (!(await confirm(`¿Eliminar esta ${m.tipo} de ${m.ticker.toUpperCase()}? La posición se recalcula.`))) return;
    update((d) => { d.movimientos = d.movimientos.filter((x) => x.id !== m.id); recomputePositions(d); });
  };

  const lista = state.movimientos.filter((m) => m.tipo === view).sort((a, b) => cmpId(b.fecha || '', a.fecha || ''));
  const realizadas = gananciaPorTicker(state.movimientos);

  return (
    <div className="card">
      <CardHead icon={Coins} tone="violet" title="Movimientos" sub="Cada compra suma a la posición con precio promedio; cada venta la reduce"
        right={<div className="flex rounded-lg border border-line bg-bg p-0.5">
          <button onClick={() => setView('compra')} className={`flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium ${view === 'compra' ? 'bg-card2 text-pos' : 'text-soft'}`}><ArrowDownLeft size={13} />Compras</button>
          <button onClick={() => setView('venta')} className={`flex items-center gap-1 rounded-md px-3 py-1 text-xs font-medium ${view === 'venta' ? 'bg-card2 text-neg' : 'text-soft'}`}><ArrowUpRight size={13} />Ventas</button>
        </div>} />

      {view === 'compra' ? (
        <form className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-line bg-bg/60 p-3 md:grid-cols-4 xl:grid-cols-[130px_100px_1fr_100px_100px_120px_80px_auto]" onSubmit={(e) => { e.preventDefault(); addCompra(); }}>
          <input className="field" type="date" value={c.fecha} onChange={(e) => setC({ ...c, fecha: e.target.value })} />
          <select className="field" value={c.activo} onChange={(e) => setC({ ...c, activo: e.target.value as Mov['activo'] })}><option value="accion">Acción</option><option value="cripto">Cripto</option></select>
          <input className="field" placeholder={c.activo === 'cripto' ? 'Bitcoin' : 'Apple Inc.'} value={c.nombre} onChange={(e) => setC({ ...c, nombre: e.target.value })} />
          <input className="field" placeholder={c.activo === 'cripto' ? 'bitcoin' : 'AAPL'} value={c.ticker} onChange={(e) => setC({ ...c, ticker: e.target.value })} />
          <input className="field tnum" placeholder="Cantidad" inputMode="decimal" value={c.cantidad} onChange={(e) => setC({ ...c, cantidad: e.target.value })} />
          <input className="field tnum" placeholder={`Precio ${c.activo === 'cripto' ? 'MXN' : c.moneda.toUpperCase()}`} inputMode="decimal" value={c.precio} onChange={(e) => setC({ ...c, precio: e.target.value })} />
          <select className="field" disabled={c.activo === 'cripto'} value={c.activo === 'cripto' ? 'mxn' : c.moneda} onChange={(e) => setC({ ...c, moneda: e.target.value as Mov['moneda'] })}><option value="usd">USD</option><option value="mxn">MXN</option></select>
          <button className="btn justify-center" disabled={!c.ticker || !c.cantidad || !c.precio}><Plus size={15} />Compra</button>
        </form>
      ) : (
        <form className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-line bg-bg/60 p-3 md:grid-cols-[130px_1fr_130px_130px_auto]" onSubmit={(e) => { e.preventDefault(); addVenta(); }}>
          <input className="field" type="date" value={v.fecha} onChange={(e) => setV({ ...v, fecha: e.target.value })} />
          <select className="field" value={v.pos} onChange={(e) => setV({ ...v, pos: e.target.value })}>
            <option value="">Elige qué vender…</option>
            {abiertas.map((a) => <option key={a.id} value={`${a.tipo}|${a.ticker}`}>{(a.ticker || '').toUpperCase()} · {a.nombre} · {fmtQty(n(a.cantidad))} disp.</option>)}
          </select>
          <input className="field tnum" placeholder={selPos ? `Máx. ${fmtQty(n(selPos.cantidad))}` : 'Cantidad'} inputMode="decimal" value={v.cantidad} onChange={(e) => setV({ ...v, cantidad: e.target.value })} />
          <input className="field tnum" placeholder="Precio de venta" inputMode="decimal" value={v.precio} onChange={(e) => setV({ ...v, precio: e.target.value })} />
          <button className="btn justify-center" disabled={!v.pos || !v.cantidad || !v.precio}><Plus size={15} />Venta</button>
        </form>
      )}

      {!lista.length ? <Empty>Sin {view === 'compra' ? 'compras' : 'ventas'} registradas.</Empty> : (
        <div className="scroll-thin max-h-96 overflow-auto">
          <table className="w-full min-w-[620px]">
            <thead className="sticky top-0 bg-card"><tr><th className="th">Fecha</th><th className="th">Activo</th><th className="th text-right">Cantidad</th><th className="th text-right">Precio</th><th className="th text-right">{view === 'venta' ? 'Ganancia' : 'Total'}</th><th className="w-10" /></tr></thead>
            <tbody>
              {lista.map((m) => {
                const g = view === 'venta' ? gananciaVenta(state.movimientos, m) : null;
                return (
                  <tr key={m.id} className="group">
                    <td className="td tnum text-soft">{m.fecha || '—'}</td>
                    <td className="td"><span className="font-medium">{m.ticker.toUpperCase()}</span> <span className="text-xs text-soft">{m.nombre}</span> <Tag t={m.activo} /></td>
                    <td className="td tnum text-right">{fmtQty(n(m.cantidad))}</td>
                    <td className="td text-right"><Money v={n(m.precio)} dec={2} /> <span className="text-xs text-faint">{m.moneda.toUpperCase()}</span></td>
                    <td className="td text-right">{view === 'compra' ? <><Money v={n(m.cantidad) * n(m.precio)} /> <span className="text-xs text-faint">{m.moneda.toUpperCase()}</span></> : g ? <><Money v={g.ganancia} sign className={g.ganancia >= 0 ? 'text-pos' : 'text-neg'} /> <span className="text-xs text-faint">{m.moneda.toUpperCase()}</span></> : '—'}</td>
                    <td className="td text-right"><button className="icon-btn h-8 w-8 opacity-50 group-hover:opacity-100 hover:text-neg" onClick={() => del(m)}><Trash2 size={15} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!!realizadas.length && (
        <div className="mt-5 border-t border-line pt-4">
          <div className="label mb-3 flex items-center gap-1.5"><Banknote size={13} /> Ganancia / pérdida realizada</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {realizadas.map((r) => (
              <div key={r.activo + r.ticker} className="flex items-center justify-between rounded-lg border border-line bg-bg/60 px-3 py-2 text-sm">
                <span className="flex items-center gap-2 font-medium">{r.ticker.toUpperCase()} <Tag t={r.activo} /></span>
                <span className="flex items-center gap-2"><Money v={r.ganancia} sign className={r.ganancia >= 0 ? 'text-pos' : 'text-neg'} /><span className="text-xs text-faint">{r.moneda.toUpperCase()}</span> <Pct v={r.costo ? (r.ganancia / r.costo) * 100 : null} /></span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


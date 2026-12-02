import type { Account, AppState, Month, Mov, Pago, Tipo } from './types';

export const MAASER_PERCENT = 0.1;
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MESES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const TIPO_LABEL: Record<Tipo, string> = { efectivo: 'Efectivo', sofom: 'Sofom', bono: 'Bono', cripto: 'Cripto', accion: 'Acción' };

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const n = (v: unknown) => Number(v) || 0;

export function todayMonthId() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
export function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function monthLabel(id: string) {
  const [y, m] = id.split('-').map(Number);
  const s = MESES[m - 1];
  return s.charAt(0).toUpperCase() + s.slice(1) + ' ' + y;
}
export function monthShortLabel(id: string) {
  const [y, m] = id.split('-').map(Number);
  return MESES_CORTO[m - 1] + ' ' + String(y).slice(2);
}
export const cmpId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export function prevMonthId(id: string) {
  const [y, m] = id.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
export function nextMonthId(id: string) {
  const [y, m] = id.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

export const emptyMonth = (): Month => ({ ingresos: [], gastos: [], accounts: [] });

export function initialState(): AppState {
  const id = todayMonthId();
  return {
    version: 1,
    months: { [id]: emptyMonth() },
    pagos: [],
    movimientos: [],
    settings: { fxRate: null },
    currentMonthId: id,
    updatedAt: new Date().toISOString(),
  };
}

export const monthIds = (s: AppState) => Object.keys(s.months).sort(cmpId);

// ---------- clasificación y valuación ----------
export const esLiquidez = (a: Account) => a.tipo === 'efectivo' || a.tipo === 'sofom' || a.tipo === 'bono';
export const esPosicion = (a: Account) => a.tipo === 'cripto' || a.tipo === 'accion';

export function accountValue(a: Account, fxRate: number | null) {
  const cant = n(a.cantidad);
  if (a.tipo === 'cripto') return cant * n(a.precio);
  if (a.tipo === 'accion') {
    if ((a.moneda || 'usd') === 'mxn') return cant * n(a.precio);
    return cant * n(a.precio) * (n(a.fx) || fxRate || 0);
  }
  return cant;
}
export function costBasis(a: Account, fxRate: number | null) {
  const cant = n(a.cantidad);
  const compra = n(a.precioCompra);
  if (a.tipo === 'cripto') return cant * compra;
  if ((a.moneda || 'usd') === 'mxn') return cant * compra;
  return cant * compra * (n(a.fx) || fxRate || 0);
}
export function changePct(a: Account) {
  const compra = n(a.precioCompra);
  const actual = n(a.precio);
  if (!compra || !actual || !esPosicion(a)) return null;
  return ((actual - compra) / compra) * 100;
}

export const totalIngresos = (m?: Month) => (m?.ingresos || []).reduce((s, r) => s + n(r.cantidad), 0);
export const totalGastos = (m?: Month) => (m?.gastos || []).reduce((s, r) => s + n(r.cantidad), 0);
export const totalLiquidez = (m: Month | undefined, fx: number | null) => (m?.accounts || []).filter(esLiquidez).reduce((s, a) => s + accountValue(a, fx), 0);
export const totalPosiciones = (m: Month | undefined, fx: number | null) => (m?.accounts || []).filter(esPosicion).reduce((s, a) => s + accountValue(a, fx), 0);
export const totalInvertido = (m: Month | undefined, fx: number | null) => (m?.accounts || []).filter(esPosicion).reduce((s, a) => s + costBasis(a, fx), 0);
export const totalPatrimonio = (m: Month | undefined, fx: number | null) => (m?.accounts || []).reduce((s, a) => s + accountValue(a, fx), 0);

// ---------- meses ----------
/** Crea el mes si no existe, copiando cuentas del mes anterior más cercano (sin posiciones vendidas). Muta el draft. */
export function ensureMonth(draft: AppState, id: string) {
  if (draft.months[id]) return draft.months[id];
  const earlier = monthIds(draft).filter((m) => cmpId(m, id) < 0);
  let accounts: Account[] = [];
  if (earlier.length) {
    const prev = draft.months[earlier[earlier.length - 1]];
    accounts = prev.accounts.filter((a) => !(esPosicion(a) && n(a.cantidad) <= 0)).map((a) => ({ ...a, id: uid() }));
  }
  draft.months[id] = { ingresos: [], gastos: [], accounts };
  return draft.months[id];
}

/** Trae del mes anterior las cuentas/posiciones que falten en el mes actual. Regresa cuántas agregó. */
export function resyncFromPrevious(draft: AppState): { added: number; from: string | null } {
  const cur = draft.currentMonthId;
  const earlier = monthIds(draft).filter((m) => cmpId(m, cur) < 0);
  if (!earlier.length) return { added: 0, from: null };
  const prevId = earlier[earlier.length - 1];
  const data = draft.months[cur];
  let added = 0;
  draft.months[prevId].accounts.forEach((pa) => {
    let exists;
    if (esPosicion(pa)) {
      if (n(pa.cantidad) <= 0) return;
      exists = data.accounts.find((a) => esPosicion(a) && a.tipo === pa.tipo && a.ticker && (a.ticker || '').toLowerCase() === (pa.ticker || '').toLowerCase());
    } else {
      exists = data.accounts.find((a) => esLiquidez(a) && a.tipo === pa.tipo && (a.nombre || '').trim().toLowerCase() === (pa.nombre || '').trim().toLowerCase());
    }
    if (!exists) {
      data.accounts.push({ ...pa, id: uid() });
      added++;
    }
  });
  return { added, from: prevId };
}

// ---------- movimientos ----------
/** Recalcula cantidad y precio promedio de las posiciones del mes activo a partir de todos los movimientos. */
export function recomputePositions(draft: AppState) {
  const data = draft.months[draft.currentMonthId];
  const grupos: Record<string, { activo: Mov['activo']; ticker: string; nombre: string; moneda: Mov['moneda']; compras: Mov[]; ventas: Mov[] }> = {};
  draft.movimientos.forEach((m) => {
    const ticker = (m.ticker || '').trim();
    if (!ticker) return;
    const key = m.activo + '|' + ticker.toLowerCase();
    if (!grupos[key]) grupos[key] = { activo: m.activo, ticker, nombre: '', moneda: m.moneda || 'usd', compras: [], ventas: [] };
    if (m.nombre?.trim()) grupos[key].nombre = m.nombre.trim();
    (m.tipo === 'venta' ? grupos[key].ventas : grupos[key].compras).push(m);
  });
  Object.values(grupos).forEach((g) => {
    const cantC = g.compras.reduce((s, m) => s + n(m.cantidad), 0);
    const costoC = g.compras.reduce((s, m) => s + n(m.cantidad) * n(m.precio), 0);
    const cantV = g.ventas.reduce((s, m) => s + n(m.cantidad), 0);
    const neta = cantC - cantV;
    const prom = cantC > 0 ? costoC / cantC : 0;
    let pos = data.accounts.find((a) => a.tipo === g.activo && (a.ticker || '').toLowerCase() === g.ticker.toLowerCase());
    if (neta <= 0) {
      if (pos) pos.cantidad = 0;
      return;
    }
    if (!pos) {
      pos = { id: uid(), nombre: g.nombre || g.ticker, tipo: g.activo, cantidad: 0, precioCompra: '', precio: '', ticker: g.ticker, fx: null, moneda: g.activo === 'accion' ? g.moneda : undefined };
      data.accounts.push(pos);
    } else if (g.nombre && !pos.nombre) pos.nombre = g.nombre;
    pos.cantidad = +neta.toFixed(8);
    pos.precioCompra = prom;
    if (g.activo === 'accion' && !pos.moneda) pos.moneda = g.moneda;
  });
}

export function costoPromedioCompra(movs: Mov[], activo: string, ticker: string, hastaFecha?: string) {
  const compras = movs.filter((m) => m.tipo === 'compra' && m.activo === activo && (m.ticker || '').toLowerCase() === (ticker || '').toLowerCase() && (!hastaFecha || !m.fecha || m.fecha <= hastaFecha));
  const cant = compras.reduce((s, m) => s + n(m.cantidad), 0);
  const costo = compras.reduce((s, m) => s + n(m.cantidad) * n(m.precio), 0);
  return cant > 0 ? costo / cant : 0;
}
export function gananciaVenta(movs: Mov[], m: Mov) {
  if (!m.ticker || !m.cantidad || !m.precio) return null;
  const prom = costoPromedioCompra(movs, m.activo, m.ticker, m.fecha);
  if (prom <= 0) return null;
  const cant = n(m.cantidad);
  return { ganancia: (n(m.precio) - prom) * cant, costoBase: prom * cant };
}
export function gananciaPorTicker(movs: Mov[]) {
  const g: Record<string, { activo: Mov['activo']; ticker: string; ganancia: number; costo: number; moneda: Mov['moneda'] }> = {};
  movs.filter((m) => m.tipo === 'venta').forEach((m) => {
    const r = gananciaVenta(movs, m);
    if (!r) return;
    const k = m.activo + '|' + m.ticker.toLowerCase();
    if (!g[k]) g[k] = { activo: m.activo, ticker: m.ticker, ganancia: 0, costo: 0, moneda: m.moneda };
    g[k].ganancia += r.ganancia;
    g[k].costo += r.costoBase;
  });
  return Object.values(g);
}

// ---------- maaser ----------
export const pagosDeMes = (pagos: Pago[], mes: string) => pagos.filter((p) => (p.mes || todayMonthId()) === mes);
export const pagadoDeMes = (pagos: Pago[], mes: string) => pagosDeMes(pagos, mes).reduce((s, p) => s + n(p.monto), 0);
export const debidoDeMes = (s: AppState, mes: string) => totalIngresos(s.months[mes]) * MAASER_PERCENT;

export function maaserRunning(s: AppState) {
  const ids = Array.from(new Set([...monthIds(s), todayMonthId(), ...s.pagos.map((p) => p.mes)])).sort(cmpId);
  let running = 0;
  return ids.map((id) => {
    const debido = debidoDeMes(s, id);
    const pagado = pagadoDeMes(s.pagos, id);
    running += debido - pagado;
    return { id, debido, pagado, running };
  });
}

// ---------- importación ----------
/** Acepta el respaldo nuevo o el formato del dashboard anterior (months-list, month:YYYY-MM, maaser-pagos, movimientos, settings). */
export function importAny(raw: unknown): AppState {
  const obj = raw as Record<string, unknown>;
  if (obj && obj.version === 1 && obj.months) {
    const s = obj as unknown as AppState;
    if (!s.months[s.currentMonthId]) s.currentMonthId = monthIds(s).slice(-1)[0] || todayMonthId();
    return s;
  }
  const months: Record<string, Month> = {};
  Object.keys(obj || {}).forEach((k) => {
    if (k.startsWith('month:')) {
      const m = obj[k] as Month;
      months[k.slice(6)] = { ingresos: m.ingresos || [], gastos: m.gastos || [], accounts: m.accounts || [] };
    }
  });
  if (!Object.keys(months).length) throw new Error('El archivo no tiene meses reconocibles.');
  const ids = Object.keys(months).sort(cmpId);
  const today = todayMonthId();
  return {
    version: 1,
    months,
    pagos: (obj['maaser-pagos'] as Pago[]) || [],
    movimientos: (obj['movimientos'] as Mov[]) || [],
    settings: { fxRate: ((obj['settings'] as { fxRate?: number }) || {}).fxRate ?? null },
    currentMonthId: months[today] ? today : ids[ids.length - 1],
    updatedAt: new Date().toISOString(),
  };
}

export type Tipo = 'efectivo' | 'sofom' | 'bono' | 'cripto' | 'accion';
export type Moneda = 'usd' | 'mxn';
export type Num = number | '';

export interface Row {
  id: string;
  articulo: string;
  cantidad: Num;
  pago?: string; // forma de pago (gastos)
}

export interface Account {
  id: string;
  nombre: string;
  tipo: Tipo;
  cantidad: Num;          // liquidez: monto MXN · posiciones: unidades
  precioCompra?: Num;     // promedio ponderado desde Movimientos
  precio?: Num;           // precio actual
  ticker?: string;
  fx?: number | null;
  moneda?: Moneda;        // solo acciones
}

export interface Month {
  ingresos: Row[];
  gastos: Row[];
  accounts: Account[];
}

export interface Pago {
  id: string;
  monto: Num;
  concepto: string;
  mes: string;   // YYYY-MM
  fecha?: string;
}

export interface Mov {
  id: string;
  tipo: 'compra' | 'venta';
  activo: 'accion' | 'cripto';
  fecha: string;
  nombre: string;
  ticker: string;
  cantidad: Num;
  precio: Num;
  moneda: Moneda;
}

export interface AppState {
  version: 1;
  months: Record<string, Month>;
  pagos: Pago[];
  movimientos: Mov[];
  settings: { fxRate: number | null };
  currentMonthId: string;
  updatedAt: string;
}

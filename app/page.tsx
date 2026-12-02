'use client';
import { useState } from 'react';
import { StoreProvider, useStore } from '@/lib/store';
import { Header, type TabName } from '@/components/Header';
import { Resumen } from '@/components/tabs/Resumen';
import { Flujo } from '@/components/tabs/Flujo';
import { Maaser } from '@/components/tabs/Maaser';
import { Inversiones } from '@/components/tabs/Inversiones';

function Dashboard() {
  const { ready } = useStore();
  const [tab, setTab] = useState<TabName>('Resumen');
  if (!ready) return <div className="flex min-h-screen items-center justify-center text-sm text-soft">Cargando…</div>;
  return (
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-6 sm:py-10">
      <Header tab={tab} setTab={setTab} />
      {tab === 'Resumen' && <Resumen setTab={setTab} />}
      {tab === 'Ingresos' && <Flujo kind="ingresos" />}
      {tab === 'Gastos' && <Flujo kind="gastos" />}
      {tab === 'Maaser' && <Maaser />}
      {tab === 'Inversiones' && <Inversiones />}
    </main>
  );
}

export default function Page() {
  return (
    <StoreProvider>
      <Dashboard />
    </StoreProvider>
  );
}

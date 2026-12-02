import { NextResponse, type NextRequest } from 'next/server';

// Guarda todo el estado del tablero como un solo documento JSON en Supabase.
// La llave de servicio solo vive en el servidor (variables de entorno de Vercel), nunca en el navegador.
const URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const TABLE = 'control_admin_state';
const ROW = 'main';

export const dynamic = 'force-dynamic';

function headers() {
  return { apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
}

export async function GET() {
  if (!URL || !KEY) return NextResponse.json({ configured: false }, { status: 503 });
  const r = await fetch(`${URL}/rest/v1/${TABLE}?id=eq.${ROW}&select=data,updated_at`, { headers: headers(), cache: 'no-store' });
  if (!r.ok) return NextResponse.json({ error: await r.text() }, { status: 502 });
  const rows = (await r.json()) as { data: unknown; updated_at: string }[];
  return NextResponse.json({ configured: true, data: rows[0]?.data ?? null, updatedAt: rows[0]?.updated_at ?? null });
}

export async function PUT(req: NextRequest) {
  if (!URL || !KEY) return NextResponse.json({ configured: false }, { status: 503 });
  const data = await req.json();
  const r = await fetch(`${URL}/rest/v1/${TABLE}?on_conflict=id`, {
    method: 'POST',
    headers: { ...headers(), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: ROW, data, updated_at: new Date().toISOString() }),
  });
  if (!r.ok) return NextResponse.json({ error: await r.text() }, { status: 502 });
  return NextResponse.json({ ok: true });
}

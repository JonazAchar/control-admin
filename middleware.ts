import { NextResponse, type NextRequest } from 'next/server';

/** Protege todo el sitio con usuario y contraseña (variable APP_PASSWORD en Vercel). */
export function middleware(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();
  const auth = req.headers.get('authorization');
  if (auth?.startsWith('Basic ')) {
    const [, pass] = atob(auth.slice(6)).split(':');
    if (pass === password) return NextResponse.next();
  }
  return new NextResponse('Acceso restringido', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Control administrativo"' } });
}

export const config = { matcher: '/((?!_next/static|_next/image|favicon.ico).*)' };

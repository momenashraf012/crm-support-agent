import { cookies } from 'next/headers';
import { BACKEND_URL, SESSION_COOKIE } from '@/lib/backend';
import { isSameOrigin, problem } from '@/lib/same-origin';

const EIGHT_HOURS = 8 * 60 * 60;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return problem(403, 'Forbidden');

  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: await request.text(),
    });
  } catch {
    return problem(504, 'Backend is not running');
  }
  if (!response.ok) return problem(response.status, 'Login failed');

  const { accessToken } = await response.json();
  // httpOnly: الـ JavaScript في المتصفح ما يقدرش يقرا الـ token
  (await cookies()).set(SESSION_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: new URL(request.url).protocol === 'https:',
    path: '/',
    maxAge: EIGHT_HOURS,
  });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return problem(403, 'Forbidden');
  (await cookies()).delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}

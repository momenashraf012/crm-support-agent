import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const BACKEND_URL = process.env.BACKEND_URL ?? 'http://127.0.0.1:4000';
export const SESSION_COOKIE = 'crm_session';

export async function getToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

/** قراءة من الـ backend من جوه السيرفر. بترجع null لو الحاجة مش موجودة. */
export async function read<T>(path: string): Promise<T | null> {
  const token = await getToken();
  if (!token) redirect('/login');

  const response = await fetch(`${BACKEND_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (response.status === 401) redirect('/login');
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Backend answered ${response.status}`);
  return response.json();
}

/** قراءة من غير login، لصفحات العميل. بترجع null لو مش موجود. */
export async function readPublic<T>(path: string): Promise<T | null> {
  const response = await fetch(`${BACKEND_URL}${path}`, { cache: 'no-store' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Backend answered ${response.status}`);
  return response.json();
}

export async function readRequired<T>(path: string): Promise<T> {
  const data = await read<T>(path);
  if (data === null) throw new Error(`${path} was not found`);
  return data;
}

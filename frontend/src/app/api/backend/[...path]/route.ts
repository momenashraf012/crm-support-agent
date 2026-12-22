import { BACKEND_URL, getToken } from '@/lib/backend';
import { isSameOrigin, problem } from '@/lib/same-origin';

// المتصفح مسموح له بدول بس. القراءة كلها بتحصل من جوه السيرفر.
const ALLOWED = /^(agent\/chat|actions\/[0-9a-f-]{36}\/(confirm|cancel))$/;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  if (!isSameOrigin(request)) return problem(403, 'Forbidden');
  const path = (await params).path.join('/');
  if (!ALLOWED.test(path)) return problem(404, 'Not found');
  const token = await getToken();
  if (!token) return problem(401, 'Log in first');

  try {
    const response = await fetch(`${BACKEND_URL}/${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: await request.text(),
    });
    return new Response(response.body, {
      status: response.status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return problem(504, 'Backend is not running');
  }
}

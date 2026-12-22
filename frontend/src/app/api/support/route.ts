import { BACKEND_URL } from '@/lib/backend';
import { isSameOrigin, problem } from '@/lib/same-origin';

/** شكوى من عميل. من غير login، ومن غير أي token. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return problem(403, 'Forbidden');
  try {
    const response = await fetch(`${BACKEND_URL}/support/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: await request.text(),
    });
    if (!response.ok) return problem(response.status, 'Not accepted');
    return Response.json(await response.json(), { status: 201 });
  } catch {
    return problem(504, 'Backend is not running');
  }
}
